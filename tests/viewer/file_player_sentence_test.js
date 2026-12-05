#!/usr/bin/env node
/* Explorer — K22 (1.2.4): opened from the disk (file://), « Ouvrir dans le player » answered « le navigateur interdit de passer le personnage
   au player »: it is the page's own choice (from the disk it cannot check which page would receive the character), not the browser's.
   The sentence now says so, in French, English, German, Chinese and Japanese (and, since the sixth packet, Spanish, « tú » as the rest of the Spanish pages), in the explorer
   and in its Character.AI copy. The builder's sentence of the same kind is in its tables but no longer shown (its hand-off over file:// downloads).
   Usage: node tests/viewer/file_player_sentence_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const SAMPLE = fs.readFileSync(path.join(ROOT, "viewer", "samples", "clara-mercier.cof")).toString("base64");
const WANT = { es: "en ese caso no pasa el personaje al player, porque no puede comprobar qué página lo recibiría", fr: "il ne passe pas le personnage au player, car il ne peut pas vérifier quelle page le recevrait", en: "it does not hand the character to the player, as it cannot check which page would receive it",
  de: "Dann übergibt er die Figur nicht an den Player, weil er nicht prüfen kann", zh: "此时它不会把角色传给播放器，因为无法确认接收它的是哪个页面", ja: "受け取るページを確認できないため、キャラクターをプレイヤーに渡しません" };
(async () => {
  const browser = await chromium.launch();
  for (const page of ["viewer/index.html", "viewer/character-ai/index.html"]) for (const lang of Object.keys(WANT)) {
    const ctx = await browser.newContext(); await ctx.route(/^https?:\/\//, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.clear(); localStorage.setItem("cofv-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); const msgs = [], errs = []; p.on("dialog", d => { msgs.push(d.message()); d.dismiss().catch(() => { }); }); p.on("pageerror", e => errs.push(e.message));
    await p.goto("file://" + path.join(ROOT, page)); await p.waitForTimeout(400);
    const txt = await p.evaluate(() => typeof tr === "function" ? tr("toPlayerFile") : null);
    check(txt && txt.includes(WANT[lang]) && !/navigateur interdit|browser forbids|verbietet der Browser|浏览器禁止|ブラウザーは|el navegador prohíbe/.test(txt), `${page}, ${lang}: the sentence says it is the page's choice ${JSON.stringify((txt || "").slice(0, 80))}`);
    if (lang === "fr" && page === "viewer/index.html") {
      await p.evaluate(async b64 => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "clara.cof"); const i = document.querySelector("input[type=file]"); const dt = new DataTransfer(); dt.items.add(f); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, SAMPLE);
      await p.waitForTimeout(1500); await p.evaluate(() => { const b = document.getElementById("btnPlayer"); if (b) b.click(); }); await p.waitForTimeout(300);
      check(msgs.some(m => m.includes(WANT.fr)), "explorer over file://: « Ouvrir dans le player » shows that sentence " + JSON.stringify((msgs[0] || "").slice(0, 80)));
    }
    check(!errs.length, `${page}, ${lang}: no page error ${errs.join(" | ")}`);
    await ctx.close();
  }
  await browser.close();
  console.log(ok ? "file_player_sentence_test: all passed" : "file_player_sentence_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
