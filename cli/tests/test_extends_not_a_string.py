"""A preset whose `extends` is not a string (lot of 13 Dec., review of Prototypes' packet 6a).

The schema says `extends` is a string; a file that writes a list (`["default"]`) or an object is invalid. cof-cli followed such a
value through `preset_owner`, `resolve_preset_slots` and the other chains of model.py, where `q in presets` raised
« TypeError: unhashable type » — `cof validate` then said the hard rules « could not be checked », `cof info` named a TypeError,
`cof export` refused for « 1 hard-rule violation ». The chains now follow `extends` only when it is a string naming a preset of
the file (as tools/shared/cofselect.js does since K13): the three commands report the schema error, cleanly, and never a
traceback. Adult, invented characters only (example 11, copied)."""
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
EX11 = ROOT / "spec" / "examples" / "11-duo-clara-martien"


def _cof(*args, cwd):
    return subprocess.run([sys.executable, "-m", "cof_cli.cli", *map(str, args)], capture_output=True, text=True, cwd=ROOT / "cli")


def _broken(tmp_path: Path, value) -> Path:
    work = tmp_path / "duo"
    shutil.copytree(EX11, work)
    ok = tmp_path / "duo.cof"
    r = _cof("pack", work, "-o", ok, cwd=tmp_path)
    assert r.returncode == 0, r.stdout + r.stderr
    bad = tmp_path / "duo-bad.cof"
    with zipfile.ZipFile(ok) as zi, zipfile.ZipFile(bad, "w") as zo:
        for info in zi.infolist():
            data = zi.read(info.filename)
            if info.filename == "manifest.json":
                m = json.loads(data)
                assert m["presets"]["fr"]["extends"] == "default"
                m["presets"]["fr"]["extends"] = value
                data = json.dumps(m, ensure_ascii=False, indent=2).encode("utf-8")
            zo.writestr(info, data)
    return bad


def _clean(r):
    out = r.stdout + r.stderr
    assert "Traceback" not in out and "TypeError" not in out and "unhashable" not in out, out
    return out


@pytest.mark.parametrize("value", [["default"], {"id": "default"}])
def test_validate_reports_the_schema_error_only(tmp_path, value):
    bad = _broken(tmp_path, value)
    out = _clean(_cof("validate", bad, cwd=tmp_path))
    assert "presets/fr/extends" in out and "is not of type 'string'" in out, out
    assert "could not be checked" not in out, out
    assert "NOT CONFORMANT" in out, out


@pytest.mark.parametrize("value", [["default"], {"id": "default"}])
def test_info_and_export_never_show_a_traceback(tmp_path, value):
    bad = _broken(tmp_path, value)
    _clean(_cof("info", bad, cwd=tmp_path))
    for fmt in ("card", "soul", "png", "charx"):
        out = _clean(_cof("export", bad, "--format", fmt, "-o", tmp_path / ("out-" + fmt), cwd=tmp_path))
        assert "could not be checked" not in out and "hard-rule violation" not in out, fmt + ": " + out


def test_the_chains_ignore_a_value_that_is_not_a_preset_id():
    from cof_cli.model import extends_cycle, preset_age_override, preset_owner, preset_primary_image, resolve_preset_alternatives, resolve_preset_slots
    m = json.loads((EX11 / "manifest.json").read_text("utf-8"))
    for value in (["default"], {"id": "default"}, 1, None):
        m["presets"]["fr"]["extends"] = value
        assert resolve_preset_slots(m, "fr") == dict((m["presets"]["fr"].get("slots") or {}))
        assert resolve_preset_alternatives(m, "fr") == dict((m["presets"]["fr"].get("alternatives") or {}))
        assert preset_owner(m, "fr") == (m["presets"]["fr"].get("identity") or m.get("default_identity"))
        assert preset_age_override(m, "fr") == m["presets"]["fr"].get("age_override")
        assert extends_cycle(m, "fr") is False
        preset_primary_image(m, "fr")
