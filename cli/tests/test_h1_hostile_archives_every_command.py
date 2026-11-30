"""H1 (1.2.4, review of the command line, F6): the commands other than `cof validate` opened an archive without the checks
`validate` applies. Since lot 2 every command that unpacks applies the expansion ceiling, and refuses a duplicate or an
encrypted entry (guard_archive). What remained, verified on be53144: a member with an unknown compression method, or with
damaged compressed data, ended EVERY command on a Python traceback (NotImplementedError, zlib.error), `cof validate` included;
and `cof info` read a file with a duplicate or encrypted member as if nothing were wrong. Now every command refuses such an
archive with one line naming the entry, and `cof validate` reports it as an error.
"""
import os
import shutil
import struct
import subprocess
import sys
import warnings
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "spec" / "examples" / "01-clara-text-only"
TARGET = "elements/personality/p1/card.json"

COMMANDS = {
    "validate": ["validate", "{f}"], "unpack": ["unpack", "{f}", "-o", "{o}"], "tokens": ["tokens", "{f}"], "info": ["info", "{f}"],
    "export soul": ["export", "{f}", "--format", "soul", "-o", "{o}"], "export card": ["export", "{f}", "--format", "card", "-o", "{o}.json"],
    "extract": ["extract", "{f}", "--preset", "default", "-o", "{o}"], "merge": ["merge", "{f}", "{good}", "-o", "{o}"],
    "select": ["select", "{f}", "--context", "bonjour"], "psyche text": ["psyche", "text", "{f}"], "diff": ["diff", "{f}", "{good}"],
    "memory add": ["memory", "add", "{f}", "--gist", "fr=Un souvenir.", "--age", "30"],
}


def cof(*args, cwd=None):
    return subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", *map(str, args)],
                          capture_output=True, text=True, cwd=cwd, timeout=120,
                          env=dict(os.environ, PYTHONPATH=str(ROOT / "cli") + os.pathsep + os.environ.get("PYTHONPATH", "")))


@pytest.fixture(scope="module")
def archives(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("h1")
    src = tmp / "src"
    shutil.copytree(EXAMPLE, src)
    good = tmp / "good.cof"
    assert cof("pack", src, "-o", good).returncode == 0
    data = good.read_bytes()
    info = zipfile.ZipFile(good).getinfo(TARGET)
    assert info.compress_type == zipfile.ZIP_DEFLATED

    def central(b: bytearray) -> int:
        i = 0
        while True:
            i = b.find(b"PK\x01\x02", i)
            nl = struct.unpack("<H", b[i + 28:i + 30])[0]
            if bytes(b[i + 46:i + 46 + nl]) == TARGET.encode():
                return i
            i += 4

    out = {"good": good}
    b = bytearray(data)                                       # an unknown compression method (99), in both headers
    c = central(b); b[c + 10:c + 12] = struct.pack("<H", 99); b[info.header_offset + 8:info.header_offset + 10] = struct.pack("<H", 99)
    (tmp / "method.cof").write_bytes(bytes(b)); out["method"] = tmp / "method.cof"
    b = bytearray(data)                                       # damaged deflate data
    off = info.header_offset + 30 + len(info.filename.encode()) + len(info.extra)
    for k in range(off + 5, off + min(info.compress_size - 1, 40)):
        b[k] ^= 0x5A
    (tmp / "corrupt.cof").write_bytes(bytes(b)); out["corrupt"] = tmp / "corrupt.cof"
    with zipfile.ZipFile(good) as s, zipfile.ZipFile(tmp / "dup.cof", "w") as d, warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for i in s.infolist():
            d.writestr(i, s.read(i.filename))
            if i.filename == TARGET:
                d.writestr(i, s.read(i.filename))
    out["dup"] = tmp / "dup.cof"
    b = bytearray(data)                                       # the encryption flag
    c = central(b)
    b[c + 8:c + 10] = struct.pack("<H", struct.unpack("<H", b[c + 8:c + 10])[0] | 1)
    b[info.header_offset + 6:info.header_offset + 8] = struct.pack("<H", struct.unpack("<H", b[info.header_offset + 6:info.header_offset + 8])[0] | 1)
    (tmp / "enc.cof").write_bytes(bytes(b)); out["enc"] = tmp / "enc.cof"
    b = bytearray(data)                                       # a wrong CRC-32 in both headers (zipfile raises BadZipFile at the end)
    c = central(b); b[c + 16] ^= 0xFF; b[info.header_offset + 14] ^= 0xFF
    (tmp / "crc.cof").write_bytes(bytes(b)); out["crc"] = tmp / "crc.cof"
    return tmp, out


WORDS = {"method": "compression method", "corrupt": "unreadable", "dup": "duplicate entry", "enc": "encrypted entry", "crc": "unreadable"}


@pytest.mark.parametrize("kind", ["method", "corrupt", "dup", "enc", "crc"])
@pytest.mark.parametrize("cmd", list(COMMANDS))
def test_every_command_refuses_without_a_traceback(archives, kind, cmd):
    if cmd == "info" and kind in ("corrupt", "crc"):
        pytest.skip("`cof info` reads the manifest only: damaged data in another member is not seen (nothing is decompressed)")
    tmp, a = archives
    f = tmp / f"{kind}-{cmd.replace(' ', '_')}.cof"
    shutil.copyfile(a[kind], f)
    o = tmp / f"out-{kind}-{cmd.replace(' ', '_')}"
    args = [x.format(f=f, o=o, good=a["good"]) for x in COMMANDS[cmd]]
    r = cof(*args, cwd=tmp)
    assert "Traceback" not in r.stderr, r.stderr[-1500:]
    assert r.returncode != 0, (r.stdout[-500:], r.stderr[-500:])
    assert WORDS[kind] in (r.stdout + r.stderr), (r.stdout[-800:], r.stderr[-800:])
    assert TARGET in (r.stdout + r.stderr)
    if cmd == "memory add":
        assert f.read_bytes() == a[kind].read_bytes()         # the file it was asked to change is left as it was
