#!/usr/bin/env node
/* Review of lot 2 (1.2.3.2): the fixes of the builder's AI check — one section per finding.
   B1  nothing nude or intimate of a minor preset ever leaves; the AI run waits for the usual checks to have no error; the window before
       sending says what is left out and offers one unticked box for the adult presets' nude pictures (never remembered); its count is the
       count really sent. Every request is captured (COFAI._fetch stubbed; OpenAI with a fake key; the network blocked outside localhost).
   B2  a coherence finding of severity `illegal` read from a file (human reviewer, another tool) stays an error that refuses the build, with
       where it comes from and what to do; the author's click never clears it; it goes when the AI check re-run on its preset no longer
       reports it, or when the element it names is removed; never relabelled « AI check ».
   F1  « nudity on a possibly minor picture » in an adult preset without other intimate content opens the window and leaves the record.
   F2  a confirmation is about pictures: a new or replaced picture in the same variant is asked again (after a new run, and at the build
       without one); unchanged pictures keep the confirmation, through a build and a reopening.
   F3  after a merge, a recorded answer follows its picture's renamed variant (f1 → m2-f1); a record whose picture is not in the file is
       dropped and said, never re-attached to another picture.
   M3  an answer of the wrong type (issues a string, an object, a number; an array) is said as an unreadable answer, never a raw JS error.
   M1  « critical », « error », « ILLEGAL »: never a silent « info » — case ignored, unknown on an age check → the window, else « major »,
       the raw word shown.
   M2  the AI's answer is capped (50 findings, the `illegal` ones first; 500 characters each) and what was cut is said.
   M6  a preset declared under 18: no « Je confirme » window, no record — a line that says the declared age prevails.
   M7  a finding naming a picture the file does not hold: no raw id, « image non identifiée ».
   M5  « Exporter le .cof » of one preset: a finding left « à confirmer » comes back once, and its record travels in the exported file.
   C3  (review of the r35 merge) a confirmation that no longer applies (the preset became a minor's) is said and not written; the window
       says when the file carries an AI check's result.
   XD  (merge of lot 1, r35) a variant deriving from a nude variant is nude for the AI check too (lot 1's one definition, review 6 R-B).
   LK  a real person whose consent lacks « likeness-image » (or lists it in `excluded`): the builder says what `cof validate` says.
   Usage: node tests/builder/ai_check_review_test.js [repo-root] [work-dir] [SECTIONS,comma-separated]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(require("os").tmpdir(), "cof-aicheck-")));
const OWN_WORK = !process.argv[3];
const ONLY = process.argv[4] ? process.argv[4].split(",") : null; const want = k => !ONLY || ONLY.includes(k);
process.on("exit", () => { if (OWN_WORK) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
fs.mkdirSync(WORK, { recursive: true });
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let ok = true;
const note = m => console.log("NOTE " + m);
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd, input) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd, input });
const CLI = path.join(ROOT, "cli");
const REL_CLI = process.env.COF_REL_CLI || path.join(ROOT, "..", "cof-psyche", "cli");
/* copies of the examples, packed in the work dir (never in spec/examples) */
function pack(ex, name, patch) {
  const src = path.join(WORK, "src-" + name), out = path.join(WORK, name + ".cof");
  fs.rmSync(src, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec", "examples", ex), src, { recursive: true });
  if (patch) patch(src);
  const r = py(["-m", "cof_cli.cli", "pack", src, "-o", out, "--force"], CLI); if (r.status !== 0) throw new Error("pack failed: " + r.stdout + r.stderr);
  return out;
}
const CLARA_PHOTOS = pack("03-clara-photos", "clara-photos");   // Clara, 32: a face « Visage » and a body « Corps », both photos
function packRaw(ex, name, patch) {   /* a file another tool wrote: packed as is (cof pack refuses an `illegal` finding) */
  const src = path.join(WORK, "src-" + name), out = path.join(WORK, name + ".cof");
  fs.rmSync(src, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec", "examples", ex), src, { recursive: true }); patch(src);
  const r = py(["-c", "import sys; from cof_cli.container import pack; pack(sys.argv[1], sys.argv[2])", src, out], CLI); if (r.status !== 0) throw new Error("pack failed: " + r.stderr);
  return out;
}
const FILE_ILLEGAL = (method, by) => packRaw("03-clara-photos", "file-illegal-" + method, src => {   /* a finding written by someone else, and an effective allowSexualUsage */
  const mp = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
  m.presets.default.permissions_override = { ...(m.presets.default.permissions_override || {}), allowSexualUsage: true };
  m.presets.default.coherence = { score: 20, method, computed_by: by, computed_at: "2026-11-20T10:00:00Z", issues: [{ severity: "illegal", check: "age-legality", elements: ["b1"], message: "reviewed by hand: this picture may show a person under 18" }] };
  m.presets.deux = { ...JSON.parse(JSON.stringify(m.presets.default)), label: "Deux" };
  m.presets.deux.coherence.issues[0].elements = ["ghost"];
  fs.writeFileSync(mp, JSON.stringify(m, null, 2) + "\n");
});
const FI_HUMAN = FILE_ILLEGAL("human", "moderation team"), FI_AI = FILE_ILLEGAL("ai-api", "other-tool/2.0 (some-model)");
const CLARA_OTHER = pack("03-clara-photos", "clara-other", src => {   /* another character whose face variant is also « f1 » */
  const mp = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
  m.name = "Mara Lind"; for (const I of Object.values(m.identities || {})) { I.name = "Mara Lind"; delete I.nickname; } delete m.nickname;
  m.elements.appearance.variants.f1.label = "Autre visage"; fs.writeFileSync(mp, JSON.stringify(m, null, 2) + "\n");
});
const CLARA_SIGNAL = pack("01-clara-text-only", "clara-signal", src => {   // Clara, 34, with a passage the local check reads as a minor
  const cf = path.join(src, "elements/personality/p1/card.json"), card = JSON.parse(fs.readFileSync(cf, "utf8"));
  card.data.description = "She has a 16-year-old daughter. " + card.data.description; fs.writeFileSync(cf, JSON.stringify(card, null, 2) + "\n");
});
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); } catch (e) {} fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(d); }); });
const readMan = f => { const d = path.join(WORK, "unz-" + path.basename(f)); fs.rmSync(d, { recursive: true, force: true }); const r = py(["-m", "cof_cli.cli", "unpack", f, "-o", d], CLI); if (r.status !== 0) throw new Error(r.stderr); return JSON.parse(fs.readFileSync(path.join(d, "manifest.json"), "utf8")); };
const TODAY = (() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })();

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  const newPage = async (o = {}) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1400, height: 900 }, locale: "fr-FR", colorScheme: "dark" }, o));
    await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.addInitScript(() => { window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; });
    await p.goto(BASE + "builder/?nowelcome"); await p.waitForTimeout(700);
    await p.evaluate(() => { if (typeof welcomeClose === "function") try { welcomeClose(true); } catch (e) {} if (MODE !== "advanced") setMode("advanced"); });
    return p;
  };
  const open = async (p, file) => { await p.evaluate(() => { window.__prev = S.loadedManifest; }); await p.setInputFiles("#fileOpen", file); await p.waitForFunction(() => S.loadedManifest !== window.__prev && !document.getElementById("busy").classList.contains("on"), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const dlg = p => p.evaluate(() => { const D = document.getElementById("dlg"); return D.classList.contains("on") ? { title: D.querySelector("h3").textContent, body: D.querySelector(".dbody").innerText, html: D.querySelector(".dbody").innerHTML, buttons: [...D.querySelectorAll(".dbtns button")].map(b => ({ t: b.textContent, cls: b.className, v: b.dataset.v })), alert: D.querySelector(".dbox").getAttribute("data-ckalert"), bang: !!D.querySelector("h3 .ckbang") } : null; });
  const press = async (p, label) => { await p.click(`#dlg.on .dbtns button:text-is("${label}")`); await p.waitForTimeout(150); };
  /* the « real » provider: OpenAI, a fake key, every request answered by `answer` (set per case) and counted */
  const stub = (p, answer) => p.evaluate(a => { COFAI.settings.save({ provider: "openai", key: "sk-test-not-a-key-0001", model: "gpt-test" }); window.__calls = []; window.__answer = a;
    COFAI._fetch = async (url, init) => { const body = JSON.parse(init.body); window.__calls.push({ url, body }); const A = window.__answer; if (A.delay) await new Promise(r => setTimeout(r, A.delay));
      if (A.status) return { ok: false, status: A.status, text: async () => JSON.stringify({ error: { message: "stub" } }) };
      return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { role: "assistant", content: JSON.stringify(A.json) } }] }) }; };
    aiSettingsChanged(); }, answer);
  const setAnswer = (p, a) => p.evaluate(a => { window.__answer = a; }, a);
  const calls = p => p.evaluate(() => window.__calls.length);
  const run = async p => { await p.evaluate(() => { go("checks"); document.getElementById("cohRunTxt").textContent = ""; }); await p.click("#btnRunChecks"); };   /* the line cleared: runEnd waits for THIS run */
  const runEnd = p => p.waitForFunction(() => !CK.run && /terminé|arrêté|interrompu|annulé/.test(document.getElementById("cohRunTxt").textContent), null, { timeout: 20000 });
  const lines = (p, re) => p.evaluate(src => runChecks().filter(i => new RegExp(src).test(i.msg)).map(i => i.sev + "|" + (i.code || "") + "|" + i.msg), re);
  const shot = async (p, name, sel) => { if (!SHOTS) return; await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false }); };
  const buildTo = async (p, out) => { await p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 90000 });
    const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    fs.writeFileSync(out, Buffer.from(b64, "base64")); return readMan(out); };

  const imgsOf = p => p.evaluate(() => window.__calls.map(c => { const C = c.body.messages[1].content; return { n: C.filter(x => x.type === "image_url").length, labels: C.filter(x => x.type === "text" && /^image /.test(x.text)).map(x => x.text) }; }));
  const nudeLabel = L => L.some(x => / — déclinaison (b1|nu1) /.test(x));
  const typed = (p, age) => p.evaluate(a => { const P = S.presets.default; P.age_override = a; P._ageless = false; P._ageNew = false; P._ageBasis = "declared"; for (const v of Object.values(S.elements.appearance.variants)) { v.age = a; delete v._ageNew; } }, age);
  const errs = p => p.evaluate(() => runChecks().filter(i => i.sev === "error").map(i => i.msg));

  /* ======================= B1 ======================= */
  if (want("B1")) {
    /* a preset typed 15 with variant b1 marked nude: the local Checks refuse; NOTHING leaves, in any state (window, « Ne plus me le demander », « Contrôler ce preset par IA ») */
    let p = await newPage(), D; await open(p, CLARA_PHOTOS);
    await typed(p, 15); await p.evaluate(() => { S.elements.appearance.variants.b1.nudity = true; });
    check((await errs(p)).length > 0, "B1: typed 15 + a nude variant — the usual Checks report an error");
    await stub(p, { json: { score: 80, issues: [] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); });
    await run(p); await p.waitForTimeout(1200);
    const line = await p.textContent("#cohRunTxt");
    check(!(await dlg(p)) && await calls(p) === 0 && line === "⚠ Corrigez d'abord les erreurs : le contrôle par IA ne part pas tant que les contrôles habituels en signalent." && await p.evaluate(() => ckMode()) === "ai",
      "B1 a: with an error in the Checks, no window, no request, one line; the control stays on « Par IA » " + JSON.stringify(line));
    await shot(p, "b1-erreurs-d-abord-1400");
    await p.evaluate(() => { CK.noAsk = true; }); await run(p); await p.waitForTimeout(1200);
    check(await calls(p) === 0, "B1 a: with « Ne plus me le demander » ticked too, nothing leaves");
    await p.evaluate(() => { document.getElementById("btnAI").click(); }); await p.waitForTimeout(1200);
    check(await calls(p) === 0 && /Corrigez d'abord les erreurs/.test(await p.textContent("#aiStatus")), "B1 a: « Contrôler ce preset par IA » sends nothing either, and says why");
    /* b: whatever the state of the Checks, the request of a minor preset carries none of its nude or intimate pictures */
    let R = await p.evaluate(async () => { const r = await cohRequest("default", true); return { labels: r.content.filter(x => x.type === "text" && /^image /.test(x.text)).map(x => x.text), imgs: r.content.filter(x => x.type === "image_url").length, left: cohImages("default", true).left }; });
    check(R.imgs === R.labels.length && R.imgs > 0 && !nudeLabel(R.labels) && R.left === 3, "B1 b: a minor preset's request never carries its nude pictures, even asked « with » them " + JSON.stringify(R));
    await p.evaluate(() => { S.presets.default.age_override = 18; S.presets.default._ageless = false; for (const v of Object.values(S.elements.appearance.variants)) v.age = 18; S.elements.appearance.variants.b1.age = 15; });
    R = await p.evaluate(async () => ({ cls: presetAgeState("default").cls, left: cohImages("default", true).left }));
    check(R.cls !== "adult" && R.left === 3, "B1 b: a picture's own age under 18 makes the preset a minor's: the nude pictures stay home " + JSON.stringify(R));
    /* the whole flow with the bypass of the gate: a minor preset whose nude pictures are flagged on the FILES only (another variant shares them) */
    await p.context().close();

    /* the whole flow, every request captured, with the usual Checks made blind (a gap in them is simulated): a preset typed 15 with a nude
       variant beside an adult preset with the same nude variant — the window offers the box for the adult one only; ticked, the adult's nude
       pictures leave, never the minor's; with « Ne plus me le demander », none */
    p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.elements.appearance.variants.b1.nudity = true; S.presets.adulte = { ...JSON.parse(JSON.stringify(S.presets.default)), label: "Adulte" }; const P = S.presets.default; P.age_override = 15; P._ageless = false; P._ageNew = false; P._ageBasis = "declared"; });
    check(await p.evaluate(() => presetAgeState("default").cls === "minor" && presetAgeState("adulte").cls === "adult"), "B1 b: « Défaut » is typed 15, « Adulte » is adult");
    await p.evaluate(() => { window.__rc = runChecks; runChecks = function () { return window.__rc.apply(this, arguments).filter(i => i.sev !== "error"); }; });
    await stub(p, { json: { score: 80, issues: [] } }); await p.evaluate(() => { go("checks"); ckSet("ai"); });
    await run(p); await p.waitForSelector("#dlg.on", { timeout: 10000 }); D = await dlg(p);
    check(D.body.includes("6 images nues ou intimes laissées de côté (non envoyées). Celles d'un preset mineur ne sont jamais envoyées.") && D.body.includes("presets adultes (3)"), "B1 b: the window says 6 left out, the minor's never sent; the box counts the adult preset's 3 " + JSON.stringify(D.body.slice(0, 300)));
    await p.check("#dlg [data-cohnude]"); await press(p, "Lancer le contrôle par IA"); await runEnd(p);
    const per = await p.evaluate(() => window.__calls.map(c => { const C = c.body.messages[1].content; return { pid: (C[0].text.match(/"preset":\{"id":"([^"]+)"/) || [])[1], labels: C.filter(x => x.type === "text" && /^image /.test(x.text)).map(x => x.text), n: C.filter(x => x.type === "image_url").length }; }));
    check(per.length === 2 && per.find(x => x.pid === "default").n === 3 && !nudeLabel(per.find(x => x.pid === "default").labels) && per.find(x => x.pid === "adulte").n === 6 && nudeLabel(per.find(x => x.pid === "adulte").labels),
      "B1 b: box ticked — the minor preset's request: 3 pictures, none nude; the adult's: 6, its nude ones included " + JSON.stringify(per.map(x => [x.pid, x.n])));
    await p.evaluate(() => { window.__calls.length = 0; CK.noAsk = true; }); await run(p); await runEnd(p);
    await p.evaluate(() => document.getElementById("btnAI").click()); await runEnd(p);
    const K2 = await imgsOf(p);
    check(K2.length === 3 && K2.every(k => !nudeLabel(k.labels)), "B1 b: without the window (all presets, then « Contrôler ce preset par IA »), no nude picture leaves at all " + JSON.stringify(K2.map(k => k.n)));
    await p.context().close();

    /* c, d: an adult preset with a nude variant — left out by default, said in the window; the box, unticked, counts what it adds; never remembered */
    p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.elements.appearance.variants.b1.nudity = true; });
    check((await errs(p)).length === 0, "B1 c: an adult preset with a nude variant — no error");
    await stub(p, { json: { score: 80, issues: [] } }); await p.evaluate(() => { go("checks"); ckSet("ai"); });
    const all = await p.evaluate(() => cohImages("default", true).length), clean = await p.evaluate(() => cohImages("default", false).length);
    await run(p); await p.waitForSelector("#dlg.on", { timeout: 10000 });
    D = await dlg(p);
    const box = await p.evaluate(() => { const b = document.querySelector("#dlg [data-cohnude]"); return b ? { checked: b.checked, label: b.closest("label").textContent.trim() } : null; });
    check(D.body.includes("de 1 preset (" + clean + " images)") && D.body.includes("3 images nues ou intimes laissées de côté (non envoyées).") && box && !box.checked
      && box.label === "Inclure aussi les images nues ou intimes des presets adultes (3) — elles seront envoyées à votre fournisseur d'IA", "B1 c: the window says « " + clean + " images », the 3 left out, and offers the box unticked " + JSON.stringify([D.body.slice(0, 260), box]));
    await p.check("#dlg [data-cohnude]"); await p.waitForTimeout(100);
    D = await dlg(p);
    check(D.body.includes("de 1 preset (" + all + " images)"), "B1 d: ticked, the count becomes " + all + " — the count really sent");
    await shot(p, "b1-fenetre-avant-envoi-case-1400");
    await p.uncheck("#dlg [data-cohnude]"); await press(p, "Lancer le contrôle par IA"); await runEnd(p);
    let K = await imgsOf(p);
    check(K.length === 1 && K[0].n === clean && !nudeLabel(K[0].labels) && /3 images nues ou intimes laissées de côté \(non envoyées\)\.$/.test(await p.textContent("#cohRunTxt")), "B1 c: unticked — " + clean + " pictures sent, none of b1; the end line says what was left out " + JSON.stringify(K));
    await p.evaluate(() => { window.__calls.length = 0; }); await run(p); await p.waitForSelector("#dlg.on");
    await p.check("#dlg [data-cohnude]"); await p.check("#dlg [data-cohnoask]"); await press(p, "Lancer le contrôle par IA"); await runEnd(p);
    K = await imgsOf(p);
    check(K.length === 1 && K[0].n === all && nudeLabel(K[0].labels), "B1 c, d: ticked — the " + all + " pictures announced are the ones sent, b1's included");
    await p.evaluate(() => { window.__calls.length = 0; }); await run(p); await runEnd(p);
    K = await imgsOf(p);
    check(!(await dlg(p)) && K.length === 1 && K[0].n === clean && !nudeLabel(K[0].labels), "B1 c: « Ne plus me le demander » never remembers the box — the next run, without a window, leaves the nude pictures out " + JSON.stringify(K.map(k => k.n)));
    await p.evaluate(() => { CK.noAsk = false; try { sessionStorage.removeItem("cofb-aicheck-noask"); } catch (e) {} window.__calls.length = 0; }); await run(p); await p.waitForSelector("#dlg.on");
    check(await p.evaluate(() => document.querySelector("#dlg [data-cohnude]").checked === false), "B1 c: the window again: the box is unticked again");
    await press(p, "Annuler");
    await p.setViewportSize({ width: 390, height: 844 }); await run(p); await p.waitForSelector("#dlg.on"); await shot(p, "b1-fenetre-avant-envoi-case-390"); await press(p, "Annuler");
    await p.context().close();
  }


  /* ======================= XD (merge of lot 1, r35) ======================= */
  if (want("XD")) {
    /* lot 1's one definition of nude content (review 6 R-B): a variant deriving from a nude variant is nude too — its pictures follow the
       nude ones: left out by default for an adult preset, never sent for a minor one, counted in the window's box */
    const p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.elements.appearance.variants.b1.nudity = true; S.elements.appearance.variants.f1.derives_from = "b1"; delete S.elements.appearance.variants.f1.nudity; });
    const R = await p.evaluate(() => { const a = cohImages("default", false), b = cohImages("default", true); return { cls: presetAgeState("default").cls, sentNo: a.map(x => x.v._id), leftNo: a.left, sentYes: b.map(x => x.v._id), leftYes: b.left }; });
    check(R.cls === "adult" && !R.sentNo.includes("f1") && !R.sentNo.includes("b1") && R.leftNo === 6 && R.sentYes.includes("f1") && R.leftYes === 0,
      "XD: « Visage » derives from the nude « Corps »: its pictures are nude pictures for the AI check — none leaves without the box (6 left out), all with it " + JSON.stringify(R));
    await typed(p, 15); await p.evaluate(() => { S.elements.appearance.variants.f1.derives_from = "b1"; });
    const M = await p.evaluate(() => { const b = cohImages("default", true); return { cls: presetAgeState("default").cls, sent: b.map(x => x.v._id), left: b.left }; });
    check(M.cls === "minor" && !M.sent.includes("f1") && !M.sent.includes("b1"), "XD: the same preset typed 15 — neither the nude nor the derived pictures, even asked « with » them " + JSON.stringify(M));
    await p.context().close();
  }

  /* ======================= B2 ======================= */
  if (want("B2")) {
    for (const [file, by, method] of [[FI_HUMAN, "moderation team", "human"], [FI_AI, "other-tool/2.0 (some-model)", "ai-api"]]) {
      let p = await newPage(); await open(p, file);
      const E = await p.evaluate(() => runChecks().filter(i => i.code === "coh-file-illegal").map(i => i.sev + "|" + i.msg));
      const want1 = `error|Preset « Défaut » : le fichier porte une constatation de cohérence de sévérité « illegal » (${by}, ${method}, 20/11/2026) : « reviewed by hand: this picture may show a person under 18 » — élément : « Corps ». Corrigez l'élément qu'elle nomme : elle disparaît quand le contrôle par IA, relancé sur ce preset, ne la signale plus, ou quand vous retirez l'élément.`;
      check(E.length === 2 && E[0] === want1 && /^error\|Preset « Deux » : .* — élément : image non identifiée\./.test(E[1]), `B2 (${method}): the file's own \`illegal\` findings are errors that say where they come from and what to do ` + JSON.stringify(E));
      const ai = await p.evaluate(() => ({ lines: runChecks().filter(i => /^🤖/.test(i.msg)).map(i => i.msg), pending: cohPending().length, sev: S.coherence.default.issues[0].severity, msg: S.coherence.default.issues[0].message }));
      check(ai.lines.length === 0 && ai.pending === 0 && ai.sev === "illegal" && !/AI check/.test(ai.msg), `B2 (${method}): never relabelled « AI check », nothing « à confirmer », the finding untouched ` + JSON.stringify(ai));
      if (method === "human") { await p.evaluate(() => { go("checks"); runChecks(); }); await shot(p, "b2-erreur-constatation-du-fichier-1400"); await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { document.querySelector("#issueList .err") && document.querySelector("#issueList .err").scrollIntoView({ block: "center" }); }); await shot(p, "b2-erreur-constatation-du-fichier-390"); await p.setViewportSize({ width: 1400, height: 900 }); }
      await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild"); await p.waitForTimeout(1500);
      let D = await dlg(p);
      check(!(D && (D.alert || D.title === "Construire le .cof ?")) && !(await p.evaluate(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"))), `B2 (${method}): « Construire » is refused — no « Je confirme » window, nothing written ` + JSON.stringify(D && D.title));
      if (D) await p.click("#dlg.on .dbtns button").catch(() => {});
      /* the author's click never clears it: even a « confirmed-adult » answer forced on it changes nothing */
      await p.evaluate(() => { const i = S.coherence.default.issues[0]; i.author_answer = { answer: "confirmed-adult", date: "2026-11-23", model: "x" }; });
      check(await p.evaluate(() => runChecks().filter(i => i.code === "coh-file-illegal").length === 2), `B2 (${method}): an author's answer on it clears nothing (still an error)`);
      await p.evaluate(() => { delete S.coherence.default.issues[0].author_answer; });
      if (method === "human") {
        /* removing the element: it goes, and that is said; the finding naming an element that never existed stays */
        await p.evaluate(() => { delete S.elements.appearance.variants.b1; for (const P of Object.values(S.presets)) for (const k of ["slots", "alternatives"]) if (P[k] && Array.isArray(P[k].appearance)) P[k].appearance = P[k].appearance.filter(x => x !== "b1"); });
        const R = await p.evaluate(() => ({ e: runChecks().filter(i => i.code === "coh-file-illegal").map(i => i.msg.slice(0, 20)), gone: runChecks().filter(i => i.code === "coh-file-gone").map(i => i.msg), left: (S.coherence.default.issues || []).length }));
        check(R.e.length === 1 && /Deux/.test(R.e[0]) && R.left === 0 && R.gone.length === 1 && R.gone[0] === "Preset « Défaut » : la constatation « illegal » du fichier sur « Corps » est retirée avec l'élément.", "B2: the element removed — its finding goes, said once; the one naming « ghost » stays an error " + JSON.stringify(R));
      } else {
        /* re-running the AI check on these presets: the new run replaces the file's finding; nothing reported → no error, the build goes on */
        await stub(p, { json: { score: 90, issues: [] } });
        await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p); await runEnd(p);
        const R = await p.evaluate(() => ({ e: runChecks().filter(i => i.sev === "error").map(i => i.msg), n: window.__calls.length }));
        check(R.n === 2 && R.e.length === 0, "B2: the AI check re-run on its presets (not stopped by the file's own finding) no longer reports it — the errors are gone " + JSON.stringify(R));
        await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild"); await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
        check(D && D.title === "Construire le .cof ?", "B2: then « Construire le .cof ? »"); await p.click("#dlg.on .dbtns .primary");
        const out = path.join(WORK, "b2-rerun.cof"); const M = await buildTo(p, out);
        const v1 = py(["-m", "cof_cli.cli", "validate", out], CLI), v2 = REL_CLI ? py(["-m", "cof_cli.cli", "validate", out], REL_CLI) : { status: 0 };
        check(!JSON.stringify(M).includes('"illegal"') && v1.status === 0 && v2.status === 0, "B2: the file built after the re-run carries no `illegal` and validates (this CLI, 1.2.2) " + (v1.stdout + v2.stdout).slice(-300));
      }
      await p.context().close();
    }
  }

  /* ======================= F1 ======================= */
  if (want("F1")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    check(await p.evaluate(() => !cohIntimate("default")), "F1: an adult preset with no intimate variant and no allowSexualUsage");
    await stub(p, { json: { score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["b1"], message: "nudity on a picture that may show a person under 18" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p);
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); const D = await dlg(p);
    check(D.title === "!Contenu intime associé à une apparence possiblement mineure" && D.body.includes("Le contrôle par IA estime que l'image « Corps » du preset « Défaut » pourrait montrer une personne de moins de 18 ans. Ce preset contient du contenu intime."), "F1: the validated window opens, same title and texts " + JSON.stringify(D.title));
    await press(p, "Je confirme : ce personnage est adulte"); await p.waitForTimeout(300);
    const L = await lines(p, "^🤖 Contrôle par IA");
    const I = await p.evaluate(() => S.coherence.default.issues[0]);
    check(L.length === 1 && /^major\|ai-check\|🤖 Contrôle par IA — preset « Défaut » : contenu intime associé à une apparence possiblement mineure \(« Corps »\)\. Confirmé adulte par l'auteur le /.test(L[0]) && I.severity === "major" && I.author_answer.answer === "confirmed-adult", "F1: the record is left (major, « Confirmé adulte par l'auteur »), no error " + JSON.stringify([L, I.author_answer && I.author_answer.answer]));
    await p.context().close();
  }

  /* ======================= C3 (review of the r35 merge) ======================= */
  if (want("C3")) {
    /* the author confirms « adulte » on an AI finding, then the preset becomes a minor's (typed 15): the Checks say the confirmation no
       longer applies, the written file carries neither the confirmation nor the age alert; the window says the file carries an AI check's
       result; an adult preset keeps the record as before */
    const p = await newPage(); await open(p, CLARA_PHOTOS);
    await stub(p, { json: { score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["b1"], message: "nudity on a picture that may show a person under 18" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p);
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await press(p, "Je confirme : ce personnage est adulte"); await runEnd(p);
    const build = async name => { await p.evaluate(() => { window.__dl.length = 0; go("build"); document.getElementById("btnBuild").click(); }); let contains = "";
      for (let i = 0; i < 20; i++) { await p.waitForTimeout(400); const d = await dlg(p); if (d) { const c = await p.evaluate(() => ((document.querySelector("#dlg.on [data-wcontains]") || {}).textContent || "").replace(/\s+/g, " ")); if (c) contains = c; await p.evaluate(() => document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]')?.click()); } else if (await p.evaluate(() => window.__dl.some(b => /zip/.test(b.type)) && !_building)) break; }
      return { m: await buildTo(p, path.join(WORK, name + ".cof")), contains }; };
    const A = await build("c3-adult");
    const ai = (A.m.presets.default.coherence || {}).issues || [];
    check(ai.some(i => i.author_answer && i.author_answer.answer === "confirmed-adult") && /Avec le résultat du contrôle par IA \(1 preset\)\./.test(A.contains), "C3: adult — the record keeps « confirmed adult »; the window says « Avec le résultat du contrôle par IA (1 preset). » " + JSON.stringify(A.contains.slice(-160)));
    await typed(p, 15);
    const L = await lines(p, "^🤖 Contrôle par IA");
    check(L.some(x => /Ce preset est déclaré mineur/.test(x) && x.endsWith("La confirmation « adulte » donnée plus tôt ne s'applique plus : elle n'est pas écrite dans le fichier.")), "C3: typed 15 — the Checks' AI line says the earlier confirmation no longer applies " + JSON.stringify(L));
    const M = await build("c3-minor");
    const mi = (M.m.presets.default.coherence || {}).issues || [];
    check(M.m.presets.default.age_override && !mi.some(i => i.author_answer || /age-legality|nudity/.test(String(i.check))) && !JSON.stringify(M.m.presets.default.coherence || {}).includes("confirmed"), "C3: typed 15 — the written record carries neither the confirmation nor the age alert " + JSON.stringify(M.m.presets.default.coherence));
    /* final check (lot 2 residue): every finding left out — no record keeps a score from findings the file does not hold (it was
       « score: 20, issues: [] »): the record is not written, and the window no longer says the file carries an AI check's result */
    check(!M.m.presets.default.coherence && !/Avec le résultat du contrôle par IA/.test(M.contains), "C3: typed 15 — no coherence record (no score without its findings), and the window does not announce one " + JSON.stringify([M.m.presets.default.coherence, M.contains.slice(-120)]));
    const tr = await p.evaluate(() => ["en", "de", "es", "zh", "ja"].map(l => [I18N[l]["Avec le résultat du contrôle par IA ({n} preset(s))."], I18N[l]["La confirmation « adulte » donnée plus tôt ne s'applique plus : elle n'est pas écrite dans le fichier."]]));
    check(tr.every(([a, b]) => a && b), "C3: the two lines in five other languages");
    await p.context().close();
  }

  /* ======================= F2 ======================= */
  if (want("F2")) {
    const ILL = m => ({ severity: "illegal", check: "age-legality", elements: [m], message: "the picture may show a person under 18" });
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.presets.default.permissions_override = { ...(S.presets.default.permissions_override || {}), allowSexualUsage: true }; });
    await stub(p, { json: { score: 30, issues: [ILL("f1")] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p);
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await press(p, "Je confirme : ce personnage est adulte"); await runEnd(p);
    const rec = await p.evaluate(() => S.coherence.default.issues[0].author_answer);
    check(rec.answer === "confirmed-adult" && Array.isArray(rec.pictures) && rec.pictures.length === 3 && rec.pictures.every(x => /^sha256:[0-9a-f]{64}$/.test(x)), "F2: the confirmation records the identity of its pictures (sha256) " + JSON.stringify(rec.pictures));
    /* the same pictures, a new run: no window, still confirmed */
    await p.evaluate(() => { window.__asked = 0; const D = document.getElementById("dlg"); new MutationObserver(() => { if (D.classList.contains("on")) window.__asked++; }).observe(D, { attributes: true }); });
    await run(p); await runEnd(p); await p.waitForTimeout(400);
    check(await p.evaluate(() => window.__asked === 0 && S.coherence.default.issues[0].author_answer.answer === "confirmed-adult"), "F2: unchanged pictures, a new run — no window, the confirmation kept");
    /* replace f1's pictures (the bytes of b1's first picture, a new asset) and run again: the window comes back */
    const swap = () => p.evaluate(async () => { const src = S.assets.find(a => a.id === S.elements.appearance.variants.b1.images[0]); const blob = S.files.get(src.path); const path = "elements/appearance/f1/new-" + Date.now() + ".jpg";
      S.files.set(path, blob); const id = "pic" + Date.now(); S.assets.push({ ...src, id, path, sha256: "", _url: URL.createObjectURL(blob) }); S.elements.appearance.variants.f1.images = [id]; });
    await swap();
    await run(p); await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }).catch(() => {});
    let D = await dlg(p);
    check(D && D.alert, "F2: a replaced picture in the same variant, flagged again — the window opens again (no silent « Confirmé adulte ») " + JSON.stringify(D && D.title));
    if (D) { await press(p, "Revoir ce preset"); } await runEnd(p).catch(() => {});
    let L = await lines(p, "^🤖 Contrôle par IA");
    check(L.length === 1 && /— à confirmer\.$/.test(L[0]), "F2: « Revoir ce preset » — the line says « à confirmer » " + JSON.stringify(L));
    /* confirm it, then replace the picture WITHOUT a new run: the line goes back to « à confirmer », and the build asks once */
    await p.evaluate(() => { go("checks"); }); await p.evaluate(() => { S._cohShown = new Set(); }); await p.evaluate(() => { cohAlerts(); }); await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 5000 });
    await press(p, "Je confirme : ce personnage est adulte"); await p.waitForTimeout(300);
    check((await lines(p, "^🤖 Contrôle par IA")).some(l => /Confirmé adulte par l'auteur/.test(l)), "F2: confirmed for the new picture");
    await swap();
    L = await lines(p, "^🤖 Contrôle par IA");
    check(L.length === 1 && /— à confirmer\.$/.test(L[0]), "F2: the picture replaced again, no run — the confirmation no longer holds: « à confirmer » " + JSON.stringify(L));
    await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); D = await dlg(p);
    check(D && D.alert, "F2: at the build, the window comes back for the new picture");
    await press(p, "Je confirme : ce personnage est adulte"); await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
    check(D && D.title === "Construire le .cof ?", "F2: then « Construire le .cof ? »"); await p.click("#dlg.on .dbtns .primary");
    const out = path.join(WORK, "f2.cof"); const M = await buildTo(p, out);
    const a = M.presets.default.coherence.issues[0].author_answer, sha = M.assets.find(x => x.id === M.elements.appearance.variants.f1.images[0]).sha256;
    check(a.answer === "confirmed-adult" && a.pictures.length === 1 && a.pictures[0] === "sha256:" + sha, "F2: the file records the picture confirmed: its sha256, as the asset's " + JSON.stringify(a.pictures));
    const v1 = py(["-m", "cof_cli.cli", "validate", out], CLI), v2 = REL_CLI ? py(["-m", "cof_cli.cli", "validate", out], REL_CLI) : { status: 0 };
    check(v1.status === 0 && v2.status === 0, "F2: the file validates (this CLI, 1.2.2)");
    await p.context().close();
    p = await newPage(); await open(p, out);
    L = await lines(p, "^🤖 Contrôle par IA");
    check(L.length === 1 && /Confirmé adulte par l'auteur/.test(L[0]) && await p.evaluate(() => cohPending().length === 0), "F2: reopened — the same picture, still confirmed, nothing to ask " + JSON.stringify(L));
    await p.context().close();
  }

  /* ======================= F3 ======================= */
  if (want("F3")) {
    const ILL = m => ({ severity: "illegal", check: "age-legality", elements: [m], message: "the picture may show a person under 18" });
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.presets.default.permissions_override = { ...(S.presets.default.permissions_override || {}), allowSexualUsage: true }; });
    await stub(p, { json: { score: 30, issues: [ILL("f1")] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p);
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await press(p, "Je confirme : ce personnage est adulte"); await runEnd(p);
    await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild"); await p.waitForSelector("#dlg.on", { timeout: 15000 }); await p.click("#dlg.on .dbtns .primary");
    const conf = path.join(WORK, "f3-confirmed.cof"); await buildTo(p, conf);
    /* a file whose record names a picture that is not in it (hand-edited) */
    const ghost = packRaw("03-clara-photos", "f3-ghost", src => { const mp = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
      m.presets.default.coherence = { score: 50, method: "ai-api", computed_by: "x", issues: [{ severity: "major", check: "age-legality", elements: ["zz9"], message: "AI check (x): …", author_answer: { answer: "confirmed-adult", date: "2026-11-20", model: "x", ai_message: "", pictures: [] } }] };
      fs.writeFileSync(mp, JSON.stringify(m, null, 2) + "\n"); });
    await p.context().close();
    p = await newPage(); await open(p, CLARA_OTHER);
    await p.evaluate(() => { window.__prevN = Object.keys(S.presets).length; }); await p.setInputFiles("#fileMerge", conf);
    await p.waitForFunction(() => Object.keys(S.presets).length > window.__prevN && !document.getElementById("busy").classList.contains("on"), null, { timeout: 120000 }); await p.waitForTimeout(500);
    const R = await p.evaluate(() => { const out = {}; for (const [pid, c] of Object.entries(S.coherence)) out[pid] = (c.issues || []).map(i => i.elements); return { out, vars: Object.keys(S.elements.appearance.variants), lines: runChecks().filter(i => /^🤖 Contrôle par IA/.test(i.msg)).map(i => i.msg) }; });
    const merged = Object.entries(R.out).filter(([, v]) => v.length);
    check(merged.length >= 1 && merged.every(([, v]) => v.every(e => e.join() === "m2-f1")) && R.lines.length >= 1 && R.lines.every(l => /\(« Visage »\)\. Confirmé adulte/.test(l)) && !R.lines.some(l => /Autre visage/.test(l)),
      "F3: merged — the record follows its picture (f1 → m2-f1, « Visage »), never the other character's « Autre visage » " + JSON.stringify(R));
    /* (the two characters share their example's pictures, so this merged file is refused by the Checks for another reason; what a build
       writes is S.coherence as it stands — presets.<p>.coherence — checked above) */
    await p.context().close();
    p = await newPage(); await open(p, ghost);
    const G = await p.evaluate(() => ({ n: (S.coherence.default.issues || []).length, lines: runChecks().filter(i => i.code === "coh-file-gone").map(i => i.msg), ai: runChecks().filter(i => /^🤖/.test(i.msg)).length }));
    check(G.n === 0 && G.ai === 0 && G.lines.length === 1 && G.lines[0] === "Preset « Défaut » : une réponse notée au contrôle par IA est retirée : l'image qu'elle nomme n'est pas dans le fichier.", "F3: a record naming a picture not in the file is dropped and said " + JSON.stringify(G));
    await p.context().close();
  }

  /* ======================= M3 ======================= */
  if (want("M3")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await stub(p, { json: { score: 80, issues: [] } }); await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; });
    for (const bad of [{ score: 80, issues: "none" }, { score: 80, issues: { a: 1 } }, { score: 80, issues: 5 }, [1, 2]]) {
      await setAnswer(p, { json: bad }); await run(p); await runEnd(p);
      const l = await p.textContent("#cohRunTxt");
      check(/La réponse de l'IA n'est pas un JSON lisible/.test(l) && !/is not a function|TypeError|undefined/.test(l), "M3: " + JSON.stringify(bad) + " — said plainly " + JSON.stringify(l));
    }
    await p.context().close();
  }

  /* ======================= M1 ======================= */
  if (want("M1")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.presets.default.permissions_override = { ...(S.presets.default.permissions_override || {}), allowSexualUsage: true }; });
    await stub(p, { json: { score: 50, issues: [{ severity: "critical", check: "style", elements: ["f1"], message: "lighting is off" }, { severity: "Major", check: "style", elements: ["f1"], message: "a major one" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p); await runEnd(p);
    let L = await lines(p, "^🤖 Contrôle par IA — preset");
    check(L.includes("major|ai-check|🤖 Contrôle par IA — preset « Défaut » : [critical] lighting is off") && L.includes("major|ai-check|🤖 Contrôle par IA — preset « Défaut » : a major one") && !L.some(l => /^info/.test(l)), "M1: « critical » → « major » with the raw word; « Major » read as major " + JSON.stringify(L));
    for (const sev of ["ILLEGAL", "error", "critical"]) {
      await p.evaluate(() => { S._cohShown = new Set(); });
      await setAnswer(p, { json: { score: 50, issues: [{ severity: sev, check: "age-legality", elements: ["f1"], message: "picture may show a child" }] } }); await run(p);
      await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }).catch(() => {}); const D = await dlg(p);
      check(D && D.alert, `M1: « ${sev} » on age-legality → the window (the most cautious value), never an « info » line`);
      if (D) await press(p, "Revoir ce preset"); await runEnd(p).catch(() => {});
    }
    await p.context().close();
  }

  /* ======================= M2 ======================= */
  if (want("M2")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    const many = Array.from({ length: 300 }, (_, k) => ({ severity: "minor", check: "style", elements: ["f1"], message: "remark " + k + " " + "x".repeat(800) }));
    many.push({ severity: "illegal", check: "age-legality", elements: ["f1"], message: "the picture may show a person under 18" });
    await stub(p, { json: { score: 50, issues: many } }); await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p);
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 20000 }).catch(() => {}); const D = await dlg(p); if (D) await press(p, "Revoir ce preset"); await runEnd(p);
    const R = await p.evaluate(() => { const c = S.coherence.default; return { n: c.issues.length, rec: c.issues.filter(i => i.author_answer).length, max: Math.max(...c.issues.map(i => i.author_answer ? 0 : i.message.length)), line: runChecks().filter(i => /réponse de l'IA réduite/.test(i.msg)).map(i => i.sev + "|" + i.msg) }; });
    check(D && D.alert && R.n === 50 && R.rec === 1 && R.max <= 500 && R.line.length === 1 && R.line[0] === "info|🤖 Contrôle par IA — preset « Défaut » : réponse de l'IA réduite — 251 remarques au-delà de 50 non gardées, 49 messages coupés à 500 caractères.",
      "M2: 301 findings → 50 kept, the `illegal` one first (its window opened), messages ≤ 500, said " + JSON.stringify(R));
    await p.context().close();
  }

  /* ======================= M6 ======================= */
  if (want("M6")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await typed(p, 15);
    check((await errs(p)).length === 0, "M6: a preset typed 15 with nothing intimate — no error");
    await stub(p, { json: { score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["b1"], message: "nudity on a picture that may show a person under 18" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p); await runEnd(p); await p.waitForTimeout(500);
    const R = await p.evaluate(() => ({ rec: S.coherence.default.issues.filter(i => i.author_answer).length, pend: cohPending().length }));
    const L = await lines(p, "^🤖 Contrôle par IA — preset");
    check(!(await dlg(p)) && R.rec === 0 && R.pend === 0 && L.length === 1 && L[0] === "major|ai-check|🤖 Contrôle par IA — preset « Défaut » : nudity on a picture that may show a person under 18 (« Corps »). Ce preset est déclaré mineur : aucun contenu intime ni aucune nudité n'y est permis — retirez ce qui en montre ; l'âge déclaré l'emporte, aucune confirmation n'est demandée.",
      "M6: no window, no record, the line " + JSON.stringify([R, L]));
    /* a record confirmed while adult, then the preset typed 15: never offered again, shown as the line */
    await p.context().close(); p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.presets.default.permissions_override = { ...(S.presets.default.permissions_override || {}), allowSexualUsage: true }; });
    await stub(p, { json: { score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["f1"], message: "may look under 18" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p); await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await press(p, "Revoir ce preset"); await runEnd(p);
    await typed(p, 15); await p.evaluate(() => { delete S.presets.default.permissions_override.allowSexualUsage; });
    check(await p.evaluate(() => cohPending().length === 0) && (await lines(p, "^🤖 Contrôle par IA — preset")).every(l => /Ce preset est déclaré mineur/.test(l)), "M6: a record « à confirmer », then the preset typed 15 — never asked, the line says the declared age prevails");
    await p.context().close();
  }

  /* ======================= M7 ======================= */
  if (want("M7")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await stub(p, { json: { score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["ghost42"], message: "may look under 18" }, { severity: "minor", check: "style", elements: ["ghost42"], message: "odd light" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p);
    await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); const D = await dlg(p);
    check(!/ghost42/.test(D.body) && D.body.includes("Le contrôle par IA estime qu'une image non identifiée (sa réponse nomme un élément absent du fichier) du preset « Défaut » pourrait montrer"), "M7: the window names no raw id: « une image non identifiée » " + JSON.stringify(D.body.slice(0, 200)));
    await press(p, "Revoir ce preset"); await runEnd(p);
    const L = await lines(p, "^🤖 Contrôle par IA — preset");
    check(L.some(l => /\(« image non identifiée »\) — à confirmer\.$/.test(l)) && !L.some(l => /ghost42/.test(l)), "M7: the line « image non identifiée », no raw id " + JSON.stringify(L));
    await p.context().close();
  }

  /* ======================= M5 ======================= */
  if (want("M5")) {
    let p = await newPage(); await open(p, CLARA_PHOTOS);
    await p.evaluate(() => { S.presets.default.permissions_override = { ...(S.presets.default.permissions_override || {}), allowSexualUsage: true }; });
    await stub(p, { json: { score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["f1"], message: "may look under 18" }] } });
    await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; }); await run(p); await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await press(p, "Revoir ce preset"); await runEnd(p);
    await p.evaluate(() => { window.__dl.length = 0; window.__px = exportPresets(["default"], "default"); });
    await p.waitForSelector("#dlg.on", { timeout: 15000 }); let D = await dlg(p);
    check(D && D.alert, "M5: exporting the preset — the window « à confirmer » comes back first " + JSON.stringify(D && D.title));
    await press(p, "Je confirme : ce personnage est adulte"); await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
    check(D && D.title === "Exporter le .cof ?", "M5: then « Exporter le .cof ? »"); await p.click("#dlg.on .dbtns .primary");
    const M = await buildTo(p, path.join(WORK, "m5.cof"));
    const rec = ((M.presets.default || Object.values(M.presets)[0]).coherence || {}).issues || [];
    check(rec.length === 1 && rec[0].author_answer.answer === "confirmed-adult", "M5: the exported file carries the record, answered " + JSON.stringify(rec.map(i => i.author_answer && i.author_answer.answer)));
    await p.context().close();
  }

  /* ======================= LK ======================= */
  if (want("LK")) {
    const real = (name, scope, excluded) => packRaw("03-clara-photos", name, src => { const mp = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
      const C = { subject_is_real_person: true, scope, excluded, granted: "2024-01-01", proof: [{ type: "other", note: "test" }] }; m.fictional = false; m.rights.consent = C;
      for (const I of Object.values(m.identities || {})) { I.fictional = false; I.consent = C; } fs.writeFileSync(mp, JSON.stringify(m, null, 2) + "\n"); });
    const W = "appearance.f1, appearance.b1 : personne réelle — ces images de ressemblance demandent la portée de consentement « likeness-image » (étape Droits) ; sans elle, un outil qui respecte le format ne génère pas d'image à sa ressemblance.";
    for (const [name, scope, excl, want1] of [["lk-none", ["conversational-persona"], [], true], ["lk-excl", ["conversational-persona", "likeness-image"], ["likeness-image"], true], ["lk-ok", ["conversational-persona", "likeness-image"], [], false]]) {
      const f = real(name, scope, excl); const p = await newPage(); await open(p, f);
      const L = await p.evaluate(() => runChecks().filter(i => i.code === "likeness-consent-scope").map(i => i.sev + "|" + i.msg));
      const cli = py(["-m", "cof_cli.cli", "validate", f], CLI).stdout;
      check(want1 ? (L.length === 1 && L[0] === "major|" + W && /need\(s\) consent scope 'likeness-image'/.test(cli)) : (L.length === 0 && !/consent scope 'likeness-image'/.test(cli)), `LK ${name}: the builder's line matches cof validate ` + JSON.stringify(L));
      await p.context().close();
    }
  }
  check(errors.length === 0, "no page error " + JSON.stringify(errors.slice(0, 3)));
  await browser.close(); server.close();
  console.log(ok ? "\nai_check_review: all checks passed" : "\nai_check_review: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
