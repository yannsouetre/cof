#!/usr/bin/env node
/* Builder — K5 (1.2.4): labels tied to their fields. Ten of the builder's 141 labels had a `for`: a screen reader read a field by its
   placeholder (« ex. 34 », « Clara ») or by nothing at all. Every visible field of the views below now has a name — its label, the legend
   of its block, or « Libellé » for the label field of a card —, and a click on a label puts the cursor in its field.
   The Rights step is left as it is (worked on elsewhere at the same time). No id is ever given to a field (keys such as the age fields' are
   built from it): a field without an id is named through `aria-labelledby`.
   Review of packet 5: a field among several of a block (a memory's « Ressenti alors » and « Ressenti aujourd'hui ») is read after the block's
   legend, so the two blocks' « plaisir » differ.
   Usage: node tests/builder/label_link_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const VIEWS = ["welcome", "easy", "advanced:identity", "advanced:elements", "advanced:memories", "advanced:psyche", "advanced:presets", "advanced:checks", "advanced:build"];
const show = v => { if (v === "welcome") return; welcomeClose(); const [m, st] = v.split(":"); setMode(m); if (!st) return;
  if (st === "elements") { addVariant("appearance", { kind: "face", label: "V" }); curCat = "appearance"; }
  if (st === "memories") { go("memories"); memNew("moment"); const k = Object.keys(S.memories).pop(); memReveal(k); renderMemories(); }
  go(st); if (st === "elements") renderPanel(); };
const unnamed = () => [...document.querySelectorAll("input:not([type=hidden]):not([type=file]),select,textarea")].filter(e => e.offsetParent && !e.closest("#step-rights")
  && !(e.labels && e.labels.length) && !e.getAttribute("aria-label") && !e.getAttribute("aria-labelledby") && !e.title).map(e => `${e.id || e.tagName.toLowerCase()} « ${e.placeholder || ""} »`);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await ctx.route(/^https?:\/\//, r => r.abort());
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } catch (e) { } });
  const page = async v => { const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto("file://" + path.join(ROOT, "builder", "index.html")); await p.waitForTimeout(300); await p.evaluate(show, v); await p.waitForTimeout(250); return p; };

  for (const v of VIEWS) { const p = await page(v); const u = await p.evaluate(unnamed);
    check(!u.length, `${v}: every visible field has a name${u.length ? " — " + u.length + " without: " + u.slice(0, 5).join(" | ") : ""}`);
    check(!p.errs.length, `${v}: no page error${p.errs.length ? " — " + p.errs[0] : ""}`); await p.close(); }

  /* the names a screen reader gives (accessible name, not the placeholder) */
  const named = async (v, role, name) => { const p = await page(v); const n = await p.getByRole(role, { name, exact: true }).count(); await p.close(); return n; };
  check(await named("easy", "textbox", "Nom du personnage *") === 1, "simple mode: the name field is read « Nom du personnage * »");
  check(await named("advanced:build", "combobox", "Classe de taille visée") === 1, "build step: « Classe de taille visée » names its list");
  check(await named("advanced:memories", "slider", "Importance") >= 1, "a memory: the salience slider is read « Importance » (its block's legend)");
  check(await named("advanced:elements", "textbox", "Libellé") >= 1, "an element card: its label field is read « Libellé »");
  { const p = await page("advanced:elements"); const age = await p.evaluate(() => { const i = document.querySelector("#panel input[placeholder='ex. 34'], input[placeholder='ex. 34']"); if (!i) return null;
      const by = (i.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean).map(id => (document.getElementById(id) || {}).textContent || "");
      return [...[...(i.labels || [])].map(l => l.textContent), ...by].map(x => x.trim()).join("|") + (i.id && /^cof-/.test(i.id) ? " (id given!)" : ""); });
    check(age && /Âge représenté/.test(age), `an element card: the age field is read by its label, not « ex. 34 » (${age})`); await p.close(); }

  /* review of packet 5: « Ressenti alors » and « Ressenti aujourd'hui » have the same three labels; each field is read after its block's legend */
  for (const [role, w] of [["slider", "plaisir"], ["slider", "éveil"], ["textbox", "catégorie (everyday)"]]) {
    const a = await named("advanced:memories", role, "Ressenti alors " + w), b = await named("advanced:memories", role, "Ressenti aujourd'hui " + w), bare = await named("advanced:memories", role, w);
    check(a === 1 && b === 1 && bare === 0, `a memory: « ${w} » is read « Ressenti alors ${w} » and « Ressenti aujourd'hui ${w} », never twice the same (${a}, ${b}, ${bare})`); }

  /* a click on a label puts the cursor in its field */
  { const p = await page("advanced:build"); await p.click("text=Classe de taille visée"); const f = await p.evaluate(() => document.activeElement && document.activeElement.id);
    check(f === "b_class", `a click on « Classe de taille visée » focuses its list (${f})`); await p.close(); }

  /* the Rights step is left as it was */
  { const p = await page("advanced:identity"); await p.evaluate(() => go("rights")); await p.waitForTimeout(200);
    const r = await p.evaluate(() => [...document.querySelectorAll("#step-rights label[for]")].map(l => l.htmlFor).filter(x => /^cof-f-/.test(x)).length + [...document.querySelectorAll("#step-rights [id^=cof-]")].length);
    check(r === 0, `the Rights step gets no generated link (${r})`); await p.close(); }

  await browser.close();
  console.log(ok ? "label_link_test: all passed" : "label_link_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
