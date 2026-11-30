"""I14 (1.2.4, Clara 5 000, 19 Nov.): the rule « a contradiction carries exactly two `conflicts` links » appeared only with the
validation of the whole file (`cof psyche add` printed the full report, then « not added »). The write path now says it at
once, before anything is read or written. (`cof psyche propose` already checked `between`; `cof draft build` keeps the
first two sides and drops a contradiction with fewer — both unchanged.)"""
import hashlib
import shutil
from pathlib import Path

import pytest

from cof_cli.cli import main

ROOT = Path(__file__).resolve().parents[2]
EX10 = ROOT / "spec" / "examples" / "10-clara-mercier"


def digest(d: Path) -> str:
    return hashlib.sha256(b"".join(f.read_bytes() for f in sorted(d.rglob("*")) if f.is_file())).hexdigest()


@pytest.mark.parametrize("sides", [1, 3])
def test_the_rule_is_said_before_the_validation(tmp_path, capsys, sides):
    d = tmp_path / "c"; shutil.copytree(EX10, d)
    before = digest(d)
    links = [x for t in ("val1", "val2", "val3")[:sides] for x in ("--link", f"conflicts=psyche/{t}")]
    capsys.readouterr()
    assert main(["psyche", "add", str(d), "--kind", "contradiction", "--gist", "en=Wants and refuses", *links]) == 2
    out = capsys.readouterr()
    assert f"exactly two `conflicts` links (given: {sides})" in out.err
    assert "completeness:" not in out.out                          # no full report: the rule is said first
    assert digest(d) == before


def test_two_sides_are_added(tmp_path):
    d = tmp_path / "c"; shutil.copytree(EX10, d)
    assert main(["psyche", "add", str(d), "--kind", "contradiction", "--gist", "en=Wants and refuses",
                 "--link", "conflicts=psyche/val1", "--link", "conflicts=psyche/val2"]) == 0
