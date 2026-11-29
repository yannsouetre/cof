#!/usr/bin/env node
/* Builder — the preview frame (memGraphPreview: the explorer in a frame, fed the unsaved character and a preset) shows, for hard rule 1,
   exactly what the build would write (lot 2, « aperçu d'un preset mineur »).
   The preview assembles with S._preview, which keeps the user's own choices off (personal memories, « Tout public », « sans risque »);
   until this lot it also skipped the minor-only strip (stripMinorOnly), so a character none of whose presets is « Adulte » showed in the
   frame the nude or intimate memories, nodes and variants, their pictures and the links to them, that the file never contains.
   (A) every preset « Mineur » or without age: each preset previewed in both modes → the payload posted to the frame holds none of the
       marked items, none of their files, no link to them, and the same elements as the file « Construire » writes; one discreet line
       with the count in the overlay; switching preset inside the frame reveals nothing;
   (B) a character with an « Adulte » preset written (the mixed state, examples 03 and 10): the payload is the one the pages before this
       change post (PREVIEW_BASE_ROOT = an export of c12598b; skipped without it), and no line;
   (C) nothing left out → no line; the six languages hold the line.
   Placeholder texts only (« souvenir marqué intime »…): the marks matter, not the content.
   Usage: node tests/builder/preview_minor_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-prevminor-")));
fs.mkdirSync(WORK, { recursive: true });
process.on("exit", () => { if (OWN_WORK && !process.env.KEEP) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
const ONLY = process.env.PREVIEW_ONLY ? process.env.PREVIEW_ONLY.split(",") : null; const want = k => !ONLY || ONLY.includes(k);   /* sections A, B, C */
const BASE_ROOT = process.env.PREVIEW_BASE_ROOT ? path.resolve(process.env.PREVIEW_BASE_ROOT) : null;
let ok = true, nOk = 0, nFail = 0;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); if (c) nOk++; else nFail++; ok = ok && !!c; };
const mk = require("./fixtures-fusion/png.js");
const PX = [mk(200, 10, 10), mk(10, 200, 10), mk(10, 10, 200), mk(200, 200, 10), mk(10, 200, 200)];
const MAN = f => JSON.parse(spawnSync(process.env.PYTHON || "python3", ["-c", "import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({'names':z.namelist(),'files':{n:z.read(n).decode('utf-8') for n in z.namelist() if n.endswith('.json')}}))", f], { encoding: "utf8" }).stdout);
const LINE_1 = "Aperçu : 1 souvenir, image ou conversation nu, intime ou explicite n'est pas montré — sans preset « Adulte », le fichier ne le contiendra pas.";
const LINE_N = "Aperçu : {n} souvenirs, images ou conversations nus, intimes ou explicites ne sont pas montrés — sans preset « Adulte », le fichier ne les contiendra pas.";

/* the character: an ordinary memory, node and variant (« PLAIN- »), and one of each marked nude or intimate (« MARK- »), with pictures and
   links between them; scen: "minor" (every preset « Mineur » or without age), "mixed" (the first preset « Adulte »), "plain" (minor, no marked item) */
