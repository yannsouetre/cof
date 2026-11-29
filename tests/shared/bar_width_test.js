#!/usr/bin/env node
/* The common top bar below 1400 px and with long content (review of lot 3, A1). The rule: nothing in a bar covers, hides or clips anything
   else; the title is the first thing to give way (it slides off the middle, loses its words, then goes); the published bars (1e6142a) are
   the floor — what was readable and reachable there still is. For the player, the explorer, the Character.AI page and the builder, at 900,
   1024, 1240 and 1400 px, in French and German, empty and with the example (the player also with the two-character example, the builder
   with it in Mode avancé):
   - no two visible items of the bar overlap; none sticks out of the bar; no horizontal scroll;
   - the player: the name whole in the selector's pill, or shortened there with the whole name in its tooltip and accessible name (owner's
     review of 29 Nov.: the left zone shrinks, the title stays at the centre); the licence mark whole and on one line under the bar (#charMark);
   - at 1400 px with ordinary content: one row, at most 56 px.
   A long-content file (a 60-character name, a 300-character summary, a licensed character, German; built from the two-character sample)
   at 390, 1024 and 1400 px: the bar no taller than the published player's with the same file (measured once on 1e6142a, below), the mark
   whole. And the explorer: after 🏠 Accueil, « Ouvrir dans le player » is gone and cannot send the file just closed; an example brings it back.
   Usage: node tests/shared/bar_width_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true, n = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; n++; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const SAMPLES = path.join(ROOT, "viewer", "samples"), CLARA = path.join(SAMPLES, "clara-mercier.cof"), DUO = path.join(SAMPLES, "clara-martien.cof");
const WIDTHS = [900, 1024, 1240, 1400];
/* the published player (1e6142a) with LONG, dark theme, German, demo provider: its header's height (px) — measured once on 28 Nov. 2026 */
const PUBLISHED_LONG = { 390: 134, 1024: 122, 1400: 122 };

