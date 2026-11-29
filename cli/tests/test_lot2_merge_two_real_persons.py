"""Lot 2 (1.2.3.2), the known issue of the 1.2.3.1 notes (hard rule 2): `cof merge` of two sources that each hold a FULL real
person of the same name with two different consent records kept the first source's consent and said only « merged as one
character ». A real person's consent is never invented, dropped nor moved to another person: such a merge no longer joins them —
both stay, as two characters (the second with the usual renamed id), each with its own consent and proof file, and a line says so
and how to join them by hand. Identical consent records: joined as before. A minimal cited record still joins the full character
whose consent is identical (lot 1). Both orders; `cof validate` OK on the results (with the released command line too when
COF_REL_CLI names it).
"""
import hashlib
import json
import shutil

import pytest

from cof_cli.cli import main
from cof_cli.validate import Report, validate_dir

from test_retouches_merge_cited_records import CB, ROOT, _rel_valid

EX04 = ROOT / "spec" / "examples" / "04-martien"
PX = b"%PDF-1.4 proof of ANOTHER Martien\n"
CX = {"subject_is_real_person": True, "scope": ["conversational-persona"], "granted": "2020-02-02", "jurisdictions": ["FR"],
      "proof": [{"type": "signed-document", "path": "rights/consent-martien.pdf", "sha256": hashlib.sha256(PX).hexdigest()}]}
PB = b"%PDF-1.4 proof of Martien\n"
NOTE = ("two real persons named 'Martien' with two different consent records: kept as two characters ({a}, {b}); to make them one, "
        "give both the same consent record, then merge again")


def _real(tmp, name, consent, data):
    d = tmp / name; shutil.copytree(EX04, d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m["fictional"] = False; m["rights"]["consent"] = json.loads(json.dumps(consent))
    for a in m.get("assets") or []:                                       # two persons, two sets of pictures (the same bytes would be shared)
        f = d / a["path"]
        if f.is_file():
            f.write_bytes(f.read_bytes() + name.encode()); a["sha256"] = hashlib.sha256(f.read_bytes()).hexdigest(); a["bytes"] = f.stat().st_size
    (d / "rights").mkdir(exist_ok=True); (d / "rights" / "consent-martien.pdf").write_bytes(data)
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), "utf-8")
    return d


def _valid(out, tmp):
    rep = Report(); validate_dir(out, rep)
    assert not rep.errors, rep.errors
    _rel_valid(out, tmp)


@pytest.mark.parametrize("order", ["x-first", "b-first"])
def test_two_full_real_persons_with_different_consents_stay_two(tmp_path, capsys, order):
    x, b = _real(tmp_path, "src-x", CX, PX), _real(tmp_path, "src-b", CB, PB)
    srcs = [x, b] if order == "x-first" else [b, x]
    out = tmp_path / "out"; capsys.readouterr()
    rc = main(["merge", str(srcs[0]), str(srcs[1]), "-o", str(out)])
    text = capsys.readouterr().out
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    ms = {k: i for k, i in m["identities"].items() if i.get("name") == "Martien"}
    assert len(ms) == 2, m["identities"]
    first, second = list(ms)
    assert second.startswith("m1-"), list(ms)                              # the second with the usual renamed id
    want = [CX, CB] if order == "x-first" else [CB, CX]
    for iid, c in zip((first, second), want):                              # each its own consent, each its own proof file, bytes included
        got = ms[iid]["consent"]
        assert got["granted"] == c["granted"] and got["proof"][0]["sha256"] == c["proof"][0]["sha256"], (iid, got)
        assert hashlib.sha256((out / got["proof"][0]["path"]).read_bytes()).hexdigest() == c["proof"][0]["sha256"]
    assert ms[first]["consent"]["proof"][0]["path"] != ms[second]["consent"]["proof"][0]["path"]
    assert NOTE.format(a=first, b=second) in text, text
    assert "merged as one character" not in text, text
    owners = {p.get("identity") for p in m["presets"].values()}
    assert {first, second} <= owners, owners                               # each keeps its presets
    assert rc == 0, text
    _valid(out, tmp_path)


