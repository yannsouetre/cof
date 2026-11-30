"""P14 (1.2.4): test files named folders of one machine by default (the released 1.2.2 CLI under a session folder, the gallery
under the session's outputs); they skipped elsewhere, but an environment variable says it better: COF_REL_CLI (the released
1.2.2 CLI) and COF_GALLERY_DIR (the gallery's .cof files). No test of the command line names a machine folder any more."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
MACHINE = ("/home/" + "claude", "/mnt/" + "user-data", "cof-work/" + "cof-psyche")


def test_no_test_names_a_machine_folder():
    hits = [f"{f.name}:{i}" for f in sorted(HERE.glob("*.py")) for i, line in enumerate(f.read_text("utf-8").splitlines(), 1)
            if any(m in line for m in MACHINE)]
    assert not hits, hits
