"""Lot 2 (1.2.3.2), H6 (CLI review F10): a `cof pack` that is refused (a folder not conformant, a hard rule, a path the container
refuses) used to have rewritten the folder's manifest.json already (the hashes « repaired » before the checks). The folder's manifest is
now left byte for byte as it was; a pack that goes through still writes the refreshed manifest (unchanged behaviour)."""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples" / "04-martien"


def _folder(tmp: Path) -> Path:
    d = tmp / "martien"
    shutil.copytree(EX, d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    a = next(x for x in m["assets"] if x.get("path") and (d / x["path"]).is_file())
    (d / a["path"]).write_bytes((d / a["path"]).read_bytes() + b"\0")           # a stale sha256 / bytes: what pack « repairs »
    return d


def test_refused_pack_leaves_the_manifest_untouched(tmp_path, capsys):
    d = _folder(tmp_path)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m["size_class"] = "enormous"                                                 # a schema error: the pack is refused
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", "utf-8")
    before = (d / "manifest.json").read_bytes()
    assert main(["pack", str(d), "-o", str(tmp_path / "x.cof")]) == 1
    assert "not conformant" in capsys.readouterr().err
    assert (d / "manifest.json").read_bytes() == before
    assert not (tmp_path / "x.cof").exists()


def test_container_refusal_leaves_the_manifest_untouched(tmp_path, capsys):
    d = _folder(tmp_path)
    (d / "é bad.txt").write_text("x", "utf-8")                                    # a name the container refuses, found while writing the zip
    before = (d / "manifest.json").read_bytes()
    assert main(["pack", str(d), "-o", str(tmp_path / "y.cof")]) == 1
    assert "non-conformant path" in capsys.readouterr().err
    assert (d / "manifest.json").read_bytes() == before


def test_accepted_pack_still_refreshes_the_hashes(tmp_path, capsys):
    d = _folder(tmp_path)
    before = (d / "manifest.json").read_bytes()
    assert main(["pack", str(d), "-o", str(tmp_path / "ok.cof")]) == 0
    capsys.readouterr()
    after = (d / "manifest.json").read_bytes()
    assert after != before
    m = json.loads(after)
    for a in m["assets"]:
        if a.get("path") and (d / a["path"]).is_file():
            assert a["bytes"] == (d / a["path"]).stat().st_size
