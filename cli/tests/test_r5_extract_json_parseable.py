"""Suite of relevé 3 (packet 3): `cof extract --json` printed its notes (« NOTE psyche nodes not carried … », the purges, « … extracted
to: … ») before the JSON report, so stdout was not one JSON document. With --json the lines go into `info.extract_notes` and the folder
into `info.extracted_to`; without --json nothing changes."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EX10 = ROOT / "spec" / "examples" / "10-clara-mercier"


def run(*args):
    return subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", *map(str, args)],
                          capture_output=True, text=True, cwd=ROOT / "cli")


def test_extract_json_is_one_document(tmp_path):
    out = tmp_path / "x"
    r = run("extract", EX10, "--preset", "en-12", "-o", out, "--json", "--all-audiences")
    assert r.returncode == 0, r.stdout + r.stderr
    doc = json.loads(r.stdout)                                   # raised before: the notes came first
    notes = doc["info"]["extract_notes"]
    assert doc["info"]["extracted_to"] == str(out) and any("psyche nodes not carried" in n for n in notes) and any("--all-audiences" in n for n in notes)
    assert (out / "manifest.json").is_file()


def test_extract_without_json_still_says_it(tmp_path):
    r = run("extract", EX10, "--preset", "en-12", "-o", tmp_path / "x")
    assert r.returncode == 0 and "NOTE   psyche nodes not carried" in r.stdout and "preset en-12 extracted to:" in r.stdout, r.stdout + r.stderr
