"""Seal an isolated public build into an exact, non-publishing Pages tar."""
import argparse
import json
import os
from pathlib import Path
import stat
import tarfile
import tempfile
from inspect_pages_artifact import (
    exact_name, inspect_public_tree, require, sha, tar_manifest,
)


from public_cli_paths import fixed_tar, public_root, tree_record


def seal_public_tar(root, target, expected):
    require(inspect_public_tree(root) == expected, "public build differs from verified tree")
    require(not target.exists() and not target.is_symlink(), "sealed tar already exists")
    # Write a privately named sibling first. Nothing is eligible for upload
    # until the complete tar has been independently inspected.
    with tempfile.TemporaryDirectory(prefix="valvia-tar-", dir=target.parent) as tmp:
        pending = Path(tmp) / "artifact.tar"
        with tarfile.open(pending, "w", format=tarfile.PAX_FORMAT) as archive:
            for folder, dirs, names in os.walk(root, followlinks=False):
                dirs.sort()
                for name in sorted(names):
                    source_path = Path(folder) / name
                    relative = exact_name(source_path.relative_to(root).as_posix(), False)
                    fd = os.open(source_path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
                                 | getattr(os, "O_BINARY", 0))
                    with os.fdopen(fd, "rb") as source:
                        s = os.fstat(source.fileno())
                        require(stat.S_ISREG(s.st_mode) and s.st_nlink == 1, "unsafe public tar source")
                        entry = tarfile.TarInfo(relative)
                        entry.size = s.st_size
                        entry.mode = 0o644
                        entry.mtime = 0
                        archive.addfile(entry, source)
        with pending.open("rb") as source:
            actual = tar_manifest(source)
        require(actual == expected, "frozen tar differs from verified public tree")
        with pending.open("rb") as source:
            tar_hash = sha(source)
        require(not target.exists() and not target.is_symlink(), "sealed tar already exists")
        # No overwrite: create the public sealed tar as a new name only.
        os.link(pending, target)
    return {**actual, "tarSha256": tar_hash}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=str)
    parser.add_argument("tar", type=str)
    parser.add_argument("--match-record", required=True, type=str)
    args = parser.parse_args()
    expected = json.loads(tree_record(args.match_record).read_text())
    print(json.dumps(seal_public_tar(public_root(args.directory), fixed_tar(args.tar), expected), sort_keys=True))


if __name__ == "__main__":
    main()
