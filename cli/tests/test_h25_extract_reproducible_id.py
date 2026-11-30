"""H25 (1.2.4, reported by the conversation Clara 5 000 on 19 Nov.): `cof extract` gave the slice a NEW RANDOM id at every run —
two extractions of the same preset of the same file never had the same id (the parent is noted in `provenance.source`,
`cof:<id>#tags=en`). A file published from an extraction changed identity each time it was rebuilt. Now the id of a slice is
derived from what defines it — the source file's id, the selection (preset, character or tags) and the options that change
its content (--all-audiences, --keep-personal, --no-risk): the same extraction gives the same id, another one another id,
and it is never the source's id (SPEC § 7: « new `id` »). It stays a ULID (26 characters of Crockford base32).
"""
import json
import re
import shutil
from pathlib import Path

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX10 = ROOT / "spec" / "examples" / "10-clara-mercier"
ULID = re.compile(r"^[0-9A-HJKMNP-TV-Z]{26}$")


def _ex(tmp: Path, name: str, *args) -> dict:
    out = tmp / name
    assert main(["extract", str(EX10), *args, "-o", str(out)]) == 0
    return json.loads((out / "manifest.json").read_text("utf-8"))


def test_the_same_extraction_gives_the_same_id(tmp_path):
    a = _ex(tmp_path, "a", "--tag", "en")
    b = _ex(tmp_path, "b", "--tag", "en")
    assert a["id"] == b["id"]
    assert ULID.match(a["id"]), a["id"]
    src = json.loads((EX10 / "manifest.json").read_text("utf-8"))["id"]
    assert a["id"] != src
    assert f"cof:{src}#tags=en" in a["provenance"]["source"]


def test_another_selection_or_option_gives_another_id(tmp_path):
    ids = {
        "tag en": _ex(tmp_path, "t1", "--tag", "en")["id"],
        "tag fr": _ex(tmp_path, "t2", "--tag", "fr")["id"],
        "tags en+age-65": _ex(tmp_path, "t3", "--tag", "en", "--tag", "age-65")["id"],
        "preset fr": _ex(tmp_path, "p1", "--preset", "fr")["id"],
        "preset fr, all audiences": _ex(tmp_path, "p2", "--preset", "fr", "--all-audiences")["id"],
        "preset fr, keep personal": _ex(tmp_path, "p3", "--preset", "fr", "--keep-personal")["id"],
        "preset fr, no risk": _ex(tmp_path, "p4", "--preset", "fr", "--no-risk")["id"],
        "character id1": _ex(tmp_path, "i1", "--identity", "id1")["id"],
    }
    assert len(set(ids.values())) == len(ids), ids
    assert all(ULID.match(x) for x in ids.values()), ids


def test_tag_order_does_not_matter(tmp_path):
    assert _ex(tmp_path, "a", "--tag", "en", "--tag", "age-65")["id"] == _ex(tmp_path, "b", "--tag", "age-65", "--tag", "en")["id"]


def test_from_the_cof_file_or_the_folder_alike(tmp_path):
    d = tmp_path / "src"; shutil.copytree(EX10, d)
    f = tmp_path / "clara.cof"
    assert main(["pack", str(d), "-o", str(f)]) == 0
    o1, o2 = tmp_path / "o1", tmp_path / "o2"
    assert main(["extract", str(d), "--preset", "fr", "-o", str(o1)]) == 0
    assert main(["extract", str(f), "--preset", "fr", "-o", str(o2)]) == 0
    assert json.loads((o1 / "manifest.json").read_text())["id"] == json.loads((o2 / "manifest.json").read_text())["id"]


def test_a_tag_given_twice_is_the_same_selection(tmp_path):
    assert _ex(tmp_path, "a", "--tag", "en")["id"] == _ex(tmp_path, "b", "--tag", "en", "--tag", "en")["id"]
