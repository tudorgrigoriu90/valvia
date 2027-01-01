"""Independent read-only comparison for the pinned Pagefind 1.6.0 format.

Compare exact verified archives, not an asserted search result. Document numbers
are local to each index; the independent fragment IDs restore stable identities.
Unknown schema/features fail closed. No clinical or publication authority.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import stat

from inspect_pages_artifact import HASH, MAX_BYTES, MAX_MEMBERS, require, sha

VERSION = "1.6.0"
SIGNATURE = b"pagefind_dcd"
INDEX_ID = re.compile(r"en_[0-9a-f]{7,10}\Z")
MAX_CBOR = 16 * 1024 * 1024
MAX_COMPRESSED = 4 * 1024 * 1024


def digest_json(value):
    return hashlib.sha256(json.dumps(value, separators=(",", ":"), sort_keys=True).encode("utf-8")).hexdigest()


def tree(root):
    require(root.is_dir() and not root.is_symlink() and root.resolve() == root.absolute(), "exact regular tree required")
    rows, seen, total = [], set(), 0
    for p in root.rglob("*"):
        name = p.relative_to(root).as_posix()
        require(name.isascii() and all(32 < ord(c) < 127 for c in name) and "\\" not in name and ":" not in name
                and name.lower() not in seen and len(seen) < MAX_MEMBERS, "unsafe tree path")
        seen.add(name.lower())
        s = p.lstat()
        if stat.S_ISDIR(s.st_mode):
            continue
        require(stat.S_ISREG(s.st_mode) and s.st_nlink == 1, "nonregular or linked tree member")
        total += s.st_size
        require(total <= MAX_BYTES, "tree too large")
        with p.open("rb") as stream:
            rows.append({"path": name, "bytes": s.st_size, "sha256": sha(stream)})
    rows.sort(key=lambda row: row["path"])
    return digest_json(["valvia.tree.v1", rows]), {row["path"]: row for row in rows}


class CborReader:
    """Strict definite-length arrays, text and integers used by this format."""
    def __init__(self, data):
        self.data = data
        self.position = 0
        self.items = 0

    def read(self, n):
        require(0 <= n <= len(self.data) - self.position, "truncated Pagefind CBOR")
        start = self.position
        self.position += n
        return self.data[start:self.position]

    def item(self, depth=0):
        self.items += 1
        require(depth < 16 and self.items <= MAX_CBOR, "Pagefind CBOR limits exceeded")
        initial = self.read(1)[0]
        major, size = initial >> 5, initial & 31
        if 24 <= size <= 27:
            size = int.from_bytes(self.read(1 << (size - 24)), "big")
        else:
            require(size < 24, "indefinite or unexpected CBOR length")
        if major == 0:
            return size
        if major == 1:
            return -1 - size
        if major == 3:
            return self.read(size).decode("utf-8")
        if major == 4:
            require(size <= len(self.data) - self.position, "CBOR array exceeds remaining input")
            return [self.item(depth + 1) for _ in range(size)]
        raise ValueError("unexpected Pagefind CBOR type")


def decode_chunk(file):
    require(file.is_file() and not file.is_symlink() and file.stat().st_size <= MAX_COMPRESSED, "invalid chunk file")
    with gzip.open(file, "rb") as stream:
        data = stream.read(MAX_CBOR + 1)
    require(data.startswith(SIGNATURE) and len(data) <= MAX_CBOR, "unexpected Pagefind chunk signature or size")
    reader = CborReader(data[len(SIGNATURE):])
    value = reader.item()
    require(reader.position == len(reader.data), "Pagefind CBOR trailing bytes")
    return value


def packed_rows(rows, length):
    require(isinstance(rows, list) and all(isinstance(row, list) and len(row) == length for row in rows), "unexpected Pagefind row shape")
    return rows


def identifier(value):
    require(isinstance(value, str) and INDEX_ID.fullmatch(value), "invalid Pagefind identifier")
    return value


def integer(value):
    return type(value) is int


def locations(values):
    require(isinstance(values, list) and all(integer(v) and -(2**31) <= v < 2**31 for v in values), "invalid packed word locations")
    return values


def postings(rows, pages):
    result = {}
    number = 0
    for delta, locs, meta in packed_rows(rows, 3):
        require(integer(delta) and delta >= 0, "invalid page delta")
        number += delta
        require(number < len(pages), "Pagefind page number out of bounds")
        key = pages[number][0]
        require(key not in result, "repeated Pagefind posting")
        result[key] = [locations(locs), locations(meta)]
    return result


def consume_chunk(path, pages, terms, lower, upper):
    packed = decode_chunk(path)
    require(isinstance(packed, list) and len(packed) == 1, "unexpected word index shape")
    words = packed_rows(packed[0], 3)
    labels = [word[0] for word in words]
    require(labels and all(isinstance(label, str) and label for label in labels) and labels == sorted(labels)
            and labels[0].startswith(lower) and labels[-1].startswith(upper), "unexpected term bounds or order")
    for term, rows, variants in words:
        require(term not in terms, "duplicated search term")
        extra = {}
        for form, entries in packed_rows(variants, 2):
            require(isinstance(form, str) and form not in extra, "ambiguous word variant")
            extra[form] = postings(entries, pages)
        terms[term] = [postings(rows, pages), extra]
    return [lower, upper, labels]


def read_entry(root):
    version = json.loads((root / "pagefind-entry.json").read_text(encoding="utf-8"))
    require(version.get("version") == VERSION and set(version.get("languages", {})) == {"en"}, "unsupported Pagefind build")
    entry = version["languages"]["en"]
    require(entry.get("wasm") == "en" and integer(entry.get("page_count")) and entry["page_count"] > 0, "unsupported Pagefind language entry")
    meta_id = identifier(entry["hash"])
    meta = decode_chunk(root / ("pagefind." + meta_id + ".pf_meta"))
    require(isinstance(meta, list) and len(meta) == 6 and meta[0] == VERSION, "unsupported Pagefind metadata")
    require(meta[3] == [] and meta[4] == [], "filters/sorts require separate parity implementation")
    return version, meta, meta_id


def inspect(root, manifest):
    entry, meta, meta_id = read_entry(root)
    pages = packed_rows(meta[1], 3)
    canonical_pages = {}
    for key, count, group in pages:
        require(identifier(key) not in canonical_pages and integer(count) and count >= 0 and isinstance(group, str), "invalid Pagefind page metadata")
        canonical_pages[key] = [count, group]
    require(len(pages) == entry["languages"]["en"]["page_count"], "Pagefind page count mismatch")
    require(isinstance(meta[5], list) and all(isinstance(v, str) for v in meta[5]) and len(set(meta[5])) == len(meta[5]), "unsupported meta fields")
    considered = {"pagefind/pagefind-entry.json", "pagefind/pagefind." + meta_id + ".pf_meta"}
    fragments = {}
    for key in canonical_pages:
        path = "pagefind/fragment/" + key + ".pf_fragment"
        require(path in manifest, "missing Pagefind fragment")
        fragments[key] = manifest[path]["sha256"]
        considered.add(path)
    terms, bounds = {}, []
    for lower, upper, key in packed_rows(meta[2], 3):
        require(isinstance(lower, str) and isinstance(upper, str) and lower <= upper, "invalid chunk bounds")
        path = "pagefind/index/" + identifier(key) + ".pf_index"
        require(path in manifest and path not in considered, "missing or duplicate Pagefind chunk")
        considered.add(path)
        bounds.append(consume_chunk(root / "index" / (key + ".pf_index"), pages, terms, lower, upper))
    runtime = {}
    for path, row in manifest.items():
        if path.startswith("pagefind/") and path not in considered:
            require(not path.endswith((".pf_index", ".pf_meta", ".pf_fragment")) and not path.startswith(("pagefind/index/", "pagefind/fragment/")), "unexpected Pagefind index asset")
            runtime[path] = row["sha256"]
    entry["languages"]["en"].pop("hash")  # The hash binds the original metadata; page ordering may differ.
    return {"entry": entry, "pages": canonical_pages, "fragments": fragments, "bounds": bounds,
            "fields": meta[5], "terms": terms, "runtime": runtime}


def compare(production, stage, expected_production, expected_stage):
    a_hash, a_tree = tree(production)
    b_hash, b_tree = tree(stage)
    require(HASH.fullmatch(expected_production) and HASH.fullmatch(expected_stage) and a_hash == expected_production
            and b_hash == expected_stage, "exact independently verified tree hashes required")
    a = inspect(production / "pagefind", a_tree)
    b = inspect(stage / "pagefind", b_tree)
    for kind in a:
        require(a[kind] == b[kind], "Pagefind semantic difference: " + kind)
    postings_count = sum(len(p[0]) + sum(len(v) for v in p[1].values()) for p in a["terms"].values())
    return {"production": a_hash, "staging": b_hash, "pagefindVersion": VERSION,
            "fragments": len(a["fragments"]), "chunks": len(a["bounds"]), "terms": len(a["terms"]),
            "postings": postings_count, "variants": sum(len(p[1]) for p in a["terms"].values()),
            "runtimeAssets": len(a["runtime"]), "semanticSha256": digest_json(a),
            "searchIndexParityVerified": True, "independentParityVerified": False, "publicationEligible": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("production", type=Path)
    parser.add_argument("stage", type=Path)
    parser.add_argument("--production-sha256", required=True)
    parser.add_argument("--stage-sha256", required=True)
    args = parser.parse_args()
    print(json.dumps(compare(args.production, args.stage, args.production_sha256, args.stage_sha256), sort_keys=True))
