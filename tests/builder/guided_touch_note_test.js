#!/usr/bin/env node
/* Builder — K1 in the guided mode (acceptance of packet 4). On a touch screen the line « 📱 Rien n'est enregistré tant que vous n'avez pas
   construit le fichier … » shows under the bar in the simple and advanced modes (packet 4); the guided mode draws over the page and hid it.
   It now shows under the guided mode's head: same text as under the bar, six languages; never on a computer (fine pointer).
   Network cut. Usage: node tests/builder/guided_touch_note_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
(async () => {
  const browser = await chromium.launch(); const errors = [];
  for (const [touch, langs] of [[true, ["fr", "en", "de", "es", "zh", "ja"]], [false, ["fr"]]]) for (const lang of langs) {
    const ctx = await browser.newContext(touch ? { viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1400, height: 900 } });
    await ctx.route(/^https?:\/\//, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.setItem("cof-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
    await p.goto("file://" + ROOT + "/builder/index.html?guide"); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const w = document.querySelector("#welcome.on [data-gtouchnote]"), bar = document.getElementById("touchNote");
      const box = w && w.getBoundingClientRect();
      return { guided: WSTEPS[_wcStep]?.id === "guide", line: w ? w.textContent : "", visible: !!box && box.height > 0 && box.top >= 0 && box.top < innerHeight, bar: bar ? bar.textContent : "",
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    if (touch) check(r.guided && r.visible && r.line.startsWith("📱 ") && r.line === r.bar && r.overflow <= 0, `${lang} touch: the guided mode shows the line « ${r.line.slice(0, 60)}… », same as under the bar, no overflow (${r.overflow})`);
    else check(r.guided && !r.line, `${lang} computer: no line in the guided mode`);
    if (touch && lang === "fr") check(r.line === "📱 Rien n'est enregistré tant que vous n'avez pas construit le fichier : sur cet appareil, quitter la page ou passer à une autre application peut effacer votre travail.", "fr: the exact text");
    if (touch && lang === "fr") {   /* after a language change, the guided mode's line follows */
      await p.evaluate(() => { const s = document.getElementById("langSel"); s.value = "en"; s.onchange({ target: s }); }); await p.waitForTimeout(400);
      const en = await p.evaluate(() => (document.querySelector("#welcome.on [data-gtouchnote]") || {}).textContent || "");
      check(en.startsWith("📱 Nothing is saved until you build the file"), "fr → en: the line follows the language « " + en.slice(0, 50) + " »"); }
    await ctx.close();
  }
  check(!errors.length, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
