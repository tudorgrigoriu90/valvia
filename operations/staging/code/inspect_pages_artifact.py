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
    b"staging.valvia-echo.se", b"data-valvia-stage", b"/_review/",
    b"stage-review/", b"review-baseline-", b"/_workspace/", b"/_release/authorize",
    b"review-policy-v3.sqlite", b"review-binding.json", b"review-rotation.json",
)
OVERLAP = max(map(len, MARKERS)) - 1
MAX_EXPANDED_MEMBER = 64 * 1024 * 1024
MAX_EXPANDED_TOTAL = 256 * 1024 * 1024
PRIVATE_PARTS = frozenset({
    ".git", ".github", ".valvia-reports", "stage-review", "_review", "_workspace",
    "_release", "review.sqlite", "review-policy-v3.sqlite", "review-binding.json",
    "review-rotation.json", "review-census.json", "stage-record.json", "target-census.json",
})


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
    return raw


def scan_block(tail, block):
    scanned = (tail + block).lower()
    require(not any(marker in scanned for marker in MARKERS), "private staging marker found in public artifact")
    return scanned[-OVERLAP:]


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
        self.tail = b""

    def feed(self, block):
        try:
            data = self.decoder.decompress(block, min(MAX_EXPANDED_MEMBER - self.total, self.budget.remaining) + 1)
        except zlib.error as exc:
            raise ValueError("invalid gzip member in public artifact") from exc
        self.total += len(data)
        self.budget.consume(len(data))
        require(self.total <= MAX_EXPANDED_MEMBER and not self.decoder.unconsumed_tail
                and not self.decoder.unused_data, "unsafe expanded public member")
        self.tail = scan_block(self.tail, data)

    def finish(self):
        require(self.decoder.eof, "truncated gzip in public artifact")


def hash_file(source, announced, budget=None):
    h = hashlib.sha256()
    total = 0
    tail = b""
    compressed = None
    for block in iter(lambda: source.read(CHUNK), b""):
        if total == 0 and block.startswith(b"\x1f\x8b"):
            compressed = GzipScanner(budget if budget is not None else ExpansionBudget())
        total += len(block)
        require(total <= announced, "member exceeds declared size")
        tail = scan_block(tail, block)
        if compressed is not None:
            compressed.feed(block)
        h.update(block)
    if compressed is not None:
        compressed.finish()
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
                digest = hash_file(source, s.st_size, budget)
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
                files.append({"path": name, "bytes": member.size, "sha256": hash_file(source, member.size, budget)})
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
