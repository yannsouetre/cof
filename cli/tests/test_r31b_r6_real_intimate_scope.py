"""r31-B R6, validator part (review « règles dures » #6, SPEC § 9.2): an explicit `intimate` memory of a real character whose consent
scope has `nudity` but not `intimate` was valid as long as the character was not declared shown (the variant's nudity flag is
satisfied by `nudity`). « Intimate content of a real person without their explicit consent (scope `intimate`) is a validation
error », shown or not."""
from __future__ import annotations

from cof_cli.cli import main
from cof_cli.convert import hard_rule_errors
from cof_cli.validate import Report, validate_dir
from test_hard_rule_matrix import PROOF, base, load, save, _memory

NEW = "without consent scope intimate — intimate content of a real person is never allowed without their explicit consent, shown or not"


def real_with_intimate_memory(tmp, scope, *, fictional=False, explicit="intimate"):
    d = base(tmp, "r6")
    m = load(d)
    m["fictional"] = fictional
    m["rights"]["consent"] = {"subject_is_real_person": True, "scope": scope, "granted": "2020-01-01", "proof": PROOF}
    m["rights"].setdefault("permissions", {})["allowSexualUsage"] = True
    _memory(d, m, "ev95", b"R6MARK", ["default"], explicit=explicit, when={"age": {"value": 30, "unit": "years"}})
    save(d, m)
    return d


def errors(d):
    rep = Report(); validate_dir(d, rep, recompute=False)
    return rep.errors


def test_intimate_memory_of_a_real_person_needs_the_scope_intimate(tmp_path, capsys):
    d = real_with_intimate_memory(tmp_path / "a", ["conversational-persona", "likeness-image", "nudity"])
    errs = errors(d)
    hit = [e for e in errs if NEW in e]
    assert hit and hit[0].startswith("memories.ev95: explicit node (intimate) of the real person")
    assert hit[0] in hard_rule_errors(errs)                                  # a hard rule: --force never overrides it
    assert main(["export", str(d), "--format", "agent", "--keep-intimate", "-o", str(tmp_path / "agent")]) == 1


def test_what_stays_valid(tmp_path):
    ok = real_with_intimate_memory(tmp_path / "b", ["conversational-persona", "likeness-image", "intimate"])
    assert not [e for e in errors(ok) if NEW in e]
    # corrections after the merge (item 8, review 5 F-2): a file that says `fictional: true` AND carries a real person's consent is read
    # as a real person by every tool, the validator included — the rule applies to it; a fictional character without that record stays valid
    both = real_with_intimate_memory(tmp_path / "c", ["conversational-persona"], fictional=True)
    assert [e for e in errors(both) if NEW in e]
    fic = real_with_intimate_memory(tmp_path / "c2", ["conversational-persona"], fictional=True)
    m = load(fic); m["rights"]["consent"] = None; save(fic, m)
    assert not [e for e in errors(fic) if NEW in e]
    nud = real_with_intimate_memory(tmp_path / "d", ["conversational-persona", "likeness-image", "nudity"], explicit="nudity")
    assert not [e for e in errors(nud) if NEW in e]                          # explicit « nudity »: the scope nudity covers it (§ 9.2)


# ---- 1.2.3.2 (integration e, list item H17, hard rule 2): a scope listed in `consent.excluded` is never honoured --------------------

def test_excluded_scope_is_never_honoured(tmp_path, capsys):
    """`excluded` was read by no tool: a scope listed both in `scope` and in `excluded` was honoured. Most protective reading: never;
    `cof validate` says the contradiction as a warning; the selection (`cof select`, the player) and the exports follow."""
    from cof_cli.selection import consent_problem, consent_scopes, consent_contradictions
    d = real_with_intimate_memory(tmp_path / "e", ["conversational-persona", "likeness-image", "intimate"])
    assert not [e for e in errors(d) if NEW in e]                            # granted: valid
    m = load(d); m["rights"]["consent"]["excluded"] = ["intimate"]; save(d, m)
    rep = Report(); validate_dir(d, rep, recompute=False)
    hit = [e for e in rep.errors if NEW in e]
    assert hit and hit[0] in hard_rule_errors(rep.errors), rep.errors      # « intimate » excluded: the hard rule's error, as without the scope
    w = [x for x in rep.warnings if "also listed in `excluded`" in x]
    assert w == ["rights: consent scope 'intimate' also listed in `excluded` — never honoured (the most protective reading); remove it from one of the two lists"], rep.warnings
    assert main(["export", str(d), "--format", "agent", "--keep-intimate", "-o", str(tmp_path / "agent")]) == 1
    # the preset's character: « conversational-persona » excluded — nothing is selected, the reason says why
    m["rights"]["consent"]["excluded"] = ["conversational-persona"]; save(d, m)
    assert consent_problem(m, None, ["conversational-persona"], "2026-11-23") == "a real person, and the consent excludes 'conversational-persona' (listed in `excluded`)"
    assert consent_scopes({"scope": ["a", "b", 3], "excluded": ["b", 9]}) == ["a"]
    assert consent_contradictions({"scope": ["a", "b", "b"], "excluded": ["b", "c"]}) == ["b"] and consent_contradictions({"scope": ["a"]}) == []
    # an excluded scope that is not in `scope`: no contradiction, nothing to say
    m["rights"]["consent"]["excluded"] = ["training"]; save(d, m)
    rep = Report(); validate_dir(d, rep, recompute=False)
    assert not [x for x in rep.warnings if "also listed in `excluded`" in x] and not [e for e in rep.errors if NEW in e]
