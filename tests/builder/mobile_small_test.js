#!/usr/bin/env node
/* Builder and player on a phone (1.2.4, small fixes from the browsers review).
   K1  iPhone / iPad: Safari ignores « beforeunload » and the builder keeps no draft — a line under the bar says « Rien n'est enregistré tant
       que vous n'avez pas construit le fichier… » on a touch screen (simple and advanced modes), never on a desktop.
   K3  fields under 16 px make iOS zoom at every focus (the player's message box among them): on a touch screen every visible text field,
       list and message box of the builder (simple and advanced modes) and of the player is 16 px; a desktop keeps its sizes.
   K17 windows measured in « vh » (Safari counts its toolbars, the row of buttons can sit under them): the builder's windows (#dlg, the
       guide), its zoomed picture and the player's windows take « dvh » where the browser has it — read from the page's own rules, since a
       desktop Chromium has no moving toolbar to show the difference — and still fit a phone with their buttons visible.
   Phone: Chromium's iPhone-like emulation (touch, coarse pointer, 390 px). Network cut.
   Usage: node tests/builder/mobile_small_test.js [repo-root]. ONLY=K1|… runs one part. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium, devices } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const part = k => !process.env.ONLY || process.env.ONLY === k;
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split("?")[0].split("#")[0]); let f = path.join(ROOT, u); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const PHONE = Object.assign({}, devices["iPhone 13"], { defaultBrowserType: undefined });
delete PHONE.defaultBrowserType;

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async (where, lang, phone) => {
    const ctx = await browser.newContext(Object.assign(phone ? PHONE : { viewport: { width: 1440, height: 900 } }));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) { } }, lang);
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => d.dismiss().catch(() => {}));
    await p.goto(BASE + where); await p.waitForTimeout(500); p.ctx = ctx; return p; };

  if (part("K1")) {
    const note = p => p.evaluate(() => { const n = document.getElementById("touchNote"); if (!n) return null; const r = n.getBoundingClientRect(); return { shown: !n.hidden && r.height > 0 && r.width > 0, text: n.textContent, top: r.top, bar: document.querySelector("header.cb").getBoundingClientRect().bottom }; });
    for (const [mode, set] of [["simple", "easy"], ["advanced", "advanced"]]) {
      const p = await open("/builder/?nowelcome", "fr", true); await p.evaluate(m => setMode(m), set); await p.waitForTimeout(200);
      const n = await note(p);
      check(n && n.shown && n.text === "📱 Rien n'est enregistré tant que vous n'avez pas construit le fichier : sur cet appareil, quitter la page ou passer à une autre application peut effacer votre travail." && n.top >= n.bar - 1, `K1 phone, ${mode} mode: the line under the bar (${JSON.stringify(n)})`);
      check(!p.errs.length, `K1 phone, ${mode}: no page error ${JSON.stringify(p.errs)}`); await p.ctx.close();
    }
    { const p = await open("/builder/?nowelcome", "es", true); const n = await note(p);
      check(n && n.shown && n.text.startsWith("📱 No se guarda nada hasta que construyas el archivo"), "K1 phone, in Spanish (tú): " + JSON.stringify(n && n.text)); await p.ctx.close(); }
    { const p = await open("/builder/?nowelcome", "fr", true); await p.evaluate(() => setLang("de")); const n = await note(p);
      check(n && n.text.startsWith("📱 Nichts wird gespeichert"), "K1: the line follows a change of language " + JSON.stringify(n && n.text)); await p.ctx.close(); }
    { const p = await open("/builder/?nowelcome", "fr", false); const n = await note(p);
      check(n && !n.shown, "K1 desktop: no line " + JSON.stringify(n)); await p.ctx.close(); }
  }

  if (part("K3")) {
    const small = p => p.evaluate(() => [...document.querySelectorAll("input,select,textarea")].filter(e => { const t = (e.type || "").toLowerCase(); if (["checkbox", "radio", "range", "color", "file", "hidden"].includes(t)) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; })
      .map(e => [e.id || e.className || e.tagName, parseFloat(getComputedStyle(e).fontSize)]).filter(x => x[1] < 16));
    for (const [mode, set] of [["simple", "easy"], ["advanced", "advanced"]]) {
      const p = await open("/builder/?nowelcome", "fr", true); await p.evaluate(m => setMode(m), set); await p.waitForTimeout(200);
      if (set === "advanced") for (const st of ["identity", "elements", "presets", "rights", "build"]) { await p.evaluate(x => go(x), st); await p.waitForTimeout(150); const sm = await small(p); check(!sm.length, `K3 phone, advanced « ${st} »: every field is 16 px or more ${JSON.stringify(sm.slice(0, 6))}`); }
      else { const sm = await small(p); check(!sm.length, `K3 phone, simple mode: every field is 16 px or more ${JSON.stringify(sm.slice(0, 6))}`); }
      await p.ctx.close();
    }
    { const p = await open("/player/", "fr", true); const inp = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById("inp")).fontSize)); const sm = await small(p);
      check(inp >= 16 && !sm.length, `K3 phone, player: the message box is ${inp} px, no field under 16 px ${JSON.stringify(sm.slice(0, 6))}`); await p.ctx.close(); }
    { const p = await open("/player/", "fr", false); const inp = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById("inp")).fontSize));
      const b = await open("/builder/?nowelcome", "fr", false); const nm = await b.evaluate(() => parseFloat(getComputedStyle(document.getElementById("e_name")).fontSize));
      check(inp < 16 && nm < 16, `K3 desktop: sizes kept (player message box ${inp} px, builder name ${nm} px)`); await p.ctx.close(); await b.ctx.close(); }
  }

  if (part("K17")) {
    const rules = p => p.evaluate(() => { const out = {}; const walk = (list, sup) => { for (const r of list) { if (r.cssRules && r.conditionText !== undefined) walk(r.cssRules, sup || /dvh/.test(r.conditionText)); else if (r.selectorText && r.style && /dvh/.test(r.style.maxHeight + r.style.height + r.style.minHeight)) out[r.selectorText] = (r.style.maxHeight || r.style.height || r.style.minHeight) + (sup ? " (if supported)" : ""); } };
      for (const sh of document.styleSheets) { try { walk(sh.cssRules, false); } catch (e) { } } return { out, supported: CSS.supports("height", "100dvh") }; });
    { const p = await open("/builder/?nowelcome", "fr", true); const r = await rules(p);
      check(r.supported && ["#dlg .dbox", "#dlg .dbox.wide", "#guide .gbox", "#gzoom img"].every(k => /dvh/.test(r.out[k] || "")), "K17 builder: the windows, the guide and the zoomed picture use dvh " + JSON.stringify(r));
      await p.evaluate(() => { askChoice("Titre", "<p>" + "Texte long. ".repeat(400) + "</p>", [{ label: "Annuler", value: false }, { label: "OK", value: true }]); }); await p.waitForTimeout(300);
      const vis = await p.evaluate(() => { const b = document.querySelector("#dlg.on .dbtns .primary") || document.querySelector("#dlg.on .dbtns button"); const box = document.querySelector("#dlg.on .dbox"); if (!b || !box) return null; b.scrollIntoView({ block: "nearest" }); const r = b.getBoundingClientRect(), x = box.getBoundingClientRect(); return { btn: r.bottom, box: x.bottom, vh: innerHeight }; });
      check(vis && vis.box <= vis.vh && vis.btn <= vis.vh, "K17 builder: a long window fits the phone, its button can be reached " + JSON.stringify(vis)); await p.ctx.close(); }
    { const p = await open("/player/", "fr", true); const r = await rules(p);
      check(r.supported && /dvh/.test(r.out[".dbox"] || ""), "K17 player: its windows use dvh " + JSON.stringify(r)); await p.ctx.close(); }
  }

  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
