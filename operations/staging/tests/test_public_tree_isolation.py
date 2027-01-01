"""Public build/Pages equivalence and synthetic private marker refusals."""
import gzip
import importlib.util
import io
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest

CODE = Path(__file__).resolve().parents[1] / "code"
SPEC = importlib.util.spec_from_file_location("inspector", CODE / "inspect_pages_artifact.py")
m = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(m)


class PublicTreeIsolation(unittest.TestCase):
    def tree(self, root, entries):
        root.mkdir()
        (root / "index.html").write_bytes(b"<h1>Ordinary public content under review by clinicians</h1>")
        for name, content in entries:
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)

    def equivalent_tar(self, root, target):
        with tarfile.open(target, "w") as archive:
            archive.add(root, arcname=".")
        with target.open("rb") as source:
            return m.tar_manifest(source)

    def test_exact_directory_and_tar_match_and_change_refused(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / "dist"
            self.tree(root, [("pagefind/fragment.pf_fragment", gzip.compress(b"public fragment"))])
            initial = m.inspect_public_tree(root)
            self.assertEqual(initial, self.equivalent_tar(root, Path(d) / "frozen.tar"))
            self.assertFalse(initial["publicationEligible"])
            record = Path(d) / "public-tree.json"
            record.write_text(__import__("json").dumps(initial))
            command = [sys.executable, "-B", str(CODE / "inspect_public_tree.py"), str(root), "--match-record", str(record)]
            subprocess.run(command, check=True, capture_output=True, cwd=d, env={**os.environ, "RUNNER_TEMP": d})
            (root / "index.html").write_text("different public bytes")
            changed = subprocess.run(command, capture_output=True, cwd=d, env={**os.environ, "RUNNER_TEMP": d})
            self.assertNotEqual(changed.returncode, 0)
            self.assertIn(b"public tree changed", changed.stderr)

    def test_private_route_asset_note_and_compressed_index_rejected(self):
        cases = [
            ("_workspace/index.html", b"invented private workspace"),
            ("assets/example.js", b'fetch("/_review/page")'),
            ("data/review-binding.json", b'{"note":"synthetic"}'),
            ("pagefind/fragment.pf_fragment", gzip.compress(b"data-valvia-stage")),
            ("pagefind/index.pf_index", gzip.compress(b"x" * (m.CHUNK - 2) + b"/_workspace/test")),
            ("assets/example.js", b"x" * (m.CHUNK - 2) + b"/_workspace/test"),
            ("pagefind/fragment.pf_fragment", b"\x1f\x8binvalid"),
        ]
        for name, data in cases:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as d:
                root = Path(d) / "dist"
                self.tree(root, [(name, data)])
                with self.assertRaises(ValueError):
                    m.inspect_public_tree(root)
                with self.assertRaises(ValueError):
                    self.equivalent_tar(root, Path(d) / "frozen.tar")

    def test_workspace_markers_paths_and_structural_records(self):
        cases = [
            ("assets/example.js", b'fetch("/_workspace/access")'),
            ("assets/example.js", b'fetch("%252f%255fworkspace%252f")'),
            ("assets/example.js", rb'fetch("\u002F\x5fworkspace\u002f")'),
            ("assets/example.svg", b'href="&#47;&#95;workspace&#x2f;"'),
            ("assets/example.bin", 'href="/_workspace/"'.encode("utf-16le")),
            ("assets/example.js", b"x" * (m.CHUNK - 2) + b"VALVIA-REVIEW-WORKSPACE.v1"),
            ("assets/example.js", b'<button type="button">Under Review</button>'),
            ("assets/example.json", b'{"revision":1,"renderer":"text","archived":false,"question":"demo"}'),
            ("assets/example.json", b'{"revision":1,"renderer":"text"}' + b"x" * m.CHUNK + b'{"archived":false,"question":"demo"}'),
            ("assets/example.json", b'{"publicationEligible":false,"csrf":"fake","records":[],"routes":[]}'),
            ("assets/example.json", b'{"revision":1,"blocked":true,"history":[{"action":"changes","context":"text"}]}'),
            ("assets/example.json", b'{"drafts":{},"events":[],"workspace":"original"}'),
            ("assets/example.mjs", b"valvia.offline-feedback.v1"),
            ("assets/example.bin", b"SQLite format 3\x00"),
            ("assets/example.bin", bytes.fromhex("504b0304")),
            ("assets/example.js.br", b"uninspected compressed data"),
            ("assets/example.js.gz", b"invalid declared compression"),
            ("assets/example.js.gz", gzip.compress(gzip.compress(b"nested payload"))),
            ("assets/%5fworkspace/site.css", b"ordinary file"),
            ("assets/workspace-art.json", b"ordinary file"),
            ("assets/prototypes.sqlite-wal", b"ordinary file"),
            ("assets/Valvia_Under_Review_v1_1.html", b"ordinary file"),
            ("nested/.backup/saved", b"ordinary file"),
            ("assets/backup.tgz", b"ordinary file"),
            ("pagefind/fragment.pf_fragment", gzip.compress(b"data-valvia-workspace")),
        ]
        for name, data in cases:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as d:
                root = Path(d) / "dist"
                self.tree(root, [(name, data)])
                with self.assertRaises(ValueError):
                    m.inspect_public_tree(root)
                with self.assertRaises(ValueError):
                    self.equivalent_tar(root, Path(d) / "frozen.tar")

    def test_independent_public_change_is_not_permission_to_include_other_work(self):
        # Clean expected A output is authored separately from the mixed candidate.
        # Legitimate disabled TEE placeholder and ordinary text stay public.
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / "dist"
            self.tree(root, [("nav.json", b'{"tee":"under development","enabled":false}'),
                             ("search.json", b'["reference"]')])
            (root / "index.html").write_bytes(b"Invented wording correction; TEE under development")
            expected = m.inspect_public_tree(root)
            self.assertEqual(expected, self.equivalent_tar(root, Path(d) / "clean.tar"))
            for name, content in (
                ("nav.json", b'{"tee":"/tee/new-method/","enabled":true}'),
                ("search.json", b'["reference","new method"]'),
                ("tee/new-method/index.html", b"ordinary new technique"),
                ("assets/new-method.txt", b"ordinary new asset"),
            ):
                target = root / name
                previous = target.read_bytes() if target.exists() else None
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(content)
                # The private-marker guard is not a feature selector.
                self.assertNotEqual(m.inspect_public_tree(root), expected)
                self.assertNotEqual(self.equivalent_tar(root, Path(d) / "mixed.tar"), expected)
                if previous is None:
                    target.unlink()
                else:
                    target.write_bytes(previous)
            self.assertEqual(m.inspect_public_tree(root), expected)

    def test_reject_links_and_case_aliases(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d) / "dist"
            self.tree(root, [])
            alias = root / "INDEX.HTML"
            if not alias.exists():  # case-sensitive filesystems can hold both
                alias.write_bytes(b"alias")
                with self.assertRaises(ValueError):
                    m.inspect_public_tree(root)
                alias.unlink()
            os.link(root / "index.html", root / "copy.html")
            with self.assertRaises(ValueError):
                m.inspect_public_tree(root)
            (root / "copy.html").unlink()
            if hasattr(os, "symlink") and os.name != "nt":
                (root / "outside").symlink_to(Path(d))
                with self.assertRaises(ValueError):
                    m.inspect_public_tree(root)


if __name__ == "__main__":
    unittest.main()
