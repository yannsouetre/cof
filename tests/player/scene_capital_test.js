#!/usr/bin/env node
/* Player — the scene text keeps its capitals (P34, 1.2.4). Glued back together, the actions of a message lost the capital after a full stop:
   « *He stirs the low embers.* "Not much," *he says, a faint, dry tilt to his mouth.* » gave « …the low embers. he says, a faint, dry tilt… »
   in the moment sent with « Illustrate ». Now a sentence that starts after « . », « ! » or « ? » gets its capital back (never after « … », which the player writes « ... »),
   in the moment (sceneLine) and in the conversation's context (imageContext); the rest of the text is unchanged.
   Network cut. Usage: node tests/player/scene_capital_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch(); const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/player/`); await p.waitForTimeout(500);
  const MSG = '*He stirs the low embers.* "Not much," *he says, a faint, dry tilt to his mouth.* *glances at the door!* *and waits… then sighs.*';
  const r = await p.evaluate(m => { const W = window.__player; const P = W.P; const keep = { cof: P.cof, msgs: P.msgs }; P.cof = P.cof || {}; P.msgs = [{ role: "assistant", content: m }];
    const out = { scene: W.sceneLine(), ctx: W.imageContext(m, 600) }; P.cof = keep.cof; P.msgs = keep.msgs; return out; }, MSG);
  check(r.scene === "He stirs the low embers. He says, a faint, dry tilt to his mouth. Glances at the door! And waits... then sighs.", "the moment keeps its capitals (« … then » stays small after « … ») " + JSON.stringify(r.scene));
  check(/the low embers\. "Not much," he says/.test(r.ctx) && !/[.!?] [a-z]/.test(r.ctx.replace(/(\.\.\.|…) [a-z]/g, "")), "the context: a capital after each full stop, the words after a quotation untouched " + JSON.stringify(r.ctx));
  const c = await p.evaluate(() => window.__player.capSentences("well. no! yes? «oui». « non »… peut-être"));
  check(c === "Well. No! Yes? «Oui». « non »… peut-être", "capSentences: after . ! ? (and an opening quotation mark), never after … " + JSON.stringify(c));
  check(!errs.length, "no page error " + JSON.stringify(errs));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
