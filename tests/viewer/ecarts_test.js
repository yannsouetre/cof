#!/usr/bin/env node
/* Explorer (viewer/index.html) — the gaps between what the screens show and what the file holds (audit of 23 November 2026, lot 2 of
   1.2.3.2), on the published sample clara-martien.cof (adult presets only are looked at here):
   d4 the builder's own preset name « Défaut » (Martien's preset) is shown in the page's language; a name the author typed stays as written.
   Usage: node tests/viewer/ecarts_test.js [repo-root] [work-dir]   (ONLY=<section>). Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-vecarts-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const ONLY = process.env.ONLY || "";
const want = k => !ONLY || ONLY.split(",").includes(k);
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
/* a copy of a sample with its manifest changed by a Python snippet (`m` is the manifest) — written in WORK, never in the repository */
function variant(sample, name, code) {
  const out = path.join(WORK, name + ".cof");
  const r = spawnSync(process.env.PYTHON || "python3", ["-c", `
import json, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
zi = zipfile.ZipFile(src); m = json.loads(zi.read("manifest.json"))
${code}
zo = zipfile.ZipFile(out, "w")
for it in zi.infolist():
    data = json.dumps(m, ensure_ascii=False, indent=2).encode() if it.filename == "manifest.json" else zi.read(it.filename)
    zo.writestr(it, data)
zo.close()`, path.join(ROOT, "viewer", "samples", sample), out], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return out;
}

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}/viewer/`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (lang, file) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.route("**/*", r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort());
    const page = await ctx.newPage(); page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.dismiss().catch(() => {}));
    await page.addInitScript(l => { try { localStorage.setItem("cofv-lang", l) } catch (e) {} }, lang);
    await page.goto(BASE); await page.waitForTimeout(300);
    await page.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await openBuffer(u.buffer, "x.cof"); }, fs.readFileSync(file).toString("base64"));
    await page.waitForTimeout(400); return page;
  };

  if (want("d4")) {
    const f = path.join(ROOT, "viewer", "samples", "clara-martien.cof");
    const want4 = { fr: "Défaut", en: "Default", de: "Standard", es: "Por defecto", zh: "默认", ja: "既定" };
    for (const [lang, w] of Object.entries(want4)) {
      const p = await open(lang, f);
      const r = await p.evaluate(async () => { curChar = "martien"; curPreset = "m1-default"; await render(); const t = [...document.querySelectorAll("#presetList .t, .t")].map(x => x.textContent); return { list: t, head: (document.querySelector(".hero .muted") || {}).textContent || "" }; });
      check(r.list.includes(w) && !r.list.includes(lang === "fr" ? "Default" : "Défaut") && r.head.startsWith(w), `d4 ${lang}: Martien's preset « Défaut » is shown « ${w} » (list and header) ` + JSON.stringify([r.list.slice(0, 4), r.head.slice(0, 40)]));
      await p.context().close();
    }
    const g = variant("clara-martien.cof", "typed-default", `m["presets"]["m1-default"]["label"] = "Default"`);
    const p = await open("fr", g);
    const r = await p.evaluate(async () => { curChar = "martien"; curPreset = "m1-default"; await render(); return (document.querySelector(".hero .muted") || {}).textContent || ""; });
    check(r.startsWith("Default"), "d4: a name the author typed (« Default ») stays as written in French « " + r.slice(0, 30) + " »");
    await p.context().close();
  }

  check(errors.length === 0, "no page error " + errors.join(" | "));
  await browser.close(); server.close(); console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
