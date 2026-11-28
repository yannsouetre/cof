"""Lot 2 (1.2.3.2, item 3a): a psyche node of an unknown kind keeps its `about` — it protects files written by a later minor
version (RFC 0004 § 8, D-H1). `cof validate` raised « the `about` field is for a stance only » on every kind other than `stance`,
even an unknown one: for an unknown kind it no longer does (the warning about the kind stays); for a known kind it is unchanged.
"""
import json
import shutil
from pathlib import Path

from cof_cli.validate import Report, validate_dir

ROOT = Path(__file__).resolve().parents[2]


def _clara(tmp, kind, cof):
    d = tmp / "c"; shutil.copytree(ROOT / "spec/examples/10-clara-mercier", d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    P = m["elements"]["psyche"]["variants"]
    vid = next(v for v, x in P.items() if x.get("kind") != "stance")
    P[vid]["kind"] = kind; m["cof"] = cof
    p = d / P[vid]["node"]; n = json.loads(p.read_text("utf-8")); n["about"] = {"user": True}; p.write_text(json.dumps(n, ensure_ascii=False), "utf-8")
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", "utf-8")
    rep = Report(); validate_dir(d, rep, recompute=False)
    return rep


def test_unknown_kind_from_a_later_minor_keeps_about(tmp_path):
    rep = _clara(tmp_path, "mood", "1.3")
    assert not any("is for a stance only" in e for e in rep.errors), rep.errors
    assert any("kind 'mood' comes from a later 1.x version" in w for w in rep.warnings), rep.warnings
    assert rep.ok, rep.errors


def test_unknown_kind_in_a_1_2_file_still_an_unknown_kind_but_no_about_error(tmp_path):
    rep = _clara(tmp_path, "mood", "1.2")
    assert any("unknown kind 'mood'" in e for e in rep.errors), rep.errors
    assert not any("is for a stance only" in e for e in rep.errors), rep.errors


def test_known_kind_unchanged(tmp_path):
    rep = _clara(tmp_path, "value", "1.3")
    assert any("the `about` field is for a stance only (this node is a value)" in e for e in rep.errors), rep.errors
