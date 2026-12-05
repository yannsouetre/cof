#!/usr/bin/env node
/* r57 (owner's decision on finding F1, hard rule 1): the READERS of a preset's primary image never show a nude or intimate image for a preset
   under 18 or of undeclared age — the pages, opened directly on the illegal file tests/invalid/nudity-in-minor-preset.cof (« young », 14, whose
   only face is marked nude) in three forms: the adult parent's primary image inherited, an undeclared age, the minor preset's own
   primary_image on its nude face.
   - the player: it opens the file (it does not validate it) and plays the adult « default » with its portrait; on « young » there is no
     portrait picture, no picture in the conversation, no « Illustrer » reference among the nude assets (initials instead);
   - the explorer and its Character.AI copy: « young »'s card has no picture, its primaryImage is null.
   The command-line readers (SOUL.md « Avatar », the card / PNG / CHARX exports) are proved in cli/tests/test_r57_young_primary_image.py and
   tests/shared/primary_image_parity.js. Network cut. Usage: node tests/shared/young_primary_image_readers_test.js [repo-root] [work-dir]. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-r57-")));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const FORMS = {
  inherited: "m['presets']['default']['primary_image'] = 'a-head-front'",
  undeclared: "m['presets']['default']['primary_image'] = 'a-head-front'; m['presets']['default'].pop('age_override', None); m['presets']['young'].pop('age_override', None); m['elements']['appearance']['variants']['f-young'].pop('age', None)",
  own: "m['presets']['young']['primary_image'] = 'a-young-head-front'" };
const make = (form, edit) => { const out = path.join(WORK, "r57-" + form + ".cof");
  execFileSync("python3", ["-c", `import json, sys, zipfile\nzi = zipfile.ZipFile(sys.argv[1]); zo = zipfile.ZipFile(sys.argv[2], 'w')\nfor i in zi.infolist():\n    d = zi.read(i.filename)\n    if i.filename == 'manifest.json':\n        m = json.loads(d)\n        ${edit}\n        d = json.dumps(m, ensure_ascii=False, indent=1).encode()\n    zo.writestr(i, d)\nzo.close()`,
    path.join(ROOT, "tests", "invalid", "nudity-in-minor-preset.cof"), out]); return out; };

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  for (const [form, edit] of Object.entries(FORMS)) {
    const F = make(form, edit);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await ctx.route(u => !String(u).startsWith(BASE) && !/^(data|blob):/.test(String(u)), r => r.abort());
    await ctx.addInitScript(() => { try { sessionStorage.setItem("cof-player-demo", "1"); localStorage.setItem("cofv-lang", "fr"); } catch (e) { } });
    /* the player */
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(form + " player: " + e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto(BASE + "/player/"); await p.setInputFiles("#fileOpen", F);
    await p.waitForFunction(() => window.__player.P.cof && window.__player.P.gate && !window.__player.P.busy, null, { timeout: 60000 }); await p.waitForTimeout(500);
    const d0 = await p.evaluate(() => ({ pid: window.__player.P.pid, blob: [...document.querySelectorAll("#portrait img")].filter(i => /^blob:/.test(i.src)).length }));
    check(d0.pid === "default" && d0.blob === 1, `${form}, player: the illegal file is opened and played — the adult « default » with its portrait (${JSON.stringify(d0)})`);
    await p.selectOption("#selPreset", "young"); await p.waitForFunction(() => window.__player.P.pid === "young" && window.__player.P.gate, null, { timeout: 15000 }); await p.waitForTimeout(800);
    const y = await p.evaluate(() => { const W = window.__player, NS = W.nudeAssets();
      return { prim: W.primaryImage("young"), refs: W.referenceImages("young").map(x => x.aid).filter(a => NS.has(a)), nude: [...NS],
        blobs: [...document.querySelectorAll("img")].filter(i => /^blob:/.test(i.src)).length, initials: ($("#portrait") || {}).textContent }; });
    check(y.nude.includes("a-young-head-front") && y.prim === null && !y.refs.length && y.blobs === 0, `${form}, player on « young »: no primary image, no nude « Illustrer » reference, no picture of the file anywhere on the page (${JSON.stringify(y)})`);
    /* the explorer and its Character.AI copy */
    for (const v of ["/viewer/", "/viewer/character-ai/"]) {
      const q = await ctx.newPage(); q.on("pageerror", e => errors.push(form + " " + v + ": " + e.message)); await q.goto(BASE + v); await q.waitForTimeout(400);
      await q.setInputFiles("#file", F); let r = null;
      for (let i = 0; i < 40 && !(r && r.young !== undefined); i++) { await q.waitForTimeout(250); r = await q.evaluate(() => { try { const c = document.querySelector('.pcard[data-p="young"] .ph'); return { young: primaryImage("young"), def: primaryImage("default"), card: c ? [c.dataset.img, c.querySelectorAll("img").length] : null }; } catch (e) { return null; } }); }
      check(r && r.young === null && r.def && r.card && r.card[0] === "" && r.card[1] === 0, `${form}, explorer ${v}: « young » has no picture (its card and primaryImage), « default » keeps its own (${JSON.stringify(r)})`);
      await q.close();
    }
    await ctx.close();
  }
  check(errors.length === 0, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "young_primary_image_readers_test: all passed" : "young_primary_image_readers_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
