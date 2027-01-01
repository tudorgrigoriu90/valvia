"""Frozen tar is made only from an already verified public tree."""
import gzip
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

CODE = Path(__file__).resolve().parents[1] / "code"
sys.path.insert(0, str(CODE))
from inspect_pages_artifact import inspect_public_tree, tar_manifest, sha
from seal_pages_tar import seal_public_tar


class FrozenPublicTar(unittest.TestCase):
    def test_exact_frozen_tar_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / "dist"
            root.mkdir()
            (root / "index.html").write_text("public fixture")
            (root / "pagefind").mkdir()
            (root / "pagefind/fragment.pf_fragment").write_bytes(gzip.compress(b"public fixture"))
            expected = inspect_public_tree(root)
            one = Path(d) / "first.tar"
            two = Path(d) / "second.tar"
            first = seal_public_tar(root, one, expected)
            second = seal_public_tar(root, two, expected)
            self.assertEqual(first, second)
            self.assertEqual(one.read_bytes(), two.read_bytes())
            with one.open("rb") as stream:
                self.assertEqual(sha(stream), first["tarSha256"])
                stream.seek(0)
                self.assertEqual(tar_manifest(stream), expected)
            with self.assertRaises(ValueError):
                seal_public_tar(root, one, expected)
            self.assertFalse(first["publicationEligible"])

    def test_no_tar_for_changed_or_contaminated_output(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / "dist"
            root.mkdir()
            (root / "index.html").write_text("public fixture")
            expected = inspect_public_tree(root)
            target = Path(d) / "artifact.tar"
            (root / "index.html").write_text("modified public content")
            with self.assertRaises(ValueError):
                seal_public_tar(root, target, expected)
            self.assertFalse(target.exists())
            (root / "index.html").write_text("data-valvia-stage")
            with self.assertRaises(ValueError):
                seal_public_tar(root, target, expected)
            self.assertFalse(target.exists())


if __name__ == "__main__":
    unittest.main()
