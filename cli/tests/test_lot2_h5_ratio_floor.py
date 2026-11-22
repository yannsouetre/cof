"""Lot 2 (1.2.3.2), H5 (CLI review F9): the anti zip-bomb ratio (100:1) was applied to every member, so a few KiB of repetitive JSON in a
valid folder gave a `.cof` that `cof validate` refused (and the ratio error, structural, hid every other finding). The ratio is now
checked above 1 MiB uncompressed — the floor the platform import already used — and the message gives the size; a real bomb is still
refused."""
from __future__ import annotations

import json
import shutil
import zipfile
from pathlib import Path

from cof_cli.cli import main
from cof_cli.container import MAX_RATIO, RATIO_FLOOR, inspect

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples" / "01-clara-text-only"


def _packed_with(tmp: Path, extra: dict[str, bytes], capsys) -> Path:
    d = tmp / "clara"
    shutil.copytree(EX, d)
    for rel, b in extra.items():
        (d / rel).parent.mkdir(parents=True, exist_ok=True)
        (d / rel).write_bytes(b)
    out = tmp / "clara.cof"
    assert main(["pack", str(d), "-o", str(out)]) == 0, capsys.readouterr()
    capsys.readouterr()
    return out


def test_small_repetitive_json_is_not_a_bomb(tmp_path, capsys):
    rep = json.dumps([{"kind": "moment", "gist": "the same line"}] * 2000).encode()      # ~90 KB, deflates far beyond 100:1
    out = _packed_with(tmp_path, {"notes/repetitive.json": rep}, capsys)
    with zipfile.ZipFile(out) as z:
        i = z.getinfo("notes/repetitive.json")
        assert i.file_size / i.compress_size > MAX_RATIO and i.file_size < RATIO_FLOOR
    assert not [e for e in inspect(out)["errors"] if "ratio" in e]
    main(["validate", str(out)])
    assert "compression ratio" not in capsys.readouterr().out


def test_a_large_bomb_is_still_refused(tmp_path, capsys):
    out = _packed_with(tmp_path, {"notes/zeros.json": b"0" * (RATIO_FLOOR * 3)}, capsys)
    errs = [e for e in inspect(out)["errors"] if "ratio" in e]
    assert len(errs) == 1 and "notes/zeros.json" in errs[0] and "3,145,728 bytes" in errs[0], errs
    assert main(["validate", str(out)]) == 1
    assert "suspicious compression ratio" in capsys.readouterr().out
