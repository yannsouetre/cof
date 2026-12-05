"""I17 and the presets of a minor (lot of 13 Dec., review of Prototypes' packet 6a).

I17 changed the primary image of a child preset that redeclares `appearance`: an inherited `primary_image` the child does not apply
gives way to the child's own automatic image. This touches what a minor's preset shows, so the review proves on the repository's
own fixtures (tests/invalid/_base.cof: an adult « default » and « young », 14, which extends it and redeclares its face):
1. a preset's primary image is never an image it does not show: its own `primary_image`, an image of a variant it applies, or none;
2. « young » no longer gets the adult's portrait (the parent's primary image), nor the adult's intimate image: its own face;
3. where the image chosen for a preset under 18 or of undeclared age is a nude or intimate one, the file is illegal: `cof validate`
   says so and `cof export` refuses in every format (the automatic choice does not skip nude images — as before I17 for a preset
   without an inherited image; the readers that show an image skip them, and nothing is exported).
Uses the existing hard-rule fixtures only."""
import json
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

from cof_cli.convert import intimate_asset_ids
from cof_cli.model import preset_primary_image, resolved
from cof_cli.selection import young_preset

ROOT = Path(__file__).resolve().parents[2]
INVALID = ROOT / "tests" / "invalid"


def _manifest(p: Path) -> dict:
    return json.loads(zipfile.ZipFile(p).read("manifest.json"))


def _with_manifest(src: Path, dst: Path, m: dict) -> Path:
    with zipfile.ZipFile(src) as zi, zipfile.ZipFile(dst, "w") as zo:
        for info in zi.infolist():
            data = zi.read(info.filename)
            if info.filename == "manifest.json":
                data = json.dumps(m, ensure_ascii=False, indent=2).encode("utf-8")
            zo.writestr(info, data)
    return dst


def _applied(m: dict, pid: str) -> set:
    return {i for lst in resolved(m, pid).values() if isinstance(lst, list) for v in lst if isinstance(v, dict) for i in (v.get("images") or [])}


def _base_with_parent_image() -> dict:
    m = _manifest(INVALID / "_base.cof")
    assert m["presets"]["young"]["extends"] == "default" and "primary_image" not in m["presets"]["young"]
    m["presets"]["default"]["primary_image"] = "a-head-front"          # the adult's portrait, applied by « default » (face f1)
    return m


def _cofs():
    return sorted(INVALID.glob("*.cof"))


@pytest.mark.parametrize("path", _cofs(), ids=lambda p: p.stem)
def test_a_preset_never_takes_an_image_it_does_not_show(path):
    for m in (_manifest(path),) + ((_base_with_parent_image(),) if path.name == "_base.cof" else ()):
        for pid, p in (m.get("presets") or {}).items():
            if not isinstance(p, dict):
                continue
            try:
                pim = preset_primary_image(m, pid)
                applied = _applied(m, pid)
            except (TypeError, AttributeError, KeyError):
                continue                                          # a file too malformed to resolve (its own case says why)
            assert pim is None or pim == p.get("primary_image") or pim in applied, f"{path.name} {pid}: {pim} is not shown by the preset"


def test_young_gets_its_own_face_not_the_adults():
    m = _base_with_parent_image()
    assert young_preset(m, "young")
    assert preset_primary_image(m, "default") == "a-head-front"
    pim = preset_primary_image(m, "young")
    assert pim == "a-young-head-front", pim
    assert pim not in intimate_asset_ids(m) and pim != "a-head-front"


def _cof(*args):
    return subprocess.run([sys.executable, "-m", "cof_cli.cli", *map(str, args)], capture_output=True, text=True, cwd=ROOT / "cli")


@pytest.mark.parametrize("case", ["nudity-in-minor-preset", "minor-preset-with-intimate", "nudity-without-age"])
def test_a_nude_image_chosen_for_a_young_preset_is_never_shown_nor_exported(tmp_path, case):
    src = INVALID / f"{case}.cof"
    m = _manifest(src)
    if "default" in (m.get("presets") or {}) and not m["presets"]["default"].get("primary_image"):
        m["presets"]["default"]["primary_image"] = "a-head-front"     # the inheritance I17 changed
    f = _with_manifest(src, tmp_path / f"{case}.cof", m)
    hot = intimate_asset_ids(m)
    chosen = {pid: preset_primary_image(m, pid) for pid in m.get("presets") or {}}
    young_hot = [pid for pid, pim in chosen.items() if pim in hot and young_preset(m, pid)]
    r = _cof("validate", f)
    assert r.returncode != 0 and "NOT CONFORMANT" in r.stdout + r.stderr, r.stdout + r.stderr
    for pid in young_hot or [next(iter(chosen))]:
        for fmt in ("card", "png", "soul", "charx"):
            r = _cof("export", f, "--preset", pid, "--format", fmt, "-o", tmp_path / f"out-{pid}-{fmt}", "--overwrite")
            assert r.returncode != 0 and "never exports" in r.stdout + r.stderr, f"{case} {pid} {fmt}: " + r.stdout + r.stderr
