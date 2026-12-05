#!/usr/bin/env node
/* Player — K13 (1.2.4): `extends` is followed to the file's own presets only. A preset whose `extends` says « constructor », « toString »
   or « __proto__ » reached the page's own objects (Object, a function of every object): nothing shown changed in a plain page, but any
   property a page or an extension adds to them was read as part of the preset. Here a property put on every function stands for that:
   before, a preset extending « constructor » took its name from it; now it keeps the character's name, and its primary image is its own.
   Network cut. Usage: node tests/player/own_preset_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch(); const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/player/`); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const W = window.__player, P = W.P, keep = P.cof;
    Function.prototype.identity_override = { name: "Constructor" }; Function.prototype.primary_image = "x"; Object.prototype.identity_override = undefined;
    P.cof = { manifest: { name: "Ada", presets: { default: { label: "D" }, a: { label: "A", extends: "constructor" }, b: { label: "B", extends: "toString" }, c: { label: "C", extends: "__proto__" } },
      assets: [{ id: "x", path: "elements/x.png", mediaType: "image/png" }], elements: {} } };
    const out = {}; for (const pid of ["a", "b", "c"]) { try { out[pid] = { name: W.identityView(pid).name, img: (W.primaryImage(pid) || {}).aid || null }; } catch (e) { out[pid] = { err: e.message }; } }
    delete Function.prototype.identity_override; delete Function.prototype.primary_image; delete Object.prototype.identity_override; P.cof = keep; return out; });
  for (const pid of ["a", "b", "c"]) {
    check(r[pid] && r[pid].name === "Ada", `preset « ${pid} » (extends « ${{ a: "constructor", b: "toString", c: "__proto__" }[pid]} ») keeps the character's name ${JSON.stringify(r[pid])}`);
    check(r[pid] && r[pid].img === null, `preset « ${pid} »: no primary image taken from outside the file`);
  }
  check(!errs.length, "no page error " + JSON.stringify(errs));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
