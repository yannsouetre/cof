"""F1 of the review of 30 Nov. (H9 left half done): a voice profile's `consent_asset` (voice-profile.schema.json: the id of the
asset that records the speaker's consent) was not remapped by `cof merge`. After merging two characters, the second
character's profiles named their own renamed samples but still the FIRST character's consent asset. Now `consent_asset`
follows the renames of its own source, like the sample ids next to it.

Reference bookkeeping only: no rule on consent, rights or licences is read or changed — the manifest's `rights`, `consent`,
`identities` and `tags` come out the same whether the profiles carry a `consent_asset` or not.
"""
import json
import shutil
from pathlib import Path

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX10 = ROOT / "spec" / "examples" / "10-clara-mercier"


def _with_consent(d: Path) -> None:
    """Every voice profile of the folder names, as its consent record, the asset of its own first sample."""
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    for v in m["elements"]["voice"]["variants"].values():
        if v.get("profile"):
            p = d / v["profile"]
            j = json.loads(p.read_text("utf-8"))
            j["consent_asset"] = j["samples"][0]["id"]
            p.write_text(json.dumps(j, ensure_ascii=False, indent=2) + "\n", "utf-8")


def _sources(tmp: Path, consent: bool) -> tuple[Path, Path]:
    a = tmp / "clara"
    shutil.copytree(EX10, a)
    b = tmp / "mara"
    shutil.copytree(EX10, b)
    m = json.loads((b / "manifest.json").read_text("utf-8"))
    for ident in (m.get("identities") or {}).values():
        ident["name"] = "Mara Vidal"
        ident.pop("nickname", None)
    m["name"] = "Mara Vidal"
    for x in m["assets"]:                                         # other bytes: same ids and paths, so the merge renames them
        p = b / x["path"] if x.get("path") else None
        if p is not None and p.is_file():
            p.write_bytes(p.read_bytes() + (b"\n" if p.suffix in (".json", ".md", ".txt") else b"\0other"))
    (b / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2), "utf-8")
    if consent:
        _with_consent(a)
        _with_consent(b)
    assert main(["pack", str(a), "-o", str(tmp / "clara.cof")]) == 0    # `cof pack` refreshes the asset hashes
    assert main(["pack", str(b), "-o", str(tmp / "mara.cof")]) == 0
    return tmp / "clara.cof", tmp / "mara.cof"


def _merge(tmp: Path, consent: bool) -> Path:
    tmp.mkdir()
    a, b = _sources(tmp, consent)
    out = tmp / "merged"
    assert main(["merge", str(a), str(b), "-o", str(out)]) == 0
    return out


def test_each_voice_profile_names_its_own_characters_consent_asset(tmp_path):
    out = _merge(tmp_path / "with", True)
    m = json.loads((out / "manifest.json").read_text("utf-8"))
    names = {i: x.get("name") for i, x in m["identities"].items()}
    A = {a["id"]: a for a in m["assets"]}
    seen = set()
    for vid, v in m["elements"]["voice"]["variants"].items():
        if not v.get("profile"):
            continue
        prof = json.loads((out / v["profile"]).read_text("utf-8"))
        ca = prof.get("consent_asset")
        assert ca == prof["samples"][0]["id"], (vid, ca, prof["samples"][0])   # follows its own sample's rename
        assert ca in A and ca in v["samples"], (vid, ca)                       # an asset of this very variant
        if names.get(v.get("identity")) == "Mara Vidal":
            assert (out / A[ca]["path"]).read_bytes().endswith(b"\0other"), (vid, ca)   # Mara's record, never Clara's
        seen.add(names.get(v.get("identity")))
    assert seen == {"Clara Mercier", "Mara Vidal"}, seen


def test_consent_rights_identities_tags_are_not_touched(tmp_path):
    keys = ("rights", "consent", "identities", "tags")
    m1 = json.loads((_merge(tmp_path / "with", True) / "manifest.json").read_text("utf-8"))
    m0 = json.loads((_merge(tmp_path / "without", False) / "manifest.json").read_text("utf-8"))
    for k in keys:
        assert json.dumps(m1.get(k), sort_keys=True) == json.dumps(m0.get(k), sort_keys=True), k


def test_a_consent_asset_that_names_nothing_renamed_is_left_as_it_is(tmp_path):
    from cof_cli.ops import _remap_variant_json
    prof = tmp_path / "profile.json"
    prof.write_text(json.dumps({"samples": [{"id": "s1", "path": "elements/voice/v1/s.mp3"}], "consent_asset": "rec-unknown"}), "utf-8")
    _remap_variant_json(tmp_path, {"profile": "profile.json"}, {"s1": "m1-s1"}, {"elements/voice/v1/s.mp3": "elements/voice/m1-v1/s.mp3"})
    p = json.loads(prof.read_text("utf-8"))
    assert p["consent_asset"] == "rec-unknown" and p["samples"][0]["id"] == "m1-s1"
    prof.write_text(json.dumps({"samples": [{"id": "s1", "path": "elements/voice/v1/s.mp3"}], "consent_asset": "s1"}), "utf-8")
    _remap_variant_json(tmp_path, {"profile": "profile.json"}, {"s1": "m1-s1"}, {})
    assert json.loads(prof.read_text("utf-8"))["consent_asset"] == "m1-s1"
