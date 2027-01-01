"""Invented artifacts only. No downloads or production content."""
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
import zipfile

MODULE = Path(__file__).resolve().parents[1] / "code" / "inspect_pages_artifact.py"
SPEC = importlib.util.spec_from_file_location("inspect_pages_artifact", MODULE)
INSPECTOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(INSPECTOR)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def archive(root, entries, envelope_name="artifact.tar"):
    p = Path(root) / "isolated.zip"
    tar = io.BytesIO()
    with tarfile.open(fileobj=tar, mode="w") as t:
        for name, value, kind in entries:
            i = tarfile.TarInfo(name)
            i.type = kind
            i.size = len(value) if kind == tarfile.REGTYPE else 0
            if kind == tarfile.SYMTYPE:
                i.linkname = "/outside"
            t.addfile(i, io.BytesIO(value) if i.isfile() else None)
    with zipfile.ZipFile(p, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(envelope_name, tar.getvalue())
    return p


class FrozenArtifact(unittest.TestCase):
    def expected(self, text):
        files = [{"bytes": len(text), "path": "index.html", "sha256": digest(text)}]
        return digest(json.dumps(["valvia.tree.v1", files], separators=(",", ":"), sort_keys=True).encode())

    def test_exact_frozen_zip_and_manifest(self):
        with tempfile.TemporaryDirectory() as root:
            data = b"<h1>Invented fixture</h1>"
            p = archive(root, [("./", b"", tarfile.DIRTYPE), ("./index.html", data, tarfile.REGTYPE)])
            result = INSPECTOR.inspect(p, digest(p.read_bytes()), self.expected(data))
            self.assertEqual(result["files"], 1)
            self.assertFalse(result["publicationEligible"])
            with self.assertRaisesRegex(ValueError, "archive checksum"):
                INSPECTOR.inspect(p, "0" * 64, self.expected(data))
            with self.assertRaisesRegex(ValueError, "tree checksum"):
                INSPECTOR.inspect(p, digest(p.read_bytes()), "0" * 64)

    def test_private_paths_links_and_markers_are_rejected(self):
        for entries in (
            [("index.html", b"fixture", tarfile.REGTYPE), ("../escape", b"bad", tarfile.REGTYPE)],
            [("index.html", b"fixture", tarfile.REGTYPE), ("link", b"", tarfile.SYMTYPE)],
            [("index.html", b"fixture", tarfile.REGTYPE), ("INDEX.HTML", b"other", tarfile.REGTYPE)],
            [("index.html", b"data-valvia-stage", tarfile.REGTYPE)],
            [("index.html", b"fixture", tarfile.REGTYPE), ("stage-review/script.js", b"x", tarfile.REGTYPE)],
        ):
            with self.subTest(entries=entries), tempfile.TemporaryDirectory() as root:
                p = archive(root, entries)
                with self.assertRaises(ValueError):
                    INSPECTOR.inspect(p, digest(p.read_bytes()), "0" * 64)
        with tempfile.TemporaryDirectory() as root:
            p = archive(root, [("index.html", b"x", tarfile.REGTYPE)], "untrusted.tar")
            with self.assertRaisesRegex(ValueError, "envelope"):
                INSPECTOR.inspect(p, digest(p.read_bytes()), "0" * 64)


if __name__ == "__main__":
    unittest.main()
