"""H2 (F7 of the CLI review): an output that already exists is refused before anything is written — a file is never
replaced, a folder never receives new files beside old ones — unless `--overwrite` asks for it (then the 1.2.3 behaviour).
`cof pack` (re-packing a folder into its .cof is its everyday use) and the commands that edit a file in place are not
concerned. An empty folder is accepted: nothing in it can be lost."""
import hashlib
import json
import shutil
from pathlib import Path

import pytest

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX01 = ROOT / "spec" / "examples" / "01-clara-text-only"
EX10 = ROOT / "spec" / "examples" / "10-clara-mercier"            # read only (psyche text never writes into its source)


def tree(p: Path) -> dict:
    return {str(f.relative_to(p)): hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(p.rglob("*")) if f.is_file()}


def precious(p: Path) -> Path:
    p.mkdir(parents=True, exist_ok=True)
    (p / "notes.txt").write_text("not to lose", "utf-8")
    return p


@pytest.fixture()
def work(tmp_path):
    src = tmp_path / "clara"
    shutil.copytree(EX01, src)
    cof = tmp_path / "clara.cof"
    assert main(["pack", str(src), "-o", str(cof)]) == 0
    return tmp_path, src, cof


def test_unpack_next_to_its_source_folder_is_refused(work, capsys):
    tmp, src, cof = work
    (src / "draft-notes.md").write_text("work in progress", "utf-8")   # the folder `cof unpack clara.cof` would write into
    before = tree(src)
    capsys.readouterr()
    assert main(["unpack", str(cof)]) == 1
    err = capsys.readouterr().err
    assert "not unpacked" in err and "--overwrite" in err and "Nothing written" in err
    assert tree(src) == before
    assert main(["unpack", str(cof), "--overwrite"]) == 0          # the old behaviour, asked for: written into it, the rest stays
    assert (src / "draft-notes.md").read_text("utf-8") == "work in progress"


def test_unpack_into_an_empty_folder_is_accepted(work):
    tmp, _, cof = work
    empty = tmp / "empty"; empty.mkdir()
    assert main(["unpack", str(cof), "-o", str(empty)]) == 0 and (empty / "manifest.json").is_file()


@pytest.mark.parametrize("cmd", ["extract", "merge"])
def test_extract_and_merge_refuse_a_folder_that_is_not_empty(work, cmd, capsys):
    tmp, src, cof = work
    doc = precious(tmp / "Documents")
    before = tree(doc)
    args = ["extract", str(cof), "--preset", "default", "-o", str(doc)] if cmd == "extract" else ["merge", str(cof), str(src), "-o", str(doc)]
    capsys.readouterr()
    assert main(args) == 1
    err = capsys.readouterr().err
    assert f"{cmd} refused" in err and "not empty" in err and "--overwrite" in err
    assert tree(doc) == before
    assert main(args + ["--overwrite"]) == 0 and (doc / "notes.txt").is_file() and (doc / "manifest.json").is_file()


@pytest.mark.parametrize("fmt,name", [("card", "c.json"), ("png", "c.png"), ("charx", "c.charx")])
def test_export_to_an_existing_file_is_refused(work, fmt, name, capsys):
    tmp, _, cof = work
    out = tmp / name
    out.write_bytes(b"precious")
    capsys.readouterr()
    assert main(["export", str(cof), "--format", fmt, "-o", str(out)]) == 1
    assert "not exported" in capsys.readouterr().err and out.read_bytes() == b"precious"
    assert main(["export", str(cof), "--format", fmt, "-o", str(out), "--overwrite"]) == 0 and out.read_bytes() != b"precious"


def test_export_soul_checks_its_two_files_not_the_folder(work, capsys):
    tmp, _, cof = work
    folder = precious(tmp / "ws")                                    # other files are not a reason to refuse
    assert main(["export", str(cof), "--format", "soul", "-o", str(folder)]) == 0 and (folder / "SOUL.md").is_file()
    soul = (folder / "SOUL.md").read_bytes()
    capsys.readouterr()
    assert main(["export", str(cof), "--format", "soul", "-o", str(folder)]) == 1   # SOUL.md is there now
    assert "SOUL.md: already exists" in capsys.readouterr().err and (folder / "SOUL.md").read_bytes() == soul


@pytest.mark.parametrize("fmt", ["agent", "hermes"])
def test_export_agent_folders_refuse_a_folder_that_is_not_empty(work, fmt, capsys):
    tmp, _, cof = work
    doc = precious(tmp / "Documents")
    before = tree(doc)
    capsys.readouterr()
    assert main(["export", str(cof), "--format", fmt, "-o", str(doc)]) == 1
    assert "not empty" in capsys.readouterr().err and tree(doc) == before
    assert main(["export", str(cof), "--format", fmt, "-o", str(doc), "--overwrite"]) == 0 and (doc / "notes.txt").is_file()


def test_small_file_outputs(work, capsys):
    tmp, src, cof = work
    md = tmp / "who.md"; md.write_text("mine", "utf-8")
    capsys.readouterr()
    assert main(["psyche", "text", str(EX10), "--out", str(md)]) == 1 and md.read_text("utf-8") == "mine"
    assert "already exists" in capsys.readouterr().err
    assert main(["psyche", "text", str(EX10), "--out", str(md), "--overwrite"]) == 0 and md.read_text("utf-8") != "mine"
    prop = tmp / "p.json"; prop.write_text("mine", "utf-8")
    capsys.readouterr()
    assert main(["psyche", "propose", str(EX01), "--rules", "--out", str(prop)]) == 1 and prop.read_text("utf-8") == "mine"
    assert "already exists" in capsys.readouterr().err
    png = tmp / "c.png"
    assert main(["export", str(cof), "--format", "png", "-o", str(png)]) == 0
    txt = tmp / "t.md"; txt.write_text("hello", "utf-8")
    target = tmp / "c.cof.png"; target.write_bytes(b"precious")       # embed-text's default output
    assert main(["embed-text", str(png), str(txt)]) == 1 and target.read_bytes() == b"precious"
    assert main(["embed-text", str(png), str(txt), "--overwrite"]) == 0 and target.read_bytes() != b"precious"


def test_draft_build_and_card_import(work, capsys):
    tmp, _, cof = work
    dr = {"cof_draft": "0.1", "language": "en", "identity": {"name": "Mia", "fictional": True, "morphology": {"class": "human"}},
          "card": {"description": "Mia runs a bakery.", "first_mes": "Hello."}}
    src = tmp / "d.json"; src.write_text(json.dumps(dr), "utf-8")
    doc = precious(tmp / "Documents"); before = tree(doc)
    assert main(["draft", "build", str(src), "-o", str(doc)]) == 1 and tree(doc) == before
    card = tmp / "c.json"
    assert main(["export", str(cof), "--format", "card", "-o", str(card)]) == 0
    capsys.readouterr()
    assert main(["import", str(card), "-o", str(doc)]) == 2                # as the platform and CHARX imports already did
    assert "not an empty folder" in capsys.readouterr().err and tree(doc) == before


def test_pack_still_replaces_its_cof(work):
    tmp, src, cof = work
    assert main(["pack", str(src), "-o", str(cof)]) == 0              # re-packing is the everyday use: not concerned


def test_help_says_it(capsys):
    for cmd in (["unpack"], ["extract"], ["merge"], ["export"], ["embed-text"], ["draft", "build"], ["psyche", "text"], ["psyche", "propose"]):
        with pytest.raises(SystemExit):
            main(cmd + ["--help"])
        assert "--overwrite" in capsys.readouterr().out, cmd
