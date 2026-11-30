"""Review of 30 Nov. (relevés 1–2 follow-up): `cof pack` writes the archive in a temporary folder `.cof-pack-*` beside the
output, then moves it into place. A pack killed mid-way (kill -9, power cut) leaves that folder with a partial archive in it.
When the output lies inside the folder being packed (H4), the next pack put that leftover into the .cof. It is now left out,
and the « left out » line says so."""
import shutil
import zipfile
from pathlib import Path

import pytest

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX01 = ROOT / "spec" / "examples" / "01-clara-text-only"


@pytest.mark.parametrize("sub", ["", "out"])
def test_a_killed_packs_temporary_folder_is_never_packed(tmp_path, capsys, sub):
    d = tmp_path / "d"
    shutil.copytree(EX01, d)
    where = d / sub if sub else d
    where.mkdir(exist_ok=True)
    left = where / ".cof-pack-k1ll3d"
    left.mkdir()
    (left / "x.cof").write_bytes(b"PK\x03\x04 partial archive of a killed pack")
    assert main(["pack", str(d), "-o", str(where / "x.cof")]) == 0
    out = capsys.readouterr().out
    names = zipfile.ZipFile(where / "x.cof").namelist()
    assert not [n for n in names if ".cof-pack-" in n or n.endswith(".cof")], names
    assert "left out of the .cof: " in out and ".cof-pack-k1ll3d/ (1 file)" in out, out
    assert (left / "x.cof").is_file()                              # left where it is: nothing is deleted


def test_a_folder_of_the_character_with_another_name_is_still_packed(tmp_path):
    d = tmp_path / "d"
    shutil.copytree(EX01, d)
    (d / "notes").mkdir()
    (d / "notes" / "cof-pack-notes.txt").write_text("mine", "utf-8")
    assert main(["pack", str(d), "-o", str(tmp_path / "x.cof")]) == 0
    assert "notes/cof-pack-notes.txt" in zipfile.ZipFile(tmp_path / "x.cof").namelist()
