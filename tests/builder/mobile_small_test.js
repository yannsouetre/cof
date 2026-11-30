#!/usr/bin/env node
/* Builder and player on a phone (1.2.4, small fixes from the browsers review).
   K1  iPhone / iPad: Safari ignores « beforeunload » and the builder keeps no draft — a line under the bar says « Rien n'est enregistré tant
       que vous n'avez pas construit le fichier… » on a touch screen (simple and advanced modes), never on a desktop.
   Phone: Chromium's iPhone-like emulation (touch, coarse pointer, 390 px). Network cut.
   Usage: node tests/builder/mobile_small_test.js [repo-root]. ONLY=K1|… runs one part. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium, devices } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const part = k => !process.env.ONLY || process.env.ONLY === k;
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split("?")[0].split("#")[0]); let f = path.join(ROOT, u); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const PHONE = Object.assign({}, devices["iPhone 13"], { defaultBrowserType: undefined });
delete PHONE.defaultBrowserType;

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async (where, lang, phone) => {
    const ctx = await browser.newContext(Object.assign(phone ? PHONE : { viewport: { width: 1440, height: 900 } }));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) { } }, lang);
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => d.dismiss().catch(() => {}));
    await p.goto(BASE + where); await p.waitForTimeout(500); p.ctx = ctx; return p; };

  if (part("K1")) {
    const note = p => p.evaluate(() => { const n = document.getElementById("touchNote"); if (!n) return null; const r = n.getBoundingClientRect(); return { shown: !n.hidden && r.height > 0 && r.width > 0, text: n.textContent, top: r.top, bar: document.querySelector("header.cb").getBoundingClientRect().bottom }; });
    for (const [mode, set] of [["simple", "easy"], ["advanced", "advanced"]]) {
      const p = await open("/builder/?nowelcome", "fr", true); await p.evaluate(m => setMode(m), set); await p.waitForTimeout(200);
      const n = await note(p);
      check(n && n.shown && n.text === "📱 Rien n'est enregistré tant que vous n'avez pas construit le fichier : sur cet appareil, quitter la page ou passer à une autre application peut effacer votre travail." && n.top >= n.bar - 1, `K1 phone, ${mode} mode: the line under the bar (${JSON.stringify(n)})`);
      check(!p.errs.length, `K1 phone, ${mode}: no page error ${JSON.stringify(p.errs)}`); await p.ctx.close();
    }
    { const p = await open("/builder/?nowelcome", "es", true); const n = await note(p);
      check(n && n.shown && n.text.startsWith("📱 No se guarda nada hasta que construyas el archivo"), "K1 phone, in Spanish (tú): " + JSON.stringify(n && n.text)); await p.ctx.close(); }
    { const p = await open("/builder/?nowelcome", "fr", true); await p.evaluate(() => setLang("de")); const n = await note(p);
      check(n && n.text.startsWith("📱 Nichts wird gespeichert"), "K1: the line follows a change of language " + JSON.stringify(n && n.text)); await p.ctx.close(); }
    { const p = await open("/builder/?nowelcome", "fr", false); const n = await note(p);
      check(n && !n.shown, "K1 desktop: no line " + JSON.stringify(n)); await p.ctx.close(); }
  }

  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
