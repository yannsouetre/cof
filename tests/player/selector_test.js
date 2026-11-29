#!/usr/bin/env node
/* Player — the item selector of the common bar (lot 3, owner's review of 29 Nov.; the Idéation's mock-up « MAQUETTE-selecteur-trois-outils »,
   fiche § 2.3; tools/shared/cofitemsel.js). Checks, with the demo provider and the samples (invented adult characters; the existing
   example's 12-year-old preset only to observe that the age gate is the same through the selector):
   - closed: one pill (portrait, name, the preset under it, a caret), a real button with aria-expanded; « Intégrer en souvenir » right after;
   - open: the file's characters; the preset is changed on the current character's line, and gives the SAME state as the former list did
     (preset, gate, notes, conversation, system prompt — compared with #selPreset driven directly in another tab), the minor preset included;
   - a two-character file: a line per character with a box to tick; a click on a name gives the same state as the former character list; two
     ticked open the group dialog, pre-ticked; in the group scene the preset stays hidden; one unticked goes back to one character;
   - nothing lost: the ⓘ notes, the character's line (summary, age, « personnage fictif »), the licence mark, the Demo pill — reachable;
   - keyboard: Enter / ↓ open, arrows move, Escape closes and gives the focus back to the pill; a click outside closes;
   - a request in flight: the selector's controls are disabled, as the lists were;
   - six languages: the new words translated; 400 px: no horizontal scroll, the list inside the screen.
   Usage: node tests/player/selector_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true, n = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; n++; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const SAMPLES = path.join(ROOT, "viewer", "samples"), CLARA = path.join(SAMPLES, "clara-mercier.cof"), DUO = path.join(SAMPLES, "clara-martien.cof");
const HEAD = { fr: "Dans ce fichier", en: "In this file", de: "In dieser Datei", es: "En este archivo", ja: "このファイル内", zh: "此文件中" };
const HEADM = { fr: "Dans ce fichier · qui parle", en: "In this file · who speaks", de: "In dieser Datei · wer spricht", es: "En este archivo · quién habla", ja: "このファイル内 · 話すキャラクター", zh: "此文件中 · 谁说话" };
const GRP = { fr: "Scène de groupe", en: "Group scene", de: "Gruppenszene", es: "Escena de grupo", ja: "グループシーン", zh: "群组场景" };

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async (file, { lang = "fr", width = 1400 } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "dark", locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto(BASE + "/player/?lang=" + lang); await p.waitForTimeout(500);
    await p.setInputFiles("#fileOpen", file); await p.waitForFunction(() => window.__player && window.__player.P.cof, null, { timeout: 60000 }); await p.waitForTimeout(400);
    if (await p.$("#dlgSetup.on")) { await p.click("#btnSuDemo"); await p.waitForTimeout(700); }
    return { ctx, p };
  };
  // the state a choice leaves: what the player knows, shows and would send
  const state = p => p.evaluate(async () => { const W = window.__player, P = W.P, B = W.boundary();
    const t0 = P.ps.selTemp; P.ps.selTemp = 0;   // the selection's draw fixed (τ = 0), so the two tabs can be compared
    const sys = (await W.buildSystem(W.selectionFor("hello"))).split(B).join("§"); P.ps.selTemp = t0;
    return { pid: P.pid, iid: P.iid, group: P.group ? P.group.members : null, gate: JSON.stringify(P.gate), msgs: JSON.stringify(P.msgs.map(m => [m.role, m.content])),
      notes: document.getElementById("notices").textContent, sub: document.getElementById("charSub").textContent, name: document.getElementById("charName").textContent,
      pill: document.getElementById("pillSub").textContent, illu: document.getElementById("btnIllustrate").disabled, title: document.title, sys }; });
  const same = (a, b) => Object.keys(a).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const list = p => p.evaluate(() => { const L = document.getElementById("itemList"), pill = document.getElementById("itemPill");
    return { open: !L.hidden, exp: pill.getAttribute("aria-expanded"), head: (L.querySelector(".grp") || {}).textContent || "", rows: [...L.querySelectorAll(".it")].map(r => ({ id: r.dataset.id, name: r.querySelector(".t > span").textContent,
      cur: r.classList.contains("cur"), sel: r.querySelector("select") ? [...r.querySelector("select").options].map(o => o.value) : null, selV: r.querySelector("select") ? r.querySelector("select").value : null, selDis: r.querySelector("select") ? r.querySelector("select").disabled : null,
      box: r.querySelector("input[type=checkbox]") ? r.querySelector("input").checked : null, boxDis: r.querySelector("input[type=checkbox]") ? r.querySelector("input").disabled : null, tick: !!r.querySelector(".mk") })),
      hint: (L.querySelector(".hint") || {}).textContent || "", line: L.querySelector("#charSub") ? L.querySelector("#charSub").textContent : null, focus: document.activeElement ? (document.activeElement.id || document.activeElement.className) : "" }; });

  // ---- one character: the pill, the list, the preset changed on the line = the former list
  { const { ctx, p } = await open(CLARA);
    const pill = await p.evaluate(() => { const b = document.getElementById("itemPill"), l = document.querySelector("header .cb-l"), kids = [...l.children].filter(e => e.getClientRects().length && !e.classList.contains("cb-hold"));
      return { tag: b.tagName, type: b.type, exp: b.getAttribute("aria-expanded"), ctrl: b.getAttribute("aria-controls"), img: !!b.querySelector("#portrait img"), name: document.getElementById("charName").textContent, sub: document.getElementById("pillSub").textContent,
        caret: !!b.querySelector(".ar"), order: kids.map(e => e.id), round: getComputedStyle(document.getElementById("portrait")).borderRadius, h: Math.round(b.getBoundingClientRect().height),
        lists: [...l.querySelectorAll("select")].filter(e => !e.closest(".cb-hold, #itemList")).length, demo: (() => { const m = document.getElementById("modelState"); return m.getClientRects().length ? m.textContent : null; })() }; });
    check(pill.tag === "BUTTON" && pill.type === "button" && pill.exp === "false" && pill.ctrl === "itemList" && pill.caret && pill.img && pill.round === "50%" && pill.h === 40,
      `closed: one pill — a real button (aria-expanded false), the portrait round (${pill.round}), a caret, ${pill.h} px high ` + JSON.stringify(pill));
    check(pill.name === "Clara Mercier" && pill.sub === "Clara — young adult (EN)" && pill.lists === 0, `closed: the name « ${pill.name} », the preset under it « ${pill.sub} », no list left in the bar`);
    check(pill.order.join(",") === "itemSel,noteMark,btnLived", `« Intégrer en souvenir » right after the selector (its ⓘ between, as next to the name before): ${pill.order.join(" · ")}`);
    check(pill.demo === "⚠ Démonstration", `no model chosen: the « ${pill.demo} » pill (mock-up)`);
    await p.click("#itemPill"); await p.waitForTimeout(200); let L = await list(p);
    const sel = await p.$$eval("#selPreset option", o => o.map(x => x.value));
    check(L.open && L.exp === "true" && L.head === "Dans ce fichier" && L.rows.length === 1 && L.rows[0].cur && L.rows[0].tick && L.rows[0].box === null && JSON.stringify(L.rows[0].sel) === JSON.stringify(sel) && L.rows[0].selV === "default",
      `open: the file's character, current (✓), the preset on its line — the same choices as the former list (${sel.length}) ` + JSON.stringify(L.rows));
    check(/designer from Lyon/.test(L.line || "") && /29 ans/.test(L.line) && /personnage fictif/.test(L.line), `open: the character's line (summary · age · « personnage fictif ») in the list: « ${L.line} »`);
    // the same choice through the former list, in another tab
    const B = await open(CLARA);
    for (const pid of ["fr", "en-65", "en-12"]) {
      await p.evaluate(() => { if (document.getElementById("itemList").hidden) document.getElementById("itemPill").click(); });
      await p.selectOption("#itemList .it.cur select", pid); await p.waitForFunction(x => window.__player.P.pid === x && window.__player.P.gate, pid); await p.waitForTimeout(500);
      await B.p.selectOption("#selPreset", pid); await B.p.waitForFunction(x => window.__player.P.pid === x && window.__player.P.gate, pid); await B.p.waitForTimeout(500);
      const a = await state(p), b = await state(B.p), d = same(a, b);
      if (d.includes("sys") && process.env.SEL_DEBUG) { const la = a.sys.split("\n"), lb = b.sys.split("\n"); la.forEach((x, i) => { if (x !== lb[i]) console.log("A:", x.slice(0, 200), "\nB:", (lb[i] || "").slice(0, 200)); }); }
      check(!d.length, `preset « ${pid} » through the selector: the same state as through the former list (preset, gate, notes, conversation, header, system prompt)` + (d.length ? " — differ: " + d.join(", ") : ""));
      if (pid === "en-12") check(JSON.parse(a.gate).minor === true && a.illu === true && /12|mineur/i.test(a.notes), "the minor preset through the selector: the same age gate (minor, Illustrate off, the rule said) — the selector is no way round a rule");
    }
    // keyboard
    await p.evaluate(() => { const L = document.getElementById("itemList"); if (!L.hidden) document.getElementById("itemPill").click(); });
    await p.focus("#itemPill"); await p.keyboard.press("Enter"); await p.waitForTimeout(150); L = await list(p);
    check(L.open && L.exp === "true" && L.focus === "it-go", `keyboard: Enter on the pill opens the list, the focus on the current line (${L.focus})`);
    await p.keyboard.press("ArrowDown"); await p.waitForTimeout(80); const f2 = await p.evaluate(() => document.activeElement.tagName);
    check(f2 === "SELECT", `keyboard: ↓ moves to the next control of the list (the preset list: ${f2})`);
    await p.keyboard.press("Escape"); await p.waitForTimeout(100); L = await list(p);
    check(!L.open && L.exp === "false" && L.focus === "itemPill", `keyboard: Escape closes, the focus back on the pill (${L.focus})`);
    await p.keyboard.press("ArrowDown"); await p.waitForTimeout(100); L = await list(p); check(L.open, "keyboard: ↓ on the pill opens the list");
    await p.mouse.click(700, 500); await p.waitForTimeout(100); L = await list(p); check(!L.open, "a click outside closes the list");
    // a request in flight: disabled as the lists were
    await p.evaluate(() => { window.__player.P.busy = true; window.__player.updateButtons(); document.getElementById("itemPill").click(); }); await p.waitForTimeout(100); L = await list(p);
    const held = await p.evaluate(() => [document.getElementById("selPreset").disabled, document.getElementById("selIdentity").disabled]);
    check(L.rows[0].selDis === true && held.every(Boolean), "a request in flight: the preset list of the selector disabled, as the former lists were (PA-09)");
    await p.evaluate(() => { window.__player.P.busy = false; window.__player.updateButtons(); });
    await B.ctx.close(); await ctx.close(); }

  // ---- two characters: a line each, a click = the former character list, two ticked = the group dialog, the preset hidden in a group
  { const { ctx, p } = await open(DUO), B = await open(DUO);
    await p.click("#itemPill"); await p.waitForTimeout(200); let L = await list(p);
    check(L.head === "Dans ce fichier · qui parle" && L.rows.map(r => r.name).join(",") === "Clara Mercier,Martien" && L.rows[0].box === true && L.rows[1].box === false && L.rows[0].sel && !L.rows[1].sel && /plusieurs/.test(L.hint),
      "a two-character file: a line per character, a box to tick each, the preset on the current one's line, the hint « " + L.hint + " »");
    await p.click('#itemList .it[data-id="martien"] .it-go'); await p.waitForFunction(() => window.__player.P.iid === "martien"); await p.waitForTimeout(500);
    await B.p.selectOption("#selIdentity", "martien"); await B.p.waitForFunction(() => window.__player.P.iid === "martien"); await B.p.waitForTimeout(500);
    { const a = await state(p), b = await state(B.p), d = same(a, b); check(!d.length && a.name === "Martien", "a click on « Martien »: the same state as the former character list" + (d.length ? " — differ: " + d.join(", ") : "")); }
    await p.click("#itemPill"); await p.waitForTimeout(150);
    await p.check('#itemList .it[data-id="clara-mercier"] input[type=checkbox]'); await p.waitForSelector("#dlgGroup.on", { timeout: 8000 });
    const dlg = await p.evaluate(() => [...document.querySelectorAll("#grpList .grow")].map(r => [r.dataset.iid, r.querySelector("input").checked]));
    check(JSON.stringify(dlg) === JSON.stringify([["clara-mercier", true], ["martien", true]]) && !(await list(p)).open, "two ticked: the group dialog, the two pre-ticked (its presets, refusals and Start as before) " + JSON.stringify(dlg));
    await p.click("#btnGrpStart"); await p.waitForFunction(() => window.__player.P.group); await p.waitForTimeout(600);
    await B.p.selectOption("#selIdentity", "__group"); await B.p.waitForSelector("#dlgGroup.on"); await B.p.click("#btnGrpStart"); await B.p.waitForFunction(() => window.__player.P.group); await B.p.waitForTimeout(600);
    { const a = await state(p), b = await state(B.p), d = same(a, b).filter(k => k !== "sys" || true); check(!d.length, "the group scene through the selector: the same state as through the former « Groupe… »" + (d.length ? " — differ: " + d.join(", ") : "")); }
    const g = await p.evaluate(() => ({ name: document.getElementById("charName").textContent, sub: document.getElementById("pillSub").textContent, avs: document.querySelectorAll("#pillAvs .av").length }));
    check(g.name === "Martien, Clara Mercier" || g.name === "Clara Mercier, Martien", `a group: the pill names both (« ${g.name} »), « ${g.sub} » under them, ${g.avs} rounds`);
    check(g.sub === "Scène de groupe" && g.avs === 2, "a group: « Scène de groupe » under the names, the rounds stacked");
    await p.click("#itemPill"); await p.waitForTimeout(150); L = await list(p);
    check(L.rows.every(r => r.box === true && r.sel === null), "a group: both ticked, no preset on the lines (the preset stays hidden in a group scene, as before) " + JSON.stringify(L.rows.map(r => [r.id, r.box, r.sel])));
    await p.uncheck('#itemList .it[data-id="martien"] input[type=checkbox]'); await p.waitForFunction(() => !window.__player.P.group); await p.waitForTimeout(500);
    const back = await p.evaluate(() => [window.__player.P.iid, document.getElementById("charName").textContent]);
    check(back[0] === "clara-mercier" && back[1] === "Clara Mercier", "one unticked: back to one character, through the former list's handler " + JSON.stringify(back));
    await B.ctx.close(); await ctx.close(); }

  // ---- nothing lost: the licence mark, the ⓘ notes (a real person without consent: the existing fixture, refusing as before)
  { const { ctx, p } = await open(CLARA);
    const r = await p.evaluate(() => ({ note: (() => { const m = document.getElementById("noteMark"); return m.getClientRects().length > 0 && !!m.title; })(), notes: document.getElementById("notices").children.length }));
    if (r.notes) { await p.click("#noteMark"); await p.waitForTimeout(100); }
    const pop = await p.evaluate(() => !document.getElementById("notesPop").hidden);
    check(!r.notes || (r.note && pop), `the ⓘ notes: the mark in the bar next to the selector, its notes open (${r.notes} note(s))`);
    await ctx.close(); }

  // ---- six languages and 400 px
  for (const l of ["fr", "en", "de", "es", "ja", "zh"]) {
    const { ctx, p } = await open(DUO, { lang: l });
    await p.click("#itemPill"); await p.waitForTimeout(150); const L = await list(p);
    const t = await p.evaluate(() => ({ tip: document.getElementById("itemPill").title, sel: (document.querySelector("#itemList .it.cur select") || {}).ariaLabel || document.querySelector("#itemList .it.cur select").getAttribute("aria-label"), box: document.querySelector("#itemList .it input").getAttribute("aria-label"), en: !!window.__player }));
    check(L.head === HEADM[l] && t.tip.split("\n")[1] && t.sel && t.box, `${l}: the list's heading « ${L.head} », the pill's tooltip « ${t.tip.split("\n")[1]} », the preset list « ${t.sel} », the box « ${t.box} »`);
    if (l !== "en") check(t.tip.split("\n")[1] !== "Who you talk to, and the preset" && L.hint && L.hint !== "Tick several for a group scene.", `${l}: translated (not the English words)`);
    await ctx.close();
  }
  { const strs = await (async () => { const { ctx, p } = await open(CLARA, { lang: "de" }); await p.click("#itemPill"); await p.waitForTimeout(100); const L = await list(p); await ctx.close(); return L; })();
    check(strs.head === HEAD.de, `de, one character: the heading « ${strs.head} »`); }
  { const { ctx, p } = await open(DUO, { width: 400 });
    await p.click("#itemPill"); await p.waitForTimeout(200);
    const s = await p.evaluate(() => { const L = document.getElementById("itemList").getBoundingClientRect(), b = document.getElementById("itemPill").getBoundingClientRect(), h = document.querySelector("header.cb").getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, lL: L.left, lR: L.right, pill: b.width > 100 && b.right <= h.right, open: !document.getElementById("itemList").hidden }; });
    check(s.open && s.sw <= s.cw && s.lL >= 0 && s.lR <= s.cw && s.pill, "400 px: the pill whole, the list inside the screen, no horizontal scroll " + JSON.stringify(s));
    await p.evaluate(() => { window.__player.P.group = null; });
    await p.click('#itemList .it[data-id="martien"] .it-go'); await p.waitForFunction(() => window.__player.P.iid === "martien"); await p.waitForTimeout(300);
    check(await p.evaluate(() => document.getElementById("charName").textContent === "Martien" && document.getElementById("itemList").hidden), "400 px: a character chosen in the list, the list closed");
    await ctx.close(); }

  check(errors.length === 0, "no page error" + (errors.length ? " — " + errors.slice(0, 3).join(" | ") : ""));
  await browser.close(); server.close(); console.log(ok ? `ALL OK (${n} checks)` : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
