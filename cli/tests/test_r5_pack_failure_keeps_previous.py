"""Relevés of 30 Nov. (Prototypes, § 5 of the first report), packet 2:
1. a pack refused by a system error (here: the file-size limit, as a full disk) redated the folder's manifest anyway — only a
   ContainerError restored it;
2. the previous .cof was truncated when the write failed: the archive is now written beside it under a temporary name and
   moved into place at the end.
The pack runs in a child process with a file-size limit (POSIX)."""
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
CLI = ROOT / "cli"
EXAMPLE = ROOT / "spec" / "examples" / "01-clara-text-only"

pytestmark = pytest.mark.skipif(os.name != "posix", reason="uses a file-size limit (POSIX)")


def _limit_1mb():
    import resource
    resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))


def _pack(args, cwd, limited):
    env = dict(os.environ, PYTHONPATH=str(CLI))
    return subprocess.run([sys.executable, "-m", "cof_cli.cli", "pack", *args], cwd=cwd, env=env, capture_output=True, text=True,
                          timeout=120, preexec_fn=_limit_1mb if limited else None)


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def test_a_failed_write_keeps_the_previous_archive_and_the_manifest(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EXAMPLE, d)
    (d / "Documents").mkdir()
    import random                                                     # incompressible, and the same at every run: a `.bin` starting with
    noise = random.Random(30).randbytes(3 * 1024 * 1024)              # 0x80 reads as a pickle and validation refuses it (1 run in 256 with
    (d / "Documents" / "notes.dat").write_bytes(b"N" + noise[1:])      # os.urandom — the reason the review could not reproduce it)
    out = tmp_path / "clara.cof"
    r = _pack([str(d), "-o", str(out)], tmp_path, limited=False)
    assert r.returncode == 0, r.stdout + r.stderr
    before_cof = sha(out)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m["name"] = m.get("name", "Clara") + " (edited)"                 # a real change: the pack would redate the manifest
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", "utf-8")
    before_manifest = sha(d / "manifest.json")
    r = _pack([str(d), "-o", str(out)], tmp_path, limited=True)
    out_ = r.stdout + r.stderr
    assert r.returncode == 1 and "Traceback" not in out_ and "nothing packed" in out_, out_
    assert sha(out) == before_cof                                       # the previous archive is whole
    assert sha(d / "manifest.json") == before_manifest                 # the folder's manifest is not redated
    assert not [p for p in tmp_path.iterdir() if p.name.startswith(".cof-pack-")]   # no temporary folder left
    r = _pack([str(d), "-o", str(out)], tmp_path, limited=False)       # and the next pack works
    assert r.returncode == 0 and sha(out) != before_cof, r.stdout + r.stderr


def test_the_temporary_archive_is_never_packed_into_itself(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EXAMPLE, d)
    out = d / "x.cof"                                                   # output inside the folder: its temporary folder too
    r = _pack([str(d), "-o", str(out)], tmp_path, limited=False)
    assert r.returncode == 0, r.stdout + r.stderr
    import zipfile
    names = zipfile.ZipFile(out).namelist()
    assert not [n for n in names if ".cof-pack-" in n or n == "x.cof"], names
