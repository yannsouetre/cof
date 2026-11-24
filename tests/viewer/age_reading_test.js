#!/usr/bin/env node
/* Explorer — review 5's leftovers passed from lot 1 to lot 2 (merge of the final lot 1, r35).
   m-3  a preset with no declared age whose only age is a memory's picture under 18 was read three ways: the builder « Mineur », the
        player « 15 ans », `cof info` 15, the explorer « âge non déclaré ». The explorer now shows the age the tools read (the lowest one,
        the memory's picture included: safetyAge = COFSELECT presetAge = cof info) on the hero and the preset card; a preset with a
        declared age is unchanged.
   m-4  the hero's badges « psyché : nœuds dangereux / inappropriés » came from the file's tags.content, so a preset whose psyche holds
        no such node showed them; they now say what the preset applies (the Rights tab still lists the file's flags).
   The file: example 10 (Clara Mercier) packed in the work dir with a preset « x » (no age, its personality and one memory « evx » whose
   picture shows her at 15) and the node fear3 marked dangerous (tags.content psyche-dangerous); « en-12 » does not list fear3.
   m-1 (review of the r35 merge): the same with a memory lived at 12 that has no picture (preset « y »); the case « typed 30, a memory at
        25 » (preset « z ») is only logged: the owner will decide with the 1.3 declaration.
   Usage: node tests/viewer/age_reading_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-agerd-")));
const OWN_WORK = !process.argv[3];
process.on("exit", () => { if (OWN_WORK) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const PY = process.env.PYTHON || "python3", CLI = path.join(ROOT, "cli");
const src = path.join(WORK, "src"), FILE = path.join(WORK, "clara-x.cof");
fs.rmSync(src, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec", "examples", "10-clara-mercier"), src, { recursive: true });
{ const mp = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
  const V = m.elements.memories.variants; V.evx = { ...JSON.parse(JSON.stringify(V.ev1)), label: "Evx", age: { value: 15, unit: "years", basis: "declared" } };
  for (const p of Object.values(m.presets)) if (p.slots && Array.isArray(p.slots.memories)) p.slots.memories = p.slots.memories.filter(x => x !== "evx");
  const pers = Object.keys(m.elements.personality.variants)[0];
  m.presets.x = { label: "Sans âge", identity: m.presets.default.identity, slots: { personality: [pers], memories: ["evx"] }, psyche_none: undefined };
  delete m.presets.x.psyche_none;
  /* review of the r35 merge (C6, m-1): « y », no declared age, a memory lived at 12 WITHOUT a picture; « z », typed 30 with a memory at 25 */
  V.evy = { ...JSON.parse(JSON.stringify(V.ev1)), label: "Evy", age: { value: 12, unit: "years", basis: "canonical" } }; delete V.evy.media;
  V.evz = { ...JSON.parse(JSON.stringify(V.ev1)), label: "Evz", age: { value: 25, unit: "years", basis: "canonical" } }; delete V.evz.media;
  for (const p of Object.values(m.presets)) if (p.slots && Array.isArray(p.slots.memories)) p.slots.memories = p.slots.memories.filter(x => x !== "evy" && x !== "evz");
  m.presets.y = { label: "Sans âge 2", identity: m.presets.default.identity, slots: { personality: [pers], memories: ["evy"] } };
  m.presets.z = { label: "Trente", identity: m.presets.default.identity, age_override: { value: 30, unit: "years", basis: "declared" }, slots: { personality: [pers], memories: ["evz"] } };
  m.tags.content = ["psyche-dangerous"];
  fs.writeFileSync(mp, JSON.stringify(m, null, 2) + "\n");
  const np = path.join(src, m.elements.psyche.variants.fear3.node), n = JSON.parse(fs.readFileSync(np, "utf8")); n.risk = "dangerous"; fs.writeFileSync(np, JSON.stringify(n, null, 2) + "\n"); }
{ const r = spawnSync(PY, ["-c", "import sys; from cof_cli.container import pack; pack(sys.argv[1], sys.argv[2])", src, FILE], { encoding: "utf8", cwd: CLI }); if (r.status !== 0) { console.error(r.stderr); process.exit(1); } }
const info = JSON.parse(spawnSync(PY, ["-m", "cof_cli.cli", "info", FILE], { encoding: "utf8", cwd: CLI }).stdout || "{}");
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  const ctxOf = async () => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route("**/*", r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort()); return ctx; };
  /* the player: the gate of preset « x » (the age its header shows) */
  let ctx = await ctxOf(), p = await ctx.newPage(); p.on("pageerror", e => errors.push("player: " + e.message)); p.on("dialog", d => d.accept().catch(() => {}));
  await p.goto(BASE + "player/?lang=fr"); await p.waitForTimeout(400);
  await p.setInputFiles("#fileOpen", FILE); await p.waitForFunction(() => window.__player.P.cof && window.__player.P.gate, null, { timeout: 60000 }); await p.waitForTimeout(400);
  const pl = await p.evaluate(() => { const g = window.__player.gateFor("x"); return { age: g.age, minor: g.minor }; });
  const ply = await p.evaluate(() => { const g = window.__player.gateFor("y"), z = window.__player.gateFor("z"); return { y: g.age, z: z.age }; });
  await ctx.close();
  /* the explorer: the hero and the preset card of « x », the badges of « default » and « en-12 » */
  ctx = await ctxOf(); p = await ctx.newPage(); p.on("pageerror", e => errors.push("explorer: " + e.message)); p.on("dialog", d => d.dismiss().catch(() => {}));
  await p.addInitScript(() => { try { localStorage.setItem("cofv-lang", "fr"); } catch (e) {} });
  await p.goto(BASE + "viewer/"); await p.waitForTimeout(300);
  await p.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await openBuffer(u.buffer, "clara-x.cof"); }, fs.readFileSync(FILE).toString("base64"));
  await p.waitForTimeout(600);
  const hero = async pid => { await p.evaluate(pid => { curPreset = pid; return render(); }, pid).catch(() => {}); await p.waitForTimeout(500);
    return p.evaluate(() => ({ badges: [...document.querySelectorAll(".hero .badges .badge")].map(b => b.textContent), card: ([...document.querySelectorAll(".pcard.on .s")][0] || {}).textContent || null })); };
  const hx = await hero("x"), hd = await hero("default"), h12 = await hero("en-12"), hy = await hero("y"), hz = await hero("z");
  await ctx.close();
  check(info.age && info.age.x === 15, "m-3: cof info reads 15 for « x » " + JSON.stringify(info.age && info.age.x));
  check(pl.age === 15 && pl.minor === true, "m-3: the player reads 15 (a minor) " + JSON.stringify(pl));
  check(hx.badges[0] === "âge 15" && (hx.card === null || /^âge 15/.test(hx.card)), "m-3: the explorer shows the same age on the hero and the preset card (« âge 15 »), never « âge non déclaré » " + JSON.stringify([hx.badges[0], hx.card]));
  check(hd.badges[0] === "âge 29", "m-3: a preset with a declared age is unchanged (« âge 29 ») " + JSON.stringify(hd.badges[0]));
  check(ply.y === 12 && info.age && info.age.y === 12 && hy.badges[0] === "âge 12", "m-1 (review of the r35 merge): no declared age, a memory lived at 12 without a picture — player, cof info and explorer read 12 " + JSON.stringify([ply.y, info.age && info.age.y, hy.badges[0]]));
  console.log(`NOTE typed 30 with a memory at 25 (left for the owner, 1.3): explorer « ${hz.badges[0]} », player ${ply.z}, cof info ${info.age && info.age.z}`);
  const dang = b => b.some(x => /dangereux/.test(x));
  check(dang(hd.badges) && !dang(h12.badges) && !dang(hx.badges), "m-4: « psyché : nœuds dangereux » on « default » (it applies fear3), not on « en-12 » nor « x » (fear3 is not theirs) " + JSON.stringify([hd.badges, h12.badges]));
  check(!errors.length, "no page error " + JSON.stringify(errors));
  await browser.close(); server.close();
  console.log(ok ? "\nage reading: all passed" : "\nage reading: FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
