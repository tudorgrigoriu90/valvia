"""CLI arguments cannot select arbitrary files or filesystem destinations."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

CODE = Path(__file__).resolve().parents[1] / "code"
sys.path.insert(0, str(CODE))
from inspect_pages_artifact import inspect_public_tree, sha


class FixedPublicCLI(unittest.TestCase):
    def test_fixed_paths_and_refusal(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d).resolve()
            dist = root / "dist"
            dist.mkdir()
            (dist / "index.html").write_text("synthetic public fixture")
            secret = root / "private.json"
            secret.write_text("synthetic private data")
            record = root / "public-tree.json"
            expected = inspect_public_tree(dist)
            record.write_text(json.dumps(expected))
            fixture = root / "fixture-tree.json"
            fixture.write_text(json.dumps(expected))
            env = {**os.environ, "RUNNER_TEMP": str(root)}

            def run(tool, *args, ok):
                result = subprocess.run([sys.executable, "-B", str(CODE / tool), *map(str, args)],
                                        cwd=root, env=env, capture_output=True, text=True)
                self.assertEqual(result.returncode == 0, ok, result.stderr)
                return result

            run("inspect_public_tree.py", "dist", "--match-record", record, ok=True)
            run("inspect_public_tree.py", "dist", "--match-record", fixture, ok=True)
            run("inspect_public_tree.py", root, ok=False)
            run("inspect_public_tree.py", "dist", "--match-record", secret, ok=False)
            (root / "valvia-sealed").mkdir()
            sealed = root / "valvia-sealed/artifact.tar"
            wrong = root / "wrong.tar"
            run("seal_pages_tar.py", "dist", wrong, "--match-record", record, ok=False)
            self.assertFalse(wrong.exists())
            run("seal_pages_tar.py", "dist", sealed, "--match-record", fixture, ok=False)
            self.assertFalse(sealed.exists())
            result = run("seal_pages_tar.py", "dist", sealed, "--match-record", record, ok=True)
            tar_digest = json.loads(result.stdout)["tarSha256"]
            source = root / "valvia-transport-source.zip"
            with zipfile.ZipFile(source, "w") as archive:
                archive.write(sealed, "artifact.tar")
            with source.open("rb") as stream:
                archive_digest = sha(stream)
            (root / "valvia-publisher").mkdir()
            target = root / "valvia-publisher/artifact.tar"
            args = ["--archive-sha256", archive_digest, "--tree-sha256", expected["digest"], "--tar-sha256", tar_digest]
            run("prepare_frozen_transport.py", secret, target, *args, ok=False)
            run("prepare_frozen_transport.py", source, wrong, *args, ok=False)
            self.assertFalse(wrong.exists())
            self.assertFalse(target.exists())
            run("prepare_frozen_transport.py", source, target, *args, ok=True)
            self.assertEqual(target.read_bytes(), sealed.read_bytes())
            if os.name != "nt":
                record.unlink()
                record.symlink_to(secret)
                run("inspect_public_tree.py", "dist", "--match-record", record, ok=False)
                record.unlink()
                record.write_text(json.dumps(expected))
                sealed.unlink()
                sealed.parent.rmdir()
                sealed.parent.symlink_to(root / "valvia-publisher", target_is_directory=True)
                run("seal_pages_tar.py", "dist", sealed, "--match-record", record, ok=False)
            self.assertEqual(secret.read_text(), "synthetic private data")
