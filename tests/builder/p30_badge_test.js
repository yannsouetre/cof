#!/usr/bin/env node
/* Builder — P30 (lot of 13 December, r49): the size badge of the top bar and the builder's own number.
   1. A page where nothing was loaded nor built showed « 📦 0 o » (« 📦 0 B » in English), true of nothing: it says « non construit »
      (six languages, Spanish « tú » form) until a .cof is built or opened; then, with nothing loaded, the size of that .cof.
   2. A file written by an older builder (provenance.generator « cof-builder/0.15.0 ») opens as before; built again here, it says
      truthfully which builder wrote it: « cof-builder/<tools' version> » (cli/cof_cli/__init__.py), also in completeness.computed_by.
   Network cut. Usage: node tests/builder/p30_badge_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-p30-")));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const V = (/__version__ = "([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, "cli/cof_cli/__init__.py"), "utf8")) || [])[1];
/* an older builder's file: example 01 copied (cof pack rewrites the folder it packs: never the repository's copy), its generator set to 0.15.0 */
const src = path.join(WORK, "old01"); fs.rmSync(src, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, "spec", "examples", "01-clara-text-only"), src, { recursive: true });
{ const mf = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mf, "utf8")); m.provenance.generator = "cof-builder/0.15.0"; fs.writeFileSync(mf, JSON.stringify(m, null, 2) + "\n"); }
const OLD = path.join(WORK, "old01.cof");
{ const r = spawnSync(process.env.PYTHON || "python3", ["-m", "cof_cli.cli", "pack", src, "-o", OLD], { encoding: "utf8", cwd: path.join(ROOT, "cli") }); if (r.status !== 0) throw new Error(r.stdout + r.stderr); }
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const WANT = { fr: "📦 non construit", en: "📦 not built", de: "📦 nicht erstellt", es: "📦 sin construir", zh: "📦 未构建", ja: "📦 未作成" };
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); localStorage.setItem("cof-mode", "advanced"); } } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
  await p.goto(BASE + "/builder/?nowelcome"); await p.waitForTimeout(1300);
  const badge = () => p.evaluate(() => { updateSizeBadge(); const b = document.getElementById("hdrSize"); return { txt: b.textContent, title: b.title, over: b.classList.contains("over") }; });
  /* 1. nothing loaded, nothing built: « non construit », in the six languages */
  { const b = await badge(); check(b.txt === WANT.fr && /Aucun \.cof construit pour l'instant/.test(b.title) && !b.over && !/\b0 (o|B|Ko)\b/.test(b.txt), `nothing loaded nor built: « ${b.txt} » (title « ${b.title} »), no « 📦 0 o »`); }
  for (const l of ["en", "de", "es", "zh", "ja", "fr"]) { await p.evaluate(l => setLang(l), l); const b = await badge();
    check(b.txt === WANT[l] && b.title && (l === "fr" || !b.title.includes("Aucun")), `${l}: « ${b.txt} » — « ${b.title} »`); }
  { const es = await p.evaluate(() => [I18N.es["non construit"], I18N.es["Aucun .cof construit pour l'instant : sa taille s'affichera ici après la construction."], I18N.es["Taille du dernier .cof construit ou ouvert."]]); check(es.every(Boolean) && !es.some(x => /\busted(es)?\b/i.test(x)), "Spanish: no « usted » " + JSON.stringify(es)); }
  /* 2. a file of an older builder opens as before (the badge then gives a size, never « non construit ») */
  await p.setInputFiles("#fileOpen", OLD); await p.waitForFunction(() => S.loadedManifest, null, { timeout: 60000 }); await p.waitForTimeout(800);
  { const r = await p.evaluate(() => ({ gen: S.loadedManifest.provenance.generator, name: S.loadedManifest.name, presets: Object.keys(S.presets).length, b: (updateSizeBadge(), document.getElementById("hdrSize").textContent) }));
    check(r.gen === "cof-builder/0.15.0" && r.presets >= 1 && /^📦 \d/.test(r.b) && !/non construit/.test(r.b), `a file written by cof-builder/0.15.0 opens as before (« ${r.name} », ${r.presets} preset(s)); the badge « ${r.b} »`); }
  /* built again here: the builder says which builder wrote it */
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 90000 }), (async () => { await p.evaluate(() => document.getElementById("btnBuild").click()); await p.waitForSelector("#dlg.on .dbtns .primary", { timeout: 15000 }); await p.click("#dlg.on .dbtns .primary"); })()]);
  const OUT = path.join(WORK, "rebuilt.cof"); await dl.saveAs(OUT);
  { const r = spawnSync("unzip", ["-p", OUT, "manifest.json"], { encoding: "utf8" }); const m = JSON.parse(r.stdout);
    const cb = [m.completeness && m.completeness.computed_by, ...Object.values(m.presets || {}).map(x => x.completeness && x.completeness.computed_by)].filter(Boolean);
    check(m.provenance.generator === "cof-builder/" + V && cb.length && cb.every(x => x === "cof-builder/" + V), `built again: provenance.generator « ${m.provenance.generator} », computed_by « ${[...new Set(cb)].join(", ")} » (tools ${V})`); }
  { const b = await p.evaluate(() => { resetState(); updateSizeBadge(); return document.getElementById("hdrSize").textContent; }); check(b === WANT.fr, `another character started (resetState): « ${b} » again`); }
  check(!errs.length, "no page error " + JSON.stringify(errs));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
