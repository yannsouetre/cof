#!/usr/bin/env node
/* Links between the pages over file:// (review 5, passed from lot 1 to lot 2; merge of the final lot 1, r35).
   A copy of the site opened from the disk: a link to a folder (« builder/?lang=fr », « ../viewer/ », « import/ ») showed the folder's
   listing, not the page. Every page now opens « …/index.html » (the query kept) when it runs from file://; over http the links are
   unchanged. Clicked, in a real browser on the repository as a site: the French home page → builder, player, explorer, import page;
   the player's footer → builder, explorer; the import page → builder, explorer for Character.AI; the explorer's « Ouvrir dans le
   player » (window.open) asks for player/index.html. Over http the home page's builder link is still « builder/?lang=fr ».
   Usage: node tests/shared/file_links_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const F = rel => "file://" + path.join(ROOT, rel);
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  const browser = await chromium.launch(); const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const page = async url => { const p = await ctx.newPage(); p.on("pageerror", e => errors.push(url + ": " + e.message)); p.on("dialog", d => d.dismiss().catch(() => {})); await p.goto(url); await p.waitForTimeout(500); return p; };
  /* click a link (the first whose href matches), wait for the navigation, say where it landed */
  const follow = async (url, sel) => { const p = await page(url); const a = await p.$(sel); if (!a) { await p.close(); return { href: null }; }
    const href = await a.getAttribute("href"); await a.evaluate(e => e.removeAttribute("target"));
    await Promise.all([p.waitForNavigation({ timeout: 15000 }).catch(() => null), a.evaluate(e => e.click())]); await p.waitForTimeout(400);
    const out = { href, url: p.url(), title: await p.title().catch(() => ""), listing: await p.evaluate(() => !!document.querySelector("#parentDirLinkBox, .dir, table#table") || /^Index of /.test(document.title)).catch(() => true) };
    await p.close(); return out; };
  const lands = (r, file) => r.href && new RegExp("/" + file.replace(/\//g, "\\/") + "(\\?[^#]*)?(#.*)?$").test(r.url) && !r.listing;
  for (const [sel, to] of [['a[href^="builder/"]', "builder/index.html"], ['a[href^="player/"]', "player/index.html"], ['a[href^="viewer/"]', "viewer/index.html"], ['a[href^="import/"]', "import/index.html"]]) {
    const r = await follow(F("index.fr.html"), sel);
    check(lands(r, to), `home page (fr, file://) « ${r.href} » opens ${to} — ${r.url} (${r.title})`);
    if (to === "builder/index.html") check(/\?lang=fr/.test(r.url), "… the language kept: " + r.url);
  }
  for (const [sel, to] of [['a[href^="../builder/"]', "builder/index.html"], ['a[href^="../viewer/"]', "viewer/index.html"]]) {
    const r = await follow(F("player/index.html") + "?lang=fr", sel);
    check(lands(r, to), `player's footer (file://) « ${r.href} » opens ${to} — ${r.url}`);
  }
  for (const [sel, to] of [['a[href="../builder/"]', "builder/index.html"], ['a[href^="../viewer/character-ai/"]', "viewer/character-ai/index.html"]]) {
    const r = await follow(F("import/index.html"), sel);
    check(lands(r, to), `import page (file://) « ${r.href} » opens ${to} — ${r.url}`);
  }
  { const p = await page(F("viewer/index.html"));
    const asked = await p.evaluate(() => { const o = window.open; let u = null; window.open = x => { u = x; return null; }; try { const s = [...document.scripts].map(x => x.textContent).join("\n"); const m = s.match(/window\.open\(\(location\.protocol==="file:"\?"([^"]+)":"([^"]+)"\)\+"#from-explorer"/); return m ? (location.protocol === "file:" ? m[1] : m[2]) : null; } finally { window.open = o; } });
    check(asked === "../player/index.html", "explorer's « Ouvrir dans le player » over file:// opens ../player/index.html " + asked); await p.close(); }
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  { const p = await page(`http://127.0.0.1:${server.address().port}/index.fr.html`); const a = await p.$('a[href^="builder/"]'); await a.evaluate(e => e.removeAttribute("target"));
    await Promise.all([p.waitForNavigation({ timeout: 15000 }).catch(() => null), a.evaluate(e => e.click())]); await p.waitForTimeout(300);
    check(/\/builder\/\?lang=fr$/.test(p.url()), "over http the link is unchanged: " + p.url()); await p.close(); }
  check(!errors.length, "no page error " + JSON.stringify(errors.slice(0, 3)));
  await browser.close(); server.close();
  console.log(ok ? "\nfile links: all passed" : "\nfile links: FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
