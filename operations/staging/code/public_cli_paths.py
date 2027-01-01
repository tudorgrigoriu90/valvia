"""Bind publication tooling to fixed, trusted workspace and runner locations.

CLI path arguments are assertions only, never filesystem destinations. The
runner (or a trusted local operator) sets RUNNER_TEMP before invoking tools.
"""
import os
from pathlib import Path
import stat
from inspect_pages_artifact import require


def runner_temp():
    value = os.environ.get("RUNNER_TEMP")
    require(value, "trusted RUNNER_TEMP is required")
    path = Path(value)
    require(path.is_absolute() and path.resolve(strict=True) == path,
            "runner temp must be an absolute real directory")
    require(stat.S_ISDIR(path.lstat().st_mode), "invalid runner temp directory")
    return path


def public_root(assertion):
    root = Path.cwd() / "dist"
    require(assertion in ("dist", str(root)), "only the fixed dist directory is allowed")
    return root


def tree_record(assertion, *, fixture=False):
    root = runner_temp()
    public = root / "public-tree.json"
    synthetic = root / "fixture-tree.json"
    if fixture and assertion == str(synthetic):
        path = synthetic
    else:
        require(assertion == str(public), "only a fixed tree record is allowed")
        path = public
    status = path.lstat()
    require(stat.S_ISREG(status.st_mode) and status.st_nlink == 1 and 0 < status.st_size < 4096,
            "unsafe tree record")
    return path


def fixed_tar(assertion, *, publisher=False):
    root = runner_temp()
    directory = root / ("valvia-publisher" if publisher else "valvia-sealed")
    require(directory.resolve(strict=True) == directory and stat.S_ISDIR(directory.lstat().st_mode),
            "unsafe fixed tar directory")
    target = directory / "artifact.tar"
    require(assertion == str(target), "only the fixed tar destination is allowed")
    return target


def transport_archive(assertion):
    path = runner_temp() / "valvia-transport-source.zip"
    require(assertion == str(path), "only the fixed transport source is allowed")
    return path
