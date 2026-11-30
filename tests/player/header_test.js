#!/usr/bin/env node
/* Player — the header on one row at 1400 px in the six languages (lot 1, integration), in the common bar of the three tools since lot 3
   (A1, owner 28 Nov.): three zones — on the left the item selector (owner's review of 29 Nov.: a pill with the portrait, the name and the
   preset; its ⓘ; « Intégrer en souvenir »), « COF Player » at the true centre of the bar, on the right the « Démonstration » pill (none once
   a model is chosen), « Ouvrir un .cof » and the icons Accueil ·
   Clair/sombre · Langue · Paramétrage in that order, the emoji alone (their name in the tooltip and as the accessible name). At 1400 px, with
   Clara Mercier and the Demo provider, and with a long provider line (OpenRouter and a long model name, capped at 180 px, its full text in
   its tooltip; r40-barre4: a model never tested reads « ⚠ non testé », whole at 1400 and 1100 px, « ⚠ » alone at 800 px, the provider and
   model in its tooltip and accessible name): one row, at most 56 px high, no horizontal scroll, the text buttons keep their word, the icons their names. At 390 px
   (phone) icons only, the words kept as accessible names, no horizontal scroll. The licence / origin mark is never cut: the summary shrinks first; on a phone the mark has its own line under the
   name (merge of the rights audit into lot 1, 2.d). Usage: node tests/player/header_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const HOME = { fr: "Accueil : fermer le personnage et sa conversation", en: "Home: close the character and its conversation", de: "Start: die Figur und ihr Gespräch schließen", es: "Inicio: cerrar el personaje y su conversación", ja: "ホーム：キャラクターとその会話を閉じる", zh: "首页：关闭角色及其对话" };
const LN = { fr: "Français", en: "English", de: "Deutsch", es: "Español", ja: "日本語", zh: "中文" };
const NEVER = { fr: "non testé", en: "not tested", de: "nicht getestet", es: "sin probar", ja: "未テスト", zh: "未测试" };
/* r40-barre4: the model mark as seen — its visible text (innerText), whole or cut, its tooltip and its accessible name (aria-label, else its text) */
const mark = p => p.evaluate(() => { const m = document.getElementById("modelState"); return { shown: m.getClientRects().length > 0, text: m.innerText.trim(), whole: m.scrollWidth <= m.clientWidth + 1, title: m.title, name: m.getAttribute("aria-label") || m.textContent }; });
const SETTINGS = { fr: "Paramétrage", en: "Settings", de: "Einstellungen", es: "Ajustes", ja: "設定", zh: "设置" };

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (l, width, height) => {
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: "dark", locale: "en-US" }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto(BASE + "player/?lang=" + l); await p.waitForTimeout(400);
    await p.click("#landExample"); await p.waitForSelector("#dlgSetup.on", { timeout: 15000 }); await p.click("#btnSuDemo"); await p.waitForTimeout(1000);
    return { ctx, p };
  };
  const layout = p => p.evaluate(() => {
    const h = document.querySelector("header.bar-top");
    const vis = e => !e.hidden && e.offsetParent !== null && getComputedStyle(e).display !== "none";
    const items = [...h.querySelectorAll(".cb-l > *:not(.cb-hold), .cb-c, .cb-r > .btn, .cb-r > .cof-open, .cb-r > .mstate, .cb-icons > *")].filter(vis);
    const r = items.map(e => e.getBoundingClientRect());
    const btn = [...h.querySelectorAll(".btn, .cof-open")].filter(vis);
    const icons = [...h.querySelectorAll(".cb-icons > *")].filter(vis).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    return { oneRow: Math.max(...r.map(x => x.top)) < Math.min(...r.map(x => x.bottom)), n: items.length, height: Math.round(h.getBoundingClientRect().height),
      icons: icons.map(e => ({ id: e.id, title: e.title, aria: e.getAttribute("aria-label"), text: e.tagName === "SELECT" ? [...e.options].map(o => o.textContent + "=" + o.title).join(",") : e.textContent.trim() })),
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      words: btn.map(b => { const l = b.querySelector(".lbl"); return l ? { t: l.textContent.trim(), shown: l.getBoundingClientRect().width > 4 } : { t: b.textContent.trim(), shown: true }; }),
      mstate: (() => { const m = document.getElementById("modelState"); return { w: Math.round(m.getBoundingClientRect().width), title: m.title, text: m.textContent, shown: vis(m) }; })() };
  });

  for (const l of ["fr", "en", "de", "es", "ja", "zh"]) {
    const { ctx, p } = await open(l, 1400, 900); const s = await layout(p);
    check(s.oneRow && s.n >= 8 && s.height <= 56 && s.sw <= s.cw, `1400 px, ${l}: the header on one row (${s.n} items), ${s.height} px high (≤ 56), no horizontal scroll`);
    check(s.words.length >= 2 && s.words.every(w => w.t && w.shown), `1400 px, ${l}: the text buttons keep their word (${s.words.map(w => w.t).join(" · ")})`);
    const ic = s.icons;
    check(ic.map(x => x.id).join(",") === "btnHome,btnTheme,selLang,btnSettings" && ic[0].title === HOME[l] && ic[0].aria === HOME[l] && ic[3].title === SETTINGS[l] && ic[3].aria === SETTINGS[l]
      && ic.filter(x => x.id !== "selLang").every(x => x.title && x.title === x.aria) && ic.filter(x => x.id !== "selLang").map(x => x.text).join(" ") === "🏠 ☀️ ⚙" && ic[2].text.split(",").sort().join(",") === "DE=Deutsch,EN=English,ES=Español,FR=Français,JA=日本語,ZH=中文" && !!ic[2].aria && ic[2].title.endsWith("(" + LN[l] + ")"),
      `1400 px, ${l}: the icons Accueil · Clair/sombre · Langue · Paramétrage in that order, the emoji alone (🏠 ☀️ ⚙), each named in its tooltip and accessible name; the language a code (« ${l.toUpperCase()} »), the full name in each option's title ` + JSON.stringify(ic.map(x => [x.id, x.title, x.text.slice(0, 40)])));
    // owner's review of 29 Nov. (the mock-up's states): the « Démonstration » pill without a model; once one is chosen AND its test worked, no
    // pill and no model line in the bar, « Ouvrir un .cof » does not move (the provider is named under the input, as before). r40-barre3 (second
    // look, M4): a model chosen but never tested (or refused) keeps its warning in the bar
    const o1 = await p.evaluate(() => Math.round(document.getElementById("btnOpen").getBoundingClientRect().left));
    check(s.mstate.shown && s.mstate.text === { fr: "⚠ Démonstration", en: "⚠ Demonstration", de: "⚠ Demonstration", es: "⚠ Demostración", ja: "⚠ デモ", zh: "⚠ 演示" }[l], `1400 px, ${l}: no model chosen — the « ${s.mstate.text} » pill`);
    await p.evaluate(() => { COFAI.settings.save({ provider: "openrouter", model: "anthropic/claude-sonnet-4.5-20250929", key: "sk-or-test-0000000000000000" }); renderInputHint(); });
    await p.waitForTimeout(200); const u = await layout(p);
    /* r40-barre4 (third look, S3): the warning is read first — « ⚠ non testé », whole —, the provider and model in its tooltip and accessible name
       (the 1400 px line had « OpenRouter · anthropic/… », the « non testé » never in sight) */
    const um = await mark(p);
    check(u.oneRow && u.mstate.shown && um.text === "⚠ " + NEVER[l] && um.whole && /OpenRouter · anthropic\/claude-sonnet-4\.5-20250929 · /.test(um.title) && um.title.includes(NEVER[l]) && /OpenRouter · anthropic\/claude-sonnet-4\.5-20250929 · /.test(um.name) && um.name.includes(NEVER[l]),
      `1400 px, ${l}: a model chosen, never tested — its warning stays in the bar, read in full (« ${um.text} »), the provider and model in its tooltip and accessible name, one row ` + JSON.stringify(um));
    await p.evaluate(() => { COFAI.settings._mark("openrouter", true); renderInputHint(); });
    await p.waitForTimeout(200); const t = await layout(p), o2 = await p.evaluate(() => ({ left: Math.round(document.getElementById("btnOpen").getBoundingClientRect().left), hint: document.getElementById("inputHint").textContent }));
    check(t.oneRow && !t.mstate.shown && o2.left === o1 && /OpenRouter/.test(o2.hint), `1400 px, ${l}: a model chosen and tested — no pill, no model line in the bar, « Ouvrir un .cof » at the same place (${o1} → ${o2.left} px), the provider named under the input (« ${o2.hint.slice(0, 50)} »)`);
    await ctx.close();
  }
  // r40-barre4 (third look, S3): at 1100 px the short warning whole; under 1100 px the mark alone (« ⚠ »), the same tooltip and accessible name
  for (const l of ["fr", "en", "de", "es", "ja", "zh"]) for (const w of [1100, 800]) {
    const { ctx, p } = await open(l, w, 900);
    await p.evaluate(() => { COFAI.settings.save({ provider: "openrouter", model: "anthropic/claude-sonnet-4.5-20250929", key: "sk-or-test-0000000000000000" }); renderInputHint(); });
    await p.waitForTimeout(250); const um = await mark(p), sc = await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    check(um.shown && um.whole && um.text === (w >= 1100 ? "⚠ " + NEVER[l] : "⚠") && um.title.includes("anthropic/claude-sonnet-4.5-20250929 · " + NEVER[l]) && um.name.includes("anthropic/claude-sonnet-4.5-20250929 · " + NEVER[l]) && sc,
      `${w} px, ${l}: a model never tested — « ${um.text} » in the bar, whole; the sentence in its tooltip and accessible name; no horizontal scroll ` + JSON.stringify(um));
    await ctx.close();
  }
  // owner's review of 29 Nov. (1): the title at the true centre of the bar (± 1 px), never overlapping; with Clara (one character) and the
  // two-character sample. The selector stands for the two lists of before (none shown in the bar)
  const place = p => p.evaluate(() => { const h = document.querySelector("header.cb"), W = document.documentElement.clientWidth, vis = e => !e.hidden && e.offsetParent !== null && getComputedStyle(e).display !== "none";
    const c = h.querySelector(".cb-c").getBoundingClientRect(), lEnd = Math.max(...[...h.querySelectorAll(".cb-l > *")].filter(vis).map(e => e.getBoundingClientRect().right)), rStart = Math.min(...[...h.querySelectorAll(".cb-r > *")].filter(vis).map(e => e.getBoundingClientRect().left));
    const cut = e => !!e && e.offsetParent !== null && e.scrollWidth > e.clientWidth + 1, items = [...h.querySelectorAll(".cb-l > *, .cb-c, .cb-r > *, .cb-icons > *")].filter(vis).map(e => e.getBoundingClientRect());
    const hr = h.getBoundingClientRect();
    return { centre: Math.round(((c.left + c.right) / 2 - (hr.left + hr.right) / 2) * 10) / 10, after: Math.round(c.left - lEnd), before: Math.round(rStart - c.right), sumCut: false, nameCut: cut(document.getElementById("charName")),
      sum: 0, lists: [...h.querySelectorAll(".cb-l > .pre, .cb-l > * > select:not(#selIdentity):not(#selPreset)")].filter(vis).length, h: Math.round(h.getBoundingClientRect().height), oneRow: Math.max(...items.map(x => x.top)) < Math.min(...items.map(x => x.bottom)) }; });
  const rule = x => x.after >= 8 && x.before >= 8 && Math.abs(x.centre) <= 1 && x.oneRow && x.h <= 56 && x.lists === 0;
  for (const l of ["fr", "en", "de", "es", "ja", "zh"]) for (const f of ["clara-mercier.cof", "clara-martien.cof"]) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: "dark", locale: "en-US" }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto(BASE + "player/?lang=" + l); await p.waitForTimeout(400); await p.setInputFiles("#fileOpen", path.join(ROOT, "viewer", "samples", f));
    await p.waitForFunction(() => window.__player && window.__player.P.cof, null, { timeout: 60000 }); await p.waitForTimeout(400); if (await p.$("#dlgSetup.on")) { await p.click("#btnSuDemo"); await p.waitForTimeout(600); }
    const x = await place(p);
    check(rule(x) && !x.nameCut, `1400 px, ${l}, ${f}: one row, ${x.h} px; the title at the centre (${x.centre} px off), ${x.after} px after the selector, ${x.before} px before the right zone; the name whole; no list in the bar ` + JSON.stringify(x));
    await ctx.close(); }
  // the phone keeps its header: icons only, the words as accessible names (visually hidden), no horizontal scroll
  for (const l of ["fr", "de"]) {
    const { ctx, p } = await open(l, 390, 844); const s = await layout(p);
    check(s.sw <= s.cw && s.words.length >= 2 && s.words.every(w => w.t && !w.shown) && s.icons.length === 4 && s.icons.every(x => x.aria), `390 px, ${l}: icons only, every word kept as the accessible name, the four icons named, no horizontal scroll (${s.height} px high)`);
    await ctx.close();
  }
  // merge of the rights audit into lot 1 (2.d): the licence / origin mark is never cut. Owner's review of 29 Nov.: the licence mark stays in
  // sight on a line of its own just under the bar (#charMark), at 1400 and 390 px; the character's whole line (mark · summary · age ·
  // « personnage fictif ») is in the selector's open list, wrapped, nothing cut. A copy of example 10 with a long summary, as a licensed character and as « non original — œuvre non précisée »
  { const { spawnSync } = require("child_process"), os = require("os");
    const W = fs.mkdtempSync(path.join(os.tmpdir(), "cof-hdrmark-"));
    const mk = (name, ip) => { const d = path.join(W, name); fs.cpSync(path.join(ROOT, "spec", "examples", "10-clara-mercier"), d, { recursive: true }); const mp = path.join(d, "manifest.json"); const m = JSON.parse(fs.readFileSync(mp, "utf8"));
      m.tags = m.tags || {}; m.tags.ip = ip; m.rights.permissions.avatarPermission = "everyone";   /* played: the header as in a conversation */ const longS = "Graphiste indépendante qui vit entre deux villes, passionnée de typographie ancienne, de randonnée en montagne et de cuisine du marché, toujours un carnet à la main";
      for (const I of Object.values(m.identities || {})) I.summary = longS; m.summary = longS; fs.writeFileSync(mp, JSON.stringify(m, null, 1));
      const out = path.join(W, name + ".cof"); const r = spawnSync(process.env.PYTHON || "python3", ["-m", "cof_cli.cli", "pack", d, "-o", out, "--force"], { encoding: "utf8", cwd: path.join(ROOT, "cli") }); if (r.status !== 0) throw new Error(r.stderr); return out; };
    const files = { licensed: [mk("lic", { original: false, franchise: "Les Chroniques d'une saga au titre long", based_on: null }), /^personnage sous licence : Les Chroniques d'une saga au titre long$/], unnamed: [mk("unn", { original: false, franchise: null, based_on: null }), /^non original — œuvre non précisée$/] };
    const measure = p => p.evaluate(async () => { const vis = e => !!e && e.offsetParent !== null && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
      const mk = document.getElementById("charMark"), r = mk.getBoundingClientRect(), hb = document.querySelector("header.cb").getBoundingClientRect();
      const out = { mark: mk.textContent, markVis: vis(mk), markWhole: mk.scrollWidth <= mk.clientWidth + 1 && r.right <= document.documentElement.clientWidth, under: r.top >= hb.bottom - 1 && r.top <= hb.bottom + 2 };
      document.getElementById("itemPill").click(); await new Promise(z => setTimeout(z, 150));
      const sub = document.getElementById("charSub"), lm = sub.querySelector(".cs-mark"), sm = sub.querySelector(".cs-sum");
      Object.assign(out, { text: sub.textContent, inList: !!sub.closest("#itemList"), lineVis: vis(sub), lineWhole: sub.scrollWidth <= sub.clientWidth + 1 && sub.scrollHeight <= sub.clientHeight + 1, listMark: lm ? lm.textContent.replace(/^ · /, "") : "", sumVis: vis(sm),
        sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth });
      document.getElementById("itemPill").click(); return out; });
    for (const [k, [f, re]] of Object.entries(files)) for (const [w, h] of [[1400, 900], [390, 844]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark", locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
      const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
      await p.goto(BASE + "player/?lang=fr"); await p.waitForTimeout(400); await p.setInputFiles("#fileOpen", f);
      await p.waitForFunction(() => window.__player && window.__player.P.cof, null, { timeout: 60000 }); await p.waitForTimeout(500);
      if (await p.$("#dlgSetup.on")) { await p.click("#btnSuDemo"); await p.waitForTimeout(700); }
      const s = await measure(p);
      if (process.env.HDR_DEBUG) { console.log(JSON.stringify(s)); await p.screenshot({ path: path.join(process.env.HDR_DEBUG, `hdr-${k}-${w}.png`) }); }
      check(re.test(s.mark) && s.markVis && s.markWhole && s.under && s.sw <= s.cw, `licence mark, ${k}, ${w} px: « ${s.mark} » visible and whole, on its own line just under the bar (wrapped if it must); no horizontal scroll`);
      check(s.inList && s.lineVis && s.lineWhole && re.test(s.listMark) && s.sumVis && s.text.startsWith(s.listMark) && s.text.includes("Graphiste indépendante"), `licence mark, ${k}, ${w} px: the character's line unchanged (mark · summary · age), whole, in the selector's open list`);
      await ctx.close();
    }
    /* addendum to review 6 (a): the origin mark « personnage fictif » is never cut either — a fictional, original character with a long
       summary: at 1400 px the summary shrinks first; at 390 px the line stays hidden as before (or, shown, whole) */
    { const f = mk("fic", { original: true, franchise: null, based_on: null });
      for (const [w, h] of [[1400, 900], [390, 844]]) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark", locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
        const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
        await p.goto(BASE + "player/?lang=fr"); await p.waitForTimeout(400); await p.setInputFiles("#fileOpen", f);
        await p.waitForFunction(() => window.__player && window.__player.P.cof, null, { timeout: 60000 }); await p.waitForTimeout(500);
        if (await p.$("#dlgSetup.on")) { await p.click("#btnSuDemo"); await p.waitForTimeout(700); }
        const s = await p.evaluate(async () => { document.getElementById("itemPill").click(); await new Promise(z => setTimeout(z, 150));
          const sub = document.getElementById("charSub"), o = sub.querySelector(".cs-orig"); const vis = e => !!e && e.offsetParent !== null && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
          const r = o && o.getBoundingClientRect(), lr = document.getElementById("itemList").getBoundingClientRect();
          return { orig: o ? o.textContent : "", vis: vis(o), whole: !!o && r.right <= Math.ceil(lr.right) + 1 && sub.scrollWidth <= sub.clientWidth + 1, mark: !document.getElementById("charMark").hidden, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
        if (process.env.HDR_DEBUG) await p.screenshot({ path: path.join(process.env.HDR_DEBUG, `hdr-fictif-${w}.png`) });
        check(s.orig.replace(/^ · /, "") === "personnage fictif" && s.vis && s.whole && !s.mark && s.sw <= s.cw, `origin mark, ${w} px: « personnage fictif » whole in the selector's open list (no licence line under the bar for an original character) ` + JSON.stringify(s));
        await ctx.close(); } }
    fs.rmSync(W, { recursive: true, force: true }); }
  check(errors.length === 0, "no page error" + (errors.length ? " — " + errors.slice(0, 3).join(" | ") : ""));
  await browser.close(); server.close(); console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
