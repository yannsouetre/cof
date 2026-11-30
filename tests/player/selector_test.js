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
   - six languages: the new words translated; 400 px: no horizontal scroll, the list inside the screen;
   r40-barre3 (independent second look): a file with no `identities` block gets the root character's line with all its presets (B1); the
   arrows move between the rows and never change a preset, no key on a closed preset list changes it (B2); the closed pill says « — mineur »
   and « — sans âge » (S1); a second character ticked: the current one joins with the preset the pill showed, and keeps it back alone (S2);
   the licence marks of a group scene (M1); the only box unticked stays ticked (M2); a preset chosen closes the list (M3); aria-haspopup
   (M5); a 60-character name on two lines, the preset list whole (M7).
   r40-barre4 (independent third look): the pill's « — mineur » / « — sans âge » whole at 400, 800, 1100 and 1400 px in the six languages (S1);
   Alt+↓ on a preset list opens it (S2); a long name keeps the larger share of its row, broken between words, the list under it (S4).
   r41 (leftovers of the selector review): in a group scene, a member's line carries its preset's age word as the pill does (« — mineur »,
   « — sans âge »); the open list's preset options say « — sans âge » for a preset with no age, as they say « — mineur ».
   Usage: node tests/player/selector_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true, n = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; n++; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const SAMPLES = path.join(ROOT, "viewer", "samples"), CLARA = path.join(SAMPLES, "clara-mercier.cof"), DUO = path.join(SAMPLES, "clara-martien.cof");
