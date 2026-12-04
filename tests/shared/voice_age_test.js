#!/usr/bin/env node
/* P33, the voice-age half (lot of 13 December, r49) — ADULTS ONLY. A character declared adult with a typed age got the kit's closest voice
   profile with an age band that contradicted it: Ilse Varga, 42, « Bright, medium, feminine (30s) ». The kit's nearest profile is kept;
   its age band is not shown when it contradicts the declared adult age (the variant's label, and the kit's age_perceived copied into
   profile.json), in tools/shared/cofdraft.js and its Python port cli/cof_cli/draft.py alike. A band that fits stays. A minor, an undeclared
   age: nothing changes (no new rule, no new field). r50: « adulte, sans âge précis » makes no age claim — its kit profile is shown without
   any age band (it encoded « unchanged » before). No browser, no network.
   Usage: node tests/shared/voice_age_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const D = require(path.join(ROOT, "tools", "shared", "cofdraft.js"));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const VOICES = JSON.parse(fs.readFileSync(path.join(ROOT, "kit/voices.json"), "utf8"));
const KIT = D.kitCompact(JSON.parse(fs.readFileSync(path.join(ROOT, "kit/index.json"), "utf8")), VOICES);
const kitLabel = (id, lang) => { const v = VOICES.voices.find(x => x.id === id); return v.label[lang] || v.label.en; };
const draft = (name, gender, age, lang, voice) => ({ language: lang, identity: { name, fictional: true, gender, morphology: { class: "human" }, ...(age === undefined ? {} : { age }) },
  appearance: { presentation: gender === "female" ? "feminine" : "masculine", description: "Fully clothed, in a grey coat." }, preset: { label: "Default" }, psyche: [], memories: [], ...(voice ? { voice } : {}) });
const NOW = "2026-12-04T00:00:00Z", ID = "01KA0000000000000000000049";
async function run(d0, lang) {
  const n = D.normalize(d0, { lang, adultConfirmed: true }); const pick = D.kitPick(n.draft, KIT, "");
  const { manifest, files } = await D.toCof(n.draft, { voice: pick.voice, now: NOW, id: ID });
  const v = manifest.elements.voice && manifest.elements.voice.variants.v1, prof = v ? JSON.parse(new TextDecoder().decode(files.get("elements/voice/v1/profile.json"))) : null;
  return { draft: n.draft, kit: pick.voice && pick.voice.id, label: v && v.label, age: prof && prof.canonical.age_perceived, voice: pick.voice };
}
const py = (draftN, kv) => { const r = spawnSync(process.env.PYTHON || "python3", ["-c", `import json,sys
from cof_cli import draft as D
o = json.load(sys.stdin); m, f = D.to_cof(o["d"], now=o["now"], id=o["id"], voice=o["kv"])
v = m["elements"]["voice"]["variants"]["v1"]; print(json.dumps({"label": v["label"], "age": json.loads(f["elements/voice/v1/profile.json"])["canonical"]["age_perceived"]}, ensure_ascii=False))`],
  { input: JSON.stringify({ d: draftN, kv, now: NOW, id: ID }), encoding: "utf8", cwd: path.join(ROOT, "cli") }); if (r.status !== 0) throw new Error(r.stderr); return JSON.parse(r.stdout); };
(async () => {
  /* 1. the report's case: Ilse Varga, declared adult, 42 */
  for (const lang of ["en", "fr", "de", "es", "zh", "ja"]) {
    const r = await run(draft("Ilse Varga", "female", { value: 42, basis: "canonical" }, lang), lang);
    check(r.kit === "bright-mid-feminine" && !/30|trentaine|三十|30代/.test(r.label) && r.age === "", `${lang}: Ilse Varga, 42 — the kit's nearest feminine profile, its « 30s » not shown: « ${r.label} » (age_perceived « ${r.age} »)`);
    const p = py(r.draft, r.voice); check(p.label === r.label && p.age === r.age, `${lang}: cof draft build (Python) gives the same label « ${p.label} »`);
  }
  { const r = await run(draft("Ilse Varga", "female", { value: 42, basis: "canonical" }, "en", { description: "a clear voice", gender_presentation: "feminine" }), "en");
    check(r.label === "Voice of Ilse Varga — described (feminine)", `a generated voice over the kit's profile: no « 30s » taken from the kit — « ${r.label} »`); }
  { const r = await run(draft("Ilse Varga", "female", { value: 42, basis: "canonical" }, "en", { description: "a clear voice", gender_presentation: "feminine", age_perceived: "30s" }), "en");
    check(/30s/.test(r.label) && r.age === "30s", `the draft's own age_perceived is the draft's, not the kit's: kept — « ${r.label} »`); }
  /* 2. a band that fits stays; an older adult past the band loses it */
  for (const [nm, g, a, want, keep] of [["Ilse Varga", "female", 35, "bright-mid-feminine", true], ["Tomas Brandt", "male", 45, "calm-low-masculine", true], ["Tomas Brandt", "male", 74, "gravel-elder-masculine", true], ["Tomas Brandt", "male", 86, "gravel-elder-masculine", false], ["Ilse Varga", "female", 24, "bright-mid-feminine", false]]) {
    const r = await run(draft(nm, g, { value: a, basis: "canonical" }, "en"), "en"), kl = kitLabel(want, "en");
    check(r.kit === want && (keep ? r.label === kl + " — kit voice, description only" : r.label === kl.replace(/ \(\d0s\)/, "") + " — kit voice, description only"), `${nm}, ${a}: « ${r.label} » (${keep ? "the band fits, kept" : "the band contradicts, not shown"})`);
    const p = py(r.draft, r.voice); check(p.label === r.label, `${nm}, ${a}: the Python port agrees`);
  }
  /* 3. r50: « adulte, sans âge précis » makes no age claim — the kit's profile without any age band (label and age_perceived), JS and Python */
  for (const lang of ["en", "fr", "de", "es", "zh", "ja"]) for (const [nm, g] of [["Ilse Varga", "female"], ["Tomas Brandt", "male"]]) {
    const r = await run(draft(nm, g, "adult", lang), lang), kl = r.kit && kitLabel(r.kit, lang);
    check(r.draft.identity.age && r.draft.identity.age.adult && r.kit && !/[(（]\d0(s| ans)[)）]/.test(r.label) && r.label.startsWith(kl.replace(/ ?[(（]\d0(?:s| ans)[)）]/, "")) && r.age === "", `${lang}: ${nm}, « adulte, sans âge précis » — no age band: « ${r.label} » (age_perceived « ${r.age} »; was « ${kl} »)`);
    const p = py(r.draft, r.voice); check(p.label === r.label && p.age === r.age, `${lang}: ${nm}, the Python port agrees « ${p.label} »`);
  }
  { const r = await run(draft("Ilse Varga", "female", "adult", "en", { description: "a clear voice", gender_presentation: "feminine" }), "en");
    check(r.label === "Voice of Ilse Varga — described (feminine)", `« adulte, sans âge précis », a generated voice over the kit's profile: no band from the kit — « ${r.label} »`); }
  /* 4. not touched: an undeclared age, a minor — the kit's label as before */
  for (const [what, age] of [["undeclared age", undefined], ["a minor (16)", { value: 16, basis: "canonical" }]]) {
    const r = await run(draft("Ilse Varga", "female", age, "en"), "en");
    check(!r.label || (r.kit && r.label === kitLabel(r.kit, "en") + " — kit voice, description only"), `${what}: unchanged — « ${r.label} »`);
  }
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
