"""The automatic primary image and hard rule 1 (lot of 13 Dec., page mark r57; owner's decision on the review's finding F1).

For a preset under 18 or of undeclared age (`selection.young_preset`, the hard-rule code's own test), the primary image never is an
image marked nude or intimate (`convert.intimate_asset_ids`, the same set every export uses): not by the automatic choice, not by an
inherited `primary_image`, not by the preset's own one. Such a preset that applies only such images gets « no image » — never its adult
parent's portrait either. The IDENTITY.md « Avatar » line of `export_soul` follows (its fallback to the first face skips them too).
For an adult preset nothing changes at all. Built from the existing fixture tests/invalid/nudity-in-minor-preset.cof (« young », 14,
whose face f-young is marked nude), in three forms: the parent's primary image inherited, an undeclared age, the minor preset's own
primary_image on its nude face. The JavaScript twin is tools/shared/cofsoul.js (tests/shared/primary_image_parity.js)."""
import json
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

from cof_cli.convert import export_soul, intimate_asset_ids
from cof_cli.model import preset_age, preset_primary_image
from cof_cli.selection import young_preset

ROOT = Path(__file__).resolve().parents[2]
FIX = ROOT / "tests" / "invalid" / "nudity-in-minor-preset.cof"
BASE = ROOT / "tests" / "invalid" / "_base.cof"


def inherit(m):
    m["presets"]["default"]["primary_image"] = "a-head-front"


def undeclared(m):
    inherit(m)
    m["presets"]["default"].pop("age_override", None)
    m["presets"]["young"].pop("age_override", None)
    m["elements"]["appearance"]["variants"]["f-young"].pop("age", None)


def explicit(m):
    m["presets"]["young"]["primary_image"] = "a-young-head-front"


FORMS = {"inherited": inherit, "undeclared": undeclared, "own": explicit}


def _unpack(src: Path, dst: Path, edit) -> tuple[Path, dict]:
    dst.mkdir(parents=True)
    with zipfile.ZipFile(src) as z:
        z.extractall(dst)
    m = json.loads((dst / "manifest.json").read_text("utf-8"))
    edit(m)
    (dst / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), "utf-8")
    return dst, m


def _pack(d: Path, out: Path) -> Path:
    with zipfile.ZipFile(out, "w") as z:
        z.write(d / "mimetype", "mimetype", compress_type=zipfile.ZIP_STORED)
        for p in sorted(d.rglob("*")):
            if p.is_file() and p.name != "mimetype":
                z.write(p, p.relative_to(d).as_posix())
    return out


@pytest.mark.parametrize("form", list(FORMS))
def test_a_young_preset_never_gets_a_nude_primary_image(tmp_path, form):
    d, m = _unpack(FIX, tmp_path / form, FORMS[form])
    hot = intimate_asset_ids(m)
    assert "a-young-head-front" in hot and young_preset(m, "young")
    if form == "undeclared":
        assert preset_age(m, "young") is None
    assert preset_primary_image(m, "young") is None                          # its only face is nude: no image, not the adult's portrait
    ident = export_soul(d, "young")[1]
    A = {a["id"]: a.get("path") for a in m["assets"]}
    avatar = [l for l in ident.splitlines() if l.startswith("- Avatar:")]
    assert avatar and not any(A[i] and A[i] in avatar[0] for i in hot), avatar
    assert preset_primary_image(m, "default") == (m["presets"]["default"].get("primary_image") or "a-head-front-closeup")


@pytest.mark.parametrize("form", list(FORMS))
def test_the_illegal_file_is_still_refused(tmp_path, form):
    d, _ = _unpack(FIX, tmp_path / form, FORMS[form])
    f = _pack(d, tmp_path / f"{form}.cof")
    run = lambda *a: subprocess.run([sys.executable, "-m", "cof_cli.cli", *map(str, a)], capture_output=True, text=True, cwd=ROOT / "cli")
    r = run("validate", f)
    assert r.returncode != 0 and "NOT CONFORMANT" in r.stdout + r.stderr, r.stdout + r.stderr
    for fmt in ("card", "png", "soul", "charx"):
        r = run("export", f, "--preset", "young", "--format", fmt, "-o", tmp_path / f"o-{fmt}", "--overwrite")
        assert r.returncode != 0 and "never exports" in r.stdout + r.stderr, fmt


def test_an_adult_preset_is_unchanged_even_on_a_nude_image(tmp_path):
    def only_nude(m):
        m["elements"]["appearance"]["variants"]["b1"]["nudity"] = True      # the adult's body, marked nude, is all its appearance
        m["presets"]["default"]["slots"]["appearance"] = ["b1"]
    _, m = _unpack(BASE, tmp_path / "adult", only_nude)
    assert not young_preset(m, "default")
    assert "a-body-front" in intimate_asset_ids(m)
    assert preset_primary_image(m, "default") == "a-body-front"             # as before r57: an adult preset's choice is not filtered
