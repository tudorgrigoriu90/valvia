"""Read-only local inspection of a frozen GitHub Pages download.

Only the single expected artifact.tar envelope and regular files are accepted.
No extraction, network, credentials, publication or clinical parity claim.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import stat
import tarfile
import zipfile
import zlib
import os

MAX_BYTES = 256 * 1024 * 1024
MAX_MEMBERS = 5000
CHUNK = 1024 * 1024
HASH = re.compile(r"[0-9a-f]{64}\Z")
MARKERS = (
    b"staging.valvia-echo.se", b"development.valvia-echo.se",
    b"data-valvia-stage", b"data-stage-review-target", b"data-valvia-workspace",
    b"stage-review/", b"review-baseline-", b"stage-rehearsal",
    b"stage-private-review", b"staging-only", b"private-review.",
    b"review-policy-v3.sqlite", b"review-binding.json", b"review-rotation.json",
    b"valvia-review-workspace", b"valvia.offline-feedback.",
    b"valvia-staging-workspace", b"valvia-staging-review",
    b"server-review-workspace", b"server-review-rotation-workspace",
    b"valvia-review-demo", b"valvia_under_review", b"valvia_review_demo",
    b"operations/staging/hosted", b"operations/staging/review-ui",
    b"operations/staging/workspace", b"sqlite format 3\x00",
    b"data-review-button", b"data-review-state",
)
PRIVATE_ROUTE = re.compile(rb"(?<![a-z0-9])_(?:workspace|review|release)(?![a-z0-9_-])")
PRIVATE_SLUG = re.compile(rb"""(?:^|[/'"`])under-review(?:$|[/?#.'"`])""")
PRIVATE_SAVED = re.compile(rb"valvia[_-](?:review|feedback)[_-]\d{4}-\d{2}")
PRIVATE_CONTROL = re.compile(rb"<(?:a|button)\b[^>]{0,1024}>\s{0,64}under review\s{0,64}</")
PRIVATE_SCHEMA_FIELDS = (
    (b'"events"', b'"drafts"', b'"workspace"'),
    (b'"revision"', b'"renderer"', b'"archived"', b'"question"'),
    (b'"publicationeligible"', b'"csrf"', b'"routes"', b'"records"'),
    (b'"revision"', b'"action"', b'"context"', b'"blocked"', b'"history"'),
)
FIELD_NAMES = frozenset(field for group in PRIVATE_SCHEMA_FIELDS for field in group)
ESCAPED_BYTE = re.compile(rb"(?:%|\\x)([0-9a-f]{2})|\\u00([0-9a-f]{2})|&#x0{0,4}([0-9a-f]{1,2});|&#0{0,4}(\d{1,3});")
# More than the longest marker, including two levels of bounded encoding or wide ASCII.
OVERLAP = 8192
MAX_EXPANDED_MEMBER = 64 * 1024 * 1024
MAX_EXPANDED_TOTAL = 256 * 1024 * 1024
PRIVATE_PARTS = frozenset({
    ".git", ".github", ".valvia-reports", "stage-review", "_review", "_workspace",
    "_release", "review.sqlite", "review-policy-v3.sqlite", "review-binding.json",
    "review-rotation.json", "review-census.json", "stage-record.json", "target-census.json",
    "workspace.json", "workspace-art.json", "prototypes.sqlite",
})
PRIVATE_FILE = re.compile(r"\.(?:db|sqlite3?|sql|dump)(?:[-.](?:wal|shm|journal|backup))?(?:\.(?:br|gz))?$")
ARCHIVE_FILE = re.compile(r"\.(?:zip|tar|tgz|tbz2?|txz|bz2|xz|zst|rar|7z|lz4|jar|war)(?:\.(?:br|gz))?$")
ARCHIVE_MAGIC = tuple(bytes.fromhex(value) for value in (
    "504b0304", "504b0506", "377abcaf271c", "52617221", "fd377a585a00", "425a68", "28b52ffd",
))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(stream):
    h = hashlib.sha256()
    for block in iter(lambda: stream.read(CHUNK), b""):
        h.update(block)
    return h.hexdigest()


def exact_name(raw, directory):
    # GitHub's tar action prefixes paths with ./; normalize only that prefix.
    if raw in (".", "./"):
        require(directory, "invalid root member")
        return ""
    if raw.startswith("./"):
        raw = raw[2:]
    if directory and raw.endswith("/"):
        raw = raw[:-1]
    require(raw and raw.isascii() and all(32 < ord(c) < 127 for c in raw)
            and not raw.startswith("/") and "\\" not in raw and ":" not in raw
            and not any(p in ("", ".", "..") for p in raw.split("/")), "unsafe Pages member name")
    require(not any(p in PRIVATE_PARTS or p.startswith(".env") or p.startswith("review.sqlite-")
                    or p.startswith("review-policy-v3.sqlite-")
                    for p in raw.lower().split("/")), "private path in public artifact")
    require(raw == ".nojekyll" or not any(p.startswith(".") for p in raw.split("/")),
            "hidden path in public artifact")
    require(not PRIVATE_FILE.search(raw.lower()) and not ARCHIVE_FILE.search(raw.lower()),
            "private database or archive path")
    MarkerScanner().feed(b"/" + raw.encode("ascii") + b"/")
    return raw


def decode_byte(match):
    if match[4] is not None:
        value = int(match[4], 10)
    else:
        value = int(next(group for group in match.groups()[:3] if group is not None), 16)
    return bytes((value,)) if value < 128 else match[0]


def decode_layer(value):
    return ESCAPED_BYTE.sub(decode_byte, value.replace(b"\\/", b"/").replace(b"&sol;", b"/"))


class MarkerScanner:
    """One bounded shared scanner for paths, regular bytes and expanded gzip.

    Keep field groups across blocks; retain enough raw overlap to recognize
    supported encoded markers crossing block boundaries. Never expose payload
    or private filenames in errors. This is not arbitrary-data classification.
    """
    def __init__(self):
        self.tail = b""
        self.fields = set()

    def check(self, data):
        require(not any(marker in data for marker in MARKERS)
                and not PRIVATE_ROUTE.search(data) and not PRIVATE_SLUG.search(data)
                and not PRIVATE_SAVED.search(data) and not PRIVATE_CONTROL.search(data),
                "private staging marker found in public artifact")
        self.fields.update(field for field in FIELD_NAMES - self.fields if field in data)
        require(not any(self.fields.issuperset(group) for group in PRIVATE_SCHEMA_FIELDS),
                "private staging marker found in public artifact")

    def feed(self, block):
        raw = self.tail + block
        data = raw.lower()
        # Raw and wide ASCII, then at most two common encoding layers.
        variants = [data]
        if b"\x00" in data:
            variants.append(data.replace(b"\x00", b""))
        for value in variants:
            self.check(value)
            for _ in range(2):
                decoded = decode_layer(value).lower()
                if decoded == value:
                    break
                self.check(decoded)
                value = decoded
        self.tail = raw[-OVERLAP:]


def reject_archive_header(data, nested=False):
    require(not data.startswith(ARCHIVE_MAGIC) and data[257:262] != b"ustar",
            "unsupported archive payload in public artifact")
    require(not nested or not data.startswith(b"\x1f\x8b"), "nested compression in public artifact")



class ExpansionBudget:
    def __init__(self):
        self.remaining = MAX_EXPANDED_TOTAL

    def consume(self, size):
        self.remaining -= size
        require(self.remaining >= 0, "expanded public tree exceeds limit")


class GzipScanner:
    """Pagefind chunks are gzip-compressed; scan decoded bytes as well as raw bytes."""
    def __init__(self, budget):
        self.budget = budget
        self.decoder = zlib.decompressobj(16 + zlib.MAX_WBITS)
        self.total = 0
        self.scanner = MarkerScanner()
        self.header = b""

    def feed(self, block):
        try:
            data = self.decoder.decompress(block, min(MAX_EXPANDED_MEMBER - self.total, self.budget.remaining) + 1)
        except zlib.error as exc:
            raise ValueError("invalid gzip member in public artifact") from exc
        self.total += len(data)
        self.budget.consume(len(data))
        require(self.total <= MAX_EXPANDED_MEMBER and not self.decoder.unconsumed_tail
                and not self.decoder.unused_data, "unsafe expanded public member")
        if len(self.header) < 262:
            self.header = (self.header + data[:262])[:262]
            reject_archive_header(self.header, nested=True)
        self.scanner.feed(data)

    def finish(self):
        require(self.decoder.eof, "truncated gzip in public artifact")


def compressed_member(first_block, declared_gzip, budget):
    reject_archive_header(first_block)
    is_gzip = first_block.startswith(b"\x1f\x8b")
    require(not declared_gzip or is_gzip, "invalid declared gzip public member")
    return GzipScanner(budget if budget is not None else ExpansionBudget()) if is_gzip else None


def hash_file(source, announced, budget=None, name=""):
    h = hashlib.sha256()
    total = 0
    require(announced <= MAX_EXPANDED_MEMBER, "public member exceeds inspection limit")
    require(not name.lower().endswith(".br"), "unsupported Brotli public member")
    scanner = MarkerScanner()
    compressed = None
    nonblank = False
    declared_gzip = name.lower().endswith((".gz", ".gzip"))
    for block in iter(lambda: source.read(CHUNK), b""):
        if total == 0:
            compressed = compressed_member(block, declared_gzip, budget)
        nonblank = nonblank or bool(block.strip())
        total += len(block)
        require(total <= announced, "member exceeds declared size")
        scanner.feed(block)
        if compressed is not None:
            compressed.feed(block)
        h.update(block)
    if compressed is not None:
        compressed.finish()
    require(not declared_gzip or compressed is not None, "invalid declared gzip public member")
    require(name != "index.html" or nonblank and compressed is None, "blank or invalid public index")
    require(total == announced, "truncated member")
    return h.hexdigest()


def manifest_result(files, total):
    require(files and any(entry["path"] == "index.html" for entry in files), "empty or non-website artifact")
    paths = {entry["path"].lower() for entry in files}
    for path in paths:
        parts = path.split("/")
        require(not any("/".join(parts[:index]) in paths for index in range(1, len(parts))),
                "file and directory collision")
    files.sort(key=lambda entry: entry["path"])
    wire = json.dumps(["valvia.tree.v1", files], separators=(",", ":"), sort_keys=True).encode("utf-8")
    return {"format": "valvia.tree.v1", "digest": hashlib.sha256(wire).hexdigest(),
            "files": len(files), "bytes": total, "publicationEligible": False}


def inspect_public_tree(root):
    """Use the archive's same validation on actual generated bytes before uploads."""
    require(stat.S_ISDIR(root.lstat().st_mode) and not root.is_symlink(), "invalid public tree")
    files, seen, total, count = [], set(), 0, 0
    budget = ExpansionBudget()

    def walk_error(exc):
        raise ValueError("public tree traversal failed") from exc

    for folder, dirs, names in os.walk(root, followlinks=False, onerror=walk_error):
        for name in dirs + names:
            path = Path(folder) / name
            s = path.lstat()
            directory = stat.S_ISDIR(s.st_mode)
            relative = exact_name(path.relative_to(root).as_posix(), directory)
            count += 1
            require(count <= MAX_MEMBERS, "too many public tree members")
            require(relative.lower() not in seen, "duplicate or ambiguous name")
            seen.add(relative.lower())
            require(not s.st_mode & 0o7000 and (directory or stat.S_ISREG(s.st_mode) and s.st_nlink == 1),
                    "nonregular or unsafe public build member")
            if directory:
                continue
            total += s.st_size
            require(total <= MAX_BYTES, "public tree too large")
            # Refuse symlinks even if replaced between the walk and open.
            fd = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0))
            with os.fdopen(fd, "rb") as source:
                opened = os.fstat(source.fileno())
                require((opened.st_ino, opened.st_dev, opened.st_size, opened.st_mtime_ns) ==
                        (s.st_ino, s.st_dev, s.st_size, s.st_mtime_ns), "public build changed during inspection")
                digest = hash_file(source, s.st_size, budget, relative)
                after = os.fstat(source.fileno())
                require((after.st_size, after.st_mtime_ns) == (s.st_size, s.st_mtime_ns),
                        "public build changed during inspection")
            files.append({"path": relative, "bytes": s.st_size, "sha256": digest})
    return manifest_result(files, total)


