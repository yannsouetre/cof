#!/usr/bin/env node
/* Builder — the colon of the page's language in the simple mode's refusal list (P33, 1.2.4; J4). In English the list read « Appearance : 3
   variants », the French space kept before the colon: « Appearance: 3 variants » in English, « Apparence : 3 déclinaisons » in French,
   a full-width « ： » in Chinese and Japanese. (The voice age proposed by the kit, the other half of P33, is left to Development: it touches age.)
   Network cut. Usage: node tests/builder/colon_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "/builder/?nowelcome"); await p.waitForTimeout(400);
  await p.evaluate(() => { setMode("advanced"); for (const k of ["face", "body", "clothing"]) { const vid = addVariant("appearance", { kind: k, label: k }); variants("appearance")[vid].images = ["a-x"]; } const v2 = addVariant("appearance", { kind: "photos" }); });
  const want = { en: "Appearance: 3 variants", fr: "Apparence : 3 déclinaisons", de: "Aussehen: 3 Varianten", es: "Apariencia: 3 variantes" };
  for (const [l, w] of Object.entries(want)) { const r = await p.evaluate(l => { setLang(l); return easyBlockers(); }, l); check(r.includes(w), `${l}: ${JSON.stringify(r)}`); }
  for (const l of ["zh", "ja"]) { const r = await p.evaluate(l => { setLang(l); return easyBlockers(); }, l); check(r.some(x => /：3 /.test(x)) && !r.some(x => / : |: /.test(x)), `${l}: the full-width colon ${JSON.stringify(r)}`); }
  check(!errs.length, "no page error " + JSON.stringify(errs));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
