"""Lot 2 (1.2.3.2), H10 (hand test X2): `cof extract` said nothing of the source file's licence mark. tags.ip is file-level, so the
extracted part carries it: one NOTE line names it (the works, or « not original »); nothing when the source is plainly original. An
« original » mark that names a work is written « not original », as `cof pack` and the builder do (decision 13 = B), with its line."""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
HARD = ROOT / "tests" / "fixtures" / "hardrules"


def _run(tmp, name, capsys):
    src = tmp / name; shutil.copytree(HARD / name, src)
    out = tmp / "out"
    capsys.readouterr()
    rc = main(["extract", str(src), "--preset", "default", "-o", str(out)])
    text = capsys.readouterr().out
    return rc, text, json.loads((out / "manifest.json").read_text("utf-8")) if (out / "manifest.json").is_file() else None


def test_franchise_named_and_declared_original(tmp_path, capsys):
    rc, text, m = _run(tmp_path, "f01-franchise-original-true", capsys)
    assert m is not None, text
    lic = [x for x in text.splitlines() if x.startswith("NOTE   licence mark of the source file:")]
    assert len(lic) == 1 and "Zorbland Chronicles — kept: tags.ip is file-level" in lic[0], text
    assert m["tags"]["ip"] == {"original": False, "franchise": "Zorbland Chronicles", "based_on": None}
    assert "NOTE   tags.ip: declared original, but a work is named (« Zorbland Chronicles ») — written « not original »" in text


def test_not_original_without_a_work(tmp_path, capsys):
    rc, text, m = _run(tmp_path, "f01b-control-original-false", capsys)
    assert m is not None, text
    assert "NOTE   licence mark of the source file: not original — kept" in text, text
    assert "declared original, but a work is named" not in text


def test_plain_original_says_nothing(tmp_path, capsys):
    rc, text, m = _run(tmp_path, "f04b-control-adult-30-allow-sexual", capsys)
    assert m is not None, text
    assert (m.get("tags") or {}).get("ip", {}).get("original") is not False
    assert "licence mark" not in text
