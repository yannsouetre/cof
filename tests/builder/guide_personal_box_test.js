#!/usr/bin/env node
/* Builder — J10 (1.2.4): the guide named the Build step's box « Retirer les souvenirs et les nœuds de psyché personnels » by a paraphrase
   (« sans souvenirs personnels », which also forgot the psyche nodes) after the interface's sentences were aligned (r32-G). The guide's
   « Souvenirs » page now uses the box's own words, in French, English, German, Chinese and Japanese (and, since the sixth packet, Spanish), with each language's quotation marks and the label's quotable part (as tests/builder/quoted_labels_test.js asks), and
   docs/builder-guide*.md follow (written by gen_guide.py).
   Usage: node tests/builder/guide_personal_box_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const html = fs.readFileSync(path.join(ROOT, "builder", "index.html"), "utf8");
const line = html.split("\n").find(l => l.startsWith("const GUIDE="));
const GUIDE = JSON.parse(line.slice("const GUIDE=".length, line.indexOf(",GUIDE_UI=")));
const I18N = {}; for (const m of html.matchAll(/"Retirer les souvenirs et les nœuds de psyché personnels \(données d'un utilisateur\) — décoché quand le fichier ouvert en contient":"([^"]*)"/g)) I18N[Object.keys(I18N).length] = m[1];
const box = { fr: "Retirer les souvenirs et les nœuds de psyché personnels" };
for (const v of Object.values(I18N)) { if (/^Drop /.test(v)) box.en = v.split(" (")[0]; else if (/^Persönliche/.test(v)) box.de = v.split(" (")[0]; else if (/^移除/.test(v)) box.zh = v.split("（")[0]; else if (/^Retirar /.test(v)) box.es = v.split(" (")[0]; else if (/^個人の/.test(v)) box.ja = v.split(" —")[0].replace(/（[^）]*）/, ""); }
const OLD = { es: "y sin recuerdos personales.", fr: "et sans souvenirs personnels.", en: "and without personal memories.", de: "und ohne persönliche Erinnerungen.", zh: "和去除个人记忆。", ja: "と個人の記憶なし。" };
for (const lang of ["fr", "en", "de", "es", "zh", "ja"]) {
  const pages = GUIDE[lang] || []; const text = JSON.stringify(pages);
  check(!!box[lang] && text.includes(box[lang]), `${lang}: the guide names the box by its own words « ${box[lang]} »`);
  check(!text.includes(OLD[lang]), `${lang}: the paraphrase « ${OLD[lang]} » is gone`);
}
for (const [f, lang] of [["docs/builder-guide.fr.md", "fr"], ["docs/builder-guide.md", "en"]]) {
  const md = fs.readFileSync(path.join(ROOT, f), "utf8");
  check(md.includes(box[lang]) && !md.includes(OLD[lang]), `${f} follows`);
}
console.log(ok ? "guide_personal_box_test: all passed" : "guide_personal_box_test: FAILURES"); process.exit(ok ? 0 : 1);
