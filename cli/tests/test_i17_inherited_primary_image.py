"""I17 (1.2.4): a child preset that redeclares `appearance` no longer inherits a `primary_image` it does not apply.

The nearest declared primary_image of the extends chain is kept when it is the preset's own (the validator judges that one) or when it
is an image of a variant the preset applies; an inherited one that the child does not apply gives way to the automatic image (face,
reference-set, character-sheet, body — the first applied). The JavaScript twin (tools/shared/cofsoul.js) is checked against this one
by tests/shared/primary_image_parity.js."""
import copy, json
from pathlib import Path

from cof_cli.model import preset_primary_image

EX10 = Path(__file__).resolve().parents[2] / "spec" / "examples" / "10-clara-mercier" / "manifest.json"


def _m():
    m = json.loads(EX10.read_text("utf-8"))
    m = copy.deepcopy(m)
    del m["presets"]["en-65"]["primary_image"]          # en-65 extends default and redeclares appearance (a3, e3)
    return m


def test_inherited_image_not_applied_gives_way_to_the_automatic_one():
    m = _m()
    assert m["presets"]["default"]["primary_image"] == "a-appearance-a1-clara-mercier-0-face-unge"
    assert preset_primary_image(m, "en-65") == "a-appearance-a3-face-2u2o"


def test_inherited_image_still_applied_is_kept():
    m = _m()                                             # « fr » extends default and applies its appearance unchanged
    assert preset_primary_image(m, "fr") == "a-appearance-a1-clara-mercier-0-face-unge"


def test_own_image_unchanged():
    m = _m()
    assert preset_primary_image(m, "en-12") == "a-appearance-a2-gemini-generated-image-y46-2inr"
    assert preset_primary_image(m, "default") == "a-appearance-a1-clara-mercier-0-face-unge"
