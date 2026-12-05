#!/usr/bin/env node
/* K19 (1.2.4): on a browser too old for the pages (Safari before 16.4: no look-behind in regular expressions, no « deflate-raw » streams)
   the builder, the player, the explorer and the import page stopped on their first script without a word. A small script that runs first
   now says it in a banner, in the page's language. Here the missing features are simulated; an up-to-date browser shows nothing.
   Usage: node tests/shared/too_old_browser_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true; const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
(async () => {
  const browser = await chromium.launch();
  for (const page of ["builder/index.html", "player/index.html", "viewer/index.html", "import/index.html"]) {
    for (const mode of ["new", "noDeflate", "noLookbehind"]) {
      const ctx = await browser.newContext({ locale: "fr-FR" }); await ctx.route(/^https?:\/\//, r => r.abort());
      await ctx.addInitScript(m => { try { localStorage.clear(); } catch (e) { }
        if (m === "noDeflate") { try { delete window.DecompressionStream; } catch (e) { } window.DecompressionStream = undefined; }
        if (m === "noLookbehind") { const R = RegExp; window.RegExp = function (p, f) { if (/\(\?<=/.test(String(p))) throw new SyntaxError("no look-behind"); return new R(p, f); }; window.RegExp.prototype = R.prototype; } }, mode);
      const p = await ctx.newPage(); await p.goto("file://" + path.join(ROOT, page)); await p.waitForTimeout(400);
      const t = await p.evaluate(() => { const d = document.getElementById("cofTooOld"); return d ? d.textContent : null; });
      if (mode === "new") check(t === null, `${page}: an up-to-date browser sees no warning`);
      else check(/Ce navigateur est trop ancien pour cette page : il faut Safari 16\.4 ou plus récent/.test(t || ""), `${page} (${mode}): the page says the browser is too old (${t})`);
      await ctx.close(); } }
  await browser.close();
  console.log(ok ? "too_old_browser_test: all passed" : "too_old_browser_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
