"""Compare two frozen Pages envelopes; offline rehearsal, no release capability.

An independently observed source archive and a separately observed transfer
archive may wrap the identical tar differently. Both ZIP hashes, the exact
TAR bytes, and the canonical public tree must agree with trusted observations.
This code does not upload, extract a tree, issue a credential, or deploy.
"""
import argparse
import json
from pathlib import Path
from inspect_pages_artifact import HASH, inspect, require


def rehearse(source, transfer, source_sha, transfer_sha, tree_sha, expected_tar_sha):
    require(HASH.fullmatch(expected_tar_sha), "independently observed tar digest required")
    original = inspect(source, source_sha, tree_sha, include_tar=True)
    copied = inspect(transfer, transfer_sha, tree_sha, include_tar=True)
    require(original["tarSha256"] == copied["tarSha256"] == expected_tar_sha,
            "transport changed the exact frozen tar bytes")
    return {"simulation": True, "source": original, "transfer": copied, "publicationEligible": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("transfer", type=Path)
    parser.add_argument("--source-sha256", required=True)
    parser.add_argument("--transfer-sha256", required=True)
    parser.add_argument("--tree-sha256", required=True)
    parser.add_argument("--tar-sha256", required=True)
    args = parser.parse_args()
    print(json.dumps(rehearse(args.source, args.transfer, args.source_sha256, args.transfer_sha256,
                              args.tree_sha256, args.tar_sha256), sort_keys=True))
