"""H20 (1.2.4, found by the conversation Prototypes on 19 Nov.): `cof validate` warned « assets … are the same image » for two
flat grey placeholders (a uniform picture of one colour, as tools and tests write while the real pictures are not made). The
check compares 24×24 grey thumbnails: a uniform picture has nothing to compare, so any two of a similar grey matched. Now two
flat pictures are « the same image » only when they are the same bytes; pictures with content are compared as before (the
reduced copy of a real photo is still warned: tests/test_roundtrip.py::test_duplicate_image_warning_and_pack_date).
"""
import json
import shutil
from pathlib import Path

import pytest

from cof_cli.container import refresh_asset_index
from cof_cli.validate import Report, validate_dir

PIL = pytest.importorskip("PIL")
from PIL import Image  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "spec" / "examples" / "01-clara-text-only"


def _with_images(tmp: Path, pictures: dict) -> Path:
    """Example 01 with the given pictures ({file name: PIL image or bytes}) as appearance images of a new variant."""
    d = tmp / "c"
    shutil.copytree(EXAMPLE, d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    folder = d / "elements" / "appearance" / "flat"
    folder.mkdir(parents=True)
    ids = []
    for i, (name, im) in enumerate(pictures.items()):
        p = folder / name
        if isinstance(im, bytes):
            p.write_bytes(im)
        else:
            im.save(p)
        aid = f"a-flat-{i}"
        m["assets"].append({"id": aid, "path": f"elements/appearance/flat/{name}", "role": "reference", "mediaType": "image/png",
                            "license": "CC-BY-4.0"})
        ids.append(aid)
    m.setdefault("elements", {}).setdefault("appearance", {"variants": {}})["variants"]["flat"] = {
        "kind": "reference-set", "label": "placeholders", "images": ids}
    refresh_asset_index(d, m)
    (d / "manifest.json").write_text(json.dumps(m), "utf-8")
    return d


def _same(d: Path) -> list[str]:
    rep = Report(); validate_dir(d, rep, recompute=False)
    return [w for w in rep.warnings if "same image" in w]


def test_two_flat_greys_are_not_the_same_picture(tmp_path):
    d = _with_images(tmp_path, {"head-front.png": Image.new("RGB", (512, 512), (128, 128, 128)),
                                "head-left.png": Image.new("RGB", (512, 512), (129, 129, 129)),
                                "body-front.png": Image.new("RGB", (512, 1024), (128, 128, 128)),
                                "body-back.png": Image.new("RGB", (256, 512), (128, 128, 128))})
    assert _same(d) == []


def test_the_same_flat_bytes_twice_are_still_warned(tmp_path):
    import io
    buf = io.BytesIO(); Image.new("RGB", (512, 512), (128, 128, 128)).save(buf, "PNG")
    d = _with_images(tmp_path, {"a.png": buf.getvalue(), "b.png": buf.getvalue()})
    assert len(_same(d)) == 1, _same(d)


def test_pictures_with_content_still_compared(tmp_path):
    im = Image.new("RGB", (400, 400), (200, 200, 200))
    for x in range(0, 400, 40):                                # stripes: a picture with something to compare
        for y in range(400):
            im.putpixel((x, y), (10, 10, 10))
    d = _with_images(tmp_path, {"big.png": im.resize((800, 800)), "small.png": im})
    assert len(_same(d)) == 1 and "two resolutions" in _same(d)[0], _same(d)
