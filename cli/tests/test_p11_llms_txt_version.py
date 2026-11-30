"""P11 (1.2.4): `llms.txt` carried neither version nor date. It now says the format version, the tools' version and the day it
was last updated, on one line under its summary; the versions follow cof-cli's own (a release that bumps them updates the line,
or this test fails)."""
import re
from datetime import date
from pathlib import Path

from cof_cli import SPEC_VERSION, __version__

LLMS = Path(__file__).resolve().parents[2] / "llms.txt"


def test_llms_txt_says_version_and_date():
    text = LLMS.read_text("utf-8")
    m = re.search(r"^Format: COF (\S+) · tools: (\S+) \([^)]*\) · this file: (\d{4}-\d{2}-\d{2})$", text, re.M)
    assert m, "no « Format: COF … · tools: … · this file: YYYY-MM-DD » line"
    assert m.group(1) == SPEC_VERSION and m.group(2) == __version__, m.groups()
    date.fromisoformat(m.group(3))
    head = text.split("\n## ", 1)[0]
    assert text.index(m.group(0)) < len(head) and text.index(m.group(0)) > text.index("\n> ")   # under the summary, before the links
