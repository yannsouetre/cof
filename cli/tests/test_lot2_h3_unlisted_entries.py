"""Lot 2 (1.2.3.2), H3 (hosts, 18 Nov.; second reader of IMPLEMENTING): SPEC § 2.6 says every entry of the container other than
`mimetype`, `manifest.json` and the sub-files named by the manifest MUST be an asset, with its hash; the validator did not say it. Now a
warning — never an error (« permissive, but it warns ») — naming at most five such files, in a folder and in a .cof. Not counted: the
self-description COF.md, a README at the root (the examples'), the reserved OS thumbnail, a JSON sub-file named by another sub-file (a
memory node's file), version-control debris (its own warning)."""
from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from cof_cli.cli import main
from cof_cli.validate import Report, validate_cof, validate_dir

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples"


def _warn(rep):
    return [w for w in rep.warnings if "neither an asset nor a sub-file" in w]


def test_every_example_is_clean():
    for d in sorted(p for p in EX.iterdir() if (p / "manifest.json").is_file()):
        rep = Report(); validate_dir(d, rep, recompute=False)
        assert not _warn(rep), (d.name, _warn(rep))


def test_a_stray_file_is_warned_then_listed(tmp_path, capsys):
    d = tmp_path / "clara"; shutil.copytree(EX / "01-clara-text-only", d)
    (d / "notes").mkdir(); (d / "notes" / "draft.txt").write_text("a note left behind", "utf-8")
    (d / "README.fr.md").write_text("Lisez-moi", "utf-8")
    rep = Report(); validate_dir(d, rep, recompute=False)
    w = _warn(rep)
    assert len(w) == 1 and w[0].startswith("1 file is neither an asset") and "notes/draft.txt" in w[0] and "README" not in w[0], rep.warnings
    assert rep.ok, rep.errors                                                      # a warning, never an error
    out = tmp_path / "clara.cof"
    assert main(["pack", str(d), "-o", str(out)]) == 0
    capsys.readouterr()
    assert any("notes/draft.txt" in x for x in _warn(validate_cof(out)))          # the .cof says it too
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    b = (d / "notes" / "draft.txt").read_bytes()
    m["assets"].append({"id": "note1", "path": "notes/draft.txt", "role": "document", "mediaType": "text/plain", "bytes": len(b),
                        "sha256": hashlib.sha256(b).hexdigest(), "license": "CC-BY-4.0", "digitalSourceType": "humanEdits"})
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", "utf-8")
    rep = Report(); validate_dir(d, rep, recompute=False)
    assert not _warn(rep), rep.warnings


def test_at_most_five_named(tmp_path):
    d = tmp_path / "clara"; shutil.copytree(EX / "01-clara-text-only", d)
    (d / "x").mkdir()
    for i in range(7):
        (d / "x" / f"f{i}.txt").write_text(str(i), "utf-8")
    rep = Report(); validate_dir(d, rep, recompute=False)
    w = _warn(rep)
    assert len(w) == 1 and w[0].startswith("7 files are neither") and "x/f4.txt" in w[0] and "x/f5.txt" not in w[0] and " …" in w[0], w
