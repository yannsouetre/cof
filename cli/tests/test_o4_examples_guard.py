"""O4 (1.2.4): the test suite fails when a test writes into the repository's examples (tests/conftest.py). Checked here on a
throw-away copy: an inner pytest session, guarding a temporary folder, runs one test that rewrites a file there — the inner
session must fail and name the file; a test that only reads it must pass.
"""
import os
import subprocess
import sys
from pathlib import Path

CONFTEST = Path(__file__).with_name("conftest.py")


def _inner(tmp: Path, body: str) -> subprocess.CompletedProcess:
    guarded = tmp / "examples"
    guarded.mkdir()
    (guarded / "manifest.json").write_text('{"name": "Clara"}', "utf-8")
    suite = tmp / "suite"
    suite.mkdir()
    (suite / "conftest.py").write_text(CONFTEST.read_text("utf-8"), "utf-8")
    (suite / "test_inner.py").write_text(f"from pathlib import Path\nG = Path({str(guarded)!r})\n\ndef test_x():\n{body}\n", "utf-8")
    env = dict(os.environ, COF_TEST_GUARD_ROOTS=str(guarded))
    return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", str(suite)], cwd=tmp, env=env,
                          capture_output=True, text=True)


def test_a_test_that_rewrites_an_example_fails_the_session(tmp_path):
    r = _inner(tmp_path, "    (G / 'manifest.json').write_text('{\"name\": \"rewritten\"}')")
    assert r.returncode != 0, r.stdout
    assert "a test wrote into the repository's examples" in r.stdout and "changed:" in r.stdout and "manifest.json" in r.stdout


def test_an_added_file_is_named_too(tmp_path):
    r = _inner(tmp_path, "    (G / 'x.cof').write_bytes(b'PK')")
    assert r.returncode != 0 and "added:" in r.stdout and "x.cof" in r.stdout, r.stdout


def test_a_test_that_only_reads_passes(tmp_path):
    r = _inner(tmp_path, "    assert 'Clara' in (G / 'manifest.json').read_text()")
    assert r.returncode == 0, r.stdout + r.stderr
