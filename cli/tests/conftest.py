"""Guard of the test suite (O4, 1.2.4): the repository's examples are never written by a test.

Twice (18 and 19 Nov. 2026) tests ran a command that writes in place (`cof pack`, `cof validate` with a recompute, `cof draft
build`) on `spec/examples/…` itself, and rewrote the published examples. The rule is « copy before packing »: a test copies
an example into `tmp_path` and works on the copy. This guard makes the rule checked: the files under `spec/examples/` and
`viewer/samples/` are hashed when the session starts and again when it ends; any file added, removed or changed fails the
session, naming the files. `COF_TEST_GUARD_ROOTS` (paths separated by os.pathsep) replaces the guarded folders — used by the
guard's own test.
"""
import hashlib
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
_DEFAULT = [ROOT / "spec" / "examples", ROOT / "viewer" / "samples"]


def _roots() -> list[Path]:
    env = os.environ.get("COF_TEST_GUARD_ROOTS")
    return [Path(p) for p in env.split(os.pathsep) if p] if env else _DEFAULT


def _snapshot() -> dict[str, str]:
    snap = {}
    for root in _roots():
        if not root.is_dir():
            continue
        for p in sorted(root.rglob("*")):
            if p.is_file() and "__pycache__" not in p.parts:
                snap[str(p)] = hashlib.sha256(p.read_bytes()).hexdigest()
    return snap


def pytest_sessionstart(session):
    session.config._cof_guard = _snapshot()


def pytest_sessionfinish(session, exitstatus):
    before = getattr(session.config, "_cof_guard", None)
    if before is None:
        return
    after = _snapshot()
    changed = sorted(k for k in before.keys() & after.keys() if before[k] != after[k])
    added, removed = sorted(after.keys() - before.keys()), sorted(before.keys() - after.keys())
    if changed or added or removed:
        rel = lambda p: os.path.relpath(p, ROOT) if str(p).startswith(str(ROOT)) else str(p)
        lines = ([f"  changed: {rel(p)}" for p in changed] + [f"  added:   {rel(p)}" for p in added] + [f"  removed: {rel(p)}" for p in removed])
        tr = session.config.pluginmanager.get_plugin("terminalreporter")
        msg = ("a test wrote into the repository's examples (copy before packing: work on a copy in tmp_path):\n" + "\n".join(lines[:50])
               + (f"\n  … {len(lines) - 50} more" if len(lines) > 50 else ""))
        if tr is not None:
            tr.write_line("")
            tr.write_line("ERROR  " + msg, red=True)
        else:
            print("ERROR  " + msg)
        session.exitstatus = 1