def tar_manifest(stream):
    files, seen, total, count = [], set(), 0, 0
    budget = ExpansionBudget()
    with tarfile.open(fileobj=stream, mode="r|") as archive:
        for member in archive:
            count += 1
            require(count <= MAX_MEMBERS, "too many Pages members")
            require(member.type in (tarfile.REGTYPE, tarfile.AREGTYPE, tarfile.DIRTYPE) and not member.mode & 0o7000 and member.size >= 0,
                    "nonregular or unsafe Pages member")
            name = exact_name(member.name, member.isdir())
            require(name.lower() not in seen, "duplicate or ambiguous name")
            seen.add(name.lower())
            if member.isdir():
                continue
            total += member.size
            require(total <= MAX_BYTES, "Pages tree too large")
            source = archive.extractfile(member)
            require(source is not None, "missing file bytes")
            with source:
                files.append({"path": name, "bytes": member.size, "sha256": hash_file(source, member.size, budget, name)})
    return manifest_result(files, total)


def inspect(path, expected_archive, expected_tree, *, include_tar=False):
    require(HASH.fullmatch(expected_archive) and HASH.fullmatch(expected_tree), "expected independent digests required")
    s = path.lstat()
    require(stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and 0 < s.st_size <= MAX_BYTES,
            "unsafe artifact archive")
    with path.open("rb") as source:
        actual = sha(source)
        require(actual == expected_archive, "artifact archive checksum differs")
        source.seek(0)
        with zipfile.ZipFile(source) as envelope:
            entries = envelope.infolist()
            require(len(entries) == 1 and entries[0].filename == "artifact.tar", "unexpected artifact envelope")
            info = entries[0]
            mode = (info.external_attr >> 16) & 0xFFFF
            require(not info.is_dir() and not info.flag_bits & 1 and stat.S_IFMT(mode) in (0, stat.S_IFREG)
                    and info.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)
                    and 0 < info.file_size <= MAX_BYTES, "invalid Pages envelope entry")
            if include_tar:
                with envelope.open(info) as tar:
                    tar_hash = sha(tar)
            with envelope.open(info) as tar:
                result = tar_manifest(tar)
            if include_tar:
                result["tarSha256"] = tar_hash
        require(result["digest"] == expected_tree, "frozen Pages tree checksum differs")
    result["archiveSha256"] = actual
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--archive-sha256", required=True)
    parser.add_argument("--tree-sha256", required=True)
    args = parser.parse_args()
    print(json.dumps(inspect(args.archive, args.archive_sha256, args.tree_sha256), sort_keys=True))
