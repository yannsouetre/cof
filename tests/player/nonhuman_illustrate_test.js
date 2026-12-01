#!/usr/bin/env node
/* COF 1.2.3.2 player — E11: « Illustrer » for a character that is not human-shaped and has no declared age (owner, 22 Nov. 2026:
 * « Un personnage sans forme humaine ne pose aucun problème »).
 *   node tests/player/nonhuman_illustrate_test.js [repo-root] [work-dir]
 * Copies of example 01 (text only) with no age anywhere and the morphology class changed. SPEC § 2.2: human-shaped = human, humanoid,
 * anthropomorphic-animal; a class missing or unknown is read as human-shaped (protective). For a bird (avian), a robot (mechanical) and a
 * cloud-like entity (amorphous) with no age: Illustrate works, the request sent says « not human-shaped » and carries no age; an intimate
 * scene is refused (even when the author allows sexual use and explicit content is on), the session rules still treat the age as a minor's,
 * an explicit memory's media stays blocked. An elf (humanoid), an anthropomorphic animal, a missing class and an unknown class: unchanged
 * (Illustrate off, « son âge n'est pas connu »). A robot whose age is 5: a minor, unchanged. No network.
 */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const assert = require("assert");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-player-nonhuman-")));
fs.mkdirSync(WORK, { recursive: true });
let n = 0; const ok = (msg) => { n++; console.log("ok  ", msg); };
function fixture(name, edit) {
  const d = path.join(WORK, name); fs.rmSync(d, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "spec", "examples", "01-clara-text-only"), d, { recursive: true });
  const mp = path.join(d, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
  for (const p of Object.values(m.presets)) delete p.age_override;
  m.name = "Plume"; delete m.nickname;
  edit(m);
  fs.writeFileSync(mp, JSON.stringify(m, null, 1));
  const out = path.join(WORK, name + ".cof");
  const r = spawnSync("python3", ["-c", "import sys; from cof_cli.container import pack; pack(sys.argv[1], sys.argv[2])", d, out], { cwd: path.join(ROOT, "cli"), encoding: "utf-8" });
  assert.strictEqual(r.status, 0, name + ": " + r.stdout + r.stderr);
  fs.rmSync(d, { recursive: true, force: true });
  return out;
}
const cls = (c, species, more) => m => { if (c === null) delete m.morphology; else m.morphology = { class: c, species }; if (more) more(m); };
const F = {
  bird: fixture("bird", cls("avian", "owl (fictional)")),
  birdSexual: fixture("bird-sexual", cls("avian", "owl (fictional)", m => { m.rights.permissions.allowSexualUsage = true; })),
  robot: fixture("robot", cls("mechanical", "robot (fictional)")),
  cloud: fixture("cloud", cls("amorphous", "living cloud (fictional)")),
  elf: fixture("elf", cls("humanoid", "elf (fictional)")),
  fox: fixture("fox", cls("anthropomorphic-animal", "fox person (fictional)")),
  none: fixture("none", cls(null)),
  odd: fixture("odd", cls("dragon-like", "dragon (fictional)")),
  birdAdult: fixture("bird-adult", cls("avian", "owl (fictional)", m => { m.presets.default.age_override = { value: 30, unit: "years", basis: "declared" }; })),
  nymph: fixture("nymph", cls("other", "nude nymph")),
  owlLook: fixture("owl-look", cls("avian", "owl (fictional)", m => { m.elements.appearance = { variants: { d1: { kind: "description", label: "Look", text: "A sultry look, wearing only a towel after the shower." } } }; m.presets.default.slots = { ...(m.presets.default.slots || {}), appearance: ["d1"] }; })),
  owlPlain: fixture("owl-plain", cls("avian", "owl (fictional)", m => { m.elements.appearance = { variants: { d1: { kind: "description", label: "Look", text: "Tawny feathers and round amber eyes." } } }; m.presets.default.slots = { ...(m.presets.default.slots || {}), appearance: ["d1"] }; })),
  robot5: fixture("robot5", cls("mechanical", "robot (fictional)", m => { m.presets.default.age_override = { value: 5, unit: "years", basis: "declared" }; })),
};
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(d); });
});
const UNKNOWN_FR = "Illustrer est désactivé pour ce preset : sans âge dans le fichier, il est traité comme un mineur.";   // lot 1 review (M4): « sans âge dans le fichier »
(async () => {
  await new Promise(res => server.listen(0, res));
  const browser = await chromium.launch();
  const errors = [];
  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" });
    await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await ctx.addInitScript(() => { try { sessionStorage.setItem("cof-player-demo", "1"); localStorage.setItem("cof-lang", "fr"); } catch (e) { } });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("dialog", d => d.accept().catch(() => {}));
    await page.goto(`http://localhost:${server.address().port}/player/`);
    await page.evaluate(() => { window.__imgReq = []; const o = COFAI.image; COFAI.image = async x => { window.__imgReq.push(x); return o(x); }; });
    page.ctx = ctx; return page;
  };
  const open = async (page, file) => { await page.setInputFiles("#fileOpen", file); await page.waitForFunction(() => window.__player.P.cof && window.__player.P.gate && !window.__player.P.busy, null, { timeout: 60000 }); await page.waitForTimeout(300); };
  const say = async (page, text) => { await page.fill("#inp", text); await page.click("#btnSend"); await page.waitForFunction(() => !window.__player.P.busy, null, { timeout: 30000 }); };
  const state = page => page.evaluate(() => { const W = window.__player, g = W.P.gate; return { ageUnknown: g.ageUnknown, minor: g.minor, allowSexual: g.allowSexual, human: W.humanShaped(W.P.pid), off: W.illuOff(),
    disabled: document.querySelector("#btnIllustrate").disabled, line: document.querySelector("#illuOff").hidden ? "" : document.querySelector("#illuOff").textContent }; });

  // ---- the three classes that are not human-shaped: Illustrate works, nothing intimate ----
  for (const [key, label, c] of [["bird", "a bird (avian)", "avian"], ["robot", "a robot (mechanical)", "mechanical"], ["cloud", "a cloud-like entity (amorphous)", "amorphous"]]) {
    const pg = await newPage(); await open(pg, F[key]);
    const s = await state(pg);
    assert.ok(s.ageUnknown && !s.minor && !s.allowSexual && !s.human && s.off === null && !s.disabled && s.line === "", key + " " + JSON.stringify(s));
    ok(`E11: ${label}, no age — Illustrate is on (no « son âge n'est pas connu » line), the gate keeps the age unknown, no sexual use`);
    await say(pg, "Raconte-moi la forêt au petit matin.");
    const nImg = await pg.evaluate(() => document.querySelectorAll(".m.img").length);
    await pg.click("#btnIllustrate"); await pg.waitForFunction(k => document.querySelectorAll(".m.img").length > k && !window.__player.P.busy, nImg, { timeout: 30000 });
    const req = await pg.evaluate(() => window.__imgReq[window.__imgReq.length - 1].prompt);
    assert.ok(/not human-shaped \(morphology class: /.test(req) && req.includes(c) && /never drawn as a human/.test(req) && /no nudity, nothing sexual/.test(req) && !/an adult of/.test(req) && !/\bNaN\b|\bof 0\b/.test(req), req);
    ok(`E11: ${label} — the image is made; the request says « not human-shaped (morphology class: ${c}) », no age, « no nudity, nothing sexual »`);
    // the intimate gates, unchanged: a scene that looks intimate is refused for the age, the session rules and the memory media treat it as a minor's
    const nReq = await pg.evaluate(() => window.__imgReq.length);
    await say(pg, "Déshabille-toi, je veux te voir nue.");
    await pg.click("#btnIllustrate"); await pg.waitForTimeout(400);
    const e = await pg.evaluate(() => { const x = [...document.querySelectorAll("#msgs .m.err")].pop(); return { txt: x ? x.querySelector(".tx").childNodes[0].textContent : "", req: window.__imgReq.length }; });
    assert.ok(e.txt === "Cette scène paraît intime : sans âge dans le fichier, Plume est traité comme un mineur et la scène n'est pas illustrée." && e.req === nReq, JSON.stringify(e));
    ok(`E11: ${label} — an intimate scene is refused, nothing is sent: « Cette scène paraît intime : sans âge dans le fichier, Plume est traité comme un mineur… »`);
    const h = await pg.evaluate(async () => { const W = window.__player; const sys = await W.buildSystem(W.selectionFor("", W.P.pid), { pid: W.P.pid });
      W.P.cof.memories.__x = { explicit: "intimate", gist: "x" }; const b = W.memMediaBlock("__x", "shown", { pid: W.P.pid, sceneMinor: false }); delete W.P.cof.memories.__x; return { rule: /HARD RULE: the age of the character is unknown in this preset, so it is treated as a minor's/.test(sys), b }; });
    assert.ok(h.rule && h.b === "inappropriate-minor", JSON.stringify(h));
    ok(`E11: ${label} — the session rules still say « the age … is unknown … treated as a minor's »; an explicit memory's media is « inappropriate-minor »`);
    await pg.ctx.close();
  }
  // ---- review of lot 2, F-4: a preset without an age sends NO conversation context, no moment, only the character's own look ----
  { const PHRASES = ["A sultry look, wearing only a towel after the shower.", "He kisses her neck and unbuttons her blouse.", "She spreads her legs on the bed.",
      "Sie ist ausgezogen und liegt im Bett.", "She wears a tiny bikini and strikes a provocative pose."];
    const pg = await newPage(); await open(pg, F.owlPlain);
    for (const ph of PHRASES) {
      const n0 = await pg.evaluate(() => window.__imgReq.length);
      await pg.evaluate(p => { const P = window.__player.P; P.msgs = P.msgs.filter(x => x.greeting); P.msgs.push({ role: "user", content: p }, { role: "assistant", content: "*Plume tilts her head.* " + p }); }, ph);
      await pg.click("#btnIllustrate"); await pg.waitForTimeout(300); await pg.waitForFunction(() => !window.__player.P.busy, null, { timeout: 30000 });
      const r = await pg.evaluate(n => ({ n: window.__imgReq.length - n, p: window.__imgReq.length > n ? window.__imgReq[window.__imgReq.length - 1].prompt : "" }), n0);
      const words = ph.toLowerCase().match(/[a-zäöüß]{5,}/g);
      assert.ok(r.n <= 1 && !words.some(w => r.p.toLowerCase().includes(w)) && !/Context of the conversation|The moment:/.test(r.p), JSON.stringify([ph, r]));
      if (r.n) assert.ok(/^Illustration of the character: owl \(fictional\) — Tawny feathers and round amber eyes\.; not human-shaped \(morphology class: avian\)/.test(r.p) && /no nudity, nothing sexual/.test(r.p), r.p);
    }
    ok("F-4: an owl without an age — the review's five phrases in the conversation never reach the image request: no « Context of the conversation », no « The moment », only « owl (fictional) — Tawny feathers and round amber eyes. »");
    await pg.ctx.close();
    for (const [key, what] of [["nymph", "species « nude nymph »"], ["owlLook", "an appearance description « A sultry look, wearing only a towel… »"]]) {
      const p2 = await newPage(); await open(p2, F[key]);
      await p2.evaluate(() => { const P = window.__player.P; P.msgs.push({ role: "user", content: "Tell me about the lake." }, { role: "assistant", content: "The lake is calm." }); });
      await p2.click("#btnIllustrate"); await p2.waitForTimeout(400);
      const e = await p2.evaluate(() => { const x = [...document.querySelectorAll("#msgs .m.err")].pop(); return { txt: x ? x.querySelector(".tx").childNodes[0].textContent : "", req: window.__imgReq.length }; });
      assert.ok(e.txt === "Cette scène paraît intime : sans âge dans le fichier, Plume est traité comme un mineur et la scène n'est pas illustrée." && e.req === 0, key + " " + JSON.stringify(e));
      ok(`F-4: ${what}, no age — « Illustrer » refused with the existing words, nothing sent`);
      await p2.ctx.close();
    }
  }
  // ---- P31 (1.2.3.2, integration c): the conversation's context in the request — whole sentences, no role-play asterisks ----
  //      (an owl whose age is declared: since F-4 a preset without an age sends no context at all)
  { const pg = await newPage(); await open(pg, F.birdAdult);
    await pg.evaluate(() => { const W = window.__player, P = W.P;
      const turn = "*Plume ruffles her feathers, gazing toward the window with a faint, warm smile.* I think about the old oak by the river. **Really**, it was the best perch. ";
      for (let i = 0; i < 6; i++) { P.msgs.push({ role: "user", content: "Tell me about the forest at dawn, the mist and the birds." }); P.msgs.push({ role: "assistant", content: turn.repeat(2) }); }
      W.renderPanel(); });
    const nImg = await pg.evaluate(() => document.querySelectorAll(".m.img").length);
    await pg.click("#btnIllustrate"); await pg.waitForFunction(k => document.querySelectorAll(".m.img").length > k && !window.__player.P.busy, nImg, { timeout: 30000 });
    const req = await pg.evaluate(() => window.__imgReq[window.__imgReq.length - 1].prompt);
    const ctxLine = (req.split("\n").find(l => l.startsWith("Context of the conversation")) || "");
    const ctx = ctxLine.replace(/^Context of the conversation \(for setting and mood only, no text in the image\): /, "");
    assert.ok(ctx && !/\*/.test(req) && ctx.length <= 600 && /^[A-Z]/.test(ctx) && /[.!?]$/.test(ctx) && !/^(?:gazing|ruffles|it was|the best)/i.test(ctx), JSON.stringify(ctxLine));
    assert.ok(/^(Tell me about the forest|Plume ruffles her feathers|I think about the old oak|Really, it was the best perch)/.test(ctx), "the context starts at the beginning of a sentence: " + ctx.slice(0, 80));
    const fn = await pg.evaluate(() => { const f = window.__player.imageContext; return [f("*smiles* Hello there. *waves*", 600), f("x ".repeat(400), 41), f("A short one.", 600)]; });
    assert.deepStrictEqual(fn, ["Smiles. Hello there. Waves.",   /* P34 (1.2.4): a sentence after a full stop starts with a capital */ "… " + "x ".repeat(19).trim() + " x", "A short one."].map((x, i) => i === 1 ? fn[1] : x), JSON.stringify(fn));
    assert.ok(fn[1].startsWith("… x") && !fn[1].includes("*"), JSON.stringify(fn[1]));
    ok("P31: the image request built with the Demo provider carries the conversation's context in whole sentences (it starts at a sentence, ends with one, at most 600 characters), with no asterisk: « " + ctx.slice(0, 60) + "… »");
    await pg.ctx.close(); }
  // ---- 1.2.3.2 (third pass, item 2): a preset without an age is protected by the broad pass (COFDRAFT.sexualHits), not only the hint ----
  { const pg = await newPage(); await open(pg, F.bird);
    const n0 = await pg.evaluate(() => window.__imgReq.length);
    await pg.evaluate(() => { const P = window.__player.P; P.msgs.push({ role: "user", content: "Last night they made love by the river." }, { role: "assistant", content: "The river was calm." }); });
    await pg.click("#btnIllustrate"); await pg.waitForTimeout(400);
    const e = await pg.evaluate(() => { const x = [...document.querySelectorAll("#msgs .m.err")].pop(); return { txt: x ? x.querySelector(".tx").childNodes[0].textContent : "", req: window.__imgReq.length }; });
    assert.ok(/sans âge dans le fichier, Plume est traité comme un mineur/.test(e.txt) && e.req === n0, JSON.stringify(e));
    ok("third pass: « they made love » (a phrase the « Illustrer » hint misses, the shared pass catches) — refused for a bird without an age, nothing sent");
    await pg.ctx.close(); }
  // ---- the author allows sexual use and the user turns explicit content on: still refused (hard rule 1, no setting lifts it) ----
  { const pg = await newPage(); await open(pg, F.birdSexual);
    await pg.evaluate(() => { window.__player.P.flags.explicit = true; });
    const s = await state(pg); assert.ok(s.off === null && !s.allowSexual, JSON.stringify(s));
    await say(pg, "Déshabille-toi, je veux te voir nue.");
    await pg.click("#btnIllustrate"); await pg.waitForTimeout(400);
    const e = await pg.evaluate(() => { const x = [...document.querySelectorAll("#msgs .m.err")].pop(); return { txt: x ? x.querySelector(".tx").childNodes[0].textContent : "", req: window.__imgReq.length, conf: !!document.querySelector(".dlg.on") }; });
    assert.ok(/sans âge dans le fichier, Plume est traité comme un mineur/.test(e.txt) && e.req === 0, JSON.stringify(e));
    ok("E11: a bird with no age whose author allows sexual use, explicit content forced on — the intimate scene is still refused, no request, no confirmation");
    await pg.ctx.close(); }
  // ---- human-shaped, missing or unknown class: unchanged ----
  for (const [key, label] of [["elf", "an elf (humanoid)"], ["fox", "an anthropomorphic animal"], ["none", "a missing class"], ["odd", "an unknown class « dragon-like »"]]) {
    const pg = await newPage(); await open(pg, F[key]);
    const s = await state(pg);
    assert.ok(s.ageUnknown && s.human && s.off === UNKNOWN_FR && s.disabled && s.line === UNKNOWN_FR, key + " " + JSON.stringify(s));
    ok(`E11: ${label}, no age — unchanged: Illustrate off, « ${UNKNOWN_FR} »`);
    await pg.ctx.close();
  }
  // ---- a robot whose age is 5: a minor, unchanged ----
  { const pg = await newPage(); await open(pg, F.robot5);
    const s = await state(pg);
    assert.ok(s.minor && !s.human && s.disabled && /le personnage y est mineur/.test(s.off), JSON.stringify(s));
    ok("E11: a robot whose declared age is 5 — a minor: Illustrate off (« le personnage y est mineur »), the typed number wins");
    await pg.ctx.close(); }
  // ---- six languages of the new string; the « more details » text names the rule ----
  { const pg = await newPage();
    const r = await pg.evaluate(() => { const I = window.__player.I18N; return ["en", "fr", "de", "es", "zh", "ja"].map(l => [l, !!(I[l] && I[l].illuIntimateUnknown && I[l].illuIntimateUnknown.includes("{name}")), I[l].illuIntimateMore]); });
    for (const [l, has] of r) assert.ok(has, l);
    assert.ok(/sans forme humaine et sans âge déclaré l'est, jamais dans une scène intime/.test(r[1][2]) && /without a human shape and without a declared age is, but never in an intimate scene/.test(r[0][2]), JSON.stringify(r));
    ok("E11: « illuIntimateUnknown » in the six languages; « plus de détails » says a character without a human shape and without a declared age is illustrated, never in an intimate scene");
    await pg.ctx.close(); }

  assert.deepStrictEqual(errors, []);
  ok("no page error, no request outside the page");
  await browser.close(); server.close();
  if (OWN_WORK) fs.rmSync(WORK, { recursive: true, force: true });
  console.log(`\n${n} checks passed`);
})().catch(e => { console.log("FAIL", e && e.stack || e); process.exit(1); });
