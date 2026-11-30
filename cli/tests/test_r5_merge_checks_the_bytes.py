"""Relevé 4 of 30 Nov. (Prototypes), packet 2: `cof merge` kept one copy of two assets declaring the same `sha256`, without
checking it — an image whose declared digest was stale (or false) replaced another character's image. The digest is now
computed from the file; files that are really the same are still kept once."""
import hashlib
import json
import shutil
from pathlib import Path

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX03 = ROOT / "spec" / "examples" / "03-clara-photos"


def first_image(d: Path) -> str:
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    return next(a["path"] for a in m["assets"] if str(a.get("mediaType", "")).startswith("image/") and a.get("path"))


def digests(d: Path) -> set:
    return {hashlib.sha256(f.read_bytes()).hexdigest() for f in d.rglob("*") if f.is_file() and f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")}


def test_a_false_declared_digest_does_not_drop_an_image(tmp_path):
    a, b = tmp_path / "a", tmp_path / "b"
    shutil.copytree(EX03, a); shutil.copytree(EX03, b)
    rel = first_image(b)
    other = (a / rel).read_bytes()[:-16] + b"another picture!"           # other bytes, same declared sha256 in b's manifest
    (b / rel).write_bytes(other)
    out = tmp_path / "m"
    assert main(["merge", str(a), str(b), "-o", str(out)]) == 0
    have = digests(out)
    assert hashlib.sha256(other).hexdigest() in have                    # b's picture is in the merged folder
    assert hashlib.sha256((a / rel).read_bytes()).hexdigest() in have   # and a's too


def test_really_identical_files_are_still_kept_once(tmp_path):
    a, b = tmp_path / "a", tmp_path / "b"
    shutil.copytree(EX03, a); shutil.copytree(EX03, b)
    out = tmp_path / "m"
    assert main(["merge", str(a), str(b), "-o", str(out)]) == 0
    files = [f for f in out.rglob("*") if f.is_file() and f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp") and f.parent.name != "Thumbnails"]
    assert len(files) == len({hashlib.sha256(f.read_bytes()).hexdigest() for f in files})   # no duplicate bytes
