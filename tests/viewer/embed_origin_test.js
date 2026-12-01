#!/usr/bin/env node
/* Explorer — the embed mode (?embed=graph | psyche) and the origin of its messages (K10, 1.2.4, security review).
   Until 1.2.4 the explorer took « cof-embed-open » from any window and answered in "*": a site that framed it could feed it a file and
   read its answers. Now it takes the file only from the page that framed it, from its own origin (a local page sends from the opaque
   origin "null"), and answers its own origin only on the web.
   (A) the builder opened as file:// shows the graph preview (memories and psyche): the frame shows the graph, the builder gets « shown »;
   (B) the same with the builder served over http;
   (C) a page of another origin that frames the explorer: it gets no answer, and the file it posts is not opened;
   (D) a message of the explorer's own origin that does not come from its parent (the frame posting to itself) is ignored.
   Network cut (only 127.0.0.1 and file://). Usage: node tests/viewer/embed_origin_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };
const serve = (handler) => new Promise(r => { const s = http.createServer(handler); s.listen(0, "127.0.0.1", () => r(s)); });
const repo = (q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } };

(async () => {
  const A = await serve(repo); const BASE = `http://127.0.0.1:${A.address().port}`;
  let foreignHtml = "";
  const F = await serve((q, s) => { s.writeHead(200, { "content-type": "text/html; charset=utf-8" }); s.end(foreignHtml); });
  const FOREIGN = `http://127.0.0.1:${F.address().port}`;                  // another port: another origin
  const browser = await chromium.launch();
  const ctxOf = async () => { const ctx = await browser.newContext({ viewport: { width: 1300, height: 850 }, locale: "fr-FR" });
    await ctx.route(/^https?:\/\//, r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort()); return ctx; };

  /* (A) and (B): the builder's graph preview */
  const builderPreview = async (url, label) => {
    const ctx = await ctxOf(); const page = await ctx.newPage(); const errors = []; const dialogs = [];
    page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => { dialogs.push(d.message()); d.accept().catch(() => {}); });
    await page.goto(url); await page.waitForTimeout(700);
    await page.evaluate(() => { setMode("advanced"); go("identity"); S.identities[S.defaultIdentity].name = "Iris Vale"; renderIdentities();
      memNew("moment"); const m = Object.keys(S.memories).pop(); S.memories[m].label = "Un souvenir"; S.memories[m].node.gist.fr = "La mer, un matin.";
      const p = psyNew("value"); S.psyche[p].label = "Une valeur"; S.psyche[p].node.gist = { fr: "La patience." };
      for (const pid of Object.keys(S.presets)) { S.memPresets[pid] = [m]; S.psyPresets[pid] = [p]; } });
    for (const mode of ["graph", "psyche"]) {
      dialogs.length = 0;
      await page.evaluate(m => memGraphPreview(null, m), mode);
      let fr = null, shown = false;
      for (let i = 0; i < 80 && !shown; i++) { await page.waitForTimeout(150); fr = page.frames().find(f => /\/viewer\/index\.html/.test(f.url()));
        shown = !!fr && await fr.evaluate(() => !!document.querySelector(".mgfs")).catch(() => false); }
      const waitGone = await page.evaluate(() => !document.querySelector("#mgOverlay .mgwait"));   // the builder got « cof-embed-shown »
      check(shown && waitGone && !dialogs.length, `${label}: the ${mode} preview opens in the frame and the builder hears it (${dialogs.join(" | ") || "no alert"})`);
      await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))); await page.waitForTimeout(250);
      check(await page.evaluate(() => !document.getElementById("mgOverlay")), `${label}: Escape closes the ${mode} preview`);
    }
    check(!errors.length, `${label}: no page error (${errors.join(" | ")})`);
    await ctx.close();
  };
  await builderPreview("file://" + ROOT + "/builder/index.html?nowelcome", "builder as file://");
  await builderPreview(BASE + "/builder/index.html?nowelcome", "builder over http");

  /* (C) a foreign page frames the explorer and posts it a file */
  {
    foreignHtml = `<!doctype html><meta charset="utf-8"><iframe id="f" src="${BASE}/viewer/index.html?embed=graph" style="width:900px;height:600px"></iframe>
<script>window.got=[];window.addEventListener("message",e=>window.got.push(e.data&&e.data.type));
document.getElementById("f").onload=()=>{
/* the entries as the builder sends them (name → bytes): a minimal file; what matters is whether the explorer opens it */
const files={"mimetype":new TextEncoder().encode("application/vnd.cof+zip"),"manifest.json":new TextEncoder().encode(JSON.stringify({cof:"1.2",name:"Intrus",identities:{id1:{name:"Intrus"}},presets:{default:{label:"Défaut",slots:{}}},default_preset:"default",elements:{},assets:[]}))};
document.getElementById("f").contentWindow.postMessage({type:"cof-embed-open",files,preset:"default"},"*");window.posted=1}</script>`;
    const ctx = await ctxOf(); const page = await ctx.newPage();
    await page.goto(FOREIGN + "/"); await page.waitForTimeout(2500);
    const fr = page.frames().find(f => /\/viewer\/index\.html/.test(f.url()));
    const got = await page.evaluate(() => window.got.filter(Boolean));
    const opened = await fr.evaluate(() => typeof M !== "undefined" && !!M && /Intrus/.test(JSON.stringify(M))).catch(() => true);
    check(await page.evaluate(() => window.posted === 1), "foreign page: it posted a file to the framed explorer");
    check(got.length === 0, `foreign page: it hears nothing from the explorer (heard: ${got.join(", ") || "nothing"})`);
    check(!opened, "foreign page: the explorer did not open the file it posted");
    await ctx.close();
  }

  /* (D) same origin, not the parent: the framed explorer posting to itself */
  {
    const ctx = await ctxOf(); const page = await ctx.newPage();
    foreignHtml = "";
    await page.goto(BASE + "/viewer/index.html?embed=graph"); await page.waitForTimeout(600);    // not framed: its parent is itself
    await page.evaluate(() => { const files = { "mimetype": new TextEncoder().encode("application/vnd.cof+zip"), "manifest.json": new TextEncoder().encode(JSON.stringify({ cof: "1.2", name: "Soi", identities: { id1: { name: "Soi" } }, presets: { default: { label: "Défaut", slots: {} } }, default_preset: "default", elements: {}, assets: [] })) }; window.postMessage({ type: "cof-embed-open", files, preset: "default" }, location.origin); });
    await page.waitForTimeout(800);
    check(await page.evaluate(() => !(typeof M !== "undefined" && M && /Soi/.test(JSON.stringify(M)))), "same origin but not from a parent frame: ignored");
    await ctx.close();
  }

  await browser.close(); A.close(); F.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
