"""Lot 2 (1.2.3.2), follow-up of decision 13 = B (owner, 22 Nov. 2026; hard rule 2): a character whose mark says « original » while it
names a work is written « not original » by the builder (`cardOriginal` / `fileIp`). The command line now applies the same reading
wherever it writes tags.ip — `cof pack` (the recomputed manifest), `cof merge`, `cof import` (a CHARX whose x_cof.json names a work,
with --original) — and `cof draft build` (already wrote it, twin of cofdraft.js) says it; each says it in one line when it changes what
the author wrote. Parity: the builder's own functions, read from branch lot1/integration with `git show` (never edited), give the
same verdicts as `convert.ip_reading` / `ops.merge_ip` on the same cases."""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

from cof_cli.cli import main
from cof_cli.convert import ip_reading
from cof_cli.ops import merge_ip
from cof_cli.validate import Report, validate_dir

ROOT = Path(__file__).resolve().parents[2]
HARD = ROOT / "tests" / "fixtures" / "hardrules"
CLARA = ROOT / "spec" / "examples" / "10-clara-mercier"
NODE = shutil.which("node")
WORK = "Zorbland Chronicles"


def _m(d: Path) -> dict:
    return json.loads((d / "manifest.json").read_text("utf-8"))


def _copy(tmp: Path, name: str, folder: str, ip=None, char=None) -> Path:
    d = tmp / "src" / folder
    shutil.copytree(HARD / name, d)
    m = _m(d)
    if ip is not None:
        m["tags"]["ip"] = ip
    if char:
        m["name"] = char
        for i in (m.get("identities") or {}).values():
            i["name"] = char
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return d


# ---- the reading itself ----------------------------------------------------------------------------------------------

def test_ip_reading_cases():
    assert ip_reading({"original": True, "franchise": WORK, "based_on": None}) == ({"original": False, "franchise": WORK, "based_on": None}, WORK)
    assert ip_reading({"original": True, "franchise": None, "based_on": "A Novel"})[0]["original"] is False
    for same in ({"original": True, "franchise": None, "based_on": None}, {"original": True, "franchise": "  ", "based_on": ""},
                 {"original": False, "franchise": WORK, "based_on": None}, {"original": False, "franchise": None, "based_on": None}, None, "x"):
        assert ip_reading(same) == (same, "")
    extra = {"original": True, "franchise": WORK, "x_note": 1}                       # any other key is kept
    assert ip_reading(extra)[0] == {"original": False, "franchise": WORK, "x_note": 1}


# ---- parity with the builder's rule (branch lot1/integration, read only) ----------------------------------------------

def _builder_source() -> str | None:
    r = subprocess.run(["git", "show", "lot1/integration:builder/index.html"], cwd=ROOT, capture_output=True, text=True)
    return r.stdout if r.returncode == 0 and "function cardOriginal(" in r.stdout else None


CARDS = [  # the builder's card: ip "original" | "licensed", franchise « work — based on » (its one field)
    {"ip": "original", "franchise": ""}, {"ip": "original", "franchise": WORK}, {"ip": "original", "franchise": " — A Novel"},
    {"ip": "original", "franchise": f"{WORK} — A Novel"}, {"ip": "original", "franchise": "   "}, {"ip": "licensed", "franchise": ""},
    {"ip": "licensed", "franchise": WORK}, {"ip": "licensed", "franchise": "Krell Saga — The Krell Novels"},
]


def _as_ip(card: dict) -> dict:
    """The same card as the command line sees it in tags.ip (what fileIp writes for it, before the original reading)."""
    p = card["franchise"].split("—")
    f, b = p[0].strip(), (p[1].strip() if len(p) > 1 else "")
    return {"original": card["ip"] == "original", "franchise": f or None, "based_on": b or None}


