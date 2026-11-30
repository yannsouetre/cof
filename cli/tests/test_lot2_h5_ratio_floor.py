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


# ---- review of lot 2, F-6: what the per-entry floor lost — the archive as a whole, before anything is written ----
import os
import pytest
from cof_cli.container import ContainerError, EXPAND_BASE, EXPAND_PER_BYTE, TOTAL_FLOOR, unpack

GALLERY = Path(os.environ["COF_GALLERY_DIR"]) if os.environ.get("COF_GALLERY_DIR") else None   # P14: the gallery's .cof files, when given


def _bomb(tmp: Path, capsys, n: int, pad: int = 0) -> Path:
    """A valid packed Clara plus `n` entries of exactly 1 MiB of zeros (each AT the per-entry floor, never above it) and, with `pad`,
    that many bytes of stored noise to bring the total ratio under 100:1 (the padded bomb the absolute ceiling stops)."""
    src = _packed_with(tmp, {}, capsys)
    out = tmp / f"bomb-{n}-{pad}.cof"
    with zipfile.ZipFile(src) as zi, zipfile.ZipFile(out, "w") as zo:
        for i in zi.infolist():
            zo.writestr(i, zi.read(i.filename))
        blob = b"\0" * RATIO_FLOOR
        for k in range(n):
            zo.writestr(zipfile.ZipInfo(f"files/pad/z{k:05d}.txt"), blob, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        if pad:
            zo.writestr(zipfile.ZipInfo("files/pad/noise.bin"), os.urandom(pad), compress_type=zipfile.ZIP_STORED)
    return out


def _du(p: Path) -> int:
    return sum(f.stat().st_size for f in p.rglob("*") if f.is_file())


def test_many_entries_at_the_floor_are_a_bomb_in_all(tmp_path, capsys):
    out = _bomb(tmp_path, capsys, 300)                       # ≈ 350 KB that expand to 315 MB (1.2.2 refused it; 1.2.3.2's first floor did not)
    assert out.stat().st_size < 1_000_000
    errs = [e for e in inspect(out)["errors"] if "ratio" in e]
    assert len(errs) == 1 and "in all" in errs[0], errs
    assert main(["validate", str(out)]) == 1
    assert "suspicious compression ratio in all" in capsys.readouterr().out


def test_nothing_is_written_before_the_check(tmp_path, capsys):
    out = _bomb(tmp_path, capsys, 300)
    dest = tmp_path / "dest"
    with pytest.raises(ContainerError, match="not opened"):
        unpack(out, dest)
    assert _du(dest) == 0                                    # not one byte: the rules are read from the central directory first


def test_a_padded_bomb_meets_the_ceiling(tmp_path, capsys):
    out = _bomb(tmp_path, capsys, 120, pad=1_400_000)        # ≈ 1.8 MB, 127 MB in all: under 100:1 in all, above 64 MiB + 16 × its size
    st = inspect(out)
    assert st["uncompressed"] / st["compressed"] < MAX_RATIO
    assert st["uncompressed"] > EXPAND_BASE + EXPAND_PER_BYTE * out.stat().st_size
    errs = [e for e in st["errors"] if "may expand to" in e]
    assert len(errs) == 1, st["errors"]
    assert main(["validate", str(out)]) == 1


@pytest.mark.parametrize("argv", [
    ["export", "{f}", "--format", "soul", "-o", "{t}/o.md"],
    ["export", "{f}", "--format", "agent", "-o", "{t}/agent"],
    ["merge", "{f}", "{f}", "-o", "{t}/m"],
    ["tokens", "{f}"],
    ["select", "{f}"],
    ["extract", "{f}", "--preset", "default", "-o", "{t}/x"],
    ["info", "{f}"],
    ["diff", "{f}", "{f}"],
    ["unpack", "{f}", "-o", "{t}/u"],
])
def test_every_command_that_unpacks_goes_through_the_check(tmp_path, capsys, argv, monkeypatch):
    """`cof export`, `merge`, `tokens` and `select` unpacked without the archive's check (review of lot 2, F-6): every command that
    reads members refuses the bomb before writing anything — nothing in the temporary folder, nothing in the output."""
    out = _bomb(tmp_path, capsys, 300)
    tmpd = tmp_path / "tmp"; tmpd.mkdir()
    monkeypatch.setenv("TMPDIR", str(tmpd))
    import tempfile; monkeypatch.setattr(tempfile, "tempdir", str(tmpd))
    work = tmp_path / "w"; work.mkdir()
    rc = main([a.replace("{f}", str(out)).replace("{t}", str(work)) for a in argv])
    text = capsys.readouterr()
    assert rc != 0, (argv, text)
    assert "compression ratio in all" in text.out + text.err, (argv, text)
    assert _du(tmpd) == 0 and _du(work) == 0


def test_legitimate_files_still_pass(tmp_path, capsys):
    """The nine examples (packed), the three samples and the 25 gallery files: none meets the new rules."""
    files = []
    for d in sorted((ROOT / "spec" / "examples").iterdir()):
        if (d / "manifest.json").is_file():
            c = tmp_path / d.name                            # `cof pack` writes in its folder: a copy, never spec/examples
            shutil.copytree(d, c)
            o = tmp_path / (d.name + ".cof")
            assert main(["pack", str(c), "-o", str(o)]) == 0, d
            files.append(o)
    files += sorted((ROOT / "viewer" / "samples").glob("*.cof"))
    if GALLERY and GALLERY.is_dir():
        g = sorted(GALLERY.glob("*.cof"))
        assert len(g) == 25
        files += g
    capsys.readouterr()
    assert len(files) >= 12
    for f in files:
        bad = [e for e in inspect(f)["errors"] if "ratio" in e or "expand" in e or "4 GiB" in e]
        assert not bad, (f.name, bad)
