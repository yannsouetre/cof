#!/usr/bin/env node
/* Builder — the file's manual tags stop at 30; the window before writing says what that leaves out (review of the r35 merge, m-5).
   Two characters: the first with four manual tags, the second with 35 (its own field keeps 30 and says so — audit n° 20). The file's
   `tags.manual` is the union, 30 at most: the window's « Fichier entier » line lists those 30, and one more line now says how many of the
   characters' tags the file leaves out (« 30 tags au plus : 4 laissés de côté (t26, t27, t28, t29). »); the file written agrees.
   Usage: node tests/builder/r35_tags_limit_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch(); const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!127)/, r => r.abort());
  await ctx.addInitScript(() => { window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; });
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
  await p.goto(`http://127.0.0.1:${server.address().port}/builder/?nowelcome`); await p.waitForTimeout(700);
  await p.evaluate(() => { setMode("advanced"); go("identity"); const I = S.identities[S.defaultIdentity] || S.identities[newIdentity()]; I.name = "Iris Vale"; I.tags = "a1, a2, a3, a4";
    const id = newIdentity({ name: "Bea Lund" }); S.identities[id].tags = Array.from({ length: 35 }, (_, i) => "t" + i).join(", "); renderIdentities(); });
  await p.evaluate(() => { go("build"); document.getElementById("btnBuild").click(); });
  let body = "";
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(400); const d = await p.evaluate(() => { const d = document.querySelector("#dlg.on"); return d ? d.querySelector(".dbody").innerText : null; }); if (d && /Le fichier contiendra/.test(d)) { body = d; break; } if (d) await p.evaluate(() => document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]')?.click()); }
  const L = body.split("\n").filter(l => /30 tags au plus/.test(l));
  check(L.length === 1 && L[0].trim() === "30 tags au plus : 4 laissés de côté (t26, t27, t28, t29).", "the window says what the file's 30 manual tags leave out " + JSON.stringify(L));
  const tr = await p.evaluate(() => ["en", "de", "es", "zh", "ja"].every(l => (I18N[l] || {})["30 tags au plus : {n} laissé(s) de côté ({l})."]));
  check(tr, "the line in five other languages (the audit's own string)");
  check(!errors.length, "no page error " + JSON.stringify(errors));
  await browser.close(); server.close();
  console.log(ok ? "\ntags limit: all passed" : "\ntags limit: FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
