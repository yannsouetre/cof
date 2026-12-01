#!/usr/bin/env node
/* Player — after « Ouvrir dans le player », the model box says why it is asked and where the demo is (P27, 1.2.4; with P7). A character made
   without AI and opened in the player met « To talk, you need a model » with no word of where it came from: when the file comes from the
   builder and no model is set, the box now starts with « Ce personnage vient du builder. Pour lui parler, le player a besoin d'un modèle
   d'IA — ou essayez la démonstration ci-dessous, qui marche sans. » (six languages); a file opened afterwards in the player does not say it.
   Builder and player over http (the hand-off needs one origin). Network cut. Usage: node tests/player/from_builder_setup_test.js [repo-root]. */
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
  for (const [lang, want] of [["fr", "Ce personnage vient du builder. Pour lui parler, le player a besoin d'un modèle d'IA — ou essayez la démonstration ci-dessous, qui marche sans."], ["es", "Este personaje viene del builder. Para hablar con él, el player necesita un modelo de IA, o prueba la demostración de abajo, que funciona sin él."]]) {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); localStorage.setItem("cof-player-lang", l); } } catch (e) { } }, lang);
    const b = await ctx.newPage(); const errs = []; b.on("pageerror", e => errs.push("builder: " + e.message)); b.on("dialog", d => d.accept().catch(() => {}));
    await b.goto(BASE + "/builder/?nowelcome"); await b.waitForTimeout(500);
    await b.evaluate(() => { setMode("advanced"); S.identities[S.defaultIdentity].name = "Iris Vale"; renderIdentities(); const pid = S.defaultPreset; S.presets[pid].age_override = 30; });
    const pop = ctx.waitForEvent("page", { timeout: 30000 });
    await b.evaluate(() => { go("build"); document.getElementById("btnToPlayer").click(); });
    for (let i = 0; i < 40; i++) { const d = await b.evaluate(() => { const p = document.querySelector("#dlg.on .dbtns .primary"); if (p) { p.click(); return 1; } return 0; }); if (!d) await b.waitForTimeout(250); }
    const p = await pop; p.on("pageerror", e => errs.push("player: " + e.message)); await p.waitForLoadState(); 
    let st = null; for (let i = 0; i < 60; i++) { st = await p.evaluate(() => { const d = document.getElementById("dlgSetup"); const f = document.getElementById("suFrom"); return { open: !!d && d.classList.contains("on"), from: f && !f.hidden ? f.textContent : null, cof: !!(window.__player && window.__player.P.cof) }; }); if (st.open) break; await p.waitForTimeout(250); }
    check(st && st.open && st.from === want, `${lang}: from the builder, the model box says where the character comes from and where the demo is ${JSON.stringify(st)}`);
    const demo = await p.evaluate(() => { const d = document.getElementById("suDemoBox"), f = document.getElementById("suFrom"); return !!d && !!f && (f.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING) > 0 && getComputedStyle(d).display !== "none"; });
    check(demo, `${lang}: the demonstration is below the line`);
    await p.evaluate(async () => { document.querySelector("#dlgSetup [data-close]")?.click(); const r = await fetch("../viewer/samples/wren-calloway.cof"); const bl = await r.blob(); const f = new File([bl], "wren.cof"); const inp = document.getElementById("fileOpen"); const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event("change")); });
    let st2 = null; for (let i = 0; i < 60; i++) { st2 = await p.evaluate(() => { const d = document.getElementById("dlgSetup"), f = document.getElementById("suFrom"); return { open: d.classList.contains("on"), from: f && !f.hidden ? f.textContent : null }; }); if (st2.open) break; await p.waitForTimeout(250); }
    check(st2 && st2.open && st2.from === null, `${lang}: a file opened afterwards in the player: the box without that line ${JSON.stringify(st2)}`);
    check(!errs.length, `${lang}: no page error ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
