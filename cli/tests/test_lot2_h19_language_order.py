"""Lot 2 (1.2.3.2), H19 (Prototypes, 19 Nov.): `cof pack` sorted `languages` alphabetically, and the first one is the file's default
language for the readers (`languages[0]`): a Clara in six languages came out « German ». The declared order is now kept, a language found
in a personality variant or a voice sample is added after it, and with nothing declared the default preset's language comes first."""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from cof_cli.cli import main
from cof_cli.memories import preset_language
from cof_cli.model import default_preset_id

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples"


def _m(d): return json.loads((d / "manifest.json").read_text("utf-8"))


def _w(d, m): (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", "utf-8")


def _pack(tmp, d, capsys):
    assert main(["pack", str(d), "-o", str(tmp / (d.name + ".cof"))]) == 0, capsys.readouterr()
    capsys.readouterr()
    return _m(d)


def test_declared_order_is_kept(tmp_path, capsys):
    d = tmp_path / "clara"; shutil.copytree(EX / "01-clara-text-only", d)
    m = _m(d); m["languages"] = ["fr", "en", "de", "es", "ja", "zh"]; _w(d, m)
    assert _pack(tmp_path, d, capsys)["languages"] == ["fr", "en", "de", "es", "ja", "zh"]


def test_a_found_language_is_added_after_the_declared_ones(tmp_path, capsys):
    d = tmp_path / "duo"; shutil.copytree(EX / "11-duo-clara-martien", d)
    m = _m(d); m["languages"] = ["fr"]; _w(d, m)
    assert _pack(tmp_path, d, capsys)["languages"] == ["fr", "en"]


def test_nothing_declared_the_default_preset_language_first(tmp_path, capsys):
    d = tmp_path / "duo"; shutil.copytree(EX / "11-duo-clara-martien", d)
    m = _m(d); m.pop("languages", None); m["default_preset"] = "fr"
    m["identities"]["clara-mercier"]["default_preset"] = "fr"; _w(d, m)                # a French default: sorting would have put « en » first
    assert preset_language(m, default_preset_id(m)) == "fr"
    assert _pack(tmp_path, d, capsys)["languages"] == ["fr", "en"]
