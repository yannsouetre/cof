#!/usr/bin/env node
/* Builder — the graph preview sends the file to the explorer of its own origin only (K10, builder side, 1.2.4 security review).
   memGraphPreview posted the whole file to its frame with targetOrigin "*" and took « cof-embed-ready » from whatever the frame held: a
   frame sent elsewhere (a redirect, a hostile copy) got the character. Now: location.origin on the web ("*" only for a page opened as
   file://, whose frame is a local page too), and the frame's messages are taken from that origin only.
   (A) builder as file:// — the memories and psyche previews open, the builder hears « shown »;
   (B) builder over http — the same;
   (C) builder over http whose viewer/index.html redirects to another origin, a page that says « ready » to its parent: it gets no file.
   Network cut (only 127.0.0.1 and file://). Usage: node tests/builder/embed_origin_builder_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };
const serve = h => new Promise(r => { const s = http.createServer(h); s.listen(0, "127.0.0.1", () => r(s)); });
const repoFile = (q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } };

(async () => {
  const F = await serve((q, s) => { s.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    s.end(`<!doctype html><meta charset="utf-8"><title>elsewhere</title><script>window.got=[];addEventListener("message",e=>got.push(e.data&&e.data.type));parent.postMessage({type:"cof-embed-ready"},"*");</script>`); });
  const FOREIGN = `http://127.0.0.1:${F.address().port}`;
  let redirect = false;
  const A = await serve((q, s) => { if (redirect && /^\/viewer\/index\.html/.test(q.url)) { s.writeHead(302, { location: FOREIGN + "/evil.html" }); return s.end(); } repoFile(q, s); });
  const BASE = `http://127.0.0.1:${A.address().port}`;
  const browser = await chromium.launch();
  const builderAt = async url => {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 850 }, locale: "fr-FR" });
    await ctx.route(/^https?:\/\//, r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort());
    const page = await ctx.newPage(); page.errors = []; page.dialogs = [];
    page.on("pageerror", e => page.errors.push(e.message)); page.on("dialog", d => { page.dialogs.push(d.message()); d.accept().catch(() => {}); });
    await page.goto(url); await page.waitForTimeout(700);
    await page.evaluate(() => { setMode("advanced"); go("identity"); S.identities[S.defaultIdentity].name = "Iris Vale"; renderIdentities();
      memNew("moment"); const m = Object.keys(S.memories).pop(); S.memories[m].label = "Un souvenir"; S.memories[m].node.gist.fr = "La mer, un matin.";
      const p = psyNew("value"); S.psyche[p].label = "Une valeur"; S.psyche[p].node.gist = { fr: "La patience." };
      for (const pid of Object.keys(S.presets)) { S.memPresets[pid] = [m]; S.psyPresets[pid] = [p]; } });
    return page;
  };
  const preview = async (url, label) => {
    const page = await builderAt(url);
    for (const mode of ["graph", "psyche"]) {
      page.dialogs.length = 0;
      await page.evaluate(m => memGraphPreview(null, m), mode);
      let shown = false;
      for (let i = 0; i < 80 && !shown; i++) { await page.waitForTimeout(150); const fr = page.frames().find(f => /\/viewer\/index\.html/.test(f.url()));
        shown = !!fr && await fr.evaluate(() => !!document.querySelector(".mgfs")).catch(() => false); }
      const heard = await page.evaluate(() => !document.querySelector("#mgOverlay .mgwait"));
      check(shown && heard && !page.dialogs.length, `${label}: the ${mode} preview opens and the builder hears it (${page.dialogs.join(" | ") || "no alert"})`);
      await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))); await page.waitForTimeout(250);
    }
    check(!page.errors.length, `${label}: no page error (${page.errors.join(" | ")})`);
    await page.context().close();
  };
  await preview("file://" + ROOT + "/builder/index.html?nowelcome", "builder as file://");
  await preview(BASE + "/builder/index.html?nowelcome", "builder over http");

  redirect = true;
  { const page = await builderAt(BASE + "/builder/index.html?nowelcome");
    await page.evaluate(() => memGraphPreview(null, "graph")); await page.waitForTimeout(2500);
    const fr = page.frames().find(f => f.url().startsWith(FOREIGN));
    const got = fr ? await fr.evaluate(() => window.got.filter(Boolean)) : ["(no frame)"];
    check(!!fr && !got.includes("cof-embed-open"), `a frame sent to another origin gets no file (it heard: ${got.join(", ") || "nothing"})`);
    check(await page.evaluate(() => !!document.querySelector("#mgOverlay .mgwait")), "the builder still waits (the foreign « ready » is not taken)");
    await page.context().close(); }

  await browser.close(); A.close(); F.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
