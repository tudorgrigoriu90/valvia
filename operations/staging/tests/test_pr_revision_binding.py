"""Fail closed when required verification did not test the PR's actual merge."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("verify_pr_revision", pathlib.Path(__file__).resolve().parents[1] / "code/verify_pr_revision.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class RevisionBinding(unittest.TestCase):
    def setUp(self):
        self.base = "a" * 40
        self.head = "b" * 40
        self.merge = "c" * 40
        self.event = {"number": 123, "pull_request": {"base": {"sha": self.base}, "head": {"sha": self.head}}}
        self.commit = f"tree {'d' * 40}\nparent {self.base}\nparent {self.head}\n\nSynthetic fixture"

    def check(self, **overrides):
        params = dict(event_name="pull_request", ref="refs/pull/123/merge", expected=self.merge,
                      event=self.event, actual=self.merge, commit_text=self.commit)
        return module.revision_matches(**(params | overrides))

    def test_exact_merge_required(self):
        self.assertTrue(self.check())
        self.assertFalse(self.check(actual=self.head))
        self.assertFalse(self.check(ref="refs/heads/main"))
        self.assertFalse(self.check(ref="refs/pull/124/merge"))
        self.assertFalse(self.check(event_name="workflow_dispatch"))
        self.assertFalse(self.check(commit_text=self.commit.replace(self.base, "e" * 40)))
        self.assertFalse(self.check(commit_text=self.commit.replace(self.head, "e" * 40)))
        self.assertFalse(self.check(commit_text=self.commit.replace(f"parent {self.head}\n", "")))

    def test_final_main_revision_must_match_push_event(self):
        ref = "refs/heads/main"
        event = {"ref": ref, "after": self.merge}
        self.assertTrue(self.check(event_name="push", ref=ref, event=event))
        self.assertFalse(self.check(event_name="push", ref=ref, event={**event, "after": self.head}))
        self.assertFalse(self.check(event_name="push", ref="refs/heads/review", event=event))
        self.assertTrue(self.check(event_name="workflow_dispatch", ref=ref, event={}))

    def test_commit_message_cannot_spoof_parent(self):
        forged = f"tree {'d' * 40}\nparent {self.base}\n\nparent {self.head}"
        self.assertFalse(self.check(commit_text=forged))


if __name__ == "__main__":
    unittest.main()
