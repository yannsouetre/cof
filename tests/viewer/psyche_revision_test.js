#!/usr/bin/env node
/* Explorer — a revised psyche node says so (F8, 1.2.4). « Intégrer en souvenir » writes a revision as a new node that derives from the
   old one (`derives_from`, its day in `revisions`); the explorer showed both side by side, the link visible only in 🔍 « all parameters ».
   Now the revision's card says « révise « … » · day » and the original's « révisé par « … » · day », both links to the other card —
   in the list and in the graph's card, in the six languages — and only between nodes the preset holds (a preset that does not list the
   revision shows nothing more than before).
   (The other node is named by its label as written, as the list's titles and the « links here » lines.)
   Example 10 plus one revision of val1, listed in « default » only (« en-manga » lists val1 without it). Network cut.
   Usage: node tests/viewer/psyche_revision_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-psyrev-")));
process.on("exit", () => { if (OWN && !process.env.KEEP) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };

/* the file: example 10 with a lived revision of val1 (as the player writes it) */
const dir = path.join(WORK, "c"); fs.cpSync(path.join(ROOT, "spec", "examples", "10-clara-mercier"), dir, { recursive: true });
const man = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
const V = man.elements.psyche.variants;
V.val1r = { kind: "value", label: "La légèreté, revue", node: "elements/psyche/val1r/psyche-node.json", derives_from: "val1", strength: 70 };
fs.mkdirSync(path.join(dir, "elements", "psyche", "val1r"), { recursive: true });
fs.writeFileSync(path.join(dir, "elements", "psyche", "val1r", "psyche-node.json"), JSON.stringify({ gist: { fr: "La légèreté, mais pas à tout prix.", en: "Lightness, but not at any price." }, strength: 70, origin: "lived", visibility: "personal", disclosure: "open", tags: ["lived:player"],
  revisions: [{ date: "2026-11-20T10:00:00Z", gist: { fr: "La légèreté, mais pas à tout prix." }, strength: 70, by: "cof-player" }, { date: "2026-11-20T10:00:00Z", gist: { fr: "La légèreté." }, strength: 95, by: "psyche/val1 (before)" }] }, null, 2));
const def = man.presets.default.slots.psyche; def.splice(def.indexOf("val1") + 1, 0, "val1r");
fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(man, null, 2));
const cof = path.join(WORK, "c.cof");
const pk = spawnSync(process.env.PYTHON || "python3", ["-m", "cof_cli.cli", "pack", dir, "-o", cof], { encoding: "utf8", cwd: path.join(ROOT, "cli") });
if (pk.status !== 0) { console.log("FAIL the test file does not pack: " + pk.stdout + pk.stderr); process.exit(1); }
const B64 = fs.readFileSync(cof).toString("base64");
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}/viewer/`;
  const browser = await chromium.launch();
  const open = async lang => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.route("**/*", r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort());
    const page = await ctx.newPage(); page.errors = []; page.on("pageerror", e => page.errors.push(e.message)); page.on("dialog", d => d.dismiss().catch(() => {}));
    await page.addInitScript(l => { try { localStorage.setItem("cofv-lang", l) } catch (e) {} }, lang);
    await page.goto(BASE); await page.waitForTimeout(300);
    await page.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await openBuffer(u.buffer, "c.cof"); }, B64);
    await page.waitForTimeout(500); return page;
  };
  const list = async (page, pid) => { await page.evaluate(async pid => { curPreset = pid; tab = "psyche"; psyView = "list"; psyViewSet = true; await render(); }, pid); await page.waitForTimeout(500);
    return page.evaluate(() => ({ rev: document.querySelector("#psy-val1r .prev")?.textContent || null, orig: document.querySelector("#psy-val1 .prev")?.textContent || null,
      link: !!document.querySelector('#psy-val1r .prev [data-psygo="val1"]') && !!document.querySelector('#psy-val1 .prev [data-psygo="val1r"]') })); };

  const want = { fr: ["révise « La légèreté / Lightness »", "révisé par « La légèreté, revue »"], en: ["revises “La légèreté / Lightness”", "revised by “La légèreté, revue”"], de: ["überarbeitet „La légèreté / Lightness“", "überarbeitet durch „La légèreté, revue“"],
    es: ["revisa «La légèreté / Lightness»", "revisado por «La légèreté, revue»"], zh: ["修订自“La légèreté / Lightness”", "已被“La légèreté, revue”修订"], ja: ["「La légèreté / Lightness」の改訂", "「La légèreté, revue」により改訂"] };
  for (const [lang, [a, b]] of Object.entries(want)) {
    const page = await open(lang);
    const r = await list(page, "default");
    check(r.rev && r.rev.includes(a) && r.rev.includes("2026-11-20") && r.orig && r.orig.includes(b) && r.orig.includes("2026-11-20") && r.link, `${lang}: the revision and the original say it, with the day, linked (${r.rev} | ${r.orig})`);
    if (lang === "fr") {
      const m = await list(page, "en-manga");                         // lists val1, not the revision
      check(!m.orig && !m.rev, "a preset without the revision: nothing more on the original (" + m.orig + ")");
      await page.evaluate(async () => { await psyPopup("default", "val1"); }); await page.waitForTimeout(400);
      const pop = await page.evaluate(() => document.querySelector("#memPop .prev")?.textContent || null);
      check(pop && pop.includes("révisé par") && pop.includes("2026-11-20"), "the graph's card says it too (" + pop + ")");
    }
    check(!page.errors.length, `${lang}: no page error (${page.errors.join(" | ")})`);
    await page.context().close();
  }
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
