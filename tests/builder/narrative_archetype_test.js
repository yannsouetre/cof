#!/usr/bin/env node
/* Builder, explorer, exports — the principal archetype is labelled « Archétype narratif » (owner's decision of 30 Nov. 2026).
   (1) the advanced mode's personality sheet: the label of [data-card=archetype] in the six languages;
   (2) the guided question of the same field (« Son archétype narratif ») and the random draw's option, in the six languages;
   (3) the secondary archetypes' labels follow (owner, 1 Dec. 2026): « (optionnel) Archétype narratif secondaire 1 »;
   (4) the explorer's word for the badge « {archetype} : … » of a personality, in the six languages;
   (5) the card / SOUL.md line: the builder's copy of cofsoul.js and `cof export --format soul` say « Narrative archetype: … »;
   no field of the format, no id changes (the select still writes card.archetype).
   Network cut. Usage: node tests/builder/narrative_archetype_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const WANT = { fr: "Archétype narratif", en: "Narrative archetype", de: "Erzählarchetyp", es: "Arquetipo narrativo", zh: "叙事原型", ja: "物語上" };
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const open = async (lang, q) => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\//, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.setItem("cof-lang", l); localStorage.setItem("cofv-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.dismiss().catch(() => { })); await p.goto("file://" + ROOT + q); await p.waitForTimeout(500); p.ctx = ctx; return p; };
  for (const lang of Object.keys(WANT)) {
    const p = await open(lang, "/builder/index.html?nowelcome");
    const r = await p.evaluate(() => { setMode("advanced"); const vid = addVariant("personality", { kind: "card", label: "Carte" }); go("elements"); curCat = "personality"; renderPanel();
      const sel = document.querySelector('#elPanel select[data-card="archetype"]'); const lab = sel && sel.closest("div").querySelector("label");
      const sec = document.querySelector('#elPanel select[data-arsec="0"]'); const lab2 = sec && sec.closest("div").querySelector("label");
      return { label: lab ? lab.textContent : "", sec: lab2 ? lab2.textContent : "", written: sel ? sel.dataset.card + ":" + sel.options.length : "",
        guided: t("Son archétype narratif"), draw: t("Archétype narratif") }; });
    check(r.label.startsWith(WANT[lang]) || (lang === "ja" && r.label.startsWith("物語上のアーキタイプ")), `(1) ${lang}: the sheet's label « ${r.label} »`);
    check(r.written === "archetype:14", `(1) ${lang}: the same select (data-card="archetype", none + 12 + free) ${r.written}`);
    check(lang === "fr" ? r.guided === "Son archétype narratif" && r.draw === "Archétype narratif" : r.guided.toLowerCase().includes(WANT[lang].toLowerCase()) && r.draw.includes(WANT[lang]),
      `(2) ${lang}: the guided question « ${r.guided} » and the draw's option « ${r.draw} »`);
    if (lang === "fr" || lang === "en") check(lang === "fr" ? r.sec === "(optionnel) Archétype narratif secondaire 1" : r.sec === "(optional) Secondary narrative archetype 1", `(3) ${lang}: the secondary archetype's label says « narratif » too « ${r.sec} »`);
    await p.ctx.close();
  }
  { const v = await open("en", "/viewer/index.html");
    const w = await v.evaluate(() => { const src = [...document.scripts].map(x => x.textContent).join("\n"); return { badge: /<span class="badge">\$\{tr\("archetype"\)\} : /.test(src), words: Object.fromEntries(["fr", "en", "de", "es", "zh", "ja"].map(l => [l, (l === "en" ? EN : T[l]).archetype])) }; });
    for (const lang of Object.keys(WANT)) check(w.badge && String(w.words[lang] || "").startsWith(WANT[lang]), `(4) explorer ${lang}: « ${w.words[lang]} »`);
    await v.ctx.close(); }
  { const p = await open("en", "/builder/index.html?nowelcome");
    const l = await p.evaluate(() => COFSOUL.psycheLines({ archetype: { model: "pearson-12", value: "creator", secondary: ["explorer"] }, role: "protagonist" }, "en").concat(COFSOUL.psycheLines({ archetype: { model: "pearson-12", value: "creator" } }, "fr")));
    check(l[0].startsWith("Narrative archetype: ") && l.some(x => x.startsWith("Archétype narratif: ")) && l.some(x => x.startsWith("Narrative role: ")), "(5) the builder's card / SOUL line " + JSON.stringify(l));
    await p.ctx.close(); }
  { const r = spawnSync("python3", ["-c", "from cof_cli.cast import psyche_lines; import json; print(json.dumps(psyche_lines({'archetype': {'model': 'pearson-12', 'value': 'creator'}}, 'en') + psyche_lines({'archetype': {'model': 'free', 'value': 'x'}}, 'fr')))"], { cwd: path.join(ROOT, "cli"), encoding: "utf8", env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }) });
    let l = []; try { l = JSON.parse(r.stdout); } catch (e) { }
    check(l[0] && l[0].startsWith("Narrative archetype: ") && l[1] && l[1].startsWith("Archétype narratif: "), "(5) cof export (cast.psyche_lines) " + JSON.stringify(l) + (r.stderr || "").slice(0, 200)); }
  check(!errors.length, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
