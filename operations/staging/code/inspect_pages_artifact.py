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

MAX_BYTES = 256 * 1024 * 1024
MAX_MEMBERS = 5000
CHUNK = 1024 * 1024
HASH = re.compile(r"[0-9a-f]{64}\Z")
MARKERS = (
    b"staging.valvia-echo.se", b"data-valvia-stage", b"/_review/",
    b"stage-review/", b"review-baseline-",
)
OVERLAP = max(map(len, MARKERS)) - 1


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
    require(not any(p in (".git", ".valvia-reports", "stage-review") for p in raw.lower().split("/")),
            "private path in public artifact")
    return raw


def hash_file(source, announced):
    h = hashlib.sha256()
    total = 0
    tail = b""
    for block in iter(lambda: source.read(CHUNK), b""):
        total += len(block)
        require(total <= announced, "member exceeds declared size")
        scanned = (tail + block).lower()
        require(not any(marker in scanned for marker in MARKERS), "private staging marker found in public artifact")
        tail = scanned[-OVERLAP:]
        h.update(block)
    require(total == announced, "truncated member")
    return h.hexdigest()


def tar_manifest(stream):
    files, seen, total, count = [], set(), 0, 0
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
                files.append({"path": name, "bytes": member.size, "sha256": hash_file(source, member.size)})
    require(files and any(entry["path"] == "index.html" for entry in files), "empty or non-website artifact")
    paths = {entry["path"].lower() for entry in files}
    for path in paths:
        parts = path.split("/")
        require(not any("/".join(parts[:index]) in paths for index in range(1, len(parts))),
                "file and directory collision")
    files.sort(key=lambda entry: entry["path"])
    # ASCII paths guarantee the same order as JS compareCanonical. Canonical
    # keys and JSON UTF-8 bytes match fileManifest's valvia.tree.v1 schema.
    wire = json.dumps(["valvia.tree.v1", files], separators=(",", ":"), sort_keys=True).encode("utf-8")
    return {"format": "valvia.tree.v1", "digest": hashlib.sha256(wire).hexdigest(),
            "files": len(files), "bytes": total, "publicationEligible": False}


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
