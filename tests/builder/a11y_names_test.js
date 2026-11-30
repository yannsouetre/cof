#!/usr/bin/env node
/* Builder — accessible names (K7, 1.2.4; N18 and N19 of the browsers review). The window of the builder (#dlg) had no aria-labelledby; the
   guide's window had no name and its ×, ‹, › buttons none either; the zoomed picture's window had no name. Each is now named, in the page's
   language (French and German checked); and no button made only of a symbol (✕, ×, 🔍, ‹, ›, ☀️ …) is left without a name in the screens
   visited (simple mode, the advanced steps, a window, the guide, the zoomed picture).
   Network cut. Usage: node tests/builder/a11y_names_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const NAMELESS = () => [...document.querySelectorAll("button,[role=button]")].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const txt = (e.textContent || "").replace(/\s+/g, ""); return txt && !/[\p{L}\p{N}]/u.test(txt) && !(e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.title); }).map(e => (e.id || e.className) + ":" + e.textContent.trim());

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  for (const [lang, W] of [["fr", { close: "Fermer", prev: "Précédent", next: "Suivant", zoom: "Image agrandie" }], ["de", { close: "Schließen", prev: "Zurück", next: "Weiter", zoom: "Vergrößertes Bild" }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) { } }, lang);
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.dismiss().catch(() => {}));
    await p.goto(BASE + "/builder/?nowelcome"); await p.waitForTimeout(500);
    const nameless = [];
    await p.evaluate(() => setMode("easy")); await p.waitForTimeout(150); nameless.push(...await p.evaluate(NAMELESS));
    await p.evaluate(() => { setMode("advanced"); addVariant("appearance", { kind: "face", label: "V" }); memNew("moment"); psyNew("value"); });
    for (const st of ["identity", "elements", "memories", "psyche", "presets", "rights", "checks", "build"]) { await p.evaluate(x => go(x), st); await p.waitForTimeout(120); nameless.push(...await p.evaluate(NAMELESS)); }
    /* the builder's window */
    await p.evaluate(() => { askChoice("Un titre", "<p>Un texte.</p>", [{ label: "OK", value: 1 }]); }); await p.waitForTimeout(200);
    const dlg = await p.evaluate(() => { const d = document.getElementById("dlg"); const id = d.getAttribute("aria-labelledby"); const x = d.querySelector(".dx"); return { id, text: id && document.getElementById(id) ? document.getElementById(id).textContent : null, dx: x ? x.getAttribute("aria-label") : null }; });
    check(dlg.text === "Un titre" && dlg.dx === W.close, `${lang}: the builder's window is named by its title, its ✕ « ${W.close} » ${JSON.stringify(dlg)}`);
    nameless.push(...await p.evaluate(NAMELESS)); await p.evaluate(() => { document.querySelector("#dlg.on .dbtns button")?.click(); }); await p.waitForTimeout(150);
    /* the guide */
    await p.evaluate(() => guideOpen()); await p.waitForTimeout(250);
    const g = await p.evaluate(() => { const o = document.getElementById("guide"); const id = o.getAttribute("aria-labelledby"); const n = s => o.querySelector(s).getAttribute("aria-label"); return { title: id && document.getElementById(id) ? document.getElementById(id).textContent : null, close: n(".gclose"), prev: n(".gprev"), next: n(".gnext") }; });
    check(g.title && g.close === W.close && g.prev === W.prev && g.next === W.next, `${lang}: the guide's window is named by its page, its buttons « ${W.close} », « ${W.prev} », « ${W.next} » ${JSON.stringify(g)}`);
    nameless.push(...await p.evaluate(NAMELESS)); await p.evaluate(() => guideClose()); await p.waitForTimeout(150);
    /* the zoomed picture */
    await p.evaluate(() => zoomOpen("../kit/portraits/human-elder/head.flat.slate.svg")); await p.waitForTimeout(250);
    const z = await p.evaluate(() => { const z = document.getElementById("zoomBox"); return { name: z.getAttribute("aria-label"), x: z.querySelector(".zx").getAttribute("aria-label") }; });
    check(z.name === W.zoom && z.x === W.close, `${lang}: the zoomed picture's window « ${W.zoom} », its × « ${W.close} » ${JSON.stringify(z)}`);
    nameless.push(...await p.evaluate(NAMELESS)); await p.evaluate(() => zoomClose());
    check(!nameless.length, `${lang}: no button made only of a symbol without a name ${JSON.stringify([...new Set(nameless)])}`);
    check(!errs.length, `${lang}: no page error ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