const SETUP = async ([PX, scen]) => {
  const png = i => new Blob([Uint8Array.from(atob(PX[i]), c => c.charCodeAt(0))], { type: "image/png" });
  setMode("advanced"); go("identity"); S.identities[S.defaultIdentity].name = "Iris Vale"; renderIdentities();
  go("presets"); const P = S.presets; P.default.label = scen === "mixed" ? "Adulte" : "Premier";
  if (scen === "mixed") { ageTouched("default"); P.default.age_override = 34; delete P.default._ageless; P.default._ageBasis = "declared"; delete P.default._ageNew; }
  P.young = { label: "Jeune", slots: {}, rules: {} }; presetAgeChoose("young", "minor");
  P.noage = { label: "SansAge", slots: {}, rules: {} };
  memNew("moment"); const m0 = Object.keys(S.memories).pop(); S.memories[m0].label = "PLAIN-mem"; S.memories[m0].node.gist.fr = "Souvenir ordinaire.";
  { const pth = `elements/memories/${m0}/p.png`; S.memFiles.set(pth, png(0)); S.memories[m0].media = [{ id: "mm-" + m0, path: pth, mediaType: "image/png", name: "p.png" }]; }
  const p0 = psyNew("value"); S.psyche[p0].label = "PLAIN-node"; S.psyche[p0].node.gist = { fr: "Valeur ordinaire." };
  const vari = (init, i) => { const vid = addVariant("appearance", init); const v = variants("appearance")[vid]; const id = "a-" + vid, pth = "elements/appearance/" + vid + "/v.png"; S.files.set(pth, png(i)); S.assets.push({ id, path: pth, role: "view", mediaType: "image/png", bytes: 100, sha256: "" }); v.images = [id]; v.age = 30; v.age_basis = "declared"; return vid; };
  const a0 = vari({ kind: "face", label: "PLAIN-face" }, 3);
  let m1 = null, p1 = null, a1 = null;
  if (scen !== "plain") {
    memNew("moment"); m1 = Object.keys(S.memories).pop(); const M1 = S.memories[m1]; M1.label = "MARK-mem"; M1.node.gist.fr = "Souvenir marqué intime."; M1.node.when = { age: { value: 27 } }; M1.node.who = [{ identity: "self", shown: true }]; M1.age = 27; M1.node.explicit = "intimate"; M1.nudity = true;
    { const pth = `elements/memories/${m1}/i.png`; S.memFiles.set(pth, png(1)); M1.media = [{ id: "mm-" + m1, path: pth, mediaType: "image/png", name: "i.png" }]; }
    M1.node.links = [{ to: "memories/" + m0, type: "after" }]; S.memories[m0].node.links = [{ to: "memories/" + m1, type: "same-event" }];
    p1 = psyNew("value"); const N1 = S.psyche[p1]; N1.label = "MARK-node"; N1.node.gist = { fr: "Nœud marqué nu." }; N1.node.who = [{ identity: "self", shown: true }];
    { const pth = `elements/psyche/${p1}/n.png`; S.memFiles.set(pth, png(2)); N1.media = [{ id: "pm-" + p1, path: pth, mediaType: "image/png", name: "n.png" }]; N1.age = 27; N1.nudity = true; }
    S.psyche[p0].node.links = [{ to: "psyche/" + p1, type: "supports" }, { to: "memories/" + m1, type: "because" }];
    a1 = vari({ kind: "intimate", label: "MARK-var", nudity: true }, 4);
    S.memories[m0].node.what = [{ item: "appearance/" + a1, label: { fr: "Objet" } }];
  }
  const mems = [m0, m1].filter(Boolean), psys = [p0, p1].filter(Boolean);
  for (const pid of Object.keys(P)) { S.memPresets[pid] = mems.slice(); S.psyPresets[pid] = psys.slice(); if (pid === "default" && scen === "mixed") P[pid].slots.appearance = [a0, a1]; else delete P[pid].slots.appearance; }
  if (scen !== "mixed" && !presetAgeChoose("default", "minor")) throw new Error("the first preset could not be set to « Mineur »");
  S.defaultPreset = "default"; renderPresets();
  return { m0, m1, p0, p1, a0, a1, cls: Object.fromEntries(Object.keys(P).map(pid => [pid, (presetAgeState(pid) || {}).cls || null])) };
};