// the long-content file: the two-character sample with a 60-character name, a 300-character summary and a franchise (German)
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "cof-barwidth-")), LONG = path.join(WORK, "long-de.cof");
{ const py = `
import json, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src); m = json.loads(z.read("manifest.json"))
NAME = "Wilhelmina Konstantinopolous-Abendroth von Hohenzollernstein"
SUM = "Eine erfundene Restauratorin alter Landkarten aus Lübeck, die in Archiven arbeitet und gern lange Spaziergänge an der Trave unternimmt; sie spricht ruhig, erklärt geduldig, liebt Tee, Kartografie und alte Schiffsbücher, und erzählt von ihren Reisen nach Lissabon, Triest und Riga mit leiser Begeister"
m["name"] = NAME; m["summary"] = SUM; m["identities"]["clara-mercier"]["name"] = NAME; m["identities"]["clara-mercier"]["summary"] = SUM
m["tags"]["ip"] = {"original": False, "franchise": "Die Chroniken der langen Landkarten einer erfundenen Saga", "based_on": None}
for k in ("default", "fr", "m1-default"): m["presets"][k]["label"] += " — eine sehr lange Bezeichnung für diese Voreinstellung"
with zipfile.ZipFile(out, "w") as o:
    for i in z.infolist():
        o.writestr(i, json.dumps(m, ensure_ascii=False, indent=1).encode() if i.filename == "manifest.json" else z.read(i.filename))
`;
  const r = spawnSync(process.env.PYTHON || "python3", ["-I", "-c", py, DUO, LONG], { encoding: "utf8" }); if (r.status !== 0) throw new Error(r.stderr); }

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (tool, lang, file, width) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "dark", locale: "en-US" }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(tool + ": " + e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    const u = { player: "/player/?", explorer: "/viewer/?", cai: "/viewer/character-ai/?", builder: "/builder/?nowelcome&", home: "/builder/?" }[tool];
    await p.goto(BASE + u + "lang=" + lang); await p.waitForTimeout(600);
    if (tool === "cai") await p.evaluate(() => { const b = document.getElementById("caiW"); if (b) b.hidden = true; });
    if (tool === "builder") await p.evaluate(() => setMode("advanced"));
    if (file) {
      await p.setInputFiles({ player: "#fileOpen", explorer: "#file", cai: "#file", builder: "#fileOpen" }[tool], file);
      if (tool === "player") { await p.waitForFunction(() => window.__player && window.__player.P.cof, null, { timeout: 60000 }); await p.waitForTimeout(400); if (await p.$("#dlgSetup.on")) { await p.click("#btnSuDemo"); await p.waitForTimeout(600); } }
      else if (tool === "builder") { await p.waitForFunction(() => S.loadedManifest, null, { timeout: 60000 }); await p.waitForTimeout(500); await p.evaluate(() => go("elements")); }
      else await p.waitForFunction(() => document.getElementById("drop").hidden, null, { timeout: 30000 });
      await p.waitForTimeout(400);
    }
    return { ctx, p };
  };
  const bar = p => p.evaluate(() => {
    const h = document.querySelector("#welcome.on .cb") || document.querySelector("header.cb"), hr = h.getBoundingClientRect();
    const vis = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && e.getBoundingClientRect().width > 0;
    const els = [...h.querySelectorAll(":scope > .cb-l > *, :scope > .cb-c, :scope > .cb-r > *:not(.cb-icons), .cb-icons > *")].filter(vis);
    const R = els.map(e => e.getBoundingClientRect()), name = e => e.id || e.className.split(" ")[0] || e.tagName, ov = [];
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) ov.push(name(els[i]) + " × " + name(els[j])); }
    const out = els.filter((e, i) => R[i].left < hr.left - 1 || R[i].right > hr.right + 1 || R[i].bottom > hr.bottom + 1 || R[i].top < hr.top - 1).map(name);
    const cut = e => !!e && vis(e) && e.scrollWidth > e.clientWidth + 1;
    const whole = e => !e || !vis(e) || (!cut(e) && e.getBoundingClientRect().right <= document.documentElement.clientWidth + 1);
    const oneLine = e => { if (!e || !vis(e)) return true; const c = getComputedStyle(e), lh = parseFloat(c.lineHeight) || parseFloat(c.fontSize) * 1.4; return e.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) <= lh * 1.5; };
    const mk = document.querySelector("#charMark:not([hidden])"), og = null, nm = h.querySelector("#charName"), pill = h.querySelector("#itemPill");
    return { ov, out, h: Math.round(hr.height), sw: document.documentElement.scrollWidth > document.documentElement.clientWidth, rows: new Set(R.map(r => Math.round((r.top + r.bottom) / 2 / 20))).size,
      mode: [...h.classList].filter(c => /^cb-(t2|t3|wrap|rc)$/.test(c)).join(" ") || "title", name: nm ? !cut(nm) || (pill.title.startsWith(nm.textContent) && pill.textContent.includes(nm.textContent)) : true, mark: whole(mk) && oneLine(mk), orig: whole(og) && oneLine(og), hasMark: !!(mk && vis(mk)) };
  });
  const CASES = [["player", null], ["player", CLARA], ["player", DUO], ["explorer", null], ["explorer", CLARA], ["cai", null], ["cai", CLARA], ["builder", null], ["builder", DUO], ["home", null]];
  for (const [tool, file] of CASES) for (const lang of ["fr", "de"]) {
    const { ctx, p } = await open(tool, lang, file, WIDTHS[0]); const what = `${tool}, ${file ? path.basename(file) : "empty"}, ${lang}`;
    for (const w of WIDTHS) {
      await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(250);
      const b = await bar(p);
      check(!b.ov.length && !b.out.length && !b.sw, `${what}, ${w} px: no overlap, nothing out of the bar, no horizontal scroll (${b.mode}, ${b.h} px)` + (b.ov.length || b.out.length ? " " + JSON.stringify([b.ov, b.out]) : ""));
      if (tool === "player" && file) check(b.name && b.mark, `${what}, ${w} px: the name whole (or shortened in the pill, whole in its tooltip and accessible name), the licence mark whole and on one line ` + JSON.stringify({ name: b.name, mark: b.mark }));
      if (w === 1400 && tool !== "home") check(b.h <= 56 && b.rows === 1, `${what}, 1400 px: one row, ${b.h} px (≤ 56)`);
    }
    await ctx.close();
  }
  // long content: no taller than the published bar, the mark whole (on one line from 1024 px)
  for (const w of [390, 1024, 1400]) {
    const { ctx, p } = await open("player", "de", LONG, w); const b = await bar(p);
    check(b.h <= PUBLISHED_LONG[w] && b.hasMark && b.name && (w === 390 || b.mark), `long content, ${w} px: ${b.h} px high (published: ${PUBLISHED_LONG[w]}), the licence mark whole under the bar${w > 390 ? " on one line" : ""}, the name whole in the pill's tooltip, no overlap ` + JSON.stringify(b));
    check(!b.ov.length && !b.out.length && !b.sw, `long content, ${w} px: no overlap, nothing out of the bar`);
    if (w === 390) { const m = await p.evaluate(() => { const e = document.querySelector("#charMark"); return !e.hidden && e.scrollWidth <= e.clientWidth + 1; }); check(m, "long content, 390 px: the mark is not cut (it wraps, as published)"); }
    await ctx.close();
  }
  // the explorer: 🏠 Accueil closes the file — « Ouvrir dans le player » goes and cannot send it; an example brings it back
  { const { ctx, p } = await open("explorer", "fr", null, 1400);
    await p.click("#btnClara"); await p.waitForFunction(() => document.getElementById("drop").hidden && !document.getElementById("btnPlayer").hidden, null, { timeout: 30000 });
    await p.click("#btnHome"); await p.waitForTimeout(300);
    const a = await p.evaluate(() => ({ drop: !document.getElementById("drop").hidden, player: !document.getElementById("btnPlayer").hidden, file: typeof curFile !== "undefined" && !!curFile }));
    let opened = 0; await p.evaluate(() => { window.open = () => { window.__opened = (window.__opened || 0) + 1; return null; }; document.getElementById("btnPlayer").click(); }); opened = await p.evaluate(() => window.__opened || 0);
    check(a.drop && !a.player && !a.file && !opened, "explorer: after 🏠 Accueil, « Ouvrir dans le player » is hidden and sends nothing (the closed file is forgotten) " + JSON.stringify({ ...a, opened }));
    await p.click("#btnClara"); await p.waitForFunction(() => document.getElementById("drop").hidden, null, { timeout: 30000 }); await p.waitForTimeout(300);
    check(await p.evaluate(() => !document.getElementById("btnPlayer").hidden && !!curFile), "explorer: an example opened again brings « Ouvrir dans le player » back");
    await ctx.close(); }
  check(errors.length === 0, "no page error" + (errors.length ? " — " + errors.slice(0, 3).join(" | ") : ""));
  fs.rmSync(WORK, { recursive: true, force: true });
  await browser.close(); server.close(); console.log(ok ? `ALL OK (${n} checks)` : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
