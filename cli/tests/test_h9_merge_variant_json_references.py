"""H9 (1.2.4, idea box of 19 Nov. — « Fusion »): `cof merge` copied a variant's own JSON file (a voice `profile.json`, a
`params` file…) as it was. When the merge renamed an asset of the second source (same id or same path as one of the first,
different bytes), the manifest followed the rename but the JSON file kept naming the old id and path — which, in the merged
file, are the FIRST character's sample. A merged voice profile could so name another character's voice. Now the ids and
paths a variant's JSON file names follow the renames of its own source, exactly as the manifest's lists do.

This is reference bookkeeping only: no rule on consent, rights or age is read or changed.
"""
import json
import shutil
from pathlib import Path

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX10 = ROOT / "spec" / "examples" / "10-clara-mercier"


def _other_clara(tmp: Path) -> Path:
    """Example 10 under another name, with its voice samples' bytes changed: same asset ids and paths, other content."""
    d = tmp / "other"
    shutil.copytree(EX10, d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    for ident in (m.get("identities") or {}).values():
        ident["name"] = "Mara Vidal"
        ident.pop("nickname", None)
    m["name"] = "Mara Vidal"
    for a in m["assets"]:                                       # every file other bytes: a character's files are never shared
        p = d / a["path"] if a.get("path") else None              # (the validator refuses a likeness or a voice used by two characters)
        if p is not None and p.is_file():
            p.write_bytes(p.read_bytes() + (b"\n" if p.suffix in (".json", ".md", ".txt") else b"\0other"))
    (d / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2), "utf-8")
    assert main(["pack", str(d), "-o", str(tmp / "other.cof")]) == 0    # `cof pack` refreshes the asset hashes
    return tmp / "other.cof"


def _voice_refs(out: Path) -> list[tuple[str, str, dict, dict]]:
    """(identity, variant, the asset each sample id of its profile names, the sample entry) for every voice variant."""
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    A = {a["id"]: a for a in m["assets"]}
    rows = []
    for vid, v in m["elements"].get("voice", {}).get("variants", {}).items():
        if not v.get("profile"):
            continue
        prof = json.loads((out / v["profile"]).read_text("utf-8"))
        for s in prof.get("samples") or []:
            rows.append((v.get("identity"), vid, A.get(s.get("id")), s, v))
    return rows


def test_a_merged_voice_profile_names_its_own_sample(tmp_path):
    a = tmp_path / "clara"
    shutil.copytree(EX10, a)
    b = _other_clara(tmp_path)
    out = tmp_path / "merged"
    assert main(["merge", str(a), str(b), "-o", str(out)]) == 0
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    names = {i: x.get("name") for i, x in m["identities"].items()}
    assert sorted(names.values()) == ["Clara Mercier", "Mara Vidal"], names
    rows = _voice_refs(out)
    assert rows
    mara = [r for r in rows if names.get(r[0]) == "Mara Vidal"]
    assert mara, rows
    for ident, vid, asset, sample, v in rows:
        assert asset is not None, (vid, sample)                    # the profile's sample id is an asset of the merged file
        assert sample["id"] in v["samples"], (vid, sample, v["samples"])   # … and the very one the variant lists
        assert sample["path"] == asset["path"], (vid, sample, asset)        # its path is that asset's path
        assert (out / sample["path"]).is_file()
        if sample.get("transcript"):
            assert (out / sample["transcript"]).is_file(), sample
    for ident, vid, asset, sample, v in mara:                     # Mara's samples are Mara's bytes, never Clara's
        assert (out / sample["path"]).read_bytes().endswith(b"\0other"), (vid, sample)



def test_only_reference_fields_are_rewritten(tmp_path):
    """Review of 30 Nov.: free text equal to a renamed id (an emotion « neutral », a bone « head ») is never rewritten."""
    from cof_cli.ops import _remap_variant_json
    prof = tmp_path / "profile.json"
    prof.write_text(json.dumps({"samples": [{"id": "neutral", "path": "elements/voice/v1/s.mp3", "emotion": "neutral",
                                             "transcript": "elements/voice/v1/s.txt"}], "emotion_range": ["neutral"],
                                "engines": [{"files": ["neutral"]}], "fingerprint": {"path": "elements/voice/v1/s.mp3"}}), "utf-8")
    skel = tmp_path / "skeleton.json"
    skel.write_text(json.dumps({"joints": [{"name": "head", "canonical": "head"}]}), "utf-8")
    ids = {"neutral": "m1-neutral", "head": "m1-head"}
    paths = {"elements/voice/v1/s.mp3": "elements/voice/m1-v1/s.mp3", "elements/voice/v1/s.txt": "elements/voice/m1-v1/s.txt"}
    _remap_variant_json(tmp_path, {"profile": "profile.json", "skeleton": "skeleton.json"}, ids, paths)
    p = json.loads(prof.read_text("utf-8"))
    assert p["samples"][0] == {"id": "m1-neutral", "path": "elements/voice/m1-v1/s.mp3", "emotion": "neutral", "transcript": "elements/voice/m1-v1/s.txt"}
    assert p["emotion_range"] == ["neutral"] and p["engines"][0]["files"] == ["m1-neutral"]
    assert p["fingerprint"]["path"] == "elements/voice/m1-v1/s.mp3"
    assert json.loads(skel.read_text("utf-8")) == {"joints": [{"name": "head", "canonical": "head"}]}
