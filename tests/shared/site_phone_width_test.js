#!/usr/bin/env node
/* Site pages at phone width (P9, 1.2.4, test S of 20 Nov.): at 390 px five public pages were wider than the screen —
   psyche/how-many.de (115 px), psyche/how-many.fr (96), psyche/index.fr (36), psyche/how-many.es (19), memories/index.de (2): a button
   label kept on one line (`.btns.row3 .btn`, nowrap) and, in German, the tables' long words. Every page of psyche/ and memories/ (the five
   and their other languages) must fit 390 px. Chromium, file://, network cut (fonts are not needed).
   Usage: node tests/shared/site_phone_width_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };
const PAGES = ["psyche", "memories"].flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".html")).sort().map(f => d + "/" + f));

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/^https?:\/\//, r => r.abort());
  for (const rel of PAGES) {
    const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto("file://" + path.join(ROOT, rel), { waitUntil: "load" }); await page.waitForTimeout(200);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    check(w <= 390, `${rel}: ${w <= 390 ? "fits 390 px" : (w - 390) + " px wider than the screen"}`);
    await page.close();
  }
  check(PAGES.length >= 5, `${PAGES.length} pages measured`);
  await browser.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
