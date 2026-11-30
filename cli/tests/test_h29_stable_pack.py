"""H29 (1.2.4, reported by the first engaged user, who keeps his characters in git): `cof pack` rewrote `manifest.json` at each
run — `provenance.modified` and every `computed_at` (the file's and each preset's completeness) — even when nothing had changed,
and two packs of the same folder never gave the same bytes (the archive stored each file's time on disk). Every pack was a diff.

Now:
- a pack that changes nothing — the same manifest and, compared with the previous archive at the same path, the same files —
  leaves the folder's `manifest.json` byte for byte as it was and gives the same .cof, byte for byte (without a previous
  archive to compare with, a sub-file's change cannot be seen, so the date moves once);
- when something changes, `provenance.modified` is the time of that pack; a completeness whose figures did not change keeps
  its `computed_at` (and `computed_by`), only the ones that changed are redated;
- the archive's entries carry one date, the manifest's `provenance.modified` (1980-01-01 when it cannot be read), and the same
  file attributes on every system — so the bytes depend on the content only.
"""
import json
import shutil
import time
import zipfile
from pathlib import Path

from cof_cli.cli import main
from cof_cli.validate import validate_cof

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples"


def _pack(d: Path, out: Path) -> bytes:
    assert main(["pack", str(d), "-o", str(out)]) == 0
    return out.read_bytes()


def test_packing_twice_without_change_gives_the_same_bytes(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EX / "10-clara-mercier", d)
    out = tmp_path / "clara.cof"
    first = _pack(d, out)
    manifest_after_first = (d / "manifest.json").read_bytes()
    time.sleep(1.1)                                            # a second later: a timestamp would show
    second = _pack(d, out)
    assert (d / "manifest.json").read_bytes() == manifest_after_first
    assert second == first
    assert validate_cof(out).ok
    # a copy of the unchanged folder packed elsewhere next to a copy of that archive: the same bytes again
    d2 = tmp_path / "copy"; shutil.copytree(d, d2)
    shutil.copyfile(out, tmp_path / "copy.cof")
    assert _pack(d2, tmp_path / "copy.cof") == first


def test_a_changed_sub_file_redates_the_file(tmp_path):
    """A card's text is not in the manifest: the previous archive says it changed."""
    d = tmp_path / "clara"
    shutil.copytree(EX / "01-clara-text-only", d)
    out = tmp_path / "clara.cof"
    _pack(d, out)
    m1 = json.loads((d / "manifest.json").read_text("utf-8"))
    time.sleep(1.1)
    card = d / "elements" / "personality" / "p1" / "card.json"
    c = json.loads(card.read_text("utf-8"))
    c["data"]["scenario"] = (c["data"].get("scenario") or "") + " Elle prépare une conférence."
    card.write_text(json.dumps(c, ensure_ascii=False, indent=2), "utf-8")
    _pack(d, out)
    m2 = json.loads((d / "manifest.json").read_text("utf-8"))
    assert m2["provenance"]["modified"] > m1["provenance"]["modified"]


def test_a_change_redates_only_what_changed(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EX / "01-clara-text-only", d)
    _pack(d, tmp_path / "a.cof")
    m1 = json.loads((d / "manifest.json").read_text("utf-8"))
    time.sleep(1.1)
    card = d / "elements" / "personality" / "p1" / "card.json"
    c = json.loads(card.read_text("utf-8"))
    c["data"]["scenario"] = (c["data"].get("scenario") or "") + " Elle prépare une conférence sur la sobriété numérique."
    card.write_text(json.dumps(c, ensure_ascii=False, indent=2), "utf-8")
    _pack(d, tmp_path / "a.cof")
    m2 = json.loads((d / "manifest.json").read_text("utf-8"))
    assert m2["provenance"]["modified"] > m1["provenance"]["modified"]
    # the completeness figures of example 01 do not depend on the scenario's words: their dates stay
    assert m2["presets"]["default"]["completeness"] == m1["presets"]["default"]["completeness"]
    assert m2["completeness"] == m1["completeness"]


