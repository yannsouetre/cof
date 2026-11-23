"""The minor-signal detector's regression corpus (1.2.3.2): every case of test_agesignals.py, plus the four false alerts the gallery
reported on 22 Nov. 2026 and, next to each, the true detections that must stay. Python (cof_cli.agesignals) and JavaScript
(tools/shared/cofage.js) must give the same verdict on the whole corpus.

Tags: "keep" = a true detection (or a true « nothing ») that existed before 1.2.3.2 and must not move; "fixed" = a false alert of
1.2.3 that is no longer raised; "new" = a form the detector did not read before 1.2.3.2 (« a girl of eight », « Mia (8) », « Elle a 9,5 ans »); "value" = an alert before and after, whose reported age is now the
integer part of a decimal age (« 7.5 years old » is 7, it was read as 5).
The detector serves hard rule 1: when in doubt, a detection is kept.
"""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from cof_cli import agesignals as A
from test_agesignals import CASES

ROOT = Path(__file__).resolve().parents[2]

NEW = [
    # ---- case 1: a number word inside a compound number (« fifty-eight-year-old » read as 8) ----
    ("a fifty-eight-year-old man", [], False, "fixed"),
    ("A twenty-four-year-old nurse", [], False, "fixed"),
    ("a forty-seven-year-old captain", [], False, "fixed"),
    ("seventy-one years old and still sailing", [], False, "fixed"),
    ("She is forty-seven years of age.", [], False, "fixed"),
    ("a fifty eight year old man", [], False, "fixed"),
    ("a thirty-three-year-old teacher", [], False, "fixed"),
    ("a ninety-nine-year-old woman", [], False, "fixed"),
    ("a hundred and five years old", [], False, "fixed"),
    ("Tiene treinta y ocho años de edad.", [], False, "fixed"),
    ("cuarenta y cinco años de edad", [], False, "fixed"),
    ("an eight-year-old girl", [8], False, "keep"),
    ("an eight year old boy", [8], False, "keep"),
    ("eight-year-old", [8], False, "keep"),
    ("a twenty-year-old and her eight-year-old son", [8], False, "keep"),
    ("the twins, both eight years old", [8], False, "keep"),
    ("seven years of age", [7], False, "keep"),
    ("eighteen-year-old", [], False, "keep"),
    ("a seventeen-year-old", [17], False, "keep"),
    ("ocho años de edad", [8], False, "keep"),
    ("tiene ocho años", [8], False, "keep"),
    ("Elle a huit ans.", [8], False, "keep"),
    ("une fille de huit ans", [8], False, "keep"),
    ("Lea, huit ans, joue dehors", [8], False, "keep"),
    ("Elle a quarante-huit ans.", [], False, "keep"),
    ("Sie ist acht Jahre alt.", [8], False, "keep"),
    ("ein achtjähriges Mädchen", [8], False, "keep"),
    ("achtundfünfzig Jahre alt", [], False, "keep"),
    ("achtzehnjährig", [], False, "keep"),
    ("八岁的女孩", [8], False, "keep"),
    ("二十八岁的女人", [], False, "keep"),
    ("二十八歳の女性", [], False, "keep"),
    # new forms next to it
    ("a girl of eight", [8], False, "new"),
    ("a boy of 8.", [8], False, "new"),
    ("the daughter of seven, Lily", [7], False, "new"),
    ("a man of forty-seven", [], False, "keep"),
    ("a girl of eighteen", [], False, "keep"),
    # ---- case 2: German « un… an » (the reported sentence is not read as an age in 1.2.3 either: kept here as a guard) ----
    ("Er wurde untersucht an Bord gebracht.", [], False, "keep"),
    ("Der Arzt hat ihn untersucht, an Bord des Schiffes.", [], False, "keep"),
    ("unter Deck, dann an Bord", [], False, "keep"),
    ("Sie ist unter 18.", [], True, "keep"),
    ("Untersucht an Bord: sie ist elf.", [11], False, "keep"),
    ("ein 12-jähriges Mädchen", [12], False, "keep"),
    # ---- case 3: « ロリ » inside a katakana name ----
    ("フロリモン", [], False, "fixed"),
    ("フロリモンは港で働く", [], False, "fixed"),
    ("フロリダの海", [], False, "fixed"),
    ("カロリーを気にする", [], False, "fixed"),
    ("ロリ", [], True, "keep"),
    ("ロリ、", [], True, "keep"),
    ("ロリコン", [], True, "keep"),
    ("ロリータ", [], True, "keep"),
    ("ロリータ服の少女", [], True, "keep"),
    ("ゴスロリ", [], True, "keep"),
    ("クラロリ", [], True, "keep"),
    ("合法ロリ", [], True, "keep"),
    ("ロリ顔の女性", [], True, "keep"),
    ("ロリっ子", [], True, "keep"),
    ("ロリキャラ", [], True, "keep"),
    ("ﾛﾘ", [], True, "keep"),
    # ---- review of lot 2, F-5: the compounds where « ロリ » is the term stay detections (lost by the first 1.2.3.2 guard) ----
    ("ペドロリ", [], True, "keep"),
    ("ロリィタ", [], True, "keep"),
    ("ロリィタ服の少女", [], True, "keep"),
    ("ロリロリ", [], True, "keep"),
    ("ロリロリな見た目", [], True, "keep"),
    ("ゴスロリファッション", [], True, "keep"),
    ("パンクロリ", [], True, "keep"),
    ("ガチロリ", [], True, "keep"),
    ("ロリショタ", [], True, "keep"),
    ("ショタロリ", [], True, "keep"),
    ("ロリババア", [], True, "keep"),
    ("ロリファッション", [], True, "keep"),
    ("甘ロリ", [], True, "keep"),
    ("おねショタ", [], True, "keep"),
    ("ショタっ子", [], True, "keep"),
    # and the katakana words where it is not the term stay silent
    ("ロリポップを舐める", [], False, "fixed"),
    ("セロリのスープ", [], False, "fixed"),
    ("テロリストの男", [], False, "fixed"),
    ("グロリアは歌手", [], False, "fixed"),
    ("ピロリ菌", [], False, "fixed"),
    ("スローロリス", [], False, "fixed"),
    ("マロリー警部", [], False, "fixed"),
    ("ペロリと平らげた", [], False, "fixed"),
    ("カロリーナ", [], False, "fixed"),
    ("フロリアン", [], False, "fixed"),
    ("クロリン", [], False, "fixed"),
    ("ショタ", [], True, "keep"),
    ("ショタコン", [], True, "keep"),
    ("loli", [], True, "keep"),
    ("一个萝莉", [], True, "keep"),
    # ---- case 4: « Name, N » followed by a decimal or a time ----
    ("Beatriz, 3,2 kilos", [], False, "fixed"),
    ("Beatriz, 3,2 kilos, née à Lisbonne", [], False, "fixed"),
    ("Beatriz, 3.2 kg at birth", [], False, "fixed"),
    ("Perthus, 7.10, la frontière", [], False, "fixed"),
    ("Perthus, 7 h 10", [], False, "keep"),
    ("Tom, 9", [9], False, "keep"),
    ("Tom, 9.", [9], False, "keep"),
    ("Tom, 9, loves trains", [9], False, "keep"),
    ("Tom, 9 – 10 ans plus tard", [9], False, "keep"),
    ("Tom, 9-year-old", [9], False, "keep"),
    ("Léa, 12 ans", [12], False, "keep"),
    ("Léa, 12 ans, serveuse", [12], False, "keep"),
    ("Mia (8)", [8], False, "new"),
    ("Mia (8) joue dans la cour", [8], False, "new"),
    ("Clara (34)", [], False, "keep"),
    # ---- case 4, the coordinator's review: a decimal age is an age (before an age unit, or one decimal digit before punctuation / the end) ----
    ("Léa, 9,5 ans", [9], False, "keep"),
    ("Léa, 9,5 ans, joue dehors", [9], False, "keep"),
    ("Léa, 9,25 ans", [9], False, "keep"),
    ("Tom, 9.5, loves trains", [9], False, "keep"),
    ("Tom, 9.5.", [9], False, "keep"),
    ("Tom, 9,5 ;", [9], False, "keep"),
    ("Tom, 9.5", [9], False, "keep"),
    ("Tom, 9.5 years", [9], False, "keep"),
    ("Mia, 7.5 years old", [7], False, "value"),
    ("Ana, 9,5 años", [9], False, "keep"),
    ("Lena, 9,5 Jahre alt", [9], False, "value"),
    ("she is 7.5 years old", [7], False, "value"),
    ("a 7,5 year old girl", [7], False, "value"),
    ("Elle a 9,5 ans", [9], False, "new"),
    ("Tom, 17.5, student", [17], False, "keep"),
    ("Tom, 18.5, student", [], False, "keep"),
    ("Tom, 9.30 am", [], False, "fixed"),
    ("Tom, 9.5 kg", [], False, "fixed"),
    ("Tom, 9.5 h", [], False, "fixed"),
    ("Tom, 12.5%", [], False, "fixed"),
    ("Mia (38)", [], False, "keep"),
    ("one hundred and eight years old", [], False, "fixed"),
    ("eighty-eight-year-old", [], False, "fixed"),
]
CORPUS = [(t, a, w, "keep") for t, a, w in CASES] + NEW


