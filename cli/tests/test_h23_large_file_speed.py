"""H23 (1.2.4, measured by the conversation Prototypes on a file of 5 000 memories, 19 Nov.): the command line took 6 to 11
seconds to validate or count tokens. Three causes fixed, each checked here by its mechanism (a timing would be flaky):
- `cof tokens` ran a whole validation to print the default preset's card tokens — it now reads the manifest and that one card
  (from the folder, or from the archive without unpacking it), and prints the same figures;
- `cof validate` checked every memory node against its schema twice (the sub-file pass, then the memory rules) — once now;
- the search for files left out by `cof pack` (H28) stat()ed every text of every memory as if it were a path — only strings
  whose first component is an entry of the folder are looked up now.
On the 5 000-memory file of the measure (median of 3 runs, same machine, 30 Nov.): `cof validate` 15.0 s → 9.6 s, `cof tokens`
15.8 s → 0.3 s, `cof export --format agent` 16.7 s → 13.1 s; the rest is the schema check of 5 000 files and the unpacking to disk.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

import cof_cli.validate as V
from cof_cli.cli import main
from cof_cli.validate import Report, validate_dir

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples"


def _tokens_by_validation(d: Path) -> dict:
    rep = Report(); validate_dir(d, rep, recompute=False)
    return rep.info.get("tokens", {})


@pytest.mark.parametrize("name", ["01-clara-text-only", "08-agent-skills", "10-clara-mercier", "11-duo-clara-martien"])
def test_tokens_prints_what_the_validation_computed(tmp_path, capsys, name):
    d = tmp_path / name
    shutil.copytree(EX / name, d)
    expected = _tokens_by_validation(d)
    assert main(["tokens", str(d)]) == 0
    assert json.loads(capsys.readouterr().out) == expected
    f = tmp_path / f"{name}.cof"
    assert main(["pack", str(d), "-o", str(f)]) == 0
    capsys.readouterr()
    assert main(["tokens", str(f)]) == 0
    assert json.loads(capsys.readouterr().out) == expected


def test_tokens_does_not_validate_nor_unpack(tmp_path, capsys, monkeypatch):
    d = tmp_path / "c"
    shutil.copytree(EX / "10-clara-mercier", d)
    f = tmp_path / "c.cof"
    assert main(["pack", str(d), "-o", str(f)]) == 0
    capsys.readouterr()
    import cof_cli.cli as C
    def boom(*a, **k):
        raise AssertionError("cof tokens ran a whole validation")
    monkeypatch.setattr(C, "validate_dir", boom)
    monkeypatch.setattr(C, "unpack", boom)
    assert main(["tokens", str(f)]) == 0
    assert main(["tokens", str(d)]) == 0


def test_tokens_refuses_an_unsafe_archive(tmp_path):
    import warnings, zipfile
    d = tmp_path / "c"; shutil.copytree(EX / "01-clara-text-only", d)
    good, bad = tmp_path / "g.cof", tmp_path / "b.cof"
    assert main(["pack", str(d), "-o", str(good)]) == 0
    with zipfile.ZipFile(good) as z, zipfile.ZipFile(bad, "w") as o, warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for i in z.infolist():
            o.writestr(i, z.read(i.filename))
        o.writestr("manifest.json", z.read("manifest.json"))
    r = subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", "tokens", str(bad)],
                       capture_output=True, text=True)
    assert r.returncode != 0 and "duplicate entry" in r.stderr and "Traceback" not in r.stderr


def test_memory_nodes_are_checked_against_their_schema_once(tmp_path, monkeypatch):
    d = tmp_path / "c"
    shutil.copytree(EX / "10-clara-mercier", d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    n_mem = len(m["elements"]["memories"]["variants"])
    real = V.sub_validator("memory")
    calls = {"n": 0}

    class Counting:
        def iter_errors(self, obj):
            calls["n"] += 1
            return real.iter_errors(obj)
    orig = V.sub_validator
    monkeypatch.setattr(V, "sub_validator", lambda name: Counting() if name == "memory" else orig(name))
    rep = Report(); validate_dir(d, rep, recompute=False)
    assert rep.ok, rep.errors
    assert calls["n"] == n_mem, (calls["n"], n_mem)


def test_an_invalid_memory_node_is_still_reported_and_skipped(tmp_path):
    d = tmp_path / "c"
    shutil.copytree(EX / "10-clara-mercier", d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    vid, v = next(iter(m["elements"]["memories"]["variants"].items()))
    node = json.loads((d / v["memory"]).read_text("utf-8"))
    node["origin"] = "not-an-origin"
    (d / v["memory"]).write_text(json.dumps(node), "utf-8")
    rep = Report(); validate_dir(d, rep, recompute=False)
    assert any("memory.schema" in e and v["memory"] in e for e in rep.errors), rep.errors


def test_texts_are_not_looked_up_as_files(tmp_path, monkeypatch):
    """A memory text is not stat()ed as a path; a real reference to a file under an ignored name is still found (H28)."""
    d = tmp_path / "c"
    shutil.copytree(EX / "10-clara-mercier", d)
    looked: list[str] = []
    orig = Path.is_file
    def spy(self):
        looked.append(str(self))
        return orig(self)
    monkeypatch.setattr(Path, "is_file", spy)
    V._ignored_refs(d, json.loads((d / "manifest.json").read_text("utf-8")))
    assert not [p for p in looked if " " in Path(p).name and not Path(p).exists()], [p for p in looked if " " in Path(p).name][:5]


def test_a_reference_written_with_dot_slash_is_still_looked_up(tmp_path):
    """Review of 30 Nov.: `./.git/card.json` names a file under a name `cof pack` leaves out — still found."""
    d = tmp_path / "c"
    shutil.copytree(EX / "01-clara-text-only", d)
    (d / ".git").mkdir()
    (d / ".git" / "card.json").write_text((d / "elements" / "personality" / "p1" / "card.json").read_text("utf-8"), "utf-8")
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m["elements"]["personality"]["variants"]["p1"]["card"] = "./.git/card.json"
    found = V._ignored_refs(d, m)
    assert any(rel == "./.git/card.json" for _, rel in found), found


def test_tokens_skips_an_unreadable_card_as_validate_does(tmp_path, capsys):
    d = tmp_path / "c"
    shutil.copytree(EX / "10-clara-mercier", d)
    from cof_cli.model import first, resolved
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    cards = [x["card"] for x in (first(resolved(m, pid), "personality") for pid in m["presets"]) if x and x.get("card")]
    card = d / cards[0]                                               # the card `cof tokens` would count first
    card.write_bytes(b'\xff\xfe{"bad')
    expected = _tokens_by_validation(d)
    assert main(["tokens", str(d)]) == 0
    assert json.loads(capsys.readouterr().out) == expected


def test_tokens_falls_back_like_validate_when_the_default_card_counts_nothing(tmp_path, capsys):
    d = tmp_path / "c"
    shutil.copytree(EX / "10-clara-mercier", d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m["default_preset"] = "fr-agent"
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False), "utf-8")
    pv = m["presets"]["fr-agent"]["slots"].get("personality") or []
    if pv:
        cpath = d / m["elements"]["personality"]["variants"][pv[0]]["card"]
        c = json.loads(cpath.read_text("utf-8")); c.pop("data", None); cpath.write_text(json.dumps(c), "utf-8")
    expected = _tokens_by_validation(d)
    assert main(["tokens", str(d)]) == 0
    assert json.loads(capsys.readouterr().out) == expected