@pytest.mark.skipif(not NODE, reason="node is not installed")
def test_parity_with_the_builder_cardOriginal_and_fileIp(tmp_path):
    src = _builder_source()
    if not src:
        pytest.skip("branch lot1/integration (builder with cardOriginal) not available")
    import re
    fns = "".join(re.search(r"^function %s\(.*?(?=^\S)" % n, src, re.S | re.M).group(0) for n in ("cardOriginal", "fileIp"))
    pairs = [[a, b] for a in CARDS for b in CARDS]
    js = tmp_path / "p.js"
    js.write_text("let S={identities:{}};\n" + fns + "\nconst CARDS=" + json.dumps(CARDS) + ",PAIRS=" + json.dumps(pairs) + ";\n"
                  "const one=CARDS.map(c=>cardOriginal(c));\n"
                  "const two=PAIRS.map(([a,b])=>{S={identities:{a,b}};return fileIp(a)});\n"
                  "console.log(JSON.stringify({one,two}));\n", "utf-8")
    r = subprocess.run([NODE, str(js)], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    got = json.loads(r.stdout)
    for card, js_orig in zip(CARDS, got["one"]):
        assert ip_reading(_as_ip(card))[0]["original"] is js_orig, card
    for (a, b), js_ip in zip(pairs, got["two"]):
        py = merge_ip([ip_reading(_as_ip(a))[0], ip_reading(_as_ip(b))[0]])
        assert py["original"] is js_ip["original"], (a, b, js_ip, py)
        assert (py.get("franchise") or None) == js_ip["franchise"] and (py.get("based_on") or None) == js_ip["based_on"], (a, b, js_ip, py)


# ---- cof pack -------------------------------------------------------------------------------------------------------

def test_pack_writes_not_original_and_says_it(tmp_path, capsys):
    d = _copy(tmp_path, "f01-franchise-original-true", "f01")
    assert _m(d)["tags"]["ip"] == {"original": True, "franchise": WORK, "based_on": None}
    capsys.readouterr()
    assert main(["pack", str(d), "-o", str(tmp_path / "f01.cof")]) == 0
    out = capsys.readouterr().out
    notes = [x for x in out.splitlines() if "declared original, but a work is named" in x and x.startswith("NOTE")]
    assert len(notes) == 1 and WORK in notes[0] and "« not original » (original: false)" in notes[0], out
    with zipfile.ZipFile(tmp_path / "f01.cof") as z:
        ip = json.loads(z.read("manifest.json"))["tags"]["ip"]
    assert ip == {"original": False, "franchise": WORK, "based_on": None}
    assert _m(d)["tags"]["ip"]["original"] is False                     # the folder's manifest is the packed one (cof pack's rule)
    capsys.readouterr()
    assert main(["pack", str(d), "-o", str(tmp_path / "f01b.cof")]) == 0  # a second pack: nothing left to change, nothing said
    assert "declared original, but a work is named" not in capsys.readouterr().out


def test_pack_leaves_a_plain_mark_alone(tmp_path, capsys):
    for name, ip in (("f04b-control-adult-30-allow-sexual", None), ("f01b-control-original-false", None)):
        d = _copy(tmp_path, name, name)
        before = _m(d)["tags"].get("ip")
        capsys.readouterr()
        assert main(["pack", str(d), "-o", str(tmp_path / f"{name}.cof")]) == 0
        assert "declared original, but a work is named" not in capsys.readouterr().out
        assert _m(d)["tags"].get("ip") == before


# ---- cof merge ------------------------------------------------------------------------------------------------------

def test_merge_reads_original_with_a_work_as_not_original(tmp_path, capsys):
    L = _copy(tmp_path, "f01-franchise-original-true", "lic")
    O = _copy(tmp_path, "f04b-control-adult-30-allow-sexual", "orig", char="Original Trente")
    out = tmp_path / "out" / "m"
    out.parent.mkdir()
    capsys.readouterr()
    main(["merge", str(L), str(O), "-o", str(out)])
    text = capsys.readouterr().out
    ip = _m(out)["tags"]["ip"]
    assert ip["original"] is False and ip["franchise"] == WORK, ip
    lines = [x for x in text.splitlines() if "declared original, but a work is named" in x]
    assert len(lines) == 1 and lines[0].startswith("note: 'Test Franchise Originale'") and "the merged file says « not original »" in lines[0], text
    rep = Report(); validate_dir(out, rep, recompute=False)
    assert rep.ok, rep.errors


def test_merge_without_the_contradiction_says_nothing_new(tmp_path, capsys):
    A = _copy(tmp_path, "f01b-control-original-false", "a")
    O = _copy(tmp_path, "f04b-control-adult-30-allow-sexual", "orig", char="Original Trente")
    out = tmp_path / "out" / "m"
    out.parent.mkdir()
    capsys.readouterr()
    main(["merge", str(A), str(O), "-o", str(out)])
    assert "declared original, but a work is named" not in capsys.readouterr().out


# ---- cof draft build ------------------------------------------------------------------------------------------------

DRAFT = {"cof_draft": "0.1", "language": "en", "identity": {"name": "Rook Vantar", "fictional": True, "morphology": {"class": "human"},
         "age": {"value": 41, "basis": "canonical"}, "ip": {"original": True, "franchise": WORK}},
         "card": {"description": "A ship's navigator who maps quiet stars.", "first_mes": "Charts first, questions after."}}


def test_draft_build_says_it(tmp_path, capsys):
    src = tmp_path / "d.json"
    src.write_text(json.dumps(DRAFT), "utf-8")
    capsys.readouterr()
    main(["draft", "build", str(src), "-o", str(tmp_path / "out")])
    text = capsys.readouterr().out
    assert _m(tmp_path / "out")["tags"]["ip"]["original"] is False
    lines = [x for x in text.splitlines() if "declared original, but a work is named" in x]
    assert len(lines) == 1 and lines[0].startswith("NOTE   identity.ip:") and WORK in lines[0], text
    plain = json.loads(json.dumps(DRAFT)); plain["identity"]["ip"] = {"original": False, "franchise": WORK}
    src.write_text(json.dumps(plain), "utf-8")
    capsys.readouterr()
    main(["draft", "build", str(src), "-o", str(tmp_path / "out2")])
    assert "declared original, but a work is named" not in capsys.readouterr().out


# ---- cof import (CHARX: x_cof.json names a work, --original) --------------------------------------------------------

def _cof(*args):
    return subprocess.run([sys.executable, "-m", "cof_cli.cli", *map(str, args)], capture_output=True, text=True, cwd=ROOT / "cli")


def test_import_charx_original_with_a_work(tmp_path):
    work = tmp_path / "clara"; shutil.copytree(CLARA, work)
    packed = tmp_path / "clara.cof"
    assert _cof("pack", work, "-o", packed).returncode == 0
    charx = tmp_path / "clara.charx"
    assert _cof("export", packed, "--format", "charx", "-o", charx).returncode == 0
    edited = tmp_path / "named.charx"
    with zipfile.ZipFile(charx) as zi, zipfile.ZipFile(edited, "w") as zo:
        for it in zi.infolist():
            b = zi.read(it.filename)
            if it.filename == "x_cof.json":
                x = json.loads(b)
                x.setdefault("rights", {})["ip"] = {"original": True, "franchise": WORK, "based_on": None}
                b = json.dumps(x).encode()
            zo.writestr(it, b)
    out = tmp_path / "imp"
    r = _cof("import", edited, "-o", out, "--age", "29", "--original")
    text = r.stdout + r.stderr
    assert (out / "manifest.json").is_file(), text
    assert _m(out)["tags"]["ip"] == {"original": False, "franchise": WORK, "based_on": None}
    assert "--original: declared original, but a work is named (« Zorbland Chronicles ») — written « not original »" in text, text


# ---- review of lot 2, m-9: the other commands that write a file through the shared path ----------------------------------

@pytest.mark.parametrize("argv", [
    ["memory", "add", "{d}", "--gist", "en=A quiet afternoon by the harbour."],
    ["psyche", "add", "{d}", "--kind", "value", "--gist", "en=Keeps her word."],
    ["rights", "person", "{d}", "--fictional"],
    ["age", "{d}", "--adult", "--replace"],
])
@pytest.mark.parametrize("packed", [False, True])
def test_every_command_that_writes_reads_original_with_a_work_as_not_original(tmp_path, capsys, argv, packed):
    """`cof rights person`, `cof age`, `memory add` and `psyche add` kept « original » with a work named (they warned): they now write
    « not original » and say it once, as `cof pack` does, on a folder and on a .cof."""
    d = _copy(tmp_path, "f01-franchise-original-true", "f01")
    target = d
    if packed:                                                       # the .cof as another tool wrote it: the mark left « original »
        target = tmp_path / "f01.cof"
        with zipfile.ZipFile(target, "w") as z:
            z.writestr(zipfile.ZipInfo("mimetype"), "application/vnd.cof+zip", compress_type=zipfile.ZIP_STORED)
            z.writestr("manifest.json", (d / "manifest.json").read_text("utf-8"))
            for f in sorted(d.rglob("*")):
                rel = f.relative_to(d).as_posix()
                if f.is_file() and rel not in ("manifest.json", "mimetype"):
                    z.write(f, rel)
    capsys.readouterr()
    rc = main([a.replace("{d}", str(target)) for a in argv])
    out = capsys.readouterr()
    assert rc == 0, (argv, out)
    notes = [x for x in out.out.splitlines() if x.startswith("NOTE") and "declared original, but a work is named" in x]
    assert len(notes) == 1 and WORK in notes[0], out.out
    assert not [x for x in out.out.splitlines() if x.startswith("WARN") and "declared original, but a work is named" in x], out.out
    if packed:
        with zipfile.ZipFile(target) as z:
            ip = json.loads(z.read("manifest.json"))["tags"]["ip"]
    else:
        ip = _m(d)["tags"]["ip"]
    assert ip["original"] is False and ip["franchise"] == WORK