@pytest.mark.parametrize("order", ["x-first", "x-second"])
def test_identical_consents_are_still_joined(tmp_path, capsys, order):
    a, x = _real(tmp_path, "src-a", CX, PX), _real(tmp_path, "src-x", CX, PX)
    srcs = [a, x] if order == "x-first" else [x, a]
    out = tmp_path / "out"; capsys.readouterr()
    assert main(["merge", str(srcs[0]), str(srcs[1]), "-o", str(out)]) == 0
    text = capsys.readouterr().out
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    ms = [k for k, i in m["identities"].items() if i.get("name") == "Martien"]
    assert len(ms) == 1, m["identities"]
    assert "is in 2 sources: merged as one character" in text and "two real persons" not in text, text
    _valid(out, tmp_path)


def test_a_third_source_joins_the_person_whose_consent_it_holds(tmp_path, capsys):
    x, b, b2 = _real(tmp_path, "src-x", CX, PX), _real(tmp_path, "src-b", CB, PB), _real(tmp_path, "src-b2", CB, PB)
    out = tmp_path / "out"; capsys.readouterr()
    assert main(["merge", str(x), str(b), str(b2), "-o", str(out)]) == 0
    text = capsys.readouterr().out
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    ms = {k: i for k, i in m["identities"].items() if i.get("name") == "Martien"}
    assert len(ms) == 2 and sorted(i["consent"]["granted"] for i in ms.values()) == ["2020-02-02", "2025-05-05"], ms
    assert "is in 2 sources: merged as one character" in text, text       # the third joins the second, whose consent is its own
    _valid(out, tmp_path)


def test_fictional_homonyms_are_unchanged(tmp_path, capsys):
    """Two fictional « Martien » (no consent): joined as before (the rule is about real persons' consents)."""
    a = tmp_path / "a"; shutil.copytree(EX04, a); b = tmp_path / "b"; shutil.copytree(EX04, b)
    out = tmp_path / "out"; capsys.readouterr()
    assert main(["merge", str(a), str(b), "-o", str(out)]) == 0
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    assert len([k for k, i in m["identities"].items() if i.get("name") == "Martien"]) == 1


def test_review_r36_notes_name_the_homonym_and_a_missing_record(tmp_path, capsys):
    """Review r36 (m-3): with three sources (A, B, A) the « merged as one » note says which homonym; a person with no consent record
    facing one with a record is said as such (kept two), not « two different consent records »."""
    x, b, x2 = _real(tmp_path, "src-x", CX, PX), _real(tmp_path, "src-b", CB, PB), _real(tmp_path, "src-x2", CX, PX)
    out = tmp_path / "out"; capsys.readouterr()
    assert main(["merge", str(x), str(b), str(x2), "-o", str(out)]) == 0
    text = capsys.readouterr().out
    assert "'Martien' (martien; its homonym m1-martien stays apart) is in 2 sources: merged as one character" in text, text
    n = tmp_path / "src-n"; shutil.copytree(EX04, n)
    m = json.loads((n / "manifest.json").read_text("utf-8")); m["fictional"] = False; m["rights"].pop("consent", None)
    for a in m.get("assets") or []:
        f = n / a["path"]
        if f.is_file():
            f.write_bytes(f.read_bytes() + b"n"); a["sha256"] = hashlib.sha256(f.read_bytes()).hexdigest(); a["bytes"] = f.stat().st_size
    (n / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), "utf-8")
    out2 = tmp_path / "out2"; capsys.readouterr()
    main(["merge", str(n), str(b), "-o", str(out2)])
    text = capsys.readouterr().out
    mm = json.loads((out2 / "manifest.json").read_text("utf-8"))
    assert len([i for i in mm["identities"].values() if i.get("name") == "Martien"]) == 2
    assert "two real persons named 'Martien', one with a consent record (m1-martien) and one without (martien): kept as two characters" in text, text
    assert "two different consent records" not in text, text
