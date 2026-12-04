#!/usr/bin/env node
/* Builder — K6 (1.2.4): the advanced mode's drop zones were out of reach of the keyboard (a defect of 1.2.2, N6): images of an element,
   the card of a personality « import », the skills and files, the media of a memory, the image of a psyche node and the Daz archive were plain
   <div>s, skipped by Tab, deaf to Enter. Each is now a button of the page's tab order (role="button", tabindex="0", a visible focus ring)
   and opens its file chooser with Enter or Space, as the simple and guided zones already did (F4). The mouse is unchanged.
   Usage: node tests/builder/drop_keyboard_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/^https?:\/\//, r => r.abort());
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } catch (e) { }
    /* a file input's click is counted, not opened: Chromium shows one chooser at a time, and the test asks which input the key reached */
    window.__fc = []; const oc = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === "file") { window.__fc.push(this.getAttribute("accept") || "*"); return; } return oc.call(this); }; });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
  await p.goto("file://" + path.join(ROOT, "builder", "index.html")); await p.waitForTimeout(300);
  await p.evaluate(() => { if (typeof welcomeClose === "function") welcomeClose(); if (MODE !== "advanced") setMode("advanced"); }); await p.fill("#identityList [data-i=name]", "bip"); await p.waitForTimeout(80);

  /* one zone: in the tab order, a named button, and Enter then Space each open the file chooser */
  const zone = async (name, setup) => {
    await p.evaluate(setup); await p.waitForTimeout(120);
    const mark = () => p.evaluate(() => { const z = [...document.querySelectorAll(".drop")].find(d => d.offsetParent && !d.closest("#welcome,#guide,#dlg")); if (!z) return null;
      document.querySelectorAll("[data-k6]").forEach(x => x.removeAttribute("data-k6")); z.setAttribute("data-k6", "1"); return { tab: z.tabIndex, role: z.getAttribute("role"), text: z.textContent.trim().slice(0, 40) }; });
    const info = await mark();
    if (!info) { check(false, `${name}: a drop zone is shown`); return; }
    check(info.tab === 0 && info.role === "button", `${name}: the zone « ${info.text} » is a button in the tab order (tabindex ${info.tab}, role ${info.role})`);
    for (const key of ["Enter", " "]) {
      await mark(); await p.focus("[data-k6]"); await p.evaluate(() => { window.__fc = []; });
      await p.keyboard.press(key === " " ? "Space" : key); await p.waitForTimeout(60);
      const fc = await p.evaluate(() => { const z = document.querySelector("[data-k6]"), i = z && z.nextElementSibling; return { n: window.__fc.length, own: !!i && i.type === "file" && window.__fc[0] === (i.getAttribute("accept") || "*") }; });
      check(fc.n === 1 && fc.own, `${name}: ${key === " " ? "Space" : "Enter"} opens the zone's own file chooser (${fc.n})`);
    }
    await mark(); const ring = await p.evaluate(() => { const z = document.querySelector("[data-k6]"); z.focus(); return getComputedStyle(z).outlineStyle; });
    check(ring !== "none", `${name}: the focused zone shows a ring (${ring})`);
    await p.evaluate(() => document.querySelector("[data-k6]").removeAttribute("data-k6"));
  };

  await zone("images of an element", () => { const vid = addVariant("appearance", { kind: "face", label: "Visage" }); go("elements"); curCat = "appearance"; renderPanel(); });
  await zone("card of a personality « import »", () => { variants("appearance"); const vid = addVariant("personality", { kind: "import", label: "Carte" }); go("elements"); curCat = "personality"; renderPanel(); });
  await zone("skills and files", () => { const vid = addVariant("files", { kind: "skill", label: "Skill" }); go("elements"); curCat = "files"; renderPanel(); });
  await zone("Daz archive", () => { const vid = addVariant("volume3d", { kind: "daz", label: "Daz" }); go("elements"); curCat = "volume3d"; renderPanel(); });
  await zone("media of a memory", () => { go("memories"); memNew("moment"); const k = Object.keys(S.memories).pop(); memReveal(k); renderMemories(); });

  /* a zone with its own keydown (simple mode) opens once, not twice */
  await p.evaluate(() => setMode("easy")); await p.waitForTimeout(200);
  await p.evaluate(() => { window.__fc = []; }); await p.focus("#e_drop"); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
  const n = await p.evaluate(() => window.__fc.length);
  check(n === 1, `simple mode's zone (its own keydown) opens the chooser once (${n})`);
  /* the psyche node's image zone has no quick way in here: the source says every drop zone is a button of the tab order */
  const src = require("fs").readFileSync(path.join(ROOT, "builder", "index.html"), "utf8"), zones = src.match(/<div class="drop[^>]*>/g) || [];
  check(zones.length >= 8 && zones.every(z => /role="button"/.test(z) && /tabindex="0"/.test(z)), `every drop zone of the source is a button of the tab order (${zones.filter(z => /tabindex="0"/.test(z)).length} / ${zones.length})`);
  check(!errs.length, "no page error" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close();
  console.log(ok ? "drop_keyboard_test: all passed" : "drop_keyboard_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
