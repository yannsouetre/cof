#!/usr/bin/env node
/* Explorer — the icon of the page is carried by the page (F6, 1.2.4). The tab icon pointed, written out, to
   https://yannsouetre.github.io/cof/builder/icon/…: offline, on a fork or on a copy of the page there was no icon. It is now in the page
   (a data: URL, as the builder's and the player's), for the explorer and its Character.AI version.
   Network cut, file://. Usage: node tests/viewer/favicon_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };

(async () => {
  const browser = await chromium.launch();
  for (const rel of ["viewer/index.html", "viewer/character-ai/index.html"]) {
    const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const links = [...html.matchAll(/<link\s[^>]*rel="icon"[^>]*>/g)].map(m => m[0]);
    check(links.length >= 1 && links.every(l => !/https?:\/\//.test(l.match(/href="([^"]*)"/)[1])), `${rel}: the icon link names no web address`);
    const ctx = await browser.newContext(); await ctx.route(/^https?:\/\//, r => r.abort());
    const page = await ctx.newPage(); await page.goto("file://" + path.join(ROOT, rel)); await page.waitForTimeout(300);
    const w = await page.evaluate(() => new Promise(res => { const l = document.querySelector('link[rel="icon"]'); if (!l) return res(0); const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = l.href; }));
    check(w > 0, `${rel}: the icon loads with the network cut (width ${w})`);
    await ctx.close();
  }
  await browser.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
