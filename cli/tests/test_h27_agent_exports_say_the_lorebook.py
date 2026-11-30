"""H27 (1.2.4, reported by a first user on the SillyTavern Discord, 21 Nov.): the exports for agents — `cof export --format soul`,
`agent` and `hermes` — left the preset's lorebook (the card's `character_book`, or the variant's lorebook file) out without a
word. Now each of them says it in one line, with the number of entries and the format that carries it (`charx`). The files
written are unchanged: carrying the lorebook into SOUL.md would also change the builder's SOUL.md export (its twin,
tools/shared/cofsoul.js), which is Development's call.
"""
import json
import shutil
from pathlib import Path

import pytest

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "spec" / "examples" / "01-clara-text-only"
LINE = "lorebook"


def _with_book(tmp: Path, entries: int = 3) -> Path:
    d = tmp / "clara"
    shutil.copytree(EXAMPLE, d)
    p = d / "elements" / "personality" / "p1" / "card.json"
    card = json.loads(p.read_text("utf-8"))
    data = card["data"] if isinstance(card.get("data"), dict) else card
    data["character_book"] = {"name": "Lyon", "entries": [
        {"keys": [f"k{i}"], "content": f"Fact number {i} about the city.", "enabled": True, "insertion_order": i} for i in range(entries)]}
    p.write_text(json.dumps(card, ensure_ascii=False, indent=2), "utf-8")
    return d


@pytest.mark.parametrize("fmt", ["soul", "agent", "hermes"])
def test_agent_formats_say_the_lorebook_is_not_carried(tmp_path, capsys, fmt):
    d = _with_book(tmp_path)
    assert main(["export", str(d), "--format", fmt, "-o", str(tmp_path / f"out-{fmt}")]) == 0
    said = capsys.readouterr().out
    line = [x for x in said.splitlines() if LINE in x and "not carried by this format" in x]
    assert len(line) == 1, said
    assert "3 entries" in line[0] and "--format charx" in line[0]


def test_nothing_said_without_a_lorebook(tmp_path, capsys):
    d = tmp_path / "clara"
    shutil.copytree(EXAMPLE, d)
    assert main(["export", str(d), "--format", "soul", "-o", str(tmp_path / "out")]) == 0
    assert not [x for x in capsys.readouterr().out.splitlines() if LINE in x and "not carried by this format" in x]


def test_one_entry_in_the_singular(tmp_path, capsys):
    d = _with_book(tmp_path, entries=1)
    assert main(["export", str(d), "--format", "soul", "-o", str(tmp_path / "out")]) == 0
    assert "1 entry)" in capsys.readouterr().out


def test_charx_still_carries_it_and_says_nothing(tmp_path, capsys):
    import zipfile
    d = _with_book(tmp_path)
    out = tmp_path / "c.charx"
    assert main(["export", str(d), "--format", "charx", "-o", str(out)]) == 0
    assert not [x for x in capsys.readouterr().out.splitlines() if LINE in x and "not carried by this format" in x]
    book = json.loads(zipfile.ZipFile(out).read("card.json"))["data"]["character_book"]
    assert any("Fact number 0" in e.get("content", "") for e in book["entries"])
