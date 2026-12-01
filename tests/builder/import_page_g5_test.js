#!/usr/bin/env node
/* Import page (import/index.html) — G5 (1.2.4, reviews): (1) the builder's whole-file ZIP reader `zipRead` was copied into the page and
   never called: left out of the copy by tools/import-page/gen.py, which fails if the page names it; (2) Spanish had no entry in QUOTES,
   so its sentences kept the French « x » with inner spaces: Spanish now writes «x», the other languages are unchanged.
   Network cut, file://. Usage: node tests/builder/import_page_g5_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };

(async () => {
  const html = fs.readFileSync(path.join(ROOT, "import", "index.html"), "utf8");
  check(!/zipRead/.test(html), "the page holds no zipRead");
  const g = spawnSync(process.env.PYTHON || "python3", [path.join(ROOT, "tools", "import-page", "gen.py"), "--check"], { encoding: "utf8" });
  check(g.status === 0, "the page is the one gen.py writes (" + (g.stdout + g.stderr).trim() + ")");
  const browser = await chromium.launch();
  const ctx = await browser.newContext(); await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto("file://" + path.join(ROOT, "import", "index.html")); await page.waitForTimeout(500);
  const KEY = "Indiquez l'âge de l'avatar, ou cochez « Importer sans l'avatar ».";
  const out = await page.evaluate(k => { const o = {}; for (const l of ["fr", "en", "de", "es", "zh", "ja"]) { LANG = l; o[l] = t(k); } LANG = "en"; return o; }, KEY);
  check(/«Importar sin el avatar»/.test(out.es) && !/«\s|\s»/.test(out.es), `es: «x», no inner space (${out.es})`);
  check(/“Import without the avatar”/.test(out.en), `en unchanged (${out.en})`);
  check(/„Ohne Avatar importieren“/.test(out.de), `de unchanged (${out.de})`);
  check(out.fr === KEY, "fr unchanged (the French text itself)");
  check(/「/.test(out.ja) && /“/.test(out.zh), "ja and zh unchanged");
  check(!errors.length, "no page error (" + errors.join(" | ") + ")");
  await browser.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
