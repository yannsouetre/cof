#!/usr/bin/env node
/* Explorer (viewer/index.html) — small fixes of lot 2 (1.2.3.2), on the published sample wren-calloway.cof (an adult, no age shown here):
   P8 « Contenu signalé : none » — the values of tags.content in words, in the six languages, with the page's own colon.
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

  await browser.close(); server.close();
  console.log(ok ? "\nALL OK" : "\nFAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