(async () => {
  const browser = await chromium.launch(); const errors = [];
  const newPage = async (root, lang) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" }); await ctx.route(/^https?:\/\//, r => r.abort());
    await ctx.addInitScript(() => {
      window.__got = []; window.addEventListener("message", e => { const d = e.data || {}; if (d.type !== "cof-embed-open") return; const f = {}; for (const [n, u] of Object.entries(d.files)) { let h = 2166136261; for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619) >>> 0; } f[n] = /\.(json|md)$/.test(n) ? new TextDecoder().decode(u) : "bin:" + u.byteLength + ":" + h; } window.__got.push({ preset: d.preset, files: f }); });
      if (/\/builder\/index\.html$/.test(location.pathname)) { window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; }
    });
    const page = await ctx.newPage(); page.dialogs = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => { page.dialogs.push(d.message()); d.accept().catch(() => {}); });
    await page.goto("file://" + root + "/builder/index.html?nowelcome" + (lang ? "&lang=" + lang : "")); await page.waitForTimeout(700); if (process.env.PREVIEW_SHOTS) await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });   /* the pictures: dark theme */
    return page; };
  const viewerFrame = p => p.frames().find(f => /\/viewer\/index\.html/.test(f.url()));
  const frameShows = fr => fr.evaluate(() => { const t = (document.body.innerText + " " + [...document.querySelectorAll("svg text, svg title, [title], [aria-label]")].map(x => x.textContent + " " + (x.getAttribute("title") || "") + " " + (x.getAttribute("aria-label") || "")).join(" ")); return { marks: (t.match(/MARK-\w+/g) || []).filter((x, i, a) => a.indexOf(x) === i), imgs: document.querySelectorAll("img, svg image").length, opts: [...document.querySelectorAll("[data-embed-preset] option")].map(o => o.value) }; });
  /* open the preview of `pid` in `mode`; returns the payload, the overlay's line, what the frame shows (and after each switch of its picker) */
  const preview = async (p, pid, mode, sw) => {
    p.dialogs.length = 0; await p.evaluate(pid => { S.defaultPreset = pid; }, pid);
    await p.evaluate(m => { memGraphPreview(null, m); }, mode);
    let fr = null; for (let i = 0; i < 100; i++) { await p.waitForTimeout(150); if (p.dialogs.length) break; fr = viewerFrame(p); if (fr && await fr.evaluate(() => window.__got.length > 0 && !!document.querySelector(".mgfs, .embedempty")).catch(() => false)) break; fr = null; }
    if (!fr) return { alert: p.dialogs.slice(), got: null };
    await p.waitForTimeout(400);
    const got = await fr.evaluate(() => window.__got[0]);
    const note = await p.evaluate(() => { const n = document.querySelector("#mgOverlay .mgnote"); return n ? { text: n.textContent, vis: n.getBoundingClientRect().height > 0 && getComputedStyle(n).visibility !== "hidden" } : null; });
    const shown = await frameShows(fr); const switched = {};
    if (sw === "shot") await p.screenshot({ path: path.join(process.env.PREVIEW_SHOTS, "preview-minor-line.png") });
    if (sw) for (const q of shown.opts) { if (q === pid) continue; await fr.evaluate(q => { const s = document.querySelector("[data-embed-preset]"); s.value = q; s.dispatchEvent(new Event("change")); }, q); await p.waitForTimeout(450); switched[q] = await frameShows(fr); }
    return { got, note, shown, switched };
  };
  const closePreview = async p => { await p.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))); await p.waitForTimeout(250); };
  const build = async (p, name) => {
    await p.evaluate(() => { S.defaultPreset = "default"; window.__dl.length = 0; go("build"); document.getElementById("btnBuild").click(); });
    for (let k = 0; k < 5; k++) { const o = await p.waitForSelector('#dlg.on .dbtns button.primary', { timeout: 8000 }).then(() => true, () => false); if (!o) break; if (await p.evaluate(() => document.querySelector('#dlg.on .dbtns button.primary').disabled)) break; await p.click('#dlg.on .dbtns button.primary'); await p.waitForTimeout(700); }
    const b64 = await p.waitForFunction(() => window.__dl.some(b => /zip/.test(b.type)), null, { timeout: 30000 }).then(() => p.evaluate(async () => { const b = window.__dl.find(x => /zip/.test(x.type)); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }), () => null);
    if (!b64) return null; const f = path.join(WORK, name); fs.writeFileSync(f, Buffer.from(b64, "base64")); return MAN(f); };
  /* the payload (or the built file) read as: element ids per category, marked labels, files under a marked element, references to one */
  const facts = (files, ids) => {
    const mf = JSON.parse(files["manifest.json"]); const E = mf.elements || {}; const marked = [ids.m1 && "memories/" + ids.m1, ids.p1 && "psyche/" + ids.p1, ids.a1 && "appearance/" + ids.a1].filter(Boolean);
    const el = c => Object.keys((E[c] || {}).variants || {}).sort();
    const json = Object.entries(files).filter(([n]) => /\.json$/.test(n));
    return { mem: el("memories"), psy: el("psyche"), app: el("appearance"),
      labels: json.some(([, x]) => /MARK-/.test(x)), texts: json.some(([, x]) => /marqué/.test(x)),
      files: Object.keys(files).filter(n => marked.some(k => n.startsWith("elements/" + k + "/"))),
      refs: json.filter(([n, x]) => marked.some(k => x.includes('"' + k + '"') || x.includes('"elements/' + k + '"') || x.includes('"' + k.split("/")[1] + '"'))).map(([n]) => n),
      tags: (mf.tags || {}).content || [] };
  };
  const B = ROOT;
  const diffAt = (x, y, at = "") => { if (typeof x === "string" && typeof y === "string" && /^[[{]/.test(x) && /^[[{]/.test(y)) { try { return diffAt(JSON.parse(x), JSON.parse(y), at); } catch (e) { } } if (x && y && typeof x === "object" && typeof y === "object") { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) return diffAt(x[k], y[k], at + "/" + k); return at; } return at + ": " + JSON.stringify(x).slice(0, 80) + " ≠ " + JSON.stringify(y).slice(0, 80); };

  /* ======================= A: every preset « Mineur » or without age ======================= */
  if (want("A")) {
    const p = await newPage(B); const ids = await p.evaluate(SETUP, [PX, "minor"]);
    check(Object.values(ids.cls).every(c => c === "minor"), "A. setup: the three presets read « Mineur » (one chosen, one without age) " + JSON.stringify(ids.cls));
    const built = await build(p, "minor.cof"); const bf = built && facts(built.files, ids);
    check(bf && !bf.labels && !bf.files.length && bf.mem.length === 1 && bf.psy.length === 1 && bf.app.length === 1, "A. the build writes none of the three marked items (the reference) " + JSON.stringify(bf));
    for (const mode of ["graph", "psyche"]) for (const pid of ["default", "young", "noage"]) {
      const r = await preview(p, pid, mode, mode === "graph" && pid === "young" && process.env.PREVIEW_SHOTS ? "shot" : true); const f = r.got && facts(r.got.files, ids);
      check(f && r.got.preset === pid, `A. ${pid} ${mode}: the frame received the payload for this preset`);
      if (!f) { await closePreview(p); continue; }
      check(!f.labels && !f.texts, `A. ${pid} ${mode}: no marked memory, node or variant in the payload (labels, texts)`);
      check(f.files.length === 0, `A. ${pid} ${mode}: none of their files (pictures, json) in the payload ` + JSON.stringify(f.files));
      check(f.refs.length === 0, `A. ${pid} ${mode}: no link or reference to them ` + JSON.stringify(f.refs));
      check(!f.tags.includes("nudity") && !f.tags.includes("sexual"), `A. ${pid} ${mode}: tags.content declares neither nudity nor sexual ` + JSON.stringify(f.tags));
      check(bf && JSON.stringify([f.mem, f.psy, f.app]) === JSON.stringify([bf.mem, bf.psy, bf.app]), `A. ${pid} ${mode}: the same elements as the built file ` + JSON.stringify([f.mem, f.psy, f.app]));
      check(r.shown.marks.length === 0, `A. ${pid} ${mode}: the frame shows none of them ` + JSON.stringify(r.shown.marks));
      check(Object.keys(r.switched).length === 2 && Object.values(r.switched).every(s => s.marks.length === 0), `A. ${pid} ${mode}: switching preset inside the frame reveals none of them ` + JSON.stringify(Object.fromEntries(Object.entries(r.switched).map(([k, v]) => [k, v.marks]))));
      check(r.note && r.note.vis && r.note.text === LINE_N.replace("{n}", "3"), `A. ${pid} ${mode}: one line with the count in the overlay ` + JSON.stringify(r.note));
      check(!r.note || !/MARK|Iris/.test(r.note.text), `A. ${pid} ${mode}: the line names nothing`);
      await closePreview(p);
    }
    check(await p.evaluate(() => S._preview === false), "A. S._preview is back to false after the previews");
    check(await p.evaluate(() => !document.getElementById("mgOverlay")), "A. the overlay closes (line included)");
    /* the build after the previews: unchanged */
    const built2 = await build(p, "minor2.cof"); const bf2 = built2 && facts(built2.files, ids);
    check(bf2 && JSON.stringify(bf2) === JSON.stringify(bf), "A. the build after the previews writes the same file");
    await p.context().close();
  }

  /* ======================= C: nothing left out → no line ; the six languages ======================= */
  if (want("C")) {
    const p = await newPage(B); await p.evaluate(SETUP, [PX, "plain"]);
    for (const mode of ["graph", "psyche"]) { const r = await preview(p, "young", mode, false); check(r.got && r.note === null, `C. « Mineur », nothing marked, ${mode}: no line`); await closePreview(p); }
    const langs = await p.evaluate(([a, b]) => ["en", "de", "es", "zh", "ja"].map(l => [l, [a, b].filter(k => !(I18N[l] && typeof I18N[l][k] === "string" && I18N[l][k] !== k && (k.includes("{n}") ? I18N[l][k].includes("{n}") : true))).length]), [LINE_1, LINE_N]);
    check(langs.every(([, m]) => m === 0), "C. the line in the six languages (singular and plural) " + JSON.stringify(langs));
    await p.context().close();
    const q = await newPage(B, "en"); await q.evaluate(SETUP, [PX, "minor"]); const r = await preview(q, "young", "graph", false);
    check(r.note && /^Preview: 3 nude, intimate or explicit memories, pictures or conversations are not shown/.test(r.note.text), "C. English: the line in the interface language " + JSON.stringify(r.note && r.note.text));
    await q.context().close();
  }

  /* ======================= B: an « Adulte » preset written → the payload as before, no line ======================= */
  if (want("B")) {
    const roots = BASE_ROOT ? [B, BASE_ROOT] : [B];
    const ISO = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/g;   /* build times (completeness.computed_at, provenance…) and the file's random id differ between two runs */
    const norm = files => { const o = {}; for (const [n, x] of Object.entries(files)) { let y = x.replace(ISO, "<time>"); if (n === "manifest.json") { const m = JSON.parse(y); const id = m.id; delete m.id; y = JSON.stringify(m); if (id) y = y.split(id).join("<id>"); } else if (n === "COF.md") y = y.replace(/\b[0-9A-HJKMNP-TV-Z]{26}\b/g, "<id>"); o[n] = y; } return o; };
    const runs = [];
    for (const root of roots) {
      const out = {}; const p = await newPage(root); const ids = await p.evaluate(SETUP, [PX, "mixed"]);
      for (const pid of ["default", "young", "noage"]) for (const mode of ["graph", "psyche"]) { const r = await preview(p, pid, mode, false); out["mixed:" + pid + ":" + mode] = r.got ? { preset: r.got.preset, files: norm(r.got.files) } : { alert: r.alert }; if (root === B) check(r.got && r.note === null, `B. mixed state, ${pid} ${mode}: no line`); if (root === B && pid === "default" && mode === "graph" && process.env.PREVIEW_SHOTS) { await p.screenshot({ path: path.join(process.env.PREVIEW_SHOTS, "preview-adult-noline.png") }); } await closePreview(p); }
      await p.context().close();
      for (const ex of ["03-clara-photos", "10-clara-mercier"]) {
        const d = path.join(WORK, "ex-" + ex); if (!fs.existsSync(path.join(WORK, ex + ".cof"))) { fs.rmSync(d, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec/examples", ex), d, { recursive: true }); spawnSync(process.env.PYTHON || "python3", ["-m", "cof_cli.cli", "pack", d, "-o", path.join(WORK, ex + ".cof"), "--force"], { cwd: path.join(ROOT, "cli"), encoding: "utf8", env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }) }); }
        const cof = path.join(WORK, ex + ".cof"); if (!fs.existsSync(cof)) { check(false, "B. " + ex + ": packed"); continue; }
        const q = await newPage(root); await q.evaluate(() => { window.__prev = S.loadedManifest; }); await q.setInputFiles("#fileOpen", cof); await q.waitForFunction(() => S.loadedManifest !== window.__prev && !document.getElementById("busy").classList.contains("on"), null, { timeout: 120000 }); await q.waitForTimeout(500);
        const pids = await q.evaluate(() => Object.keys(S.presets));
        for (const pid of pids) for (const mode of ["graph", "psyche"]) { const r = await preview(q, pid, mode, false); out[ex + ":" + pid + ":" + mode] = r.got ? { preset: r.got.preset, files: norm(r.got.files) } : { alert: r.alert }; if (root === B) check(!r.got || r.note === null, `B. ${ex}, ${pid} ${mode}: no line`); await closePreview(q); }
        await q.context().close();
      }
      runs.push(out);
    }
    if (runs.length === 2) for (const k of Object.keys(runs[1])) { const a = JSON.stringify(runs[0][k]), b = JSON.stringify(runs[1][k]); check(a === b, `B. ${k}: the payload posted to the frame is the one the pages before this change post` + (a === b ? "" : " — differs in " + diffAt(runs[0][k], runs[1][k]))); }
    else console.log("skip B. comparison (PREVIEW_BASE_ROOT not given: an export of c12598b)");
    check(Object.keys(runs[0]).filter(k => runs[0][k].files).length >= 6, "B. previews opened for the comparison " + Object.keys(runs[0]).filter(k => runs[0][k].files).length);
  }

  check(errors.length === 0, "no page errors " + errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(`${nOk} ok, ${nFail} failed`); console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
