#!/usr/bin/env node
/* Player — K20 (1.2.4): pages opened by double-click. Chromium shares one storage between every page opened from the disk, but Firefox and
   Safari can keep each page's apart: the key, the language or the theme given in the builder do not follow to the player, and nothing said why
   the player asked for a model again. Opened from the disk (file://), the model box now says it in one line (six languages); served over
   http, the line is not shown (one origin, one storage).
   Network cut. Usage: node tests/player/file_storage_line_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const WANT = { fr: /^Page ouverte par double-clic : selon le navigateur \(Firefox, Safari\), chaque page garde ses propres réglages/, en: /^Page opened by double-click:/, de: /^Per Doppelklick geöffnete Seite:/,
  es: /^Página abierta con doble clic: .*tendrás que darlos de nuevo aquí\.$/, zh: /^通过双击打开的页面/, ja: /^ダブルクリックで開いたページ/ };
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const box = async (url, lang) => { const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.clear(); localStorage.setItem("cof-player-lang", l); localStorage.setItem("cof-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(url); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { openSetup(); const f = document.getElementById("suFile"), d = document.getElementById("dlgSetup");
      return { open: d.classList.contains("on"), shown: !!f && !f.hidden, text: f ? f.textContent : null }; });
    r.errs = errs; await ctx.close(); return r; };
  for (const lang of Object.keys(WANT)) {
    const r = await box("file://" + path.join(ROOT, "player", "index.html"), lang);
    check(r.open && r.shown && WANT[lang].test(r.text), `${lang}, opened from the disk: the model box says each page may keep its own settings ${JSON.stringify(r.text).slice(0, 90)}`);
    check(!r.errs.length, `${lang}: no page error ${r.errs.join(" | ")}`);
  }
  const h = await box(BASE + "/player/", "fr");
  check(h.open && !h.shown, "served over http: the line is not shown");
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
