#!/usr/bin/env node
/* Explorer — I17 (1.2.4): a child preset that redeclares appearance showed its parent's primary image (inherited through extends) though it
   does not apply it; it now shows its own automatic image, as cof-cli and tools/shared/cofsoul.js do (tests/shared/primary_image_parity.js).
   Usage: node tests/viewer/primary_image_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cofv-lang", "fr"); } catch (e) { } });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(`${BASE}/viewer/#clara`);
  let ready = false; for (let i = 0; i < 40 && !ready; i++) { await p.waitForTimeout(250); ready = await p.evaluate(() => { try { return !!(P() && P()["en-65"]); } catch (e) { return false; } }); }
  const r = await p.evaluate(() => { const was = P()["en-65"].primary_image; delete P()["en-65"].primary_image;
    return { def: P().default.primary_image, en65: primaryImage("en-65"), fr: primaryImage("fr"), en12: primaryImage("en-12"), was }; });
  check(ready && r.en65 === "a-appearance-a3-face-2u2o", `en-65 without its own primary_image: its own automatic image, not default's (${JSON.stringify(r)})`);
  check(r.fr === r.def, "fr (extends default, applies its appearance): the inherited image is kept");
  check(r.en12 === "a-appearance-a2-gemini-generated-image-y46-2inr", "en-12: its own primary_image, unchanged");
  check(!errs.length, "no page error " + errs.join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "primary_image_test: all passed" : "primary_image_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
