#!/usr/bin/env node
/* Builder — lot of 13 December (page mark r59), items c, d and e of the review of packet 6b.
   c (D23's leftover): the window « Construire le .cof ? » says how many presets the built file holds — the number the file really gets
     (a preset just added and identical to « Défaut » counts: it is written). The window's age reminders are not touched: their text is
     compared, word for word, with the text the page wrote before this item.
   d: the header badge « 📦 non construit » stayed French for the first second in every language (the static text, until the 1 s refresh),
     and the German said « nicht erstellt » after J5 made « Construire » Bauen: translated from the start, German « nicht gebaut ».
   e: « Adulte, sans âge précis » was explained only by a `title` (invisible on a touch screen, unreachable by keyboard): a « ? » button
     beside the box opens the same words under it (the page's pattern of the Checks' « ? »: aria-expanded / aria-controls), by tap,
     click, Enter or Space; the box itself, its title and its rules are unchanged.
   Usage: node tests/builder/r59_items_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
/* the reminders as the page wrote them at 2a50639 (before item c), for a character « Iris Vale » with « Défaut » and « Preset 2 » */
const REMIND = {
  fr: ["« Iris Vale », preset « Défaut » : déclaré « Adulte » par défaut. En construisant, vous confirmez cette déclaration.", "« Iris Vale », preset « Preset 2 » : déclaré « Adulte » par défaut. En construisant, vous confirmez cette déclaration."],
};
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (lang, o) => { const ctx = await browser.newContext(Object.assign({ viewport: { width: 1400, height: 950 }, locale: "fr-FR" }, o || {})); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) { }
      window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () { }; }, lang);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto(BASE + "/builder/?nowelcome"); return p; };
  const builtPresets = async p => { await p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 90000 });
    const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    const f = path.join(require("os").tmpdir(), "r59-" + process.pid + ".cof"); fs.writeFileSync(f, Buffer.from(b64, "base64"));
    try { return Object.keys(JSON.parse(execFileSync("python3", ["-c", "import sys,zipfile;sys.stdout.write(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())", f], { encoding: "utf8" })).presets || {}).length; } finally { fs.unlinkSync(f); } };
  const win = p => p.evaluate(async () => { window.__dl.length = 0; go("build"); document.getElementById("btnBuild").click(); for (let i = 0; i < 40 && !document.querySelector("#dlg.on [data-wcontains] span")?.textContent; i++) await new Promise(r => setTimeout(r, 100));
    const d = document.querySelector("#dlg.on"); return { contains: d.querySelector("[data-wcontains] span").textContent, remind: [...d.querySelectorAll("[data-agerecall]")].map(x => x.textContent), go: !!d.querySelector(".dbtns .primary") }; });

  /* c */
  for (const [lang, want] of [["fr", /(^|\s)2 presets dans le fichier\.$/], ["en", /(^|\s)2 presets in the file\.$/]]) {
    const p = await open(lang); await p.waitForTimeout(400);
    await p.evaluate(() => { setMode("advanced"); go("identity"); const I = S.identities[S.defaultIdentity] || S.identities[newIdentity()]; I.name = "Iris Vale"; renderIdentities(); go("presets"); });
    await p.click("#btnAddPreset"); await p.waitForTimeout(200);
    const w = await win(p);
    if (lang === "fr") check(JSON.stringify(w.remind) === JSON.stringify(REMIND.fr), `c: the age reminders are word for word what they were (${JSON.stringify(w.remind)})`);
    await p.click("#dlg.on .dbtns .primary"); const n = await builtPresets(p);
    check(want.test(w.contains) && n === 2, `c (${lang}): the window says the number of presets the built file holds — 2, the file has ${n} (${JSON.stringify(w.contains)})`);
    await p.context().close(); }
  { const p = await open("fr"); await p.waitForTimeout(400);
    await p.evaluate(() => { setMode("advanced"); go("identity"); const I = S.identities[S.defaultIdentity] || S.identities[newIdentity()]; I.name = "Iris Vale"; renderIdentities(); });
    const w = await win(p); await p.click("#dlg.on .dbtns .primary"); const n = await builtPresets(p);
    check(/(^|\s)1 preset dans le fichier\.$/.test(w.contains) && n === 1, `c: one preset, in the singular (${JSON.stringify(w.contains)}; the file has ${n})`); await p.context().close(); }

  /* d */
  for (const [lang, txt, title] of [["fr", "📦 non construit", /^Aucun \.cof construit/], ["en", "📦 not built", /^No \.cof built yet/], ["de", "📦 nicht gebaut", /^Noch keine \.cof gebaut: ihre Größe erscheint hier nach dem Bauen\.$/], ["es", "📦 sin construir", /^Todavía no se ha construido/], ["zh", "📦 未构建", /^尚未构建/], ["ja", "📦 未作成", /^\.cof はまだ作成されていません/]]) {
    const p = await open(lang); await p.waitForFunction(() => typeof S === "object" && document.getElementById("hdrSize")); await p.waitForTimeout(150);
    const a = await p.evaluate(() => { const e = document.getElementById("hdrSize"); return [e.textContent, e.title]; });
    await p.evaluate(() => { document.getElementById("langSel").value = "en"; document.getElementById("langSel").dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(150);
    const b = await p.evaluate(() => document.getElementById("hdrSize").textContent);
    check(a[0] === txt && title.test(a[1]) && b === "📦 not built", `d (${lang}): the badge is in the page's language from the start, and follows a language change (${JSON.stringify([a, b])})`);
    await p.context().close(); }

  /* e */
  for (const [lang, touch] of [["fr", false], ["de", true]]) {
    const p = await open(lang, touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : null); await p.waitForTimeout(400);
    const vid = await p.evaluate(() => { setMode("advanced"); const vid = addVariant("appearance", { kind: "face", label: "Visage" }); curCat = "appearance"; go("elements"); S._fold = S._fold || {}; S._fold["v:appearance:" + vid] = false; renderTabs(); renderPanel(); return vid; });
    await p.waitForTimeout(250);
    const sel = `#elPanel .variant[data-vid="${vid}"]`;
    const st = () => p.evaluate(sel => { const c = document.querySelector(sel); const lab = c.querySelector(".agelessbox"), q = c.querySelector("[data-agelessq]"), h = q && document.getElementById(q.getAttribute("aria-controls"));
      return { title: lab && lab.title, q: !!q, name: q && (q.getAttribute("aria-label") || q.textContent), exp: q && q.getAttribute("aria-expanded"), shown: !!(h && !h.hidden && h.getBoundingClientRect().height > 0), text: h && h.textContent, box: c.querySelector("[data-ageless] input, input[data-ageless]") ? c.querySelector("input[data-ageless]").checked : null, age: S.elements.appearance.variants[c.dataset.vid].age ?? null }; }, sel);
    const s0 = await st(); if (!s0.q) { check(false, `e (${lang}): a « ? » beside the box (${JSON.stringify(s0)})`); await p.context().close(); continue; }
    if (touch) await p.tap(`${sel} [data-agelessq]`); else await p.click(`${sel} [data-agelessq]`);
    await p.waitForTimeout(150); const s1 = await st();
    check(s0.q && s0.exp === "false" && !s0.shown && s1.exp === "true" && s1.shown && s1.text === s0.title && s0.title.length > 80 && s1.box === s0.box && s1.age === s0.age,
      `e (${lang}${touch ? ", touch" : ""}): « ? » beside « ${s0.name} » opens the box's explanation, the same words as its title, without touching the box (${JSON.stringify({ s0: { ...s0, title: (s0.title || "").slice(0, 40) }, s1: { exp: s1.exp, shown: s1.shown, box: s1.box } })})`);
    if (!touch) { await p.focus(`${sel} [data-agelessq]`); await p.keyboard.press("Enter"); await p.waitForTimeout(100); const s2 = await st(); await p.keyboard.press(" "); await p.waitForTimeout(100); const s3 = await st();
      check(s2.exp === "false" && !s2.shown && s3.exp === "true" && s3.shown && s3.box === s0.box, `e: by keyboard, Enter closes and Space opens it again (${JSON.stringify([s2.exp, s3.exp])})`); }
    await p.context().close(); }
  check(errors.length === 0, `no page error (${JSON.stringify(errors.slice(0, 3))})`);
  await browser.close(); server.close();
  console.log(ok ? "r59_items_test: all passed" : "r59_items_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
