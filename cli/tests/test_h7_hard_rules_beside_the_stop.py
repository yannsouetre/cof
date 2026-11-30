"""H7 follow-up (review of 30 Nov.): `merge` and `export` stop on a manifest whose structure has the wrong JSON type (H7) —
but that stop came before the hard rules, so a real person without consent, a licensed character or « hard rules could not
be checked » were no longer said there, while 6212892 said them (review of 18 Nov.: a schema error never hides the hard
rules). The hard-rule lines are now printed beside the stop; the command still refuses and writes nothing."""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
HR = ROOT / "tests" / "fixtures" / "hardrules"
EX01 = ROOT / "spec" / "examples" / "01-clara-text-only"

CASES = [  # fixture, mutation, command, a line that must be said
    ("f07c-control-fictional-false-bool-expired-consent", "ip", "export", "hard rule 2 (real persons)"),
    ("f01-franchise-original-true", "assets", "export", "hard rule 3 (licensed characters)"),
    ("f06-real-person-explicit-memory-no-intimate-scope", "permissions", "merge", "hard rules (minors, real persons' consent) could not be checked"),
    ("f12-age-override-value-string-16", "identities", "export", "hard rules (minors, real persons' consent) could not be checked"),
]
MUT = {"ip": lambda m: m["tags"].__setitem__("ip", "x"), "assets": lambda m: m.__setitem__("assets", {"a": 1}),
       "permissions": lambda m: m["rights"].__setitem__("permissions", "x"), "identities": lambda m: m.__setitem__("identities", "x")}


def cof(*args, cwd):
    return subprocess.run([sys.executable, "-c", "import sys; from cof_cli.cli import main; sys.exit(main())", *map(str, args)],
                          capture_output=True, text=True, cwd=cwd, env={"PYTHONPATH": str(ROOT / "cli"), "PATH": "/usr/bin:/bin"})


@pytest.mark.parametrize("fx,mut,cmd,said", CASES)
def test_hard_rules_said_beside_the_structural_stop(tmp_path, fx, mut, cmd, said):
    d = tmp_path / "d"
    shutil.copytree(HR / fx, d)
    m = json.loads((d / "manifest.json").read_text("utf-8"))
    MUT[mut](m)
    (d / "manifest.json").write_text(json.dumps(m), "utf-8")
    o = tmp_path / "out"
    args = ["merge", d, EX01, "-o", o] if cmd == "merge" else ["export", d, "--format", "card", "-o", o]
    r = cof(*args, cwd=tmp_path)
    out = r.stdout + r.stderr
    assert r.returncode == 1 and "Traceback" not in out, out[-1500:]
    assert "not conformant" in out and said in out, out
    assert out.index(said) < out.index("not conformant"), out    # the hard rule first, then the stop
    assert not o.exists()

