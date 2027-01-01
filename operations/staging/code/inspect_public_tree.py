"""Public build isolation boundary: no extraction, credentials or publishing."""
import argparse
import json
from pathlib import Path
from inspect_pages_artifact import inspect_public_tree, require


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--match-record", type=Path)
    args = parser.parse_args()
    result = inspect_public_tree(args.directory)
    if args.match_record is not None:
        expected = json.loads(args.match_record.read_text())
        require(result == expected, "public tree changed since initial isolation check")
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
