"""H4 (1.2.4, review of the command line, F8): `cof pack D -o D/x.cof` — the output file inside the folder being packed. The
walk of the folder met the archive being written and copied it into itself: with cof-cli 1.2.3.2 the archive grew without end
(6 GB in two minutes on example 03) until the disk was full. Now the output file is never packed into itself, and the pack
says so in one line; an older .cof left in the folder under another name is still packed like any other file (not our call).

The test runs the command in a child process with a file-size limit (50 MB) and a time limit, so that the old behaviour fails
the test instead of filling the disk.
"""
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
CLI = ROOT / "cli"
EXAMPLE = ROOT / "spec" / "examples" / "01-clara-text-only"

pytestmark = pytest.mark.skipif(os.name != "posix", reason="uses a file-size limit (POSIX)")


def _limited():
    import resource
    resource.setrlimit(resource.RLIMIT_FSIZE, (50 * 1024 * 1024, 50 * 1024 * 1024))


def _pack(args, cwd):
    env = dict(os.environ, PYTHONPATH=str(CLI))
    return subprocess.run([sys.executable, "-m", "cof_cli.cli", "pack", *args], cwd=cwd, env=env, capture_output=True,
                          text=True, timeout=120, preexec_fn=_limited)


def test_output_inside_the_folder_is_not_packed_into_itself(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EXAMPLE, d)
    out = d / "x.cof"
    r = _pack([str(d), "-o", str(out)], tmp_path)
    assert r.returncode == 0, r.stdout + r.stderr
    assert out.stat().st_size < 5 * 1024 * 1024
    names = zipfile.ZipFile(out).namelist()
    assert "x.cof" not in names, names
    assert "the output file is inside the folder" in r.stdout
    # packing again (the old x.cof is now in the folder, and is the output again): same answer, still not nested
    r2 = _pack([str(d), "-o", str(out)], tmp_path)
    assert r2.returncode == 0, r2.stdout + r2.stderr
    assert "x.cof" not in zipfile.ZipFile(out).namelist()
    from cof_cli.validate import validate_cof
    assert validate_cof(out).ok


def test_output_given_relative_to_another_working_directory(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EXAMPLE, d)
    r = _pack(["clara", "-o", "./clara/./x.cof"], tmp_path)             # the same file, spelled differently
    assert r.returncode == 0, r.stdout + r.stderr
    assert "x.cof" not in zipfile.ZipFile(d / "x.cof").namelist()


def test_default_output_beside_the_folder_says_nothing(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EXAMPLE, d)
    r = _pack([str(d)], tmp_path)
    assert r.returncode == 0, r.stdout + r.stderr
    assert (tmp_path / "clara.cof").is_file()
    assert "the output file is inside the folder" not in r.stdout