def test_a_changed_completeness_is_redated(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EX / "01-clara-text-only", d)
    _pack(d, tmp_path / "a.cof")
    m1 = json.loads((d / "manifest.json").read_text("utf-8"))
    time.sleep(1.1)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m["presets"]["default"]["slots"].pop("personality")        # the preset loses its card: its completeness changes
    m["elements"]["personality"]["variants"]["p1"]["identity"] = m.get("default_identity") or m["elements"]["personality"]["variants"]["p1"].get("identity")
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2), "utf-8")
    main(["pack", str(d), "-o", str(tmp_path / "b.cof"), "--force"])
    m2 = json.loads((d / "manifest.json").read_text("utf-8"))
    c1, c2 = m1["presets"]["default"]["completeness"], m2["presets"]["default"]["completeness"]
    if c1.get("score") != c2.get("score"):
        assert c2["computed_at"] >= c1["computed_at"] and c2["computed_at"] != c1["computed_at"]


def test_entries_carry_the_manifest_date_and_fixed_attributes(tmp_path):
    d = tmp_path / "clara"
    shutil.copytree(EX / "03-clara-photos", d)
    out = tmp_path / "c.cof"
    _pack(d, out)
    mod = json.loads((d / "manifest.json").read_text("utf-8"))["provenance"]["modified"]
    want = (int(mod[0:4]), int(mod[5:7]), int(mod[8:10]), int(mod[11:13]), int(mod[14:16]), int(mod[17:19]) // 2 * 2)
    with zipfile.ZipFile(out) as z:
        infos = z.infolist()
        assert infos[0].filename == "mimetype"
        for i in infos[1:]:
            assert i.date_time == want, (i.filename, i.date_time, want)
            assert i.create_system == 3 and (i.external_attr >> 16) == 0o100644, (i.filename, i.create_system, oct(i.external_attr >> 16))
    assert validate_cof(out).ok


def test_a_hand_edit_of_the_manifest_redates_the_file(tmp_path):
    """Review of 30 Nov. (blocking): an edit already in the folder's manifest — a tag, a variant label — is compared with the
    manifest of the previous archive, not only with the folder's own copy."""
    d = tmp_path / "clara"
    shutil.copytree(EX / "03-clara-photos", d)
    out = tmp_path / "clara.cof"
    first = _pack(d, out)
    m1 = json.loads((d / "manifest.json").read_text("utf-8"))
    time.sleep(1.1)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    m.setdefault("tags", {}).setdefault("manual", []).append("lighthouse")
    vid = next(iter(m["elements"]["appearance"]["variants"]))
    m["elements"]["appearance"]["variants"][vid]["label"] = "Renamed by hand"
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2), "utf-8")
    second = _pack(d, out)
    m2 = json.loads((d / "manifest.json").read_text("utf-8"))
    assert second != first
    assert m2["provenance"]["modified"] > m1["provenance"]["modified"]
    with zipfile.ZipFile(out) as z:
        assert json.loads(z.read("manifest.json"))["provenance"]["modified"] == m2["provenance"]["modified"]


def test_large_entries_get_zip64_before_the_limit(tmp_path, monkeypatch):
    """Review of 30 Nov.: the entry's size is declared, so zipfile switches to ZIP64 in time (an incompressible file just under
    the limit, deflated, raised « Compressed size too large »). Checked with a lowered limit."""
    import os
    import cof_cli.container as C
    monkeypatch.setattr(zipfile, "ZIP64_LIMIT", 100_000)
    big = tmp_path / "noise.bin"
    big.write_bytes(os.urandom(100_000 - 10))
    with zipfile.ZipFile(tmp_path / "t.zip", "w") as z:
        C._put(z, big, "noise.bin", zipfile.ZIP_DEFLATED, (2026, 1, 1, 0, 0, 0))
    with zipfile.ZipFile(tmp_path / "t.zip") as z:
        assert z.read("noise.bin") == big.read_bytes()
