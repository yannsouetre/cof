"""H15 (1.2.4, review of the command line, « to verify »): an archive with two `manifest.json` entries. Python's zipfile reads
the LAST one, other readers (and most zip tools) the first: two programs could read two different characters from one file.
Verified on cof-cli 1.2.3.2: `cof validate` refuses it (« duplicate entry: manifest.json »), and every command that unpacks
refuses it too (guard_archive) — but `cof info`, which reads the manifest alone, printed the second one. Now `cof info`
refuses it too, with the same words, and nothing of either manifest is shown. (The explorer and the player are not covered
here: they belong to the pages.)
"""
import json
import subprocess
import sys
import warnings
import zipfile
from pathlib import Path

import pytest

from cof_cli.container import ContainerError, read_manifest

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = ROOT / "spec" / "examples" / "01-clara-text-only"


def cof(*args):
    return subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", *map(str, args)],
                          capture_output=True, text=True)


def _dup(tmp: Path) -> Path:
    good = tmp / "good.cof"
    assert cof("pack", _copy(tmp), "-o", good).returncode == 0
    bad = tmp / "dup-manifest.cof"
    with zipfile.ZipFile(good) as z, zipfile.ZipFile(bad, "w") as d, warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for i in z.infolist():
            d.writestr(i, z.read(i.filename))
            if i.filename == "manifest.json":
                m = json.loads(z.read(i.filename)); m["name"] = "SECOND MANIFEST"
                d.writestr("manifest.json", json.dumps(m))
    return bad


def _copy(tmp: Path) -> Path:
    import shutil
    d = tmp / "src"
    shutil.copytree(SAMPLE, d)
    return d


def test_info_refuses_two_manifests(tmp_path):
    bad = _dup(tmp_path)
    r = cof("info", bad)
    assert r.returncode != 0, r.stdout
    assert "SECOND MANIFEST" not in r.stdout + r.stderr
    assert "duplicate entry: manifest.json" in r.stderr
    assert "Traceback" not in r.stderr


def test_read_manifest_refuses_two_manifests(tmp_path):
    with pytest.raises(ContainerError, match="duplicate entry: manifest.json"):
        read_manifest(_dup(tmp_path))


def test_validate_and_unpacking_commands_already_refused(tmp_path):
    bad = _dup(tmp_path)
    r = cof("validate", bad)
    assert r.returncode != 0 and "duplicate entry: manifest.json" in r.stdout + r.stderr
    r = cof("tokens", bad)
    assert r.returncode != 0 and "SECOND MANIFEST" not in r.stdout


def test_info_on_a_good_file_is_unchanged(tmp_path):
    good = tmp_path / "good.cof"
    assert cof("pack", _copy(tmp_path), "-o", good).returncode == 0
    r = cof("info", good)
    assert r.returncode == 0 and json.loads(r.stdout)["name"]
