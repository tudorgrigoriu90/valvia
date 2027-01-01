"""Isolated Git/CLI rehearsal: no network or real GitHub credentials."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

HELPER = Path(__file__).resolve().parents[3] / "pipeline/automation/open-reviewed-pr.sh"


class ReviewedAutomationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.remote = root / "remote.git"
        self.repo = root / "checkout"
        self.repo.mkdir()
        self.bin = root / "bin"
        self.bin.mkdir()
        self.receipt = root / "pr.json"
        self.fail = root / "fail"
        self.env = {
            **os.environ,
            "PATH": f"{self.bin}:{os.environ['PATH']}",
            "FAKE_PR_RECEIPT": str(self.receipt),
            "FAKE_PR_FAIL": str(self.fail),
        }
        gh = self.bin / "gh"
        gh.write_text("""#!/usr/bin/env python3
import json, os, pathlib, subprocess, sys
receipt = pathlib.Path(os.environ["FAKE_PR_RECEIPT"])
fail = pathlib.Path(os.environ["FAKE_PR_FAIL"])
if sys.argv[1:3] == ["pr", "list"]:
    print(receipt.read_text() if receipt.exists() else "[]")
elif sys.argv[1:3] == ["pr", "create"]:
    if fail.exists():
        fail.unlink()
        sys.exit(1)
    branch = sys.argv[sys.argv.index("--head") + 1]
    assert branch.startswith("automation/")
    assert sys.argv[sys.argv.index("--base") + 1] == "main"
    revision = subprocess.check_output(["git", "ls-remote", "--heads", "origin", "refs/heads/" + branch], text=True).split()[0]
    receipt.write_text(json.dumps([{"number": 123, "state": "OPEN", "headRefOid": revision, "isCrossRepository": False}]))
else:
    raise RuntimeError("Unexpected call")
""")
        gh.chmod(0o700)
        self.run_cmd("git", "init", "--bare", "--initial-branch=main", str(self.remote))
        self.run_cmd("git", "init", "--initial-branch=main")
        self.run_cmd("git", "config", "user.name", "Fixture")
        self.run_cmd("git", "config", "user.email", "fixture@example.invalid")
        self.state = self.repo / "pipeline/watch/state.json"
        self.state.parent.mkdir(parents=True)
        self.state.write_text('{"version":1,"seen":{},"pages":{}}\n')
        self.audit = self.repo / "CHANGELOG.md"
        self.audit.write_text("Synthetic audit\n")
        self.run_cmd("git", "add", ".")
        self.run_cmd("git", "commit", "-m", "Synthetic baseline")
        self.run_cmd("git", "remote", "add", "origin", str(self.remote))
        self.run_cmd("git", "push", "origin", "main")
        self.base = self.run_cmd("git", "rev-parse", "HEAD").stdout.strip()
        hook = self.remote / "hooks/pre-receive"
        hook.write_text("""#!/bin/sh
while read -r old new ref; do
  [ "$ref" != refs/heads/main ] || exit 1
done
""")
        hook.chmod(0o700)

    def run_cmd(self, *args, check=True):
        return subprocess.run(
            args, cwd=self.repo, env=self.env, check=check, text=True,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        )

    def helper(self, *args, check=True):
        return self.run_cmd("bash", str(HELPER), *args, check=check)

    def assert_main_unchanged(self):
        main = self.run_cmd("git", "ls-remote", "origin", "refs/heads/main").stdout.split()[0]
        self.assertEqual(main, self.base)

    def test_state_pr_reuses_exact_branch_after_failed_pr_create(self):
        replacement = '{"version":1,"seen":{"pmid:1":"2027-01-01"},"pages":{}}\n'
        self.state.write_text(replacement)
        self.fail.touch()
        self.assertNotEqual(self.helper("source-watch", check=False).returncode, 0)
        self.assertFalse(self.receipt.exists())
        self.run_cmd("git", "reset", "--hard", self.base)
        self.state.write_text(replacement)
        self.helper("source-watch")
        receipt = json.loads(self.receipt.read_text())
        self.assertEqual(len(receipt), 1)
        self.run_cmd("git", "reset", "--hard", self.base)
        self.state.write_text(replacement)
        self.helper("source-watch")
        self.assertEqual(receipt, json.loads(self.receipt.read_text()))
        self.assert_main_unchanged()

    def test_audit_cannot_stage_extra_paths_or_push_main(self):
        self.audit.write_text("Synthetic audit\nNew row\n")
        self.state.write_text("unrelated change")
        self.run_cmd("git", "add", str(self.state))
        self.assertNotEqual(self.helper("content-audit", "7", check=False).returncode, 0)
        self.run_cmd("git", "reset", "--", str(self.state))
        self.helper("content-audit", "7")
        self.assert_main_unchanged()
        self.assertEqual(
            self.run_cmd("git", "diff", "--name-only", self.base, "HEAD").stdout.strip(),
            "CHANGELOG.md",
        )

    def test_existing_different_branch_refuses_overwrite(self):
        self.state.write_text("first state")
        self.helper("source-watch")
        first = self.run_cmd("git", "ls-remote", "origin", f"refs/heads/automation/source-watch/{self.base}").stdout
        self.run_cmd("git", "reset", "--hard", self.base)
        self.state.write_text("second state")
        self.assertNotEqual(self.helper("source-watch", check=False).returncode, 0)
        self.assertEqual(first, self.run_cmd("git", "ls-remote", "origin", f"refs/heads/automation/source-watch/{self.base}").stdout)
        self.assert_main_unchanged()


if __name__ == "__main__":
    unittest.main()
