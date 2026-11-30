"""H7 (F11 of the CLI review): `extract`, `merge`, `select` and `tokens` (and, before 1.2.3, `export` and `psyche text`)
ended with a Python traceback on a folder whose manifest has a field of the wrong JSON type. Every command that reads the
model now checks the manifest's types first and stops with one sentence, nothing written."""
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

from cof_cli.container import MIMETYPE

ROOT = Path(__file__).resolve().parents[2]
EX01 = ROOT / "spec" / "examples" / "01-clara-text-only"

MUTATIONS = {
    "presets-list": lambda m: m.__setitem__("presets", [1, 2]),
    "preset-string": lambda m: m["presets"].__setitem__("default", "x"),
    "elements-string": lambda m: m.__setitem__("elements", "x"),
    "variants-list": lambda m: m["elements"]["personality"].__setitem__("variants", [1]),
    "identities-string": lambda m: m.__setitem__("identities", "x"),
    "slots-string": lambda m: m["presets"]["default"].__setitem__("slots", "x"),
    "assets-object": lambda m: m.__setitem__("assets", {"a": 1}),
    "asset-string": lambda m: m.__setitem__("assets", ["x"]),
    "rights-string": lambda m: m.__setitem__("rights", "x"),
    "tags-string": lambda m: m.__setitem__("tags", "x"),
    "manifest-list": None,
}
COMMANDS = {
    "export card": ["export", "{d}", "--format", "card", "-o", "{o}/c.json"],
    "export agent": ["export", "{d}", "--format", "agent", "-o", "{o}/ag"],
    "extract": ["extract", "{d}", "--preset", "default", "-o", "{o}/ex"],
    "merge": ["merge", "{d}", str(EX01), "-o", "{o}/mg"],
    "select": ["select", "{d}", "--context", "bonjour"],
    "tokens": ["tokens", "{d}"],
    "psyche text": ["psyche", "text", "{d}"],
    "info": ["info", "{c}"],
}


def cof(*args):
    return subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", *map(str, args)],
                          capture_output=True, text=True, cwd=ROOT / "cli")


@pytest.fixture(scope="module", params=list(MUTATIONS))
def broken(request, tmp_path_factory):
    tmp = tmp_path_factory.mktemp("h7")
    d = tmp / "d"
    shutil.copytree(EX01, d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    f = MUTATIONS[request.param]
    if f:
        f(m)
    else:
        m = [m]
    (d / "manifest.json").write_text(json.dumps(m), "utf-8")
    c = tmp / "c.cof"                                               # the same manifest in an archive, for `cof info`
    with zipfile.ZipFile(c, "w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"), MIMETYPE)
        for p in sorted(d.rglob("*")):
            if p.is_file():
                z.write(p, str(p.relative_to(d)), compress_type=zipfile.ZIP_DEFLATED)
    return request.param, d, c, tmp


@pytest.mark.parametrize("cmd", list(COMMANDS))
def test_mistyped_manifest_is_one_sentence(broken, cmd):
    kind, d, c, tmp = broken
    o = tmp / f"out-{cmd.replace(' ', '-')}"
    o.mkdir(exist_ok=True)
    r = cof(*[x.format(d=d, c=c, o=o) for x in COMMANDS[cmd]])
    out = r.stdout + r.stderr
    assert "Traceback" not in out, out[-1500:]
    assert r.returncode == 1, out
    assert ("not conformant" in out and "cof validate" in out) or "must hold a JSON object" in out, out   # read_manifest's own sentence
    assert not any(o.iterdir()), list(o.iterdir())                  # nothing written


def test_a_conformant_file_is_not_stopped(tmp_path):
    r = cof("tokens", EX01)
    assert r.returncode == 0 and "not conformant" not in r.stdout + r.stderr
