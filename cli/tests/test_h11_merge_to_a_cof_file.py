"""H11 (1.2.4): `cof merge a b -o duo.cof` writes a FOLDER named `duo.cof`. That is the documented behaviour (README: « `-o`
always names a folder, even one named `x.cof` (`cof pack` afterwards) »; release notes of 1.2.3) and several tests rely on it,
but nothing said so when the command ran, and every other tool reads a name ending in `.cof` as an archive. Now the merge says
it in one `note:` line, with the command that makes the archive; the behaviour itself is unchanged (a choice for
Development: an archive for `-o ….cof` would change the README line and the merge tests that write `duo.cof` folders).
"""
import json
import shutil
from pathlib import Path

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples"
LINE = "is a folder, not an archive"


def _two(tmp: Path):
    a, b = tmp / "a", tmp / "b"
    shutil.copytree(EX / "01-clara-text-only", a)
    shutil.copytree(EX / "04-martien", b)
    return a, b


def test_out_ending_in_cof_is_a_folder_and_it_is_said(tmp_path, capsys):
    a, b = _two(tmp_path)
    out = tmp_path / "duo.cof"
    assert main(["merge", str(a), str(b), "-o", str(out)]) == 0
    said = capsys.readouterr().out
    assert out.is_dir() and (out / "manifest.json").is_file()
    line = [x for x in said.splitlines() if LINE in x]
    assert len(line) == 1, said
    assert line[0].startswith("note: duo.cof is a folder") and f"cof pack {out} -o" in line[0]   # the path as given to -o


def test_upper_case_suffix_is_said_too(tmp_path, capsys):
    a, b = _two(tmp_path)
    assert main(["merge", str(a), str(b), "-o", str(tmp_path / "DUO.COF")]) == 0
    assert LINE in capsys.readouterr().out


def test_json_output_carries_the_note(tmp_path, capsys):
    a, b = _two(tmp_path)
    main(["merge", str(a), str(b), "-o", str(tmp_path / "duo.cof"), "--json"])
    out = capsys.readouterr().out
    data = json.loads(out[out.index("{"):])
    assert any(LINE in n for n in data["info"]["merge_notes"]), data["info"]["merge_notes"]


def test_out_without_the_suffix_says_nothing(tmp_path, capsys):
    a, b = _two(tmp_path)
    assert main(["merge", str(a), str(b), "-o", str(tmp_path / "duo")]) == 0
    assert LINE not in capsys.readouterr().out
