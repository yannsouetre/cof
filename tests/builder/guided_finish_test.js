#!/usr/bin/env node
/* Builder, guided mode — finishing touches of the sixth packet of the conversation Prototypes (1.2.4).
   D6 (Yann, 19 Nov.): an image loaded, then « Section suivante »: the Appearance section was « passée » in the list unless « Terminé » had been
      clicked first — it is now « fait ».
   Network cut. Usage: node tests/builder/guided_finish_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const IMG = path.join(ROOT, "spec", "examples", "10-clara-mercier", "elements", "appearance", "a1", "body.front.jpg");
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } } catch (e) { } });
    const p = await ctx.newPage(); p.dialogs = []; p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => { p.dialogs.push(d.message()); (p.dismissNext ? d.dismiss() : d.accept()).catch(() => { }); p.dismissNext = false; });
    await p.goto(BASE + "/builder/?guide"); await p.waitForTimeout(300); return p; };
  const W = p => p.waitForTimeout(120);
  const pick = async (p, v) => { await p.click(`#welcome .gcur [data-gch="${v}"]`); await W(p); };
  const skipAll = async p => { for (let i = 0; i < 8; i++) { const sk = await p.$("#welcome .gcur [data-gskip]"); if (!sk) break; await sk.click(); await W(p); } };
  const next = async p => { await p.click("#welcome [data-gnext]"); await W(p); };
  const nav = p => p.evaluate(() => [...document.querySelectorAll("#welcome .gnav li")].map(li => li.querySelector("small").textContent));
  const toAppearance = async p => { await p.fill("#gq_name", "Clara"); await p.press("#gq_name", "Enter"); await W(p); await pick(p, "human"); await p.click("#welcome .gcur [data-gok]"); await W(p);
    await pick(p, "fiction"); await skipAll(p); await next(p); await skipAll(p); await next(p); };
  const img = async (p, f) => { await p.setInputFiles("#welcome [data-gimgfile]", f || IMG); await p.waitForTimeout(700); };

  /* D6 */
  { const p = await open(); await toAppearance(p); await img(p); await next(p); const n = await nav(p);
    check(n[2] === "fait", `D6: an image loaded, then « Section suivante »: Appearance is « fait » in the list (${n[2]})`);
    const p2 = await open(); await toAppearance(p2); await next(p2); const n2 = await nav(p2);
    check(n2[2] === "passée", `D6: without an image, « Section suivante » leaves it « passée » (${n2[2]})`); }

  check(!errors.length, "no page error " + errors.slice(0, 2).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "guided_finish_test: all passed" : "guided_finish_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
