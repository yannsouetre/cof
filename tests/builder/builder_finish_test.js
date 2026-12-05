#!/usr/bin/env node
/* Builder — small defects of the sixth packet of the conversation Prototypes (1.2.4), one section per subject.
   D67: a generated draft with one point to review said « Generated draft: 1 points to review » — the singular now (six languages).
   D23: a preset that shows exactly what another shows (« Preset 2 » just added, nothing changed) is said under « À relire »: « Preset 2 :
      identique à « … » — supprimez-le ou modifiez-le. »; changed, the line goes.
   D40: the memory module's own build options (memOptsHtml, « Retirer les souvenirs personnels (données d'un utilisateur) ») were drawn then
      replaced at once by the psyche module's: gone, with their strings; the options shown and kept across a language change are the psyche's.
   D50: each download made a blob: address never freed, through a link outside the page: the link is now in the page when clicked, and the
      address is freed a minute later.
   D51: the « en construction » window was aria-busy for ever and read its seconds counter assertively every 500 ms: aria-busy now only
      while working, the counter not read out, the window polite.
   D52: on a phone (390 px), the relations grid (five fixed columns, ≈ 640 px) made the whole page scroll sideways: the rows fold.
   D28: the thumbnail is made again at every build, without a word: when the opened file carried another one, the build line says so.
   D30: the file-name rules, checked again: non-Latin names, trailing spaces and dots were settled in lot 15 (K4, L1, M4); a dash was still
      left before the extension (« notes .txt » → notes-.txt) — gone.
   D35: an unknown category (x-…) in both files: on « Ajouter au fichier », the added file's variants replaced the opened file's; they now
      join them (an id already taken is renamed, its presets follow).
   D29: deleting a character, checked again (reserves of 18 Nov.): a memory moved to it is counted and leaves with it (no memory without an
      owner), the character selector forgets it at once (settled in lot 15, L6 and L7); its image chosen as the file's thumbnail went back to
      « Automatique » without a word — the confirmation now says it.
   D55: building a big file searched the members linearly for each asset and each memory node (quadratic): looked up by name now. The
      lookup of cofNeeds is timed at two sizes (a quadratic one grows about 16 times for 4 times the nodes); the built file stays byte-identical
      (checked by hand on Clara 5 000, the load file and the Clara sample, clock fixed — hashes in the commit).
   L5 (Clara 5 000): rebuilding an opened file rewrote its presets' memory and psyche lists in the builder's own order; the opened order is
      kept now (new ids after). The other points of L5 were settled elsewhere (no empty dates or lists added to the sheets any more).
   Usage: node tests/builder/builder_finish_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (lang, q) => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) { } }, lang || "fr");
    const p = await ctx.newPage(); p.dialogs = []; p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => { p.dialogs.push(d.message()); d.accept().catch(() => { }); });
    await p.goto(BASE + "/builder/" + (q || "?nowelcome")); await p.waitForTimeout(300); return p; };

  /* D67 */
  for (const [lang, one, many] of [["en", /Generated draft: 1 point to review —/, /Generated draft: 2 points to review —/], ["fr", /Brouillon généré : 1 point à relire —/, /Brouillon généré : 2 points à relire —/]]) {
    const p = await open(lang); await p.evaluate(() => setMode("advanced"));
    const note = n => p.evaluate(n => { const real = runChecks; window.runChecks = () => Array.from({ length: n }, () => ({ sev: "minor", msg: "x" })); S._draftReview = { noai: false }; try { rndNote(); } finally { window.runChecks = real; } return document.getElementById("rndNote").textContent; }, n);
    const a = await note(1), b = await note(2);
    check(one.test(a) && many.test(b), `D67 (${lang}): one point in the singular, two in the plural (${JSON.stringify([a, b])})`); }

  /* D23 */
  { const p = await open("fr"); await p.evaluate(() => { setMode("advanced"); go("presets"); });
    const lines = () => p.evaluate(() => runChecks().filter(i => i.code === "dup-preset").map(i => i.sev + " " + i.msg));
    const before = await lines(); await p.click("#btnAddPreset"); await p.waitForTimeout(200);
    const info = await p.evaluate(() => ({ ids: Object.keys(S.presets), def: S.defaultPreset, lab: S.presets[S.defaultPreset].label }));
    const after = await lines(); const nid = info.ids.find(x => x !== info.def);
    check(before.length === 0 && after.length === 1 && /^minor Preset .+ : identique à « .+ » — supprimez-le ou modifiez-le\.$/.test(after[0]),
      `D23: a preset just added, identical to the default one, is said under « À relire » (${JSON.stringify({ before, after, info })})`);
    await p.evaluate(nid => { S.presets[nid].style = "watercolor"; }, nid);
    check((await lines()).length === 0, "D23: once it differs (here its style), the line goes"); }

  /* D40 */
  { const src = fs.readFileSync(path.join(ROOT, "builder", "index.html"), "utf8");
    check(!/memOptsHtml/.test(src) && !/Retirer les souvenirs personnels \(données d'un utilisateur\)/.test(src), "D40: the old memory options and their label are gone from the builder");
    const p = await open("fr"); const st = () => p.evaluate(() => ({ n: document.querySelectorAll("#b_memopts").length, purge: !!document.querySelector("#b_memopts #b_purge"), drop: document.querySelector("#b_mem_droppers") && document.querySelector("#b_mem_droppers").checked,
      label: (document.querySelector("#b_mem_droppers") || {}).parentNode ? document.querySelector("#b_mem_droppers").parentNode.textContent.trim().slice(0, 60) : "" }));
    const a = await st(); await p.evaluate(() => { document.querySelector("#b_mem_droppers").checked = false; document.querySelector("#b_purge").value = "allaud"; document.querySelector("#b_purge").onchange(); setLang("en"); });
    const b = await st(); const purge = await p.evaluate(() => [S._purge, document.querySelector("#b_purge").value, document.querySelector("#b_mem_allaud").checked]);
    check(a.n === 1 && a.purge && a.drop === true && /souvenirs et les nœuds de psyché personnels/.test(a.label), `D40: one block of build options, the psyche's (${JSON.stringify(a)})`);
    check(b.n === 1 && b.purge && b.drop === false && /psyche/i.test(b.label) && purge.join() === "allaud,allaud,true", `D40: after a language change, the same block, the box and the purge kept (${JSON.stringify([b, purge])})`); }

  /* D50 */
  { const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); await p.clock.install();
    await p.goto(BASE + "/builder/?nowelcome"); await p.clock.runFor(1000);
    await p.evaluate(() => { window._d50 = { revoked: [], inPage: null, made: null }; const rv = URL.revokeObjectURL.bind(URL); URL.revokeObjectURL = u => { window._d50.revoked.push(u); rv(u); };
      const ck = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window._d50.inPage = document.body.contains(this); window._d50.made = this.href; return; } return ck.call(this); };
      download(new Blob(["x"], { type: "text/plain" }), "d50.txt"); });
    const now = await p.evaluate(() => JSON.parse(JSON.stringify(window._d50))); await p.clock.runFor(61000);
    const later = await p.evaluate(() => JSON.parse(JSON.stringify(window._d50)));
    check(now.inPage === true && /^blob:/.test(now.made || "") && now.revoked.length === 0 && later.revoked.includes(now.made) && !(await p.$("a[download='d50.txt']")),
      `D50: the download link is in the page when clicked, then removed; its blob: address is freed a minute later (${JSON.stringify([now, later.revoked])})`);
    await ctx.close(); }

  /* D51 */
  { const p = await open("fr"); const a = n => p.evaluate(() => { const B = document.getElementById("busy"); return { busy: B.getAttribute("aria-busy"), live: B.getAttribute("aria-live"), time: B.querySelector(".btime").getAttribute("aria-hidden") }; });
    const idle = await a(); await p.evaluate(() => showBusy("COF en construction…", "")); const working = await a(); await p.evaluate(() => hideBusy()); const after = await a();
    check(idle.busy === "false" && working.busy === "true" && after.busy === "false" && idle.live === "polite" && idle.time === "true",
      `D51: aria-busy only while working, polite, the counter not read out (${JSON.stringify([idle, working, after])})`); }

  /* D52 */
  for (const w of [390, 1280]) { const ctx = await browser.newContext({ viewport: { width: w, height: 844 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } catch (e) { } });
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto(BASE + "/builder/?nowelcome"); await p.waitForTimeout(300);
    const r = await p.evaluate(async () => { setMode("advanced"); go("identity"); const a = Object.keys(S.identities)[0]; S.identities[a].name = "Clara"; const l = newIdentity(); S.identities[l].name = "Lou";
      S.identities[a].relations = [{ to: l, type: "friend", label: "amie d'enfance" }]; S.curId = a; (S._fold = S._fold || {})["i:" + a] = false; renderIdentities(); await new Promise(r => setTimeout(r, 200));
      const row = document.querySelector(".relgrid .relrow:not(.hint)"), hd = document.querySelector(".relgrid .relrow.hint"); const box = e => e.getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, iw: innerWidth, row: !!row, head: hd ? getComputedStyle(hd).display : null, oneLine: row ? new Set([...row.children].filter(c => c.offsetParent).map(c => Math.round((box(c).top + box(c).bottom) / 2))).size === 1 : null }; });
    if (w === 390) check(r.row && r.sw <= r.iw && r.head === "none" && r.oneLine === false, `D52 (390 px): no sideways scroll of the page, the row folds (${JSON.stringify(r)})`);
    else check(r.row && r.sw <= r.iw && r.head !== "none" && r.oneLine === true, `D52 (1280 px): one line per relation with its column heads, as before (${JSON.stringify(r)})`);
    await ctx.close(); }

  /* D28 */
  { const p = await open("fr"); await p.setInputFiles("#fileOpen", path.join(ROOT, "viewer", "samples", "clara-mercier.cof")); await p.waitForTimeout(2500);
    await p.evaluate(() => { setMode("advanced"); go("build"); }); const t0 = await p.evaluate(() => S._builtAt);
    await p.evaluate(() => { window.alert = () => { }; }); await p.click("#btnBuild");
    for (let i = 0; i < 120 && (await p.evaluate(t => S._builtAt === t, t0)); i++) { const b = await p.$("#dlg.on .dbtns .primary"); if (b) await b.click().catch(() => { }); await p.waitForTimeout(250); }
    const first = await p.evaluate(() => document.getElementById("buildLog").textContent);
    check(/La vignette du fichier ouvert est remplacée : elle est refaite à chaque construction, d'après le portrait du preset par défaut\./.test(first), `D28: rebuilding an opened file whose thumbnail differs says it in the build line (${first.slice(-200)})`);
    const p2 = await open("fr"); await p2.evaluate(() => setMode("advanced")); await p2.evaluate(() => { S._openedThumb = null; S._lastThumbSha = "x"; });
    check(await p2.evaluate(() => thumbRedoLine()) === "", "D28: a new character (no opened thumbnail): nothing said"); }

  /* D30 */
  { const p = await open("fr"); const r = await p.evaluate(() => Object.fromEntries(["写真.txt", "notes .txt ", "a.png.", "Straße Été.wav", "..x.md", "  Mon Fichier (1).PDF", "(brouillon).md", "photo.jpg"].map(n => [n, cofName(n)])));
    const want = { "写真.txt": "file.txt", "notes .txt ": "notes.txt", "a.png.": "a.png", "Straße Été.wav": "Strasse-Ete.wav", "..x.md": "x.md", "  Mon Fichier (1).PDF": "Mon-Fichier-1.PDF", "(brouillon).md": "brouillon.md", "photo.jpg": "photo.jpg" };
    check(JSON.stringify(r) === JSON.stringify(want), `D30: file names cleaned without a dash at either end (${JSON.stringify(r)})`); }

  /* D35 */
  { const base = JSON.parse(fs.readFileSync(path.join(ROOT, "spec/examples/01-clara-text-only/manifest.json"), "utf8"));
    const withX = (name, note) => { const m = JSON.parse(JSON.stringify(base)); m.name = name; if (m.identities) for (const i of Object.values(m.identities)) i.name = name;
      m.elements["x-aura"] = { variants: { v1: { kind: "glow", note } } }; const pid = m.default_preset || Object.keys(m.presets)[0]; m.presets[pid].slots = Object.assign({}, m.presets[pid].slots, { "x-aura": ["v1"] }); return m; };
    const p = await open("fr");
    const r = await p.evaluate(([a, b]) => { loadManifest(a, new Map(), {}); loadManifest(b, new Map(), { merge: true });
      const x = S.passthrough.elements["x-aura"] || {}; const notes = Object.entries(x.variants || {}).map(([k, v]) => k + "=" + v.note).sort();
      const slots = Object.values(S.passthrough.slots || {}).map(o => (o["x-aura"] || []).join(",")).sort(); return { notes, slots }; }, [withX("Ana", "opened"), withX("Bea", "added")]);
    const renamed = r.notes.find(n => /=added$/.test(n)); const rid = renamed && renamed.split("=")[0];
    check(r.notes.length === 2 && r.notes.includes("v1=opened") && rid && rid !== "v1" && r.slots.includes("v1") && r.slots.includes(rid),
      `D35: both files' « x-aura » variants kept, the added one renamed and its preset following (${JSON.stringify(r)})`); }

  /* D29 */
  { const p = await open("fr"); await p.evaluate(() => { setMode("advanced"); go("identity"); });
    const setup = await p.evaluate(() => { const a = S.defaultIdentity; S.identities[a].name = "Ana"; const lou = newIdentity(); S.identities[lou].name = "Lou"; const lp = freshPreset(lou); const bea = newIdentity(); S.identities[bea].name = "Bea"; freshPreset(bea);
      const vid = addVariant("appearance", { kind: "face", label: "Lou" }); const v = S.elements.appearance.variants[vid]; v.identity = lou; v.images = ["a-lou-face"];
      S.assets.push({ id: "a-lou-face", path: "elements/appearance/" + vid + "/face.png", role: "view", mediaType: "image/png", bytes: 3, sha256: "", license: "CC-BY-4.0" }); S.files.set("elements/appearance/" + vid + "/face.png", new Blob(["png"]));
      S.presets[lp].slots = { appearance: [vid] }; S.thumbSrc = "a-lou-face";
      memNew("moment"); const mk = Object.keys(S.memories).pop(); S.memories[mk].identity = lou;
      S.curId = lou; (S._fold = S._fold || {})["i:" + lou] = false; renderIdentities(); return { lou, mk }; });
    const btn = await p.evaluateHandle(lou => [...document.querySelectorAll("#identityList [data-idel]")].find(b => (b.closest("h4").querySelector(".id") || {}).textContent === lou), setup.lou);
    await btn.click(); await p.waitForTimeout(250);
    const text = await p.evaluate(() => document.querySelector("#dlg.on .dbody") ? document.querySelector("#dlg.on .dbody").textContent : "");
    await p.click("#dlg.on .dbtns .primary"); await p.waitForTimeout(300);
    const after = await p.evaluate(s => ({ lou: !!S.identities[s.lou], mem: !!S.memories[s.mk], orphans: Object.values(S.memories).filter(m => m.identity && !S.identities[m.identity]).length, thumb: S.thumbSrc || "",
      sel: (() => { go("elements"); return [...document.querySelectorAll("#charSel option")].map(o => o.textContent); })() }), setup);
    check(/et son souvenir/.test(text) && !after.lou && !after.mem && after.orphans === 0 && !after.sel.some(x => /Lou/.test(x)) && after.sel.some(x => /Bea/.test(x)), `D29: the moved memory is counted and leaves with the character, the selector forgets it (${JSON.stringify({ text: text.slice(0, 160), after })})`);
    check(/Image de la vignette : elle reviendra à « Automatique »\./.test(text) && !after.thumb, `D29: its image chosen as the thumbnail — the confirmation says the thumbnail goes back to « Automatique » (${JSON.stringify(text.slice(0, 400))})`); }

  /* D55 */
  { const p = await open("fr"); const r = await p.evaluate(() => { const run = n => { const m = { elements: { memories: { variants: {} } } }, entries = [], enc = new TextEncoder();
        for (let i = 0; i < n; i++) { const path = "elements/memories/ev" + i + "/memory.json"; m.elements.memories.variants["ev" + i] = { memory: path }; entries.push({ name: path, data: enc.encode('{"gist":{"fr":"x"}}') }); }
        const t0 = performance.now(); cofNeeds(m, entries); return performance.now() - t0; };
      run(500); const a = Math.min(run(3000), run(3000)), b = Math.min(run(12000), run(12000)); return { a: Math.round(a), b: Math.round(b), ratio: +(b / Math.max(a, 0.5)).toFixed(1) }; });
    check(r.ratio < 8, `D55: the build's lookups grow linearly with the memories (×4 nodes → ×${r.ratio} time; ${r.a} ms, ${r.b} ms)`); }

  /* L5 */
  { const p = await open("fr");
    const r = await p.evaluate(async () => { const buf = await (await fetch("/viewer/samples/clara-mercier.cof")).arrayBuffer(); const files = await zipRead(buf); const dec = new TextDecoder();
      const raw = files.get("manifest.json"); const m = JSON.parse(dec.decode(raw)); const want = {};
      for (const [pid, pr] of Object.entries(m.presets)) for (const cat of ["memories", "psyche"]) { const l = pr.slots && pr.slots[cat]; if (Array.isArray(l) && l.length > 1) { l.reverse(); want[pid + "/" + cat] = l.slice(); } }
      loadManifest(m, files, {}); const { manifest } = await assemble({}); const got = {}; for (const k of Object.keys(want)) { const [pid, cat] = k.split("/"); got[k] = (manifest.presets[pid].slots || {})[cat] || null; }
      const same = Object.keys(want).filter(k => JSON.stringify(want[k]) === JSON.stringify(got[k])); return { n: Object.keys(want).length, same: same.length, diff: Object.keys(want).filter(k => !same.includes(k)).slice(0, 3).map(k => [k, want[k].slice(0, 4), (got[k] || []).slice(0, 4)]) }; });
    check(r.n >= 4 && r.same === r.n, `L5: an opened file's preset lists keep their order when rebuilt (${JSON.stringify(r)})`); }

  check(!errors.length, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "builder_finish_test: all passed" : "builder_finish_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
