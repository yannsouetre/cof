#!/usr/bin/env node
/* Explorer (viewer/index.html) — small fixes of lot 2 (1.2.3.2), on the published sample wren-calloway.cof (an adult, no age shown here):
   P8 « Contenu signalé : none » — the values of tags.content in words, in the six languages, with the page's own colon.
   P32 a conversation's *actions* in italic (and **stress** in bold), not raw asterisks.
   F2 an age with a decimal in the language's own way (« 34,5 » in French), in a memory's date and a psyche node's « since / until ».
   Usage: node tests/viewer/explorer_lot2_test.js [repo-root]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const WREN = fs.readFileSync(path.join(ROOT, "viewer", "samples", "wren-calloway.cof")).toString("base64");

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}/viewer/`;
  const browser = await chromium.launch();
  const open = async (lang) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.route("**/*", r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort());
    const page = await ctx.newPage(); page.errors = []; page.on("pageerror", e => page.errors.push(e.message)); page.on("dialog", d => d.dismiss().catch(() => {}));
    await page.addInitScript(l => { try { localStorage.setItem("cofv-lang", l) } catch (e) {} }, lang);
    await page.goto(BASE); await page.waitForTimeout(300);
    await page.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await openBuffer(u.buffer, "wren.cof"); }, WREN);
    await page.waitForTimeout(400); return page;
  };

  { /* P8 */
    const want = { fr: "Contenu signalé : aucun", en: "Content flags: none", de: "Gekennzeichneter Inhalt: keiner", es: "Contenido señalado: ninguno", zh: "内容标记： 无", ja: "コンテンツ区分： なし" };
    for (const [lang, w] of Object.entries(want)) {
      const page = await open(lang);
      await page.click('[role=tab][data-tab=rights]'); await page.waitForTimeout(250);
      const r = await page.evaluate(() => { const p = [...document.querySelectorAll("#tabBody p.muted")].find(x => x.querySelector('[title="tags.content: none"]')); return p ? p.textContent : null; });
      check(r && r.startsWith(w + " · "), `P8 ${lang}: « ${r} »`);
      check(page.errors.length === 0, `P8 ${lang}: no page error ` + page.errors.join(" | "));
      await page.context().close();
    }
    const keys = await (async () => { const page = await open("en"); const k = await page.evaluate(() => ["en", "fr", "de", "es", "zh", "ja"].map(l => Object.keys((l === "en" ? EN : T[l]).contentW || {}).sort().join(","))); await page.context().close(); return k; })();
    check(new Set(keys).size === 1 && keys[0].split(",").length === 12, "P8: the twelve values of the schema in the six languages " + keys[0]);
  }

  { /* F2 — adult ages only (nothing under 18 on any screen of this test) */
    const page = await open("fr");
    const r = await page.evaluate(() => { const out = {};
      for (const l of ["fr", "en", "de", "es", "zh", "ja"]) { LANG = l; out[l] = [numL(34.5), numL(5000), numL(40), numL(41.25)]; }
      LANG = "fr";
      out.when = whenLabel("moment", { when: { age: { value: 34.5, unit: "years" } } }, "fr");
      out.period = whenLabel("period", { when: { from: { age: { value: 30.5, unit: "years" } }, to: { age: { value: 31.5, unit: "years" } } } }, "fr");
      out.since = String(psySince({ since: { age: { value: 22.5, unit: "years" } } }));
      return out; });
    check(JSON.stringify(r.fr) === JSON.stringify(["34,5", "5000", "40", "41,3"]) && r.de[0] === "34,5" && r.es[0] === "34,5", "F2: a decimal comma in French, German, Spanish " + JSON.stringify([r.fr, r.de, r.es]));
    check(r.en[0] === "34.5" && r.zh[0] === "34.5" && r.ja[0] === "34.5" && r.en[1] === "5000", "F2: a point in English, Chinese, Japanese; no grouping " + JSON.stringify([r.en, r.zh, r.ja]));
    check(/34,5/.test(r.when) && !/34\.5/.test(r.when) && /30,5/.test(r.period) && /31,5/.test(r.period) && /22,5/.test(r.since), "F2: a memory's date, a period and a psyche node's « since » in French " + JSON.stringify([r.when, r.period, r.since]));
    const src = fs.readFileSync(path.join(ROOT, "viewer", "index.html"), "utf8");
    check(!/\+(fa|ta|a)\.toFixed\(1\)/.test(src), "F2: no age is printed with toFixed any more");
    check(page.errors.length === 0, "F2: no page error " + page.errors.join(" | ")); await page.context().close();
  }

  { /* P32 */
    const page = await open("en");
    await page.click('[role=tab][data-tab=memories]'); await page.waitForTimeout(400); await page.click("[data-mv=list]"); await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const m = [...document.querySelectorAll(".mtmsg")]; return { n: m.length, raw: m.filter(x => /\*/.test(x.textContent)).length,
      it: m.map(x => [...x.querySelectorAll("i")].map(i => i.textContent)).flat(), first: m[0] ? m[0].innerHTML : "" }; });
    check(r.n > 0 && r.raw === 0 && r.it.includes("Wren looks up from a half-inked chart, a pen behind her ear."), "P32: the actions in italic, no raw asterisk " + JSON.stringify({ n: r.n, raw: r.raw, it: r.it.slice(0, 2) }));
    const u = await page.evaluate(() => [trEmph("a *b* and **c** but 2*3 = 6 *open"), trEmph("&lt;i&gt;x&lt;/i&gt; *y*"), trEmph("**")]);
    check(u[0] === "a <i>b</i> and <b>c</b> but 2*3 = 6 *open" && u[1] === "&lt;i&gt;x&lt;/i&gt; <i>y</i>" && u[2] === "**", "P32: italic and bold on escaped text; a lone asterisk stays " + JSON.stringify(u));
    check(page.errors.length === 0, "P32: no page error " + page.errors.join(" | ")); await page.context().close();
  }

  await browser.close(); server.close();
  console.log(ok ? "\nALL OK" : "\nFAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
