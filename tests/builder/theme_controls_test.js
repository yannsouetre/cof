#!/usr/bin/env node
/* Builder and player — native controls follow the theme (K16, 1.2.4; decision n° 19: captures before and after shown to Yann). Without
   `color-scheme`, lists, check boxes, scroll bars and date fields stayed light in the dark theme. Now: dark with the dark theme (chosen, or
   the system's when none is chosen), light with the light theme — read from the pages (`getComputedStyle(…).colorScheme`).
   Network cut. Usage: node tests/builder/theme_controls_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  for (const page of ["/builder/?nowelcome", "/player/"]) for (const [sys, chosen, want] of [["light", "dark", "dark"], ["dark", "light", "light"], ["dark", null, "dark"], ["light", null, "light"]]) {
    const ctx = await browser.newContext({ colorScheme: sys }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(); await p.goto(BASE + page); await p.waitForTimeout(400);
    const cs = await p.evaluate(c => { const r = document.documentElement; if (c) r.dataset.theme = c; else delete r.dataset.theme; return getComputedStyle(r).colorScheme; }, chosen);
    check(cs === want, `${page.split("/")[1]}: system ${sys}, theme ${chosen || "(the system's)"} → native controls ${cs} (want ${want})`);
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
