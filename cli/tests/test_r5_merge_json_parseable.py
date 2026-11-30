"""Relevé 3 of 30 Nov. (Prototypes), packet 2: `cof merge --json` printed « merged into: … » before the JSON report, so stdout
was not one JSON document. The folder is now given in the report (`info.merged_into`)."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EX = ROOT / "spec" / "examples"


def test_merge_json_is_one_document(tmp_path):
    out = tmp_path / "m"
    r = subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", "merge",
                        str(EX / "01-clara-text-only"), str(EX / "04-martien"), "-o", str(out), "--json"],
                       capture_output=True, text=True, cwd=ROOT / "cli")
    assert r.returncode == 0, r.stdout + r.stderr
    doc = json.loads(r.stdout)                                     # raised before: « merged into: … » came first
    assert doc["info"]["merged_into"] == str(out) and isinstance(doc["info"]["merge_notes"], list)
    assert (out / "manifest.json").is_file()


def test_merge_without_json_still_says_where(tmp_path):
    from cof_cli.cli import main
    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        assert main(["merge", str(EX / "01-clara-text-only"), str(EX / "04-martien"), "-o", str(tmp_path / "m")]) == 0
    assert f"merged into: {tmp_path / 'm'}" in buf.getvalue()
