"""Verify the actual PR merge revision before recording required staging checks."""
import json
import os
import re
import subprocess
from pathlib import Path


def revision_matches(event_name, ref, expected, event, actual, commit_text):
    if event_name != "pull_request" or not re.fullmatch(r"refs/pull/[1-9][0-9]*/merge", ref):
        return False
    if not re.fullmatch(r"[a-f0-9]{40}", expected) or actual != expected:
        return False
    pr = event["pull_request"]
    if ref != f"refs/pull/{event['number']}/merge":
        return False
    parents = [line[7:] for line in commit_text.split("\n\n", 1)[0].splitlines() if line.startswith("parent ")]
    return parents == [pr["base"]["sha"], pr["head"]["sha"]]


def main():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    actual = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    commit_text = subprocess.check_output(["git", "cat-file", "-p", "HEAD"], text=True)
    if not revision_matches(os.environ["GITHUB_EVENT_NAME"], os.environ["GITHUB_REF"],
                            os.environ["GITHUB_SHA"], event, actual, commit_text):
        raise SystemExit("Required staging verification refused: unexpected PR test-merge revision")
    print("PASS: exact event test merge and both parents verified")


if __name__ == "__main__":
    main()
