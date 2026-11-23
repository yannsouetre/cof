#!/usr/bin/env node
/* COF 1.2.3.2 (lot 2) — the gaps between what the builder shows and what the file holds (audit of 23 November 2026), one section per gap
   closed in the builder. Each section sets a control as an author would, builds (assemble / buildBlob, the build's own functions), reads the
   manifest back and, where it matters, reopens the built file.
   Usage: node tests/builder/ecarts_test.js [repo-root] [work-dir]   (ONLY=<section> runs one section). Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-ecarts-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd: cwd || path.join(ROOT, "cli") });
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); const b = fs.readFileSync(f); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(b); } catch (e) { s.writeHead(404); s.end(); } });
const ONLY = process.env.ONLY || "";
const want = k => !ONLY || ONLY.split(",").includes(k);

/* an example of spec/examples packed into WORK (a copy: `cof pack` writes in place) */
function packed(dir) {
  const out = path.join(WORK, dir + ".cof"); if (fs.existsSync(out)) return out;
  const cp = path.join(WORK, "ex-" + dir); fs.rmSync(cp, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec/examples", dir), cp, { recursive: true });
  const r = py(["-m", "cof_cli.cli", "pack", cp, "-o", out, "--force"]); fs.rmSync(cp, { recursive: true, force: true });
  if (r.status !== 0) throw new Error("cof pack " + dir + ": " + (r.stdout + r.stderr).slice(0, 300));
  return out;
}

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
  const fresh = async (lang = "fr") => {
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto(BASE + "builder/?lang=" + lang + "&nowelcome"); await p.waitForTimeout(700);
    await p.evaluate(() => { if (MODE !== "advanced") setMode("advanced"); }); return p;
  };
  /* opens a .cof (a path, or the bytes of a built file kept in the page as window.__built) and closes the windows an opening may show */
  const open = async (p, f) => {
    if (f) { const b64 = fs.readFileSync(f).toString("base64"); await p.evaluate(async b64 => { const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); await openCofFile(new File([u8], "in.cof")); }, b64); }
    else await p.evaluate(async () => { await openCofFile(new File([window.__built], "built.cof")); });
    await p.waitForTimeout(400);
    for (let i = 0; i < 3 && await p.locator("#dlg.on").count(); i++) { const b = p.locator("#dlg.on .dbtns .primary"); if (await b.count()) await b.first().click(); else await p.locator("#dlg.on .dx").click(); await p.waitForTimeout(300); }
  };
  /* the manifest the build writes (the author having confirmed the window before writing), and its bytes kept for a reopening */
  const build = p => p.evaluate(async () => { ageRecallConfirm(ageRecallList());   /* what « Construire » in the window before writing does for a default « Adulte » */const { manifest, blob } = await buildBlob({ maxside: "0", fmt: "keep", loaded: "keep" }); window.__built = blob; return manifest; });
  const set = (p, sel, val, idx) => p.evaluate(({ sel, val, idx }) => { const els = [...document.querySelectorAll(sel)]; const e = idx === undefined ? els[els.length - 1] : els[idx]; if (!e) throw new Error("no " + sel);
    if (e.type === "checkbox" || e.type === "radio") e.checked = !!val; else if (e.multiple) [...e.options].forEach(o => o.selected = (val || []).includes(o.value)); else e.value = val;
    e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }, { sel, val, idx });

  /* ---------- n° 7: several characters — « Contenu signalé » and « Tags manuels » are each character's own ---------- */
  if (want("7")) {
    const p = await fresh(); await open(p, packed("11-duo-clara-martien"));
    await p.evaluate(() => go("identity")); await p.waitForTimeout(300);
    const ids = await p.evaluate(() => Object.keys(S.identities));
    await set(p, "[data-i=content]", ["violence"], 1); await set(p, "[data-i=tags]", "Robot, alien", 1);
    await set(p, "[data-i=content]", ["none"], 0); await set(p, "[data-i=tags]", "mentor", 0);
    let m = await build(p);
    const I0 = m.identities[ids[0]], I1 = m.identities[ids[1]];
    check(JSON.stringify(I1.tags) === JSON.stringify({ content: ["violence"], manual: ["robot", "alien"] }), "7: the second character's own flags and tags in identities.<id>.tags " + JSON.stringify(I1.tags));
    check(JSON.stringify(I0.tags) === JSON.stringify({ content: ["none"], manual: ["mentor"] }), "7: the first character keeps « none » and its own tag " + JSON.stringify(I0.tags));
    check(JSON.stringify(m.tags.content) === JSON.stringify(["violence"]) && JSON.stringify(m.tags.manual) === JSON.stringify(["mentor", "robot", "alien"]), "7: the file's lists are the union " + JSON.stringify([m.tags.content, m.tags.manual]));
    const plan = await p.evaluate(async () => (await writePlan("cof")).lines);
    check(plan.includes("Fichier entier (tous les personnages réunis) — contenu signalé : violence · tags manuels : mentor, robot, alien"), "7: the window before writing says the union in one line " + JSON.stringify(plan));
    await open(p); await p.evaluate(() => go("identity")); await p.waitForTimeout(300);
    const back = await p.evaluate(() => Object.values(S.identities).map(I => [I.content, I.tags]));
    check(JSON.stringify(back) === JSON.stringify([[["none"], "mentor"], [["violence"], "robot, alien"]]), "7: reopened, each character has its own again " + JSON.stringify(back));
    const b64 = await p.evaluate(async () => { const u8 = new Uint8Array(await window.__built.arrayBuffer()); let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); });
    const f7 = path.join(WORK, "n7.cof"); fs.writeFileSync(f7, Buffer.from(b64, "base64"));
    const v = py(["-m", "cof_cli.cli", "validate", f7]); check(v.status === 0, "7: the built file is valid for cof validate " + (v.stdout + v.stderr).slice(-200));
    if (process.env.COF_REL_CLI) { const v2 = py(["-m", "cof_cli.cli", "validate", f7], process.env.COF_REL_CLI); check(v2.status === 0, "7: and for the released 1.2.2 command line " + (v2.stdout + v2.stderr).slice(-200)); }
    // one character: nothing new is written (no identities.<id>.tags)
    const q = await fresh(); await open(q, packed("01-clara-text-only")); const m1 = await build(q);
    check(Object.values(m1.identities).every(I => !("tags" in I)), "7: a file with one character gets no identities.<id>.tags");
    const miss = await p.evaluate(() => ["Fichier entier (tous les personnages réunis) — contenu signalé : {c} · tags manuels : {t}", "aucun"].flatMap(k => ["en", "de", "es", "zh", "ja"].filter(l => !(I18N[l] && I18N[l][k]))));
    check(miss.length === 0, "7: the line in the six languages " + miss.join(","));
    await p.close(); await q.close();
  }

  /* ---------- n° 9: the minimum user age and the age rating, seen and set at the Rights step, kept on a rebuild ---------- */
  if (want("9")) {
    const p = await fresh(); await open(p, packed("01-clara-text-only"));
    await p.evaluate(() => go("rights")); await p.waitForTimeout(300);
    const look = () => p.evaluate(() => [...document.querySelectorAll("#permGrid [data-permage]")].map(d => [d.querySelector("label").textContent.trim(), d.querySelector("input").value, !!d.getClientRects().length]));
    let L = await look();
    check(JSON.stringify(L) === JSON.stringify([["Âge minimum d'utilisateur minUserAge", "13", true], ["Classification ageRating", "PEGI-12", true]]), "9: the Rights step shows the file's values " + JSON.stringify(L));
    let m = await build(p);
    check(m.rights.permissions.minUserAge === 13 && m.rights.permissions.ageRating === "PEGI-12", "9: untouched, both kept on the rebuild");
    await set(p, "[data-permage=minUserAge] input", "13.5");
    const bad = await p.evaluate(() => [document.querySelector("[data-permage=minUserAge] input").value, !document.querySelector("[data-permage=minUserAge] [data-permagemsg]").hidden, document.querySelector("[data-permage=minUserAge] [data-permagemsg]").textContent]);
    check(bad[0] === "13" && bad[1] && bad[2] === "Un nombre entier d'années, ou vide.", "9: a value that is not a whole number is refused, said under the field, the value kept " + JSON.stringify(bad));
    await set(p, "[data-permage=minUserAge] input", "16"); await set(p, "[data-permage=ageRating] input", "");
    m = await build(p);
    check(m.rights.permissions.minUserAge === 16 && !("ageRating" in m.rights.permissions), "9: edited (16) and emptied (not written) " + JSON.stringify([m.rights.permissions.minUserAge, m.rights.permissions.ageRating]));
    await open(p); await p.evaluate(() => go("rights")); await p.waitForTimeout(300); L = await look();
    check(L[0][1] === "16" && L[1][1] === "", "9: reopened, the Rights step shows 16 and an empty rating " + JSON.stringify(L));
    await p.evaluate(() => { setLang("en"); go("rights"); renderPerms(); }); L = await look();
    check(L[0][0] === "Minimum user age minUserAge" && L[1][0] === "Rating ageRating", "9: English labels " + JSON.stringify(L));
    await p.close();
  }

  /* ---------- n° 10: a child preset's age emptied — it takes its parent's state, and the age control says so (« hérité de « … » ») ---------- */
  if (want("10")) {
    const p = await fresh(); await open(p, packed("07-clara-modulaire"));
    await p.evaluate(() => { go("presets"); (S._fold = S._fold || {})["p:young"] = false; renderPresets(); }); await p.waitForTimeout(300);
    await p.fill("#presetList [data-pid=young] [data-pk=age_override]", ""); await p.locator("#presetList [data-pid=young] [data-pk=age_override]").blur();
    await p.waitForTimeout(300);
    const st = await p.evaluate(() => { const box = document.querySelector("#presetList [data-pid=young] [data-agebox]"); return { lines: [...box.querySelectorAll(".ageline")].map(x => [x.className, x.textContent.replace(/[\u2066-\u2069]/g, "").trim(), !!x.getClientRects().length]), field: !!document.querySelector("#presetList [data-pid=young] [data-pk=age_override]").getClientRects().length, pressed: box.querySelector('[aria-checked="true"]')?.textContent.trim(), age: presetAge("young") }; });
    check(st.age === 34 && st.pressed === "Adulte", "10: emptied, the child preset reads its parent's 34 (Adulte) " + JSON.stringify([st.age, st.pressed]));
    check(st.lines.some(([c, t, v]) => t === "hérité de « Clara aujourd'hui »" && v), "10: the age control shows « hérité de « Clara aujourd'hui » » " + JSON.stringify([st.field, st.lines]));
    await p.close();
  }

  /* ---------- n° 14: « libellé | montré | âge » — the column's own word (six languages) means « shown » ---------- */
  if (want("14")) {
    const p = await fresh(); await open(p, packed("01-clara-text-only"));
    const vid = await p.evaluate(() => { go("memories"); memNew("moment"); const v = Object.keys(S.memories).pop(); S.memories[v].node.gist = { fr: "Au marché." }; renderMemories(); return v; });
    await p.waitForTimeout(300);
    const lines = ["Marie | montrée | 30", "Paul | montré | 40", "Ann | shown | 31", "Jo | gezeigt | 32", "Ana | mostrada | 33", "Li | 是否出现 | 34", "Ken | 映っている | 35", "Zoé | oui | 36", "Max | 1 | 37", "Eve | non | 38", "Bob"];
    await set(p, `#memList .variant[data-vid="${vid}"] [data-mk=others]`, lines.join("\n"));
    const who = await p.evaluate(v => (S.memories[v].node.who || []).map(x => [Object.values(x.label || {})[0], !!x.shown, x.age ? x.age.value : null]), vid);
    const exp = [["Marie", true, 30], ["Paul", true, 40], ["Ann", true, 31], ["Jo", true, 32], ["Ana", true, 33], ["Li", true, 34], ["Ken", true, 35], ["Zoé", true, 36], ["Max", true, 37], ["Eve", false, 38], ["Bob", false, null]];
    check(JSON.stringify(who) === JSON.stringify(exp), "14: « montré », its agreements and its words in the six languages are read as shown " + JSON.stringify(who));
    await p.close();
  }

  /* ---------- n° 15: text typed with no « Langue maîtresse » — the interface's language, said next to the field and once in the Checks ---------- */
  if (want("15")) {
    const p = await fresh("de"); await open(p, packed("01-clara-text-only"));
    await p.evaluate(() => { go("identity"); S.memLang = S.memLang || {}; for (const k of Object.keys(S.identities)) delete S.memLang[k]; renderIdentities(); }); await p.waitForTimeout(300);
    await p.selectOption("#identityList [data-i=gender]", "other"); await p.fill("#identityList [data-i=gender_label]", "fließend"); await p.waitForTimeout(200);
    const note = await p.evaluate(() => { const n = document.querySelector("#identityList [data-i=gender_label] + [data-langnote]"); return n ? [n.hidden, n.textContent, !!n.getClientRects().length] : null; });
    check(note && !note[0] && note[1] === "abgelegt unter „de“ (Sprache der Oberfläche)" && note[2], "15: next to the field, the language the text is stored under " + JSON.stringify(note));
    await p.evaluate(() => { go("presets"); (S._fold = S._fold || {})["p:" + S.defaultPreset] = false; renderPresets(); }); await p.waitForTimeout(300);
    await p.evaluate(() => { const d = document.querySelector("#presetList [data-prompt=greeting]").closest("details"); if (d) d.open = true; });
    await p.fill("#presetList [data-prompt=greeting] >> nth=0", "Hallo!"); await p.waitForTimeout(200);
    let m = await build(p); const iid = Object.keys(m.identities)[0];
    check(JSON.stringify(m.identities[iid].gender_label) === JSON.stringify({ de: "fließend" }), "15: the gender detail is stored under the interface's language (de), not a guess " + JSON.stringify(m.identities[iid].gender_label));
    check(JSON.stringify(m.presets[m.default_preset].prompts.greeting) === JSON.stringify({ de: "Hallo!" }), "15: the greeting too " + JSON.stringify(m.presets[m.default_preset].prompts));
    const lines = await p.evaluate(() => runChecks().filter(i => /Hauptsprache/.test(i.msg)).map(i => [i.sev, i.msg]));
    check(lines.length === 1 && lines[0][0] === "minor" && lines[0][1].startsWith("Ohne „Hauptsprache“: 2 Text(e) unter der Sprache der Oberfläche („de“) abgelegt: ") && lines[0][1].endsWith(" — zu prüfen."), "15: the Checks say it once, « à relire » " + JSON.stringify(lines));
    // a « Langue maîtresse » set: the text goes under it, no note, no line
    await p.evaluate(() => { S.memLang[S.defaultIdentity] = "en"; go("identity"); renderIdentities(); }); await p.waitForTimeout(200); await p.evaluate(() => langNotesSync());
    const note2 = await p.evaluate(() => document.querySelector("#identityList [data-i=gender_label] + [data-langnote]")?.hidden);
    m = await build(p);
    const lines2 = await p.evaluate(() => runChecks().filter(i => /Hauptsprache/.test(i.msg)).length);
    check(note2 === true && JSON.stringify(m.identities[iid].gender_label) === JSON.stringify({ en: "fließend" }) && lines2 === 0, "15: with a « Langue maîtresse » (en): stored under it, no note, no line " + JSON.stringify([note2, m.identities[iid].gender_label, lines2]));
    const fr = await fresh("fr"); await open(fr, packed("01-clara-text-only"));
    await fr.evaluate(() => { go("identity"); for (const k of Object.keys(S.identities)) delete S.memLang[k]; renderIdentities(); }); await fr.selectOption("#identityList [data-i=gender]", "other"); await fr.fill("#identityList [data-i=gender_label]", "fluide"); await fr.waitForTimeout(200);
    const nf = await fr.evaluate(() => document.querySelector("#identityList [data-i=gender_label] + [data-langnote]").textContent);
    check(nf === "rangé sous « fr » (langue de l'interface)", "15: French note « " + nf + " »");
    await p.close(); await fr.close();
  }

  /* ---------- known gap n° 4: the builder's own preset name « Défaut » in the interface's language (the file keeps « Défaut ») ---------- */
  if (want("d4")) {
    const p = await fresh("en");
    await p.evaluate(() => { go("identity"); const I = S.identities[S.defaultIdentity] || S.identities[Object.keys(S.identities)[0]]; I.name = "Neuf"; I._nameEdited = true; go("presets"); renderPresets(); fillPresetSelect(); }); await p.waitForTimeout(300);
    const look = () => p.evaluate(() => ({ input: document.querySelector("#presetList [data-pk=label]").value, ai: [...document.querySelectorAll("#ai_preset option")].map(o => o.textContent), state: S.presets[S.defaultPreset].label }));
    let L = await look();
    check(L.input === "Default" && L.ai[0] === "Default" && L.state === "Défaut", "d4: English, a new preset is shown « Default » (label field, preset lists); the state keeps « Défaut » " + JSON.stringify(L));
    let m = await build(p);
    check(m.presets[m.default_preset].label === "Défaut", "d4: the file still says « Défaut » (written as it is) " + m.presets[m.default_preset].label);
    await p.evaluate(() => setLang("de")); await p.evaluate(() => { renderPresets(); fillPresetSelect(); }); L = await look();
    check(L.input === "Standard" && L.ai[0] === "Standard", "d4: German « Standard » " + JSON.stringify(L));
    await p.evaluate(() => setLang("fr")); await p.evaluate(() => { renderPresets(); fillPresetSelect(); }); L = await look();
    check(L.input === "Défaut" && L.ai[0] === "Défaut", "d4: French « Défaut » " + JSON.stringify(L));
    // a name the author typed is never translated, even « Default » in French
    await p.fill("#presetList [data-pk=label]", "Default"); await p.locator("#presetList [data-pk=label]").blur(); await p.evaluate(() => { renderPresets(); fillPresetSelect(); }); L = await look();
    check(L.input === "Default" && L.state === "Default", "d4: a typed name stays as typed " + JSON.stringify(L));
    m = await build(p); check(m.presets[m.default_preset].label === "Default", "d4: and is written as typed");
    await p.close();
  }

  /* ---------- n° 19: « Nature » of a memory — the last ticked box stays ticked (what the screen shows is what is written) ---------- */
  if (want("19")) {
    const p = await fresh(); await open(p, packed("01-clara-text-only"));
    const vid = await p.evaluate(() => { go("memories"); memNew("moment"); const v = Object.keys(S.memories).pop(); S.memories[v].node.gist = { fr: "Au marché." }; renderMemories(); return v; });
    await p.waitForTimeout(300);
    const card = `#memList .variant[data-vid="${vid}"]`;
    await p.check(`${card} [data-mnat=imagined]`); await p.uncheck(`${card} [data-mnat=experienced]`).catch(() => {});
    await p.locator(`${card} [data-mnat=imagined]`).click(); await p.waitForTimeout(100);
    const r = await p.evaluate(({ card, vid }) => ({ boxes: [...document.querySelectorAll(card + " [data-mnat]")].filter(c => c.checked).map(c => c.dataset.mnat), nature: S.memories[vid].node.nature }), { card, vid });
    check(JSON.stringify(r.boxes) === JSON.stringify(["imagined"]) && JSON.stringify(r.nature) === JSON.stringify(["imagined"]), "19: unticking the last nature leaves it ticked, and the memory keeps it (not « experienced » put back) " + JSON.stringify(r));
    await p.close();
  }

  /* ---------- n° 20: tags — the field shows what is written, and the limit of 30 ---------- */
  if (want("20")) {
    const p = await fresh(); await open(p, packed("01-clara-text-only"));
    await p.evaluate(() => go("identity")); await p.waitForTimeout(300);
    await p.fill("#identityList [data-i=tags]", "Héros Épique, A/B, mentor"); await p.locator("#identityList [data-i=tags]").blur(); await p.waitForTimeout(100);
    let r = await p.evaluate(() => [document.querySelector("#identityList [data-i=tags]").value, document.querySelector("#identityList [data-tagsmax]").hidden]);
    check(r[0] === "heros-epique, a-b, mentor" && r[1], "20: the manual tags field shows them as written " + JSON.stringify(r));
    await p.fill("#identityList [data-i=tags]", Array.from({ length: 35 }, (_, i) => "t" + i).join(", ")); await p.locator("#identityList [data-i=tags]").blur(); await p.waitForTimeout(100);
    r = await p.evaluate(() => [document.querySelector("#identityList [data-i=tags]").value.split(", ").length, document.querySelector("#identityList [data-tagsmax]").hidden, document.querySelector("#identityList [data-tagsmax]").textContent]);
    check(r[0] === 30 && !r[1] && r[2] === "30 tags au plus : 5 laissé(s) de côté (t30, t31, t32, t33, t34).", "20: 35 tags: the field keeps the 30 written and says the 5 left out " + JSON.stringify(r));
    const m = await build(p); check(m.tags.manual.length === 30 && m.tags.manual[29] === "t29", "20: the file holds those 30");
    const vid = await p.evaluate(() => { go("memories"); memNew("moment"); const v = Object.keys(S.memories).pop(); S.memories[v].node.gist = { fr: "x" }; renderMemories(); return v; }); await p.waitForTimeout(200);
    const mt = `#memList .variant[data-vid="${vid}"] [data-mn=tags]`;
    await p.fill(mt, "Été, Famille, été"); await p.locator(mt).blur(); await p.waitForTimeout(100);
    r = await p.evaluate(({ mt, vid }) => [document.querySelector(mt).value, S.memories[vid].node.tags], { mt, vid });
    check(r[0] === "ete, famille" && JSON.stringify(r[1]) === JSON.stringify(["ete", "famille"]), "20: a memory's tags field shows them as written " + JSON.stringify(r));
    const miss = await p.evaluate(() => ["en", "de", "es", "zh", "ja"].filter(l => !I18N[l]["30 tags au plus : {n} laissé(s) de côté ({l})."]));
    check(!miss.length, "20: the line in the six languages " + miss);
    await p.close();
  }

  /* ---------- n° 23: a language code in its usual case (« FR-fr » → « fr-FR ») ---------- */
  if (want("23")) {
    const p = await fresh(); await open(p, packed("01-clara-text-only"));
    await p.evaluate(() => go("elements")); await p.waitForTimeout(300);
    await p.evaluate(() => { const el = document.querySelector("[data-k=language]"); const d = el.closest("details"); if (d) d.open = true; el.closest(".variant")?.classList.remove("folded"); });
    await set(p, "[data-k=language]", "FR-fr", 0);
    const shown = await p.evaluate(() => document.querySelector("[data-k=language]").value);
    const m = await build(p); const pv = Object.values(m.elements.personality.variants)[0];
    check(shown === "fr-FR" && pv.language === "fr-FR" && m.languages.includes("fr-FR") && !m.languages.includes("fr-fr"), "23: « FR-fr » is shown and written « fr-FR » " + JSON.stringify([shown, pv.language, m.languages]));
    const cases = await p.evaluate(() => ["EN", "zh-hant-tw", "es-419", "fr", "pt-br", "not a code"].map(bcp47Case));
    check(JSON.stringify(cases) === JSON.stringify(["en", "zh-Hant-TW", "es-419", "fr", "pt-BR", "not a code"]), "23: the usual case of BCP 47 " + JSON.stringify(cases));
    await p.close();
  }

  /* ---------- n° 25: « Auteur / créateur » emptied — nothing written (it was [""]) ---------- */
  if (want("25")) {
    const p = await fresh(); await open(p, packed("01-clara-text-only"));
    let m = await build(p); const cr0 = JSON.parse(JSON.stringify(m.metadata))["dc:creator"];
    await p.evaluate(() => go("rights")); await set(p, "#r_creator", "");
    m = JSON.parse(JSON.stringify(await build(p)));
    check(Array.isArray(cr0) && cr0[0] && !("dc:creator" in m.metadata), "25: untouched the file's creator is kept " + JSON.stringify(cr0) + "; emptied, no dc:creator " + JSON.stringify(m.metadata));
    await set(p, "#r_creator", "Ada"); m = JSON.parse(JSON.stringify(await build(p)));
    check(JSON.stringify(m.metadata["dc:creator"]) === JSON.stringify(["Ada"]), "25: typed, written " + JSON.stringify(m.metadata["dc:creator"]));
    await p.close();
  }

  /* ---------- n° 26: an opened card rebuilt — its creation date kept (none invented), no empty extensions.cof added ---------- */
  if (want("26")) {
    const p = await fresh(); await open(p, path.join(ROOT, "viewer", "samples", "wren-calloway.cof"));
    await build(p);
    const card = await p.evaluate(async () => { const files = await zipRead(await window.__built.arrayBuffer()); const k = [...files.keys()].find(n => /personality\/[^/]+\/card\.json$/.test(n)); return JSON.parse(dec.decode(files.get(k))).data; });
    check(!("creation_date" in card), "26: the card had no creation date: none is written (it was the rebuild's date) " + card.creation_date);
    check(!(card.extensions && "cof" in card.extensions), "26: no empty extensions.cof added " + JSON.stringify(card.extensions));
    check(card.description && card.first_mes && card.name, "26: the card's own text is kept");
    // a new card still gets its creation date
    const q = await fresh(); await q.evaluate(() => { const I = S.identities[S.defaultIdentity] || S.identities[Object.keys(S.identities)[0]]; I.name = "Neuf"; I._nameEdited = true; });
    const nc = await q.evaluate(() => { const v = { kind: "card", card: { description: "x" } }; return buildCard(v, "Neuf").data; });
    check(typeof nc.creation_date === "number" && typeof nc.modification_date === "number", "26: a card made in the builder gets its dates");
    await p.close(); await q.close();
  }

  check(errors.length === 0, "no page error " + errors.join(" | "));
  await browser.close(); server.close(); console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
