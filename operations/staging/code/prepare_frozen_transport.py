"""Prepare the exact frozen tar from an independently checked Pages ZIP.

No network, credential handling, publication, or owner authorization.
The publisher can upload only this tar; an independent observer must later
compare the uploaded archive and both artifact identities.
"""
import argparse
import json
import os
from pathlib import Path
import tempfile
import zipfile
from inspect_pages_artifact import inspect, require, sha


def prepare(source, target, archive_digest, tree_digest, tar_digest):
    result = inspect(source, archive_digest, tree_digest, include_tar=True)
    require(result["tarSha256"] == tar_digest, "source tar differs from independent seal")
    require(not target.exists() and not target.is_symlink(), "transport target already exists")
    with tempfile.TemporaryDirectory(prefix="valvia-transport-", dir=target.parent) as tmp:
        pending = Path(tmp) / "artifact.tar"
        # Recheck source identity while the actual input is open. Do not fetch
        # or extract an arbitrary path, and never reconstruct the tar.
        fd = os.open(source, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0))
        with os.fdopen(fd, "rb") as stream:
            require(sha(stream) == archive_digest, "source archive changed before transfer")
            stream.seek(0)
            with zipfile.ZipFile(stream) as archive:
                require([item.filename for item in archive.infolist()] == ["artifact.tar"], "wrong envelope")
                with archive.open("artifact.tar") as incoming, pending.open("xb") as outgoing:
                    while block := incoming.read(1024 * 1024):
                        outgoing.write(block)
                    outgoing.flush()
                    os.fsync(outgoing.fileno())
        with pending.open("rb") as stream:
            require(sha(stream) == result["tarSha256"], "transport tar bytes changed")
        require(not target.exists() and not target.is_symlink(), "transport target already exists")
        os.link(pending, target)
    return {**result, "transportPrepared": True, "publicationEligible": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("--archive-sha256", required=True)
    parser.add_argument("--tree-sha256", required=True)
    parser.add_argument("--tar-sha256", required=True)
    args = parser.parse_args()
    print(json.dumps(prepare(args.archive, args.target, args.archive_sha256,
                             args.tree_sha256, args.tar_sha256), sort_keys=True))


if __name__ == "__main__":
    main()
