#!/usr/bin/env node
/* Builder — P27 in the guided mode (acceptance of packet 4). After a guided build, the button « L'ouvrir dans le player » said
   « pour lui parler (avec votre IA) », then the player asked for a model: a surprise after a path announced « Sans IA ». Packet 4 made the
   player's box say « Pour lui parler, le player a besoin d'un modèle d'IA — ou essayez la démonstration ci-dessous, qui marche sans » (P27);
   the guided button now says the same: « pour lui parler, avec un modèle d'IA — ou la démonstration, qui marche sans » (six languages).
   Served over http (the page as a file shows the download links instead). Network cut. Usage: node tests/builder/guided_player_button_test.js [repo-root]. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const WANT = { fr: "pour lui parler, avec un modèle d'IA — ou la démonstration, qui marche sans", en: "to talk with it, with an AI model — or the demonstration, which works without one",
  de: "Demonstration", es: "demostración", zh: "演示", ja: "デモ" };
(async () => {
  const srv = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const pl = await (async () => { const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); const p = await ctx.newPage(); await p.goto(BASE + "/player/index.html"); await p.waitForTimeout(500);
    const w = await p.evaluate(() => ({ fr: I18N.fr.setupFromBuilder, en: I18N.en.setupFromBuilder })).catch(() => ({})); await ctx.close(); return w; })();
  for (const lang of Object.keys(WANT)) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.setItem("cof-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
    await p.goto(BASE + "/builder/index.html?guide"); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { G.built = { name: "iris.cof", size: 12000 }; const d = document.createElement("div"); d.innerHTML = gEndHtml();
      const b = d.querySelector("[data-gendplayer]"); return { button: b ? b.textContent.trim() : "", hint: b && b.nextElementSibling ? b.nextElementSibling.textContent : "" }; });
    check(r.button && r.hint.includes(WANT[lang]) && !/\(.*(IA|AI|KI)\)$/.test(r.hint), `${lang}: « ${r.button} » — « ${r.hint} »`);
    await ctx.close();
  }
  /* the same words as the player's box (P27): a model, or the demonstration that works without one */
  check(pl.fr && pl.fr.includes("modèle d'IA — ou essayez la démonstration ci-dessous, qui marche sans") && pl.en && pl.en.includes("AI model — or try the demonstration below, which works without one"), "the player's box says the same (P27) " + JSON.stringify(pl).slice(0, 200));
  check(!errors.length, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); srv.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
