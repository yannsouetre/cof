#!/usr/bin/env node
/* Player — small defects of the sixth packet of the conversation Prototypes (1.2.4), one section per subject.
   E28: on a low screen (650 px), a tall illustration (592 × 1790, as Gemini made on 20 Nov.) was drawn 420 px wide, about 1 270 px high, so
      it was seen through the conversation's slot only: its height is now capped (60 % of the window, 560 px at most), proportions kept.
   E21: the whole conversation was an aria-live region rewritten at each turn (read again whole, or not at all): it no longer is; the new
      reply alone is said through a hidden polite region; opening a conversation says nothing.
   Network cut. Usage: node tests/player/player_finish_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const errs = [];
  const open = async (w, h) => { const ctx = await browser.newContext({ viewport: { width: w || 1280, height: h || 800 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } } catch (e) { } });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto(BASE + "/player/"); await p.waitForTimeout(400);
    await p.setInputFiles("input[type=file]", path.join(ROOT, "viewer", "samples", "clara-mercier.cof")); await p.waitForTimeout(2000);
    for (let i = 0; i < 3; i++) { const x = await p.$(".dlg.on .dx, .dlg.on [data-close]"); if (x) await x.click().catch(() => { }); await p.waitForTimeout(150); }
    return p; };

  /* E28 */
  { const p = await open(1280, 650);
    const r = await p.evaluate(async () => { const c = document.createElement("canvas"); c.width = 592; c.height = 1790; const g = c.getContext("2d"); g.fillStyle = "#4cc2a8"; g.fillRect(0, 0, 592, 1790);
      const d = document.createElement("div"); d.className = "m cl img"; d.innerHTML = `<figure><img alt="tall" src="${c.toDataURL("image/png")}"><figcaption>tall</figcaption></figure>`; document.getElementById("msgs").appendChild(d);   /* the markup renderMsgs writes for an illustration */
      await new Promise(r => { const i = d.querySelector("img"); if (i.complete) r(); else i.onload = r; }); const im = [...document.querySelectorAll("#msgs .m.img img")].pop(); const b = im ? im.getBoundingClientRect() : null; const box = document.getElementById("msgs");
      return { has: !!im, w: b && Math.round(b.width), h: b && Math.round(b.height), slot: box.clientHeight }; });
    check(r.has && r.h <= Math.min(0.6 * 650, 560) + 1 && r.h < r.slot && Math.abs(r.w / r.h - 592 / 1790) < 0.02, `E28: a tall illustration is seen whole on a 650 px screen, proportions kept (${JSON.stringify(r)})`); }

  /* E21 */
  { const p = await open(1280, 800);
    const a = await p.evaluate(() => ({ live: document.getElementById("msgs").getAttribute("aria-live"), role: document.getElementById("msgs").getAttribute("role"), said: (document.getElementById("msgsLive") || {}).textContent, region: !!document.querySelector("#msgsLive[aria-live=polite]") }));
    await p.fill("textarea", "Raconte-moi Lyon"); await p.keyboard.press("Enter"); await p.waitForTimeout(1800);
    const b = await p.evaluate(() => ({ said: document.getElementById("msgsLive").textContent, last: (() => { const m = [...document.querySelectorAll("#msgs > .m")].pop(); return m.querySelector(".nm").textContent.trim() + " : " + m.querySelector(".tx").textContent.replace(/\s+/g, " ").trim().slice(0, 40); })() }));
    check(a.region && a.live === null && a.role !== "log" && a.said === "", `E21: the conversation is not a live region; opening says nothing (${JSON.stringify(a)})`);
    check(b.said.length > 10 && b.said.startsWith(b.last.slice(0, 30)) && !/Raconte-moi Lyon$/.test(b.said), `E21: after a turn, the reply alone is said (${JSON.stringify(b).slice(0, 220)})`); }

  check(!errs.length, "no page error " + errs.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "player_finish_test: all passed" : "player_finish_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