const HEAD = { fr: "Dans ce fichier", en: "In this file", de: "In dieser Datei", es: "En este archivo", ja: "このファイル内", zh: "此文件中" };
const HEADM = { fr: "Dans ce fichier · qui parle", en: "In this file · who speaks", de: "In dieser Datei · wer spricht", es: "En este archivo · quién habla", ja: "このファイル内 · 話すキャラクター", zh: "此文件中 · 谁说话" };
/* test files: copies packed in a temporary folder (never in the repository), the manifest patched by a line of Python (`m`) */
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "cof-player-selector-"));
const MK = `
import json, os, sys, zipfile
src, dst, code = sys.argv[1], sys.argv[2], sys.argv[3]
if os.path.isdir(src):
    files = {}
    for d, _, fs in sorted(os.walk(src)):
        for f in sorted(fs):
            rel = os.path.relpath(os.path.join(d, f), src).replace(os.sep, "/")
            files[rel] = open(os.path.join(d, f), "rb").read()
else:
    z = zipfile.ZipFile(src); files = {n: z.read(n) for n in z.namelist()}
m = json.loads(files["manifest.json"]); exec(code, {"m": m}); files["manifest.json"] = json.dumps(m, ensure_ascii=False).encode("utf-8")
files.pop("mimetype", None)
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as o:
    o.writestr(zipfile.ZipInfo("mimetype"), "application/vnd.cof.character+zip", compress_type=zipfile.ZIP_STORED)
    for n, b in files.items(): o.writestr(n, b)
`;
const packed = (src, name, code) => { const out = path.join(WORK, name + ".cof"); const r = spawnSync("python3", ["-c", MK, src, out, code || "pass"], { encoding: "utf-8" }); if (r.status !== 0) throw new Error(name + ": " + r.stdout + r.stderr); return out; };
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
    const guard = async (name, f) => { try { await f(); } catch (e) { check(false, name + ": the check could not run — " + String(e.message || e).split("\n")[0]); } };   // r40-barre3: one block's failure never hides the next
  const openList = async p => { await p.evaluate(() => { if (document.getElementById("itemList").hidden) document.getElementById("itemPill").click(); }); await p.waitForTimeout(150); };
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

  // ---- r40-barre3, B1: a file with no `identities` block (spec/examples 01 to 08): the root character's line, all its presets
  await guard("B1", async () => {
  { const MOD = packed(path.join(ROOT, "spec", "examples", "07-clara-modulaire"), "modulaire"), B = await open(MOD);
    const { ctx, p } = await open(MOD);
    const noIds = await p.evaluate(() => !window.__player.P.cof.manifest.identities);
    await p.click("#itemPill"); await p.waitForTimeout(200); let L = await list(p);
    const sel = await p.$$eval("#selPreset option", o => o.map(x => x.value));
    check(noIds && L.head === "Dans ce fichier" && L.rows.length === 1 && L.rows[0].name === "Clara Mercier" && L.rows[0].cur && L.rows[0].tick && L.rows[0].box === null && JSON.stringify(L.rows[0].sel) === JSON.stringify(sel) && sel.length === 2 && L.rows[0].selV === "default" && !L.hint,
      "B1: a file without identities — one line for its character, its presets on the line (the former list's " + sel.length + "), no box to tick, no group hint " + JSON.stringify(L.rows));
    check(/34 ans/.test(L.line || "") && /personnage fictif/.test(L.line), `B1: the character's line in the list: « ${L.line} »`);
    // the only other preset of this example is its 14-year-old one: through the selector, the same age gate as through the former list
    await p.selectOption("#itemList .it.cur select", "young"); await p.waitForFunction(() => window.__player.P.pid === "young" && window.__player.P.gate); await p.waitForTimeout(500);
    await B.p.selectOption("#selPreset", "young"); await B.p.waitForFunction(() => window.__player.P.pid === "young" && window.__player.P.gate); await B.p.waitForTimeout(500);
    { const a = await state(p), b = await state(B.p), d = same(a, b); check(!d.length && JSON.parse(a.gate).minor === true, "B1: a preset chosen on that line gives the same state as the former list (minor gate included)" + (d.length ? " — differ: " + d.join(", ") : "")); }
    const pill = await p.evaluate(() => [document.getElementById("pillSub").textContent, document.getElementById("itemList").hidden, document.activeElement && document.activeElement.id]);
    check(pill[0] === "Clara à 14 ans (texte seul) — mineur", `S1: the closed pill says the preset is a minor's, as the list's options do: « ${pill[0]} »`);
    check(pill[1] === true && pill[2] === "itemPill", "M3: a preset chosen in the list closes it, the focus back on the pill " + JSON.stringify(pill.slice(1)));
    await B.ctx.close(); await ctx.close(); }
  });

  // ---- S1: a preset with no age at all — « sans âge » in the pill (treated as a minor's: never left to the ⚠ alone)
  await guard("S1", async () => {
  { const NA = packed(path.join(ROOT, "spec", "examples", "01-clara-text-only"), "sans-age", "def strip(x):\n    if isinstance(x, dict):\n        for k in ('age', 'age_override', 'birth_date', 'birthdate'): x.pop(k, None)\n        for v in x.values(): strip(v)\n    elif isinstance(x, list):\n        for v in x: strip(v)\nstrip(m)");
    const { ctx, p } = await open(NA);
    const r = await p.evaluate(() => ({ unk: window.__player.P.gate.ageUnknown, pill: document.getElementById("pillSub").textContent, tip: document.getElementById("itemPill").title }));
    check(r.unk === true && r.pill === "Défaut — sans âge" && r.tip.includes("Défaut — sans âge"), `S1: a preset with no age — the pill reads « ${r.pill} » ` + JSON.stringify(r));
    await ctx.close();
    const E = await open(NA, { lang: "en" }); const pe = await E.p.evaluate(() => document.getElementById("pillSub").textContent);
    check(pe === "Default — no age", `S1, en: « ${pe} »`); await E.ctx.close(); }
  { const { ctx, p } = await open(CLARA, { lang: "en" });
    await p.click("#itemPill"); await p.selectOption("#itemList .it.cur select", "en-12"); await p.waitForFunction(() => window.__player.P.pid === "en-12" && window.__player.P.gate); await p.waitForTimeout(400);
    const r = await p.evaluate(() => document.getElementById("pillSub").textContent);
    check(r === "Clara at 12 (EN) — minor", `S1, en: the minor preset in the closed pill « ${r} »`);
    await p.selectOption("#selPreset", "en-65"); await p.waitForFunction(() => window.__player.P.pid === "en-65"); await p.waitForTimeout(400);
    const a = await p.evaluate(() => [document.getElementById("pillSub").textContent, document.getElementById("itemPill").getAttribute("aria-haspopup")]);
    check(a[0] === "Clara at 65 (EN)", `S1: an adult preset carries no word: « ${a[0]} »`);
    check(a[1] === "true", "M5: the pill has aria-haspopup");
    await ctx.close(); }
  });

  // ---- B2: the arrows move between the rows and never change a preset; no key on a closed preset list changes it
  await guard("B2", async () => {
  { const { ctx, p } = await open(CLARA);
    await p.fill("#inp", "Bonjour Clara"); await p.click("#btnSend"); await p.waitForFunction(() => !window.__player.P.busy && window.__player.P.msgs.some(m => m.role === "assistant" && !m.greeting), null, { timeout: 30000 }); await p.waitForTimeout(400);
    const before = await p.evaluate(() => [window.__player.P.pid, window.__player.P.msgs.length]);
    await p.focus("#itemPill"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    const seen = [];
    for (let i = 0; i < 5; i++) { await p.keyboard.press("ArrowDown"); await p.waitForTimeout(250); seen.push(await p.evaluate(() => [document.activeElement.tagName, window.__player.P.pid, window.__player.P.msgs.length])); }
    for (let i = 0; i < 3; i++) { await p.keyboard.press("ArrowUp"); await p.waitForTimeout(250); seen.push(await p.evaluate(() => [document.activeElement.tagName, window.__player.P.pid, window.__player.P.msgs.length])); }
    check(seen.every(x => x[1] === before[0] && x[2] === before[1]) && seen.some(x => x[0] === "SELECT") && seen.some(x => x[0] === "BUTTON"),
      "B2: ↓ / ↑ through the list pass the preset list and come back, the preset and the conversation unchanged " + JSON.stringify(seen.map(x => x[0])));
    const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "c", "e", "F"], changed = [];
    for (const k of keys) {
      await p.evaluate(() => { if (document.getElementById("itemList").hidden) document.getElementById("itemPill").click(); });
      await p.focus("#itemList .it.cur select"); await p.keyboard.press(k); await p.waitForTimeout(250);
      const r = await p.evaluate(() => [(document.querySelector("#itemList .it.cur select") || {}).value, window.__player.P.pid, window.__player.P.msgs.length]);
      if (r[0] !== before[0] || r[1] !== before[0] || r[2] !== before[1]) changed.push(k + "→" + r.join("/"));
    }
    check(!changed.length, "B2: no key on the closed preset list changes it (arrows, Home, End, Page keys, a letter) " + (changed.length ? "— changed: " + changed.join(", ") : ""));
    // a deliberate choice still changes it (the popup's option chosen)
    await p.evaluate(() => { if (document.getElementById("itemList").hidden) document.getElementById("itemPill").click(); });
    await p.selectOption("#itemList .it.cur select", "en-65"); await p.waitForFunction(() => window.__player.P.pid === "en-65"); check(true, "B2: an option chosen in the opened list still changes the preset");
    await ctx.close(); }
  { const { ctx, p } = await open(DUO);
    await p.focus("#itemPill"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
    const seen = new Set([await p.evaluate(() => { const e = document.activeElement, r = e.closest("[data-id]"); return (r ? r.dataset.id : "") + ":" + e.tagName + (e.type ? "/" + e.type : ""); })]);
    for (let i = 0; i < 6; i++) { await p.keyboard.press("ArrowDown"); await p.waitForTimeout(150); seen.add(await p.evaluate(() => { const e = document.activeElement, r = e.closest("[data-id]"); return (r ? r.dataset.id : "") + ":" + e.tagName + (e.type ? "/" + e.type : ""); })); }
    const pid = await p.evaluate(() => window.__player.P.pid);
    const want = ["clara-mercier:BUTTON/button", "clara-mercier:SELECT/select-one", "clara-mercier:INPUT/checkbox", "martien:BUTTON/button", "martien:INPUT/checkbox"];
    check(want.every(x => seen.has(x)) && pid === "default", "B2: in a two-character file the arrows reach every line and every box " + JSON.stringify([...seen]));
    await ctx.close(); }
  });

  // ---- S2: a second character ticked — the current one joins with the preset the pill showed; back alone, it keeps it. M2.
  await guard("S2", async () => {
  { const D3 = packed(DUO, "duo-older", "import copy\nq = copy.deepcopy(m['presets']['default']); q['label'] = 'Clara older (EN)'; q['age_override'] = {'value': 50, 'unit': 'years', 'basis': 'canonical'}; m['presets']['en-old'] = q");
    const { ctx, p } = await open(D3);
    await p.click("#itemPill"); await p.selectOption("#itemList .it.cur select", "en-old"); await p.waitForFunction(() => window.__player.P.pid === "en-old"); await p.waitForTimeout(500);
    await openList(p);
    await p.check('#itemList .it[data-id="martien"] input[type=checkbox]'); await p.waitForSelector("#dlgGroup.on", { timeout: 8000 });
    const dlg = await p.evaluate(() => [...document.querySelectorAll("#grpList .grow")].map(r => r.dataset.iid + "=" + r.querySelector("select").value + (r.querySelector("input").checked ? "✓" : "")));
    check(dlg.join(",") === "clara-mercier=en-old✓,martien=m1-default✓", "S2: the group dialog proposes the current character with the preset the pill showed " + JSON.stringify(dlg));
    await p.click("#btnGrpStart"); await p.waitForFunction(() => window.__player.P.group); await p.waitForTimeout(600);
    const g = await p.evaluate(() => window.__player.P.group.members);
    check(g.includes("en-old"), "S2: « Commencer » plays it in that preset " + JSON.stringify(g));
    await openList(p);
    await p.uncheck('#itemList .it[data-id="martien"] input[type=checkbox]'); await p.waitForFunction(() => !window.__player.P.group); await p.waitForTimeout(600);
    const back = await p.evaluate(() => [window.__player.P.pid, document.getElementById("pillSub").textContent]);
    check(back[0] === "en-old" && back[1] === "Clara older (EN)", "S2: back to one character, it keeps the preset it had in the group " + JSON.stringify(back));
    // M2: the only box unticked — nothing happens, and the closed list keeps it ticked
    await openList(p);
    await p.click('#itemList .it[data-id="clara-mercier"] input[type=checkbox]'); await p.waitForTimeout(300);
    const m2 = await p.evaluate(() => [document.getElementById("itemList").hidden, document.querySelector('#itemList .it[data-id="clara-mercier"] input').checked, window.__player.P.pid]);
    check(m2[0] === true && m2[1] === true && m2[2] === "en-old", "M2: the only ticked character unticked — the list closes with its box still ticked, nothing changed " + JSON.stringify(m2));
    await ctx.close(); }
  });

  // ---- M1: a licensed file in a group scene — each member's mark on its line, the marks under the closed bar
  await guard("M1", async () => {
  { const LIC = packed(DUO, "duo-licence", "m.setdefault('tags', {})['ip'] = {'original': False, 'franchise': 'Saga Imaginaire', 'based_on': None}; m['rights']['permissions']['avatarPermission'] = 'everyone'");
    const { ctx, p } = await open(LIC);
    const one = await p.evaluate(() => [document.getElementById("charMark").textContent, document.getElementById("charMark").hidden]);
    check(one[0] === "personnage sous licence : Saga Imaginaire" && !one[1], "M1: one character — the licence mark under the bar, as before " + JSON.stringify(one));
    await p.click("#itemPill"); await p.waitForTimeout(150);
    await p.check('#itemList .it[data-id="martien"] input[type=checkbox]'); await p.waitForSelector("#dlgGroup.on", { timeout: 8000 });
    await p.click("#btnGrpStart"); await p.waitForFunction(() => window.__player.P.group); await p.waitForTimeout(600);
    const cm = await p.evaluate(() => { const e = document.getElementById("charMark"); return [e.textContent, e.hidden, e.getClientRects().length > 0]; });
    check(cm[0] === "personnage sous licence : Saga Imaginaire" && !cm[1] && cm[2], "M1: a group scene — the members' licence mark stays under the closed bar " + JSON.stringify(cm));
    await p.click("#itemPill"); await p.waitForTimeout(150);
    const rows = await p.evaluate(() => [...document.querySelectorAll("#itemList .it")].map(r => r.querySelector(".t small").textContent));
    check(rows.length === 2 && rows.every(x => x.includes("personnage sous licence : Saga Imaginaire")), "M1: in the open list, each licensed member's mark on its line " + JSON.stringify(rows));
    await ctx.close(); }
  });

  // ---- r41 (selector review, leftovers): the age word on a group member's line, and « — sans âge » in the list's options
  await guard("r41", async () => {
  { const STRIP = "def strip(x):\n    if isinstance(x, dict):\n        for k in ('age', 'age_override', 'birth_date', 'birthdate', 'apparent_age'): x.pop(k, None)\n        for v in x.values(): strip(v)\n    elif isinstance(x, list):\n        for v in x: strip(v)\n";
    // Clara: an adult preset (29) and a 12-year-old one; Martien: no age anywhere in the file
    const AG = packed(DUO, "duo-ages", "import copy\n" + STRIP + "q = copy.deepcopy(m['presets']['default'])\nstrip(m)\nm['presets']['default']['age_override'] = {'value': 29, 'unit': 'years', 'basis': 'canonical'}\nm['presets']['fr']['age_override'] = {'value': 29, 'unit': 'years', 'basis': 'canonical'}\nstrip(q); q['label'] = 'Clara at 12 (EN)'; q['age_override'] = {'value': 12, 'unit': 'years', 'basis': 'canonical'}; m['presets']['young12'] = q");
    for (const [lang, MIN, NOA] of [["fr", "mineur", "sans âge"], ["en", "minor", "no age"], ["es", "menor", "sin edad"]]) {
      const { ctx, p } = await open(AG, { lang });
      await p.click("#itemPill"); await p.waitForTimeout(200);
      const opts = await p.evaluate(() => [...document.querySelectorAll("#itemList .it.cur select option")].map(o => o.value + "=" + o.textContent));
      check(opts.includes("young12=Clara at 12 (EN) — " + MIN) && opts.includes("default=Clara — young adult (EN)"), `r41, ${lang}: the list's options — « — ${MIN} » on the minor's preset, no word on the adult's ` + JSON.stringify(opts));
      await p.selectOption("#itemList .it.cur select", "young12"); await p.waitForFunction(() => window.__player.P.pid === "young12"); await p.waitForTimeout(400);
      const pill = await p.evaluate(() => document.getElementById("pillSub").textContent);
      await openList(p);
      await p.check('#itemList .it[data-id="martien"] input[type=checkbox]'); await p.waitForSelector("#dlgGroup.on", { timeout: 8000 });
      await p.click("#btnGrpStart"); await p.waitForFunction(() => window.__player.P.group); await p.waitForTimeout(600);
      await openList(p);
      const rows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#itemList .it")].map(r => [r.dataset.id, r.querySelector(".t small").textContent])));
      check(pill === "Clara at 12 (EN) — " + MIN && rows["clara-mercier"].includes("Clara at 12 (EN) — " + MIN) && rows["clara-mercier"].endsWith(pill.slice(pill.indexOf(" — "))),
        `r41, ${lang}: in a group scene, the minor member's line carries the pill's « — ${MIN} » ` + JSON.stringify([pill, rows["clara-mercier"]]));
      check(rows["martien"].endsWith(" — " + NOA), `r41, ${lang}: in a group scene, the line of a member with no age says « — ${NOA} » ` + JSON.stringify(rows["martien"]));
      await p.uncheck('#itemList .it[data-id="clara-mercier"] input[type=checkbox]'); await p.waitForFunction(() => !window.__player.P.group); await p.waitForTimeout(600);
      await openList(p);
      const m = await p.evaluate(() => [window.__player.P.iid, [...document.querySelectorAll("#itemList .it.cur select option")].map(o => o.textContent), document.getElementById("pillSub").textContent]);
      check(m[0] === "martien" && m[1].length === 1 && m[1][0].endsWith(" — " + NOA) && m[2] === m[1][0], `r41, ${lang}: the list's option of a preset with no age says « — ${NOA} », as the pill does ` + JSON.stringify(m));
      await ctx.close();
    }
    // a file without identities and without any age (B1's line): its option says « — sans âge » too
    const NA = packed(path.join(ROOT, "spec", "examples", "01-clara-text-only"), "sans-age-r41", STRIP + "strip(m)");
    const { ctx, p } = await open(NA); await p.click("#itemPill"); await p.waitForTimeout(200);
    const o = await p.evaluate(() => [...document.querySelectorAll("#itemList .it select option")].map(x => x.textContent));
    check(o.length >= 1 && o.every(x => x.endsWith(" — sans âge")), "r41: a file without identities nor ages — every option of its line says « — sans âge » " + JSON.stringify(o));
    await ctx.close(); }
  });

  // ---- M7: a 60-character name — two lines at most with « … », the whole name in its title, the preset list whole
  await guard("M7", async () => {
  { const LONG = packed(CLARA, "long-name", "n = 'Clara Mercier de la Haute-Vallée des Saules et des Grands Prés'[:60]\nfor i in m.get('identities', {}).values(): i['name'] = n\nm['name'] = n");
    const sw = async (f, width) => { const { ctx, p } = await open(f, { width: width || 1400 }); await p.click("#itemPill"); await p.waitForTimeout(200);
      const r = await p.evaluate(() => { const row = document.querySelector("#itemList .it.cur"), nm = row.querySelector(".t > span"), s = row.querySelector("select"), lh = parseFloat(getComputedStyle(nm).lineHeight) || 20;
        const R = row.getBoundingClientRect(), S = s.getBoundingClientRect();
        /* r40-barre4 (third look, S4): the name's share of the row, and where its first line ends (between two words, not inside one) */
        const tx = nm.firstChild, rg = document.createRange(), top = i => { rg.setStart(tx, i); rg.setEnd(tx, i + 1); return rg.getBoundingClientRect().top; }, t0 = top(0);
        let br = -1; for (let i = 1; i < tx.data.length; i++) if (top(i) > t0 + lh / 2) { br = i; break; }
        const pad = parseFloat(getComputedStyle(row).paddingLeft) + parseFloat(getComputedStyle(row).paddingRight);
        return { lines: Math.round(nm.getBoundingClientRect().height / lh), title: nm.title, clamp: nm.scrollHeight > nm.clientHeight, selW: Math.round(S.width), inside: S.right <= R.right + 0.5 && S.left >= R.left,
          share: Math.round(nm.getBoundingClientRect().width / (row.clientWidth - pad) * 100) / 100, firstLine: br < 0 ? tx.data : tx.data.slice(0, br), wordBreak: br < 0 || /[\s\-]$/.test(tx.data.slice(0, br)) }; });
      await ctx.close(); return r; };
    /* r40-barre4 (S4): the 60-character name now holds whole on its two lines; a 120-character one shows the « … » */
    const VLONG = packed(CLARA, "very-long-name", "n = ('Clara Mercier de la Haute-Vallée des Saules et des Grands Prés ' * 2)[:120]\nfor i in m.get('identities', {}).values(): i['name'] = n\nm['name'] = n");
    const a = await sw(LONG), b = await sw(CLARA), v = await sw(VLONG);
    check(v.lines <= 2 && v.clamp && v.title.length === 120 && v.inside, `M7: a 120-character name — ${v.lines} line(s) with « … », the whole name in its title ` + JSON.stringify(v));
    check(a.lines <= 2 && a.title.length === 60 && a.inside && a.selW === b.selW, `M7: a 60-character name — ${a.lines} line(s) at most, the whole name in its title, the preset list as wide as with a short name (${a.selW} / ${b.selW} px) ` + JSON.stringify(a));
    for (const w of [1400, 400]) { const c = w === 1400 ? a : await sw(LONG, w);
      check(c.share > 0.5 && c.wordBreak && c.lines <= 2 && c.inside, `S4 (r40-barre4), ${w} px: the long name keeps the larger share of its row (${Math.round(c.share * 100)} %), its first line ends between two words (« ${c.firstLine} »), the preset list inside the row ` + JSON.stringify(c)); }
  }
  });

  // ---- S1 (r40-barre4, third look): the pill's age word is never cut — at 400, 800, 1100 and 1400 px, in the six languages, with a 60-character
  // name and a long preset name: the preset's name takes the « … », « — mineur » / « — sans âge » stays whole inside the pill
  await guard("S1 barre4", async () => {
    const MINOR = { fr: "mineur", en: "minor", de: "minderjährig", es: "menor", ja: "未成年", zh: "未成年" }, NOAGE = { fr: "sans âge", en: "no age", de: "ohne Alter", es: "sin edad", ja: "年齢なし", zh: "无年龄" };
    const AW = packed(DUO, "duo-age-words", "import copy\nn = 'Maximilienne-Éléonore de la Tour d\\'Auvergne-Saint-Aubin Ville'\nm['identities']['clara-mercier']['name'] = n\n"
      + "q = copy.deepcopy(m['presets']['default']); q['label'] = 'Clara at 12 (EN)'; q['age_override'] = {'value': 12, 'unit': 'years', 'basis': 'canonical'}; m['presets']['c12'] = q");
    /* a file with no age anywhere (example 01, every age taken out), the same long name and a long preset name */
    const NA = packed(path.join(ROOT, "spec", "examples", "01-clara-text-only"), "no-age-words", "def strip(x):\n    if isinstance(x, dict):\n        for k in ('age', 'age_override', 'birth_date', 'birthdate'): x.pop(k, None)\n        for v in x.values(): strip(v)\n    elif isinstance(x, list):\n        for v in x: strip(v)\nstrip(m)\n"
      + "m['name'] = 'Maximilienne-Éléonore de la Tour d\\'Auvergne-Saint-Aubin Ville'\nfor q in m['presets'].values(): q['label'] = 'Clara autre (EN)'");
    const seen = (p, word) => p.evaluate(word => { const s = document.getElementById("pillSub"), pill = document.getElementById("itemPill"), txt = s.textContent, i = txt.lastIndexOf(word);
      if (i < 0) return { txt, found: false };
      const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), r = document.createRange(); let pos = 0, st = false, n;
      while ((n = w.nextNode())) { const L = n.data.length; if (!st && i < pos + L) { r.setStart(n, i - pos); st = true; } if (st && i + word.length <= pos + L) { r.setEnd(n, i + word.length - pos); break; } pos += L; }
      const a = r.getBoundingClientRect(), b = s.getBoundingClientRect(), q = pill.getBoundingClientRect();
      return { txt, found: true, whole: a.width > 0 && a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.right <= q.right - 2, word: Math.round(a.right), sub: Math.round(b.right), pill: Math.round(q.right),
        hs: document.documentElement.scrollWidth > document.documentElement.clientWidth }; }, word);
    const bad = []; let n0 = 0;
    for (const l of ["fr", "en", "de", "es", "ja", "zh"]) for (const [f, pid, word] of [[AW, "c12", "— " + MINOR[l]], [NA, null, "— " + NOAGE[l]]]) {
      const { ctx, p } = await open(f, { lang: l });
      {
        if (pid) { await p.click("#itemPill"); await p.selectOption("#itemList .it.cur select", pid); await p.waitForFunction(v => window.__player.P.pid === v && window.__player.P.gate, pid); await p.waitForTimeout(400); }
        for (const w of [400, 800, 1100, 1400]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(350); const r = await seen(p, word); n0++;
          if (!r.found || !r.whole || r.hs) bad.push(`${l} ${w} px « ${r.txt} » ` + JSON.stringify(r)); }
      }
      await ctx.close();
    }
    check(!bad.length && n0 === 48, `S1 (r40-barre4): the pill's « — mineur » / « — sans âge » whole in the six languages at 400, 800, 1100 and 1400 px (${n0} states)` + (bad.length ? " — cut: " + bad.slice(0, 6).join(" | ") : ""));
  });

  // ---- S2 (r40-barre4, third look): Alt+↓ on the preset list opens it (as the CHANGELOG says) — the focus stays on it, nothing changes until an
  // option is chosen in the popup; ↓ / ↑ / Home / End keep moving between the rows (B2 above)
  await guard("S2 barre4", async () => {
    const { ctx, p } = await open(CLARA);
    await p.focus("#itemPill"); await p.keyboard.press("Enter"); await p.waitForTimeout(150); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(150);
    const at = () => p.evaluate(() => [document.activeElement.tagName, window.__player.P.pid, (document.querySelector("#itemList .it.cur select") || {}).value || null]);
    const a = await at(); await p.keyboard.press("Alt+ArrowDown"); await p.waitForTimeout(300); const b = await at();
    await p.keyboard.press("ArrowDown"); await p.waitForTimeout(150); await p.keyboard.press("Enter"); await p.waitForTimeout(900); const c = await at();
    check(a[0] === "SELECT" && b[0] === "SELECT" && b[1] === a[1] && b[2] === a[1] && c[1] !== a[1] && c[0] === "BUTTON",
      "S2 (r40-barre4): Alt+↓ on the preset list opens its popup — the focus stays on it, the preset unchanged; ↓ then Enter in the popup chooses the next preset " + JSON.stringify([a, b, c]));
    await ctx.close();
  });

  // ---- M4: a real provider chosen — the bar keeps the model mark only when the model is refused or never tested
  await guard("M4", async () => {
    const { ctx, p } = await open(CLARA);
    const ms = () => p.evaluate(() => { const m = document.getElementById("modelState"); return [m.getClientRects().length > 0, m.textContent]; });
    const relang = () => p.evaluate(() => { const s = document.getElementById("selLang"); s.dispatchEvent(new Event("change")); });
    await p.evaluate(() => COFAI.settings.save({ provider: "gemini", model: "gemini-test-model", key: "AIzaTEST-not-a-real-key-0002" })); await relang(); await p.waitForTimeout(150);
    const a = await ms();
    check(a[0] && /non testé/.test(a[1]), "M4: a model never tested — its mark stays in the bar: « " + a[1] + " »");
    await p.evaluate(() => COFAI.settings._mark("gemini", true)); await relang(); await p.waitForTimeout(150);
    const b = await ms();
    check(!b[0], "M4: a model whose test worked — no mark in the bar (the mock-up's normal state) " + JSON.stringify(b));
    await p.evaluate(() => COFAI.settings._mark("gemini", false)); await relang(); await p.waitForTimeout(150);
    const c = await ms();
    check(c[0], "M4: the test lost again — the warning back in the bar: « " + c[1] + " »");
    await ctx.close();
  });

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
  await browser.close(); server.close(); fs.rmSync(WORK, { recursive: true, force: true }); console.log(ok ? `ALL OK (${n} checks)` : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
