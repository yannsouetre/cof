#!/usr/bin/env node
/* Unused interface texts removed (lot of 13 December, r49; P23's leftovers and a search of the sources AND the generated pages).
   1. The keys left without any use are gone from the six languages, in the source and in every generated page that carries it:
      player (tools/player/player.js → player/index.html) — the « Illustrer la scène » card's illuTitle, illuNoRef and the reference
      roles' r_portrait, r_front, r_expression (P23: the roles stay as values, never shown), and 15 more found unused; explorer
      (viewer/index.html → viewer/character-ai/index.html) — dupMember and 6 more.
   2. Nothing used went with them: every literal key the player reads (t("…"), data-t / data-tt / data-ta) and every literal key the
      explorer reads (tr("…"), data-i) exists in English; both pages open without a page error in the six languages.
   Network cut. Usage: node tests/shared/unused_keys_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const GONE_PLAYER = ["illuTitle", "illuNoRef", "r_portrait", "r_front", "r_expression", "presetHelp", "illuDone", "exportMd", "illuRefused", "mdTitle", "mdMeta", "mdTitleGroup",
  "illuIntimateRefused", "langLbl", "setupOk", "stUntested", "statusLine", "stPublic", "stPrivate", "stMinor"];
const GONE_VIEWER = ["dupMember", "memLinks", "fsHint", "switchTo", "loading", "riskW", "labelW"];
const asKey = (s, k) => new RegExp(`[{,]\\s*"?${k}"?\\s*:\\s*"`).test(s);

/* 1. the player: its dictionaries evaluated from the source; the generated page checked as text */
const PJ = read("tools/player/player.js"), lines = PJ.split("\n"), end = lines.findIndex(l => l.startsWith("const langOf"));
const ctx = {}; vm.createContext(ctx); vm.runInContext(lines.slice(0, end).join("\n").replace("const I18N", "var I18N").replace("const LANG_NAMES", "var LANG_NAMES"), ctx);
const I = ctx.I18N, LANGS = ["en", "fr", "de", "es", "zh", "ja"];
check(LANGS.every(l => I[l]), "player: six dictionaries");
for (const k of GONE_PLAYER) check(LANGS.every(l => !(k in I[l])) && !asKey(read("player/index.html"), k), `player: « ${k} » gone from the six languages (source and player/index.html)`);
check(/"r_front"/.test(PJ) && /"r_portrait"/.test(PJ), "player: the reference roles stay as values (referenceImages), only their unused translations went");
{ const rest = lines.slice(end).join("\n") + read("tools/player/template.html");
  const used = new Set([...rest.matchAll(/\bt\(\s*"([A-Za-z_][\w-]*)"(?!\s*\+)/g)].map(m => m[1]).concat([...rest.matchAll(/data-t[ta]?="([A-Za-z_][\w-]*)"/g)].map(m => m[1])));
  const missing = [...used].filter(k => !(k in I.en));
  check(used.size > 200 && !missing.length, `player: every literal key it reads exists in English (${used.size} keys)` + (missing.length ? " — missing: " + missing.join(", ") : "")); }
/* the explorer: as text (its dictionaries are spread over the page's script) */
for (const f of ["viewer/index.html", "viewer/character-ai/index.html"]) { const h = read(f);
  for (const k of GONE_VIEWER) check(!asKey(h, k) && !new RegExp(`\\b${k}\\b`).test(h.replace(/loading="lazy"/g, "")), `${f}: « ${k} » gone`); }

/* 2. both pages open in the six languages without a page error; the explorer's literal keys resolve */
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const ctx2 = await browser.newContext(); await ctx2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  for (const page of ["/player/", "/viewer/", "/viewer/character-ai/"]) for (const l of LANGS) {
    const p = await ctx2.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(BASE + page + "?lang=" + l); await p.waitForTimeout(500);
    check(!errs.length, `${page} in ${l}: no page error` + (errs.length ? " " + JSON.stringify(errs) : "")); await p.close(); }
  { const p = await ctx2.newPage(); await p.goto(BASE + "/viewer/"); await p.waitForTimeout(400);
    const h = read("viewer/index.html"); const used = [...new Set([...h.matchAll(/\btr\(\s*"([A-Za-z_]\w*)"(?!\s*\+)/g)].map(m => m[1]).concat([...h.matchAll(/data-i="([A-Za-z_]\w*)"/g)].map(m => m[1])))];
    /* r50: markW() reads tr("factual") — the key now exists in the six languages (it showed « factual » untranslated in every one) */
    const missing = await p.evaluate(u => u.filter(k => !(k in T.en) && !["fr", "de", "es", "zh", "ja"].every(l => k in T[l]))   /* the data-i keys: the page's own English text, translated in the five others */, used);
    check(used.length > 150 && !missing.length, `explorer: every literal key it reads exists (in English, or in the five other languages for a data-i key) (${used.length} keys)` + (missing.length ? " — missing: " + missing.join(", ") : "")); await p.close(); }
  /* r50: the « factual » mark of a memory, in the explorer's six languages (and its Character.AI twin) */
  for (const page of ["/viewer/", "/viewer/character-ai/"]) { const p = await ctx2.newPage(); await p.goto(BASE + page); await p.waitForTimeout(400);
    const got = await p.evaluate(() => Object.fromEntries(["en", "fr", "de", "es", "zh", "ja"].map(l => [l, (l === "en" ? EN : T[l]).factual])));
    const want = { en: "factual", fr: "factuel", de: "faktisch", es: "factual", zh: "真实", ja: "事実" };
    check(JSON.stringify(got) === JSON.stringify(want), `${page}: « factual » translated in the six languages — ${JSON.stringify(got)}`);
    const shown = await p.evaluate(() => { const r = {}; for (const l of ["fr", "de", "ja"]) { const keep = LANG; LANG = l; r[l] = markW("factual"); LANG = keep; } return r; }).catch(e => ({ err: e.message }));
    check(shown.fr === "factuel" && shown.de === "faktisch" && shown.ja === "事実", `${page}: markW("factual") shows the reader's word — ${JSON.stringify(shown)}`); await p.close(); }
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
