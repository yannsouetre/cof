#!/usr/bin/env node
/* Player — P24 (1.2.4): « Ce qu'elle a en tête » shows its labels in the preset's language (expected: they are the character's), and a
   French interface over an English preset showed English labels without a word. One line now says it — « Les libellés suivent la langue du
   personnage : English. » —, in the interface's language; no line when the preset speaks the interface's language.
   Network cut. Usage: node tests/player/panel_lang_note_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const CLARA = path.join(ROOT, "viewer", "samples", "clara-mercier.cof");
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const panel = async (lang, pid) => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.clear(); localStorage.setItem("cof-player-lang", l); localStorage.setItem("cof-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto(BASE + "/player/"); await p.waitForTimeout(400);
    await p.setInputFiles("#fileOpen", CLARA); await p.waitForFunction(() => window.__player.P.cof && !window.__player.P.busy, null, { timeout: 60000 }); await p.waitForTimeout(200);
    const r = await p.evaluate(pid => { const W = window.__player, P = W.P; if (pid) P.pid = pid; P.lastSel = W.selectionFor("Tell me about your grandmother's house", P.pid); W.renderPanel();
      const n = document.getElementById("pLangNote"); return { pid: P.pid, note: n ? n.textContent : null }; }, pid);
    r.errs = errs; await ctx.close(); return r; };
  const fr = await panel("fr");
  check(fr.note === "Les libellés suivent la langue du personnage : English.", `French interface, English preset « ${fr.pid} »: the line says it ${JSON.stringify(fr.note)}`);
  const ja = await panel("ja");
  check(ja.note === "ラベルはキャラクターの言語で表示されます：English。", `Japanese interface: in Japanese ${JSON.stringify(ja.note)}`);
  const en = await panel("en");
  check(en.note === null, `English interface, English preset: no line ${JSON.stringify(en.note)}`);
  const frfr = await panel("fr", "fr");
  check(frfr.note === null, `French interface, French preset « fr »: no line ${JSON.stringify(frfr.note)}`);
  check(![fr, ja, en, frfr].some(r => r.errs.length), "no page error " + [fr, ja, en, frfr].flatMap(r => r.errs).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