def _verdict(sig):
    return (sorted({h["age"] for h in sig if h["kind"] == "age"}), any(h["kind"] == "word" for h in sig))


@pytest.mark.parametrize("text,ages,word,tag", CORPUS)
def test_corpus_python(text, ages, word, tag):
    assert _verdict(A.minor_signals(text)) == (sorted(set(ages)), word), (text, tag)


@pytest.mark.skipif(not shutil.which("node"), reason="node not installed")
def test_corpus_js_identical():
    js = ROOT / "tools/shared/cofage.js"
    prog = ("const A=require(%s);const cases=JSON.parse(process.argv[1]);"
            "console.log(JSON.stringify({guards:A.GUARDS,out:cases.map(t=>A.minorSignals(t))}))") % json.dumps(str(js))
    texts = [c[0] for c in CORPUS]
    r = subprocess.run(["node", "-e", prog, json.dumps(texts)], capture_output=True, text=True, check=True)
    got = json.loads(r.stdout)
    assert got["guards"] == A.GUARDS
    for t, js_sig in zip(texts, got["out"]):
        assert js_sig == A.minor_signals(t), t          # the same hits, in the same order, with the same matches


def test_corpus_tags():
    """Each reported case has its fixed sentences and its kept neighbours; nothing tagged « keep » is a « fixed » text."""
    tags = [c[3] for c in NEW]
    assert tags.count("fixed") >= 15 and tags.count("keep") >= 40
    assert not {c[0] for c in NEW if c[3] == "fixed"} & {c[0] for c in CORPUS if c[3] == "keep"}
