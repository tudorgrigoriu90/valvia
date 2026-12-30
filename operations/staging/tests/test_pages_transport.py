"""Transport rehearsal uses invented static data, no production service."""
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "code"))
from rehearse_pages_transport import rehearse


def digest(value):
    return hashlib.sha256(value).hexdigest()


def fixture(value, mtime=0):
    tar = io.BytesIO()
    with tarfile.open(fileobj=tar, mode="w") as archive:
        info = tarfile.TarInfo("./index.html")
        info.mtime = mtime
        info.size = len(value)
        archive.addfile(info, io.BytesIO(value))
    entries = [{"path": "index.html", "bytes": len(value), "sha256": digest(value)}]
    tree = digest(json.dumps(["valvia.tree.v1", entries], sort_keys=True, separators=(",", ":")).encode())
    return tar.getvalue(), tree


def wrap(path, data, compression=zipfile.ZIP_STORED, name="artifact.tar"):
    with zipfile.ZipFile(path, "w", compression=compression) as envelope:
        envelope.writestr(name, data)
    return digest(path.read_bytes())


class Transport(unittest.TestCase):
    def test_equal_tar_different_zip_envelopes(self):
        with tempfile.TemporaryDirectory() as root:
            source, transfer = Path(root) / "source.zip", Path(root) / "transfer.zip"
            tar, tree = fixture(b"invented fixture")
            a = wrap(source, tar)
            b = wrap(transfer, tar, zipfile.ZIP_DEFLATED)
            self.assertNotEqual(a, b)
            result = rehearse(source, transfer, a, b, tree, digest(tar))
            self.assertTrue(result["simulation"])
            self.assertFalse(result["publicationEligible"])
            self.assertEqual(result["source"]["tarSha256"], result["transfer"]["tarSha256"])

    def test_same_files_different_tar_metadata_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            source, transfer = Path(root) / "source.zip", Path(root) / "transfer.zip"
            tar, tree = fixture(b"invented fixture")
            changed, same_tree = fixture(b"invented fixture", mtime=1)
            self.assertEqual(tree, same_tree)
            a, b = wrap(source, tar), wrap(transfer, changed)
            tar_hash = digest(tar)
            with self.assertRaisesRegex(ValueError, "exact frozen tar"):
                rehearse(source, transfer, a, b, tree, tar_hash)

    def test_wrong_archive_or_tar_identity_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            source, transfer = Path(root) / "source.zip", Path(root) / "transfer.zip"
            tar, tree = fixture(b"invented fixture")
            a, b = wrap(source, tar), wrap(transfer, tar)
            tar_hash = digest(tar)
            with self.assertRaisesRegex(ValueError, "archive checksum"):
                rehearse(source, transfer, a, "0" * 64, tree, tar_hash)
            with self.assertRaisesRegex(ValueError, "exact frozen tar"):
                rehearse(source, transfer, a, b, tree, "0" * 64)

    def test_private_artifact_and_extra_envelope_rejected(self):
        with tempfile.TemporaryDirectory() as root:
            source, transfer = Path(root) / "source.zip", Path(root) / "transfer.zip"
            tar, tree = fixture(b"data-valvia-stage")
            a, b = wrap(source, tar), wrap(transfer, tar)
            tar_hash = digest(tar)
            with self.assertRaisesRegex(ValueError, "private staging marker"):
                rehearse(source, transfer, a, b, tree, tar_hash)
            clean, tree = fixture(b"invented fixture")
            a, b = wrap(source, clean), wrap(transfer, clean, name="unexpected.tar")
            clean_hash = digest(clean)
            with self.assertRaisesRegex(ValueError, "unexpected artifact envelope"):
                rehearse(source, transfer, a, b, tree, clean_hash)


if __name__ == "__main__":
    unittest.main()
