"""Public build isolation boundary: no extraction, credentials or publishing."""
import argparse
import json
from inspect_pages_artifact import inspect_public_tree, require
from public_cli_paths import public_root, tree_record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=str)
    parser.add_argument("--match-record", type=str)
    args = parser.parse_args()
    result = inspect_public_tree(public_root(args.directory))
    if args.match_record is not None:
        expected = json.loads(tree_record(args.match_record, fixture=True).read_text())
        require(result == expected, "public tree changed since initial isolation check")
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
