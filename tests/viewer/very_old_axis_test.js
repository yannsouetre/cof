#!/usr/bin/env node
/* Explorer — F7 (1.2.4): ages beyond the human scale. Tried with a god of 5 000 years (tests/fixtures/very-old/aethon-5000.cof): the
   memories graph, the list, the header, the player and the builder show it; one thing broke — the strip of years under the graph wrote a label
   every 20 years, 250 labels over each other. Beyond 200 years the step is now 1, 2 or 5 × 10ⁿ (about ten labels); a human life keeps its
   steps (Clara: 10, 15, 20, 25).
   Usage: node tests/viewer/very_old_axis_test.js [repo-root]. Exit code 1 on any failure. */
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
  const axis = async file => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cofv-lang", "en"); } catch (e) { } });
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(BASE + "/viewer/"); await p.waitForTimeout(300); await p.setInputFiles("input[type=file]", file); await p.waitForTimeout(1500);
    await p.evaluate(() => { const t = [...document.querySelectorAll("[data-tab]")].find(x => x.dataset.tab === "memories"); t && t.click(); }); await p.waitForTimeout(400);
    await p.evaluate(() => { const g = document.querySelector('[data-mv="graph"]'); g && g.click(); }); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => { const ax = document.querySelector(".mgaxis"); if (!ax) return null; const sp = [...ax.querySelectorAll("span")].filter(s => /^\d+$/.test(s.textContent));
      const boxes = sp.map(s => s.getBoundingClientRect()); let over = 0; for (let i = 1; i < boxes.length; i++) if (boxes[i].left < boxes[i - 1].right) over++;
      return { labels: sp.map(s => s.textContent), over, drawn: [...document.querySelectorAll("svg text")].map(t => t.textContent).filter(t => /temple|city|rain/.test(t)).length }; });
    r && (r.errs = errs); await ctx.close(); return r || { labels: [], errs }; };
  const g = await axis(path.join(ROOT, "tests", "fixtures", "very-old", "aethon-5000.cof"));
  check(g.labels.length >= 5 && g.labels.length <= 12 && g.over === 0, `5 000 years: ${g.labels.length} labels, none over another (${g.labels.join(" ")})`);
  check(g.labels[0] === "0" && g.labels[g.labels.length - 1] === "5000", "the strip runs from 0 to 5000");
  check(g.drawn === 3, `its three moments are drawn (${g.drawn})`);
  const c = await axis(path.join(ROOT, "viewer", "samples", "clara-mercier.cof"));
  check(c.labels.join(" ") === "10 15 20 25", `a human life keeps its steps (Clara: ${c.labels.join(" ")})`);
  check(!g.errs.length && !c.errs.length, "no page error " + [...g.errs, ...c.errs].join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "very_old_axis_test: all passed" : "very_old_axis_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
