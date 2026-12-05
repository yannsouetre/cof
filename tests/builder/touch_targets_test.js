#!/usr/bin/env node
/* Builder — K4 (1.2.4): touch targets on a phone. Check boxes and round buttons measured 13 px, sliders 16 px, the memories' filter chips
   23 px, the « Détails techniques » lines 18 px: under a finger's reach (24 px at least, WCAG 2.5.8). On a touch screen they are now 24 px
   or more; with a mouse every size stays as it was.
   The other half of K4, explanations carried by a `title` only on the greyed tiles, was already settled: each greyed tile of the simple mode
   says « mode avancé » in its own text and a tap opens a window that explains it; checked here so that it stays so.
   Usage: node tests/builder/touch_targets_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const path = require("path");
const { chromium, devices } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const VIEWS = ["welcome", "easy", "advanced:identity", "advanced:elements", "advanced:memories", "advanced:presets", "advanced:checks", "advanced:build"];
const small = () => { const out = []; for (const e of document.querySelectorAll('button,a[href],input,select,[role=button],.tri,.tchip,summary')) {
  if (!e.offsetParent || e.closest("#dlg .peek")) continue; const b = e.getBoundingClientRect(); if (!b.width) continue; const m = Math.min(b.width, b.height);
  if (m < 24) out.push(`${e.tagName.toLowerCase()}${e.type ? "[" + e.type + "]" : ""}${e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : ""} ${Math.round(m)} px`); } return out; };
const show = v => { if (v === "welcome") return; welcomeClose(); const [m, st] = v.split(":"); setMode(m); if (!st) return;
  if (st === "elements") { addVariant("appearance", { kind: "face", label: "V" }); curCat = "appearance"; }
  if (st === "memories") { go("memories"); memNew("moment"); memNew("period"); }
  go(st); if (st === "elements") renderPanel(); };

(async () => {
  const browser = await chromium.launch();
  const page = async dev => { const c = await browser.newContext(dev); await c.route(/^https?:\/\//, r => r.abort());
    await c.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } catch (e) { } });
    const p = await c.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto("file://" + path.join(ROOT, "builder", "index.html")); await p.waitForTimeout(300); return p; };

  /* a phone: nothing under 24 px */
  for (const v of VIEWS) { const p = await page(devices["iPhone 13"]); await p.evaluate(show, v); await p.waitForTimeout(200);
    const s = await p.evaluate(small); check(!s.length, `phone, ${v}: no target under 24 px${s.length ? " — " + [...new Set(s)].slice(0, 6).join(", ") : ""}`);
    check(!p.errs.length, `phone, ${v}: no page error${p.errs.length ? " — " + p.errs[0] : ""}`); await p.context().close(); }

  /* a mouse: the sizes of before */
  { const p = await page({ viewport: { width: 1440, height: 900 } }); await p.evaluate(show, "advanced:memories"); await p.waitForTimeout(200);
    const sz = await p.evaluate(() => { const cb = [...document.querySelectorAll("input[type=checkbox]")].find(e => e.offsetParent); return cb ? cb.getBoundingClientRect().width : 0; });
    check(sz > 0 && sz < 20, `mouse: a check box keeps its size (${Math.round(sz)} px)`); await p.context().close(); }

  /* the greyed tiles explain themselves without a title (already so) */
  { const p = await page(devices["iPhone 13"]); await p.evaluate(() => { welcomeClose(); setMode("easy"); }); await p.waitForTimeout(200);
    const tile = await p.evaluate(() => { const e = document.querySelector("#e_icons .easy-icon.off"); return e ? { text: e.textContent, tab: e.tabIndex } : null; });
    check(tile && /mode avancé/i.test(tile.text), "phone: a greyed tile says « mode avancé » in its own text");
    await p.tap("#e_icons .easy-icon.off"); await p.waitForTimeout(300);
    const dlg = await p.evaluate(() => { const d = document.getElementById("dlg"); return d && getComputedStyle(d).display !== "none" ? d.textContent : ""; });
    check(/Mode avancé/.test(dlg), "phone: a tap on a greyed tile opens a window that explains it");
    await p.context().close(); }

  await browser.close();
  console.log(ok ? "touch_targets_test: all passed" : "touch_targets_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
