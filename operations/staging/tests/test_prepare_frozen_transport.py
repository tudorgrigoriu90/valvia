"""Exact archive-to-tar handoff using only a synthetic public build."""
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

CODE = Path(__file__).resolve().parents[1] / "code"
sys.path.insert(0, str(CODE))
from inspect_pages_artifact import inspect_public_tree, sha
from seal_pages_tar import seal_public_tar
from prepare_frozen_transport import prepare


class TransportPreparation(unittest.TestCase):
    def test_exact_tar_only_and_wrong_digest_no_output(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / "dist"
            root.mkdir()
            (root / "index.html").write_text("public synthetic fixture")
            expected = inspect_public_tree(root)
            tar = Path(d) / "source.tar"
            sealed = seal_public_tar(root, tar, expected)
            archive = Path(d) / "source.zip"
            with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
                z.write(tar, "artifact.tar")
            with archive.open("rb") as stream:
                digest = sha(stream)
            output = Path(d) / "artifact.tar"
            with self.assertRaises(ValueError):
                prepare(archive, output, digest, expected["digest"], "0" * 64)
            self.assertFalse(output.exists())
            result = prepare(archive, output, digest, expected["digest"], sealed["tarSha256"])
            self.assertEqual(tar.read_bytes(), output.read_bytes())
            self.assertFalse(result["publicationEligible"])
            self.assertTrue(result["transportPrepared"])
            with self.assertRaises(ValueError):
                prepare(archive, output, digest, expected["digest"], sealed["tarSha256"])


if __name__ == "__main__":
    unittest.main()
