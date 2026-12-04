#!/usr/bin/env node
/* Explorer — P24 (1.2.4): the memories graph opened at the first memory (age 8, period « enfance » for Clara), and nothing let a page start
   it elsewhere — a picture for the communication had to be framed by hand. « ?from=preset » now opens it at the preset's age (« ?from=<age> »
   at any age, a year on a calendar axis); without it the view is as before.
   Usage: node tests/viewer/mem_from_preset_test.js [repo-root]. Exit code 1 on any failure. */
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
  const view = async q => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cofv-lang", "fr"); } catch (e) { } });
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${BASE}/viewer/${q}#clara/memories:graph`);
    let r = null; for (let i = 0; i < 40; i++) { await p.waitForTimeout(250); r = await p.evaluate(() => { const ins = [...document.querySelectorAll("input")].filter(i => i.offsetParent && /^\d+$/.test(i.value));
      const g = document.querySelector("svg"); if (!ins.length || !g) return null; const labels = [...document.querySelectorAll("svg text")].map(t => t.textContent);
      return { from: ins[0].value, to: ins[1] && ins[1].value, enfance: labels.some(t => /^enfance$/i.test(t.trim())), at29: labels.some(t => /Meeting the Martian/.test(t)) }; }); if (r) break; }
    r = r || {}; r.errs = errs; await ctx.close(); return r; };
  const d = await view("");
  check(d.from === "8" && d.enfance, `without « from »: as before, from age 8 with « enfance » ${JSON.stringify(d)}`);
  const a = await view("?from=preset");
  check(a.from === "29" && a.to === "29" && !a.enfance && a.at29, `« ?from=preset »: opens at the preset's age (29) — its memories drawn, « enfance » not ${JSON.stringify(a)}`);
  const n = await view("?from=20");
  check(n.from === "20" && n.to === "29" && !n.enfance, `« ?from=20 »: from 20 to the preset's age ${JSON.stringify(n)}`);
  const x = await view("?from=abc");
  check(x.from === "8", `« ?from=abc » is ignored ${JSON.stringify(x)}`);
  check(![d, a, n, x].some(r => r.errs.length), "no page error " + [d, a, n, x].flatMap(r => r.errs).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "mem_from_preset_test: all passed" : "mem_from_preset_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
