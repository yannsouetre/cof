#!/usr/bin/env node
/* The top bar common to the builder, the player and the explorer (lot 3, A1 — the owner's rule of 28 Nov.). Opens the three pages at
   1400 × 900 (dark theme), empty and with the example character, and checks:
   - three zones: the tool's title in the middle (same font, size and weight in the three tools) — at the true centre of the bar in the
     three tools (owner's review of 29 Nov.: the centre of the title, icon and words, is the centre of the bar ± 1 px), also with a
     60-character name, at 1400 and 1100 px (the left zone shrinks, the title does not move);
   - « Ouvrir un .cof »: one design in the player and the explorer (owner's review of 29 Nov.) — the two buttons' computed styles (height,
     padding, border, radius, colours, font) are the same, the folder icon and the word in both;
   - the right icons in the order [Guide] · Accueil · Clair/sombre · Langue · Paramétrage, in fixed slots: the same icon at the same
     distance from the right edge in the three tools (the explorer has no Guide and no Paramétrage, the player no Guide);
   - one set of icons: the same emoji in the same slot in the three tools (Guide 📖, Accueil 🏠, ☀️ in dark / 🌙 in light — what a click
     gives —, Paramétrage ⚙; the owner's emoji of 22 Nov. and his mock-ups of 28 Nov.), the emoji alone, no word;
   - icons only, each named in its tooltip and as its accessible name, in the six languages (translated: not the French one);
   - the language a pill with the code (« FR » …), a native <select>, the full name in each option's title;
   - one row, at most 56 px high, no horizontal scroll, in the six languages;
   - the version where the owner put it: the builder's at the foot of « ⚙ Paramétrage », the explorer's in its title's tooltip and the
     start state's « about » line; the explorer's « Accueil » closes the file shown;
   - the three title icons look the same size (owner, 29 Nov.: « le logo du milieu du player me paraît un chouilla plus petit »): the same
     box, and the glyph's painted height (a pixel scan of the icon drawn at ×8) equal within 1 px, its middle at the box's middle ± 1 px;
     the player's favicon keeps its own drawing (viewBox 0 0 24 24).
   Usage: node tests/shared/bar_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true, n = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; n++; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const LANGS = ["fr", "en", "de", "es", "ja", "zh"];
const ORDER = ["guide", "home", "theme", "lang", "set"];
const WANT = { builder: ["guide", "home", "theme", "lang", "set"], player: ["home", "theme", "lang", "set"], explorer: ["home", "theme", "lang"] };
const TITLE = { builder: "COF Builder", player: "COF Player", explorer: "COF Explorer" };
const LANGSEL = { builder: "#langSel", player: "#selLang", explorer: "#selLang" };
const CLARA = path.join(ROOT, "viewer", "samples", "clara-mercier.cof");
// a file whose character has a 60-character name (the two-character sample, its first character renamed; an adult)
const os = require("os"), { spawnSync } = require("child_process"), WORK = fs.mkdtempSync(path.join(os.tmpdir(), "cof-bar-")), LONG = path.join(WORK, "long-name.cof");
{ const py = `
import json, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src); m = json.loads(z.read("manifest.json"))
NAME = "Wilhelmina Konstantinopolous-Abendroth von Hohenzollernstein"
m["name"] = NAME; m["identities"]["clara-mercier"]["name"] = NAME
with zipfile.ZipFile(out, "w") as o:
    for i in z.infolist():
        o.writestr(i, json.dumps(m, ensure_ascii=False, indent=1).encode() if i.filename == "manifest.json" else z.read(i.filename))
`;
  const r = spawnSync(process.env.PYTHON || "python3", ["-I", "-c", py, path.join(ROOT, "viewer", "samples", "clara-martien.cof"), LONG], { encoding: "utf8" }); if (r.status !== 0) throw new Error(r.stderr); }

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (tool, loaded) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: "dark", locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(tool + ": " + e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    const u = { builder: "/builder/?nowelcome&lang=fr", player: "/player/?lang=fr", explorer: "/viewer/?lang=fr" }[tool];
    await p.goto(BASE + u); await p.waitForTimeout(700);
    if (tool === "builder") { await p.evaluate(() => setMode("advanced")); if (loaded) { await p.setInputFiles("#fileOpen", CLARA); await p.waitForFunction(() => S.loadedManifest, null, { timeout: 60000 }); await p.waitForTimeout(500); } }
    if (tool === "player" && loaded) { await p.click("#landExample"); await p.waitForSelector("#dlgSetup.on", { timeout: 15000 }); await p.click("#btnSuDemo"); await p.waitForTimeout(900); }
    if (tool === "explorer" && loaded) { await p.click("#btnClara"); await p.waitForFunction(() => document.getElementById("drop").hidden, null, { timeout: 30000 }); await p.waitForTimeout(500); }
    return { ctx, p };
  };
  const bar = p => p.evaluate(ORDER => {
    const h = document.querySelector("header.cb"), W = document.documentElement.clientWidth, vis = e => !e.hidden && e.offsetParent !== null && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
    const icons = {};
    for (const k of ORDER) { const e = h.querySelector(".cb-" + k); if (!e || !vis(e)) continue; const r = e.getBoundingClientRect();
      icons[k] = { id: e.id, left: r.left, right: Math.round(W - r.right), w: Math.round(r.width), title: e.title, aria: e.getAttribute("aria-label") || "", tag: e.tagName,
        text: e.tagName === "SELECT" ? e.selectedOptions[0]?.textContent : e.textContent.trim(), glyph: (e.querySelector(":scope > .ic[aria-hidden=true]") || {}).textContent || null, ico: e.dataset.ico || "",
        opts: e.tagName === "SELECT" ? [...e.options].map(o => [o.value, o.textContent, o.title]) : null }; }
    const cells = [...h.querySelectorAll(".cb-l > *, .cb-c, .cb-r > *:not(.cb-icons), .cb-icons > *")].filter(vis), rs = cells.map(e => e.getBoundingClientRect());
    const c = h.querySelector(".cb-c"), cr = c.getBoundingClientRect(), t = c.querySelector("h1"), ts = getComputedStyle(t);
    return { icons, order: Object.entries(icons).sort((a, b) => a[1].left - b[1].left).map(x => x[0]), oneRow: Math.max(...rs.map(x => x.top)) < Math.min(...rs.map(x => x.bottom)),
      h: Math.round(h.getBoundingClientRect().height), sw: document.documentElement.scrollWidth, cw: W, centre: Math.round((cr.left + cr.right) / 2 - W / 2),
      centreX: Math.round(((cr.left + cr.right) / 2 - (h.getBoundingClientRect().left + h.getBoundingClientRect().right) / 2) * 10) / 10,
      tL: cr.left, tR: cr.right, lEnd: Math.max(...[...h.querySelectorAll(".cb-l > *")].filter(vis).map(e => e.getBoundingClientRect().right)), rStart: Math.min(...[...h.querySelectorAll(".cb-r > *")].filter(vis).map(e => e.getBoundingClientRect().left)),
      cut: [...h.querySelectorAll("#charSub .cs-sum, #charSub .cs-rest, #charName, #charSub")].some(e => e.offsetParent !== null && e.scrollWidth > e.clientWidth + 1),
      title: t.textContent.trim(), font: [ts.fontFamily.split(",")[0], ts.fontSize, ts.fontWeight].join(" ") };
  }, ORDER);

  // the painted box of the title icon: the SVG drawn at ×8 on a canvas (currentColor → white), rows and columns with alpha > 50 %
  const ICON = async () => { const svg = document.querySelector("header.cb .cb-c svg"), r = svg.getBoundingClientRect(), k = 8;
    let src = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, "#fff").replace(/var\(--[a-z-]+\)/g, "#000")
      .replace(/<svg([^>]*)\swidth="[^"]*"/, "<svg$1").replace(/<svg([^>]*)\sheight="[^"]*"/, "<svg$1").replace("<svg", `<svg width="${r.width * k}" height="${r.height * k}"`);
    if (!/xmlns=/.test(src)) src = src.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = new Image(); await new Promise((y, n) => { img.onload = y; img.onerror = n; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src); });
    const c = document.createElement("canvas"); c.width = r.width * k; c.height = r.height * k; const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let t = 1e9, b = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 127) { t = Math.min(t, y); b = Math.max(b, y); }
    return { box: Math.round(r.width) + "×" + Math.round(r.height), h: (b - t + 1) / k, mid: Math.round(((t + b + 1) / 2 / k - r.height / 2) * 100) / 100,
      fav: ((document.querySelector("link[rel=icon]") || {}).href || "") }; };
  const seen = {};   // tool → state → bar at 1400, fr
  for (const tool of ["builder", "player", "explorer"]) for (const loaded of [false, true]) {
    const { ctx, p } = await open(tool, loaded); const st = loaded ? "with the example" : "empty";
    const b = await bar(p); b.icon = await p.evaluate(ICON); (seen[tool] = seen[tool] || {})[st] = b;
    const want = WANT[tool].filter(k => k !== "home" || loaded || tool === "builder");   // « Accueil » waits for a file in the player and the explorer (its slot stays)
    check(b.order.join(",") === want.join(","), `${tool}, ${st}: the right icons in the common order (${b.order.join(" · ")})`);
    check(b.title === TITLE[tool] && Math.abs(b.centreX) <= 1 && b.tL >= b.lEnd + 8 && b.tR <= b.rStart - 8, `${tool}, ${st}: « ${b.title} » at the centre of the bar (${b.centreX} px off; ${Math.round(b.tL - b.lEnd)} px after the left zone, ${Math.round(b.rStart - b.tR)} px before the right one)`);
    const GLYPH = { guide: "📖", home: "🏠", theme: "☀️", set: "⚙" };   // dark theme: the sun, what a click gives
    check(Object.entries(b.icons).every(([k, x]) => x.tag === "SELECT" || (x.glyph === GLYPH[k] && x.text === GLYPH[k])), `${tool}, ${st}: icons only — the emoji alone (${Object.entries(b.icons).filter(([k]) => k !== "lang").map(([k, x]) => k + " " + x.glyph).join(", ")}), no word`);
    check(b.icons.lang && b.icons.lang.text === "FR" && b.icons.lang.opts.length === 6 && b.icons.lang.opts.every(([v, t, n]) => t === v.toUpperCase() && n && n !== t), `${tool}, ${st}: the language a pill « FR », a native list of six codes, the full name in each option's title ` + JSON.stringify(b.icons.lang && b.icons.lang.opts));
    // six languages: one row, ≤ 56 px, no horizontal scroll, every icon named (tooltip = accessible name), translated
    const names = {};
    for (const l of LANGS) {
      if (l !== "fr") { await p.selectOption(LANGSEL[tool], l); await p.waitForTimeout(250); }
      const x = await bar(p); names[l] = Object.fromEntries(Object.entries(x.icons).map(([k, v]) => [k, v.tag === "SELECT" ? v.aria : v.title]));
      check(x.oneRow && x.h <= 56 && x.sw <= x.cw, `${tool}, ${st}, ${l}: one row, ${x.h} px high (≤ 56), no horizontal scroll`);
      check(Object.values(x.icons).every(v => v.aria && (v.tag === "SELECT" ? !!v.title : v.title === v.aria)) && x.icons.lang.text === l.toUpperCase(), `${tool}, ${st}, ${l}: every icon named on hover and as its accessible name (${Object.values(names[l]).join(" · ")})`);
    }
    check(LANGS.filter(l => l !== "fr").every(l => Object.keys(names.fr).every(k => names[l][k] && names[l][k] !== names.fr[k])), `${tool}, ${st}: the icons' names are translated in the five other languages`);
    if (tool === "builder" && !loaded) {   // the version at the foot of « ⚙ Paramétrage »
      await p.selectOption("#langSel", "fr"); await p.waitForTimeout(200); await p.click("#btnAiSet"); await p.waitForSelector("#dlg.on #aiVer");
      const v = await p.evaluate(() => { const a = document.getElementById("aiVer"), body = a.closest(".dbody") || a.parentElement; return { text: a.textContent, tip: a.title, last: [...body.children].filter(e => e.offsetParent !== null).pop() === a }; });
      check(/^COF Builder · format 1\.2 · outils \d+\.\d+\.\d+(\.\d+)? · builder \d/.test(v.text) && /^Format du fichier : COF 1\.2/.test(v.tip) && v.last, `builder: the version at the foot of « ⚙ Paramétrage » — « ${v.text} »`);
    }
    if (tool === "explorer") {
      const v = await p.evaluate(() => ({ tip: document.getElementById("appTitle").title, about: document.getElementById("about").textContent, h1: document.querySelector("header h1").textContent }));
      check(/explorer \d+\.\d+\.\d+/.test(v.tip) && /explorer \d+\.\d+\.\d+/.test(v.about) && !/\d/.test(v.h1), `explorer, ${st}: the version in the title's tooltip (« ${v.tip} ») and the start state's « about » line, not in the title`);
      if (loaded) { await p.click("#btnHome"); await p.waitForTimeout(300);
        const e = await p.evaluate(() => ({ drop: !document.getElementById("drop").hidden, app: document.getElementById("app").hidden, home: document.getElementById("btnHome").hidden }));
        check(e.drop && e.app && e.home, "explorer: « Accueil » closes the file shown — the empty start state again, the icon hidden (its slot kept) " + JSON.stringify(e)); }
    }
    await ctx.close();
  }
  // the same icon at the same distance from the right edge, and the same emoji, in the three tools
  for (const k of ORDER) {
    const got = []; for (const tool of ["builder", "player", "explorer"]) for (const st of ["empty", "with the example"]) { const x = seen[tool][st].icons[k]; if (x) got.push([tool, st, x.right, x.w, x.glyph]); }
    const rights = [...new Set(got.map(g => g[2]))], ws = [...new Set(got.map(g => g[3]))], glyphs = [...new Set(got.filter(g => g[4]).map(g => g[4]))];
    check(got.length >= 2 || k === "guide", `${k}: present in ${got.length} bars`);
    check(rights.length === 1 && ws.length === 1, `${k}: the same place in every bar — ${rights[0]} px from the right edge, ${ws[0]} px wide (${got.map(g => g[0] + "/" + g[1] + " " + g[2]).join(", ")})`);
    if (k !== "lang") check(glyphs.length === 1, `${k}: the same emoji « ${glyphs.join(" / ")} » in ${[...new Set(got.map(g => g[0]))].join(", ")}`);
  }
  // owner's review of 29 Nov. (1): the title at the true centre of the bar, with a 60-character name, at 1400 and 1100 px, in the three tools
  for (const tool of ["builder", "player", "explorer"]) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: "dark", locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(tool + ": " + e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto(BASE + { builder: "/builder/?nowelcome&lang=fr", player: "/player/?lang=fr", explorer: "/viewer/?lang=fr" }[tool]); await p.waitForTimeout(600);
    if (tool === "builder") { await p.evaluate(() => setMode("advanced")); await p.setInputFiles("#fileOpen", LONG); await p.waitForFunction(() => S.loadedManifest, null, { timeout: 60000 }); await p.waitForTimeout(500); }
    if (tool === "player") { await p.setInputFiles("#fileOpen", LONG); await p.waitForFunction(() => window.__player && window.__player.P.cof, null, { timeout: 60000 }); await p.waitForTimeout(400); if (await p.$("#dlgSetup.on")) { await p.click("#btnSuDemo"); await p.waitForTimeout(600); } }
    if (tool === "explorer") { await p.setInputFiles("#file", LONG); await p.waitForFunction(() => document.getElementById("drop").hidden, null, { timeout: 30000 }); await p.waitForTimeout(500); }
    for (const w of [1400, 1100]) {
      await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(350);
      const b = await bar(p), nm = await p.evaluate(() => (document.querySelector("header.cb .cb-l").textContent || "").includes("Konstantinopolous"));
      check(Math.abs(b.centreX) <= 1 && b.tL >= b.lEnd + 8 && b.tR <= b.rStart - 8 && b.sw <= b.cw && (tool === "explorer" || nm), `${tool}, a 60-character name, ${w} px: « ${b.title} » at the centre of the bar (${b.centreX} px off), the left zone shortened before it (${Math.round(b.tL - b.lEnd)} px between), no horizontal scroll`);
    }
    await ctx.close();
  }
  // owner's review of 29 Nov. (3, 4): « Ouvrir un .cof » — the same button in the player and the explorer
  { const st = {};
    for (const tool of ["player", "explorer"]) { const { ctx, p } = await open(tool, true);
      st[tool] = await p.evaluate(() => { const b = document.getElementById("btnOpen"), c = getComputedStyle(b), r = b.getBoundingClientRect();
        const K = ["height", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderTopStyle", "borderTopColor", "borderLeftColor", "borderTopLeftRadius", "borderBottomRightRadius", "backgroundColor", "color", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "columnGap"];
        return { css: Object.fromEntries(K.map(k => [k, c[k]])), h: Math.round(r.height), icon: (b.querySelector(".ic") || {}).textContent, word: b.textContent.replace("📂", "").trim() }; });
      await ctx.close(); }
    const diff = Object.keys(st.player.css).filter(k => st.player.css[k] !== st.explorer.css[k]);
    check(!diff.length && st.player.h === st.explorer.h, "« Ouvrir un .cof »: the same computed styles in the player and the explorer " + (diff.length ? "— differ: " + diff.map(k => `${k} ${st.player.css[k]} ≠ ${st.explorer.css[k]}`).join("; ") : JSON.stringify(st.player.css)));
    check(st.player.icon === "📂" && st.explorer.icon === "📂" && st.player.word === "Ouvrir un .cof" && st.explorer.word === "Ouvrir un .cof", `« Ouvrir un .cof »: the folder icon and the same word (« ${st.player.word} » / « ${st.explorer.word} »)`);
    check(st.player.css.backgroundColor === "rgb(13, 19, 18)" && st.player.css.borderTopColor === st.player.css.color && st.player.css.color === "rgb(76, 194, 168)", "« Ouvrir un .cof »: outlined — a dark fill, the accent border and text (the mock-up's design, not the filled accent button)");
  }
  // the light theme: the moon (what a click gives), the same in the three tools
  for (const tool of ["builder", "player", "explorer"]) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: "light", locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(tool + ": " + e.message));
    await p.goto(BASE + { builder: "/builder/?nowelcome&lang=fr", player: "/player/?lang=fr", explorer: "/viewer/?lang=fr" }[tool]); await p.waitForTimeout(600);
    const g = await p.evaluate(() => { const b = document.querySelector("header.cb .cb-theme"); return [b.textContent.trim(), b.title, b.getAttribute("aria-label")]; });
    check(g[0] === "🌙" && g[1] === "Passer en sombre" && g[2] === g[1], `${tool}, light theme: « 🌙 » named « Passer en sombre » ` + JSON.stringify(g)); await ctx.close(); }
  // owner, 29 Nov.: the three title icons the same size to the eye — same box, same painted height (± 1 px), centred in the box
  { const ic = []; for (const t of ["builder", "player", "explorer"]) for (const st of ["empty", "with the example"]) ic.push([t, st, seen[t][st].icon]);
    const hs = ic.map(x => x[2].h), boxes = new Set(ic.map(x => x[2].box));
    check(boxes.size === 1 && Math.max(...hs) - Math.min(...hs) <= 1 && ic.every(x => Math.abs(x[2].mid) <= 1), `the three title icons look the same size: box ${[...boxes].join(" / ")}, painted heights ${ic.map(x => x[0] + "/" + x[1] + " " + x[2].h + " px").join(", ")}; off the box's middle ${ic.map(x => x[2].mid).join(", ")} px`);
    check(decodeURIComponent(seen.player.empty.icon.fav).includes("viewBox='0 0 24 24'"), "the player's favicon keeps its own drawing (viewBox 0 0 24 24) — only the bar's icon is cropped"); }
  { const f = ["builder", "player", "explorer"].map(t => seen[t].empty.font); check(new Set(f).size === 1, `the three titles in the same font, size and weight (${f[0]})`); }
  check(errors.length === 0, "no page error" + (errors.length ? " — " + errors.slice(0, 3).join(" | ") : ""));
  fs.rmSync(WORK, { recursive: true, force: true });
  await browser.close(); server.close(); console.log(ok ? `ALL OK (${n} checks)` : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
