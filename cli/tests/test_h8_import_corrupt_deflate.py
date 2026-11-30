"""H8 (1.2.4, review of the command line, F12): `cof import` of a platform export whose zip holds a member with corrupt deflate
data ended on a Python traceback (`zlib.error: Error -3 while decompressing data`). The reader of the archive's members caught
the zip errors and OSError, not the errors of the decompressor itself (zlib.error, and EOFError for a stream cut short). Now
such a member is reported « unreadable » and skipped like any other unreadable entry; a CHARX, which is one character, is
refused whole with that reason; `--inspect` lists what it can read. Never a traceback.
"""
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CLI = ROOT / "cli"
TAVERN = ROOT / "tests" / "fixtures" / "platform-import" / "Wren_Calloway_TavernHistory.zip"


def cof(*args, cwd=None):
    return subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", *map(str, args)],
                          capture_output=True, text=True, cwd=cwd)


def _corrupt_first_member(src_members: dict, dest: Path, how: str = "flip") -> None:
    """Writes `src_members` deflated into `dest`, then damages the compressed data of the first member: `flip` scrambles
    bytes in the middle (zlib.error), `cut` replaces the end of its data with a stored member's start (EOFError)."""
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as d:
        for n, b in src_members.items():
            d.writestr(n, b)
    data = bytearray(dest.read_bytes())
    i = zipfile.ZipFile(dest).infolist()[0]
    off = i.header_offset + 30 + len(i.filename.encode()) + len(i.extra)
    if how == "flip":
        for k in range(off + 10, off + min(i.compress_size - 2, 60)):
            data[k] ^= 0x5A
    else:                                                           # a deflate stream whose final block never comes
        for k in range(off + i.compress_size // 2, off + i.compress_size):
            data[k] = 0
    dest.write_bytes(bytes(data))


def _tavern_members() -> dict:
    with zipfile.ZipFile(TAVERN) as z:
        return {n: z.read(n) for n in z.namelist()}


def test_platform_export_with_a_corrupt_member_is_reported_not_a_traceback(tmp_path):
    bad = tmp_path / "bad.zip"
    _corrupt_first_member(_tavern_members(), bad)
    r = cof("import", bad, "-o", tmp_path / "out")
    assert "Traceback" not in r.stderr and "zlib.error" not in r.stderr, r.stderr
    said = r.stdout + r.stderr
    assert "unreadable" in said, said
    # the second conversation of the export is still read
    assert r.returncode == 0, said


def test_cut_stream_is_reported_too(tmp_path):
    bad = tmp_path / "cut.zip"
    _corrupt_first_member(_tavern_members(), bad, how="cut")
    r = cof("import", bad, "-o", tmp_path / "out")
    assert "Traceback" not in r.stderr, r.stderr


def test_inspect_does_not_crash(tmp_path):
    bad = tmp_path / "bad.zip"
    _corrupt_first_member(_tavern_members(), bad)
    r = cof("import", "--inspect", bad)
    assert "Traceback" not in r.stderr, r.stderr
    assert r.returncode == 0


def test_charx_with_a_corrupt_member_is_refused_cleanly(tmp_path):
    card = (b'{"spec": "chara_card_v3", "spec_version": "3.0", "data": {"name": "Zorbel", "description": "A lighthouse keeper.",'
            b' "first_mes": "Hello.", "personality": "", "scenario": "", "mes_example": "", "creator_notes": "",'
            b' "system_prompt": "", "post_history_instructions": "", "alternate_greetings": [], "tags": [], "creator": "",'
            b' "character_version": "", "extensions": {}, "group_only_greetings": []}}')
    bad = tmp_path / "zorbel.charx"
    _corrupt_first_member({"card.json": card * 20}, bad)
    r = cof("import", bad, "-o", tmp_path / "out", "--adult")
    assert "Traceback" not in r.stderr and "zlib.error" not in r.stderr, r.stderr
    assert r.returncode != 0
    assert "unreadable" in r.stdout + r.stderr
    assert not (tmp_path / "out").exists()


def test_a_corrupt_lzma_member_too(tmp_path):
    """Review of 30 Nov.: the LZMA decompressor has its own error class (bz2 raises OSError, already caught)."""
    bad = tmp_path / "lzma.zip"
    with zipfile.ZipFile(bad, "w", zipfile.ZIP_LZMA) as d:
        for n, b in _tavern_members().items():
            d.writestr(n, b)
    data = bytearray(bad.read_bytes())
    i = zipfile.ZipFile(bad).infolist()[0]
    off = i.header_offset + 30 + len(i.filename.encode()) + len(i.extra)
    for k in range(off + 10, off + min(i.compress_size - 2, 60)):
        data[k] ^= 0x5A
    bad.write_bytes(bytes(data))
    r = cof("import", bad, "-o", tmp_path / "out")
    assert "Traceback" not in r.stderr and "LZMAError" not in r.stderr.replace("unreadable (LZMAError)", ""), r.stderr
    assert "unreadable" in r.stdout + r.stderr
