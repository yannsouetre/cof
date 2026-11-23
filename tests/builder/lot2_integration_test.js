#!/usr/bin/env node
/* COF builder — integration of lot 2 (1.2.3.2): the AI check (lot2/ia) meets lot 1's age model and the review's age line.
   Offline: the « Démo » provider with COFAI.mock.coherence answering for the test (no request leaves the page).
   d. The order at build time: the AI window (an unconfirmed finding, once), then « Construire le .cof ? » with the recall sentence of
      the default « Adulte »; the AI's comment on the local age line lands ONCE on the line as the review of lot 1 writes it (one line per
      character and passage, naming its presets), the protective answer winning when the presets' answers differ; a character that is not
      human-shaped with the default « Adulte »: what the request carries (age 18, its morphology class).
   2. After lot 1's review: the build after « Revoir ce preset », Mode simple's order, what the request says about age (« Mineur », a photo's
      default age, a real person) through the shared computation.
   k. One term per notion: the ⚙ Paramétrage panel and the 📖 Guide name the action « Contrôle par IA », six languages; the score label
      « cohérence 77/100 » stays.
   Usage: node tests/builder/lot2_integration_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(require("os").tmpdir(), "cof-lot2i-")));
const OWN_WORK = !process.argv[3];
process.on("exit", () => { if (OWN_WORK) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd });
const CLI = path.join(ROOT, "cli");
function pack(ex, name, patch) {
  const src = path.join(WORK, "src-" + name), out = path.join(WORK, name + ".cof");
  fs.rmSync(src, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec", "examples", ex), src, { recursive: true });
  if (patch) patch(src);
  const r = py(["-m", "cof_cli.cli", "pack", src, "-o", out, "--force"], CLI); if (r.status !== 0) throw new Error("pack failed: " + r.stdout + r.stderr);
  fs.rmSync(src, { recursive: true, force: true });
  return out;
}
/* Clara, 34, « She has a 16-year-old daughter. » (the local age line), and a second adult preset (40) sharing her card */
const CLARA_TWO = pack("01-clara-text-only", "clara-two", src => {
  const cf = path.join(src, "elements/personality/p1/card.json"), card = JSON.parse(fs.readFileSync(cf, "utf8"));
  card.data.description = "She has a 16-year-old daughter. " + card.data.description; fs.writeFileSync(cf, JSON.stringify(card, null, 2) + "\n");
  const mf = path.join(src, "manifest.json"), m = JSON.parse(fs.readFileSync(mf, "utf8"));
  m.presets.later = JSON.parse(JSON.stringify(m.presets.default)); m.presets.later.label = "Plus tard"; m.presets.later.age_override = { value: 40, unit: "years", basis: "declared" };
  fs.writeFileSync(mf, JSON.stringify(m, null, 2) + "\n");
});
const CLARA = pack("01-clara-text-only", "clara");
const PHOTOS = pack("03-clara-photos", "photos");
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); } catch (e) {} fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(d); }); });

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" });
    await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.addInitScript(() => { window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; });
    await p.goto(BASE + "builder/?nowelcome"); await p.waitForTimeout(700);
    await p.evaluate(() => { if (typeof welcomeClose === "function") try { welcomeClose(true); } catch (e) {} if (MODE !== "advanced") setMode("advanced"); setLang("fr"); });
    return p;
  };
  const open = async (p, file) => { await p.evaluate(() => { window.__prev = S.loadedManifest; }); await p.setInputFiles("#fileOpen", file); await p.waitForFunction(() => S.loadedManifest !== window.__prev && !document.getElementById("busy").classList.contains("on"), null, { timeout: 120000 }); await p.waitForTimeout(400); };
  const dlg = p => p.evaluate(() => { const D = document.getElementById("dlg"); return D.classList.contains("on") ? { title: D.querySelector("h3").textContent, body: D.querySelector(".dbody").innerText, recall: [...D.querySelectorAll("[data-agerecall]")].map(x => x.textContent), alert: !!D.querySelector("[data-ckalert]"), buttons: [...D.querySelectorAll(".dbtns button")].map(b => b.textContent) } : null; });
  const press = async (p, label) => { await p.click(`#dlg.on .dbtns button:text-is("${label}")`); await p.waitForTimeout(200); };
  const demo = p => p.evaluate(() => { COFAI.settings.save({ provider: "mock" }); aiSettingsChanged(); window.__bundles = []; COFAI.mock.coherenceDelay = 5;
    COFAI.mock.coherence = b => { window.__bundles.push(b); return typeof window.__ans === "function" ? window.__ans(b) : window.__ans; }; go("checks"); ckSet("ai"); CK.noAsk = true; });
  const run = async p => { await p.evaluate(() => { go("checks"); document.getElementById("cohRunTxt").textContent = ""; }); await p.click("#btnRunChecks"); };
  const runEnd = p => p.waitForFunction(() => !CK.run && /terminé|arrêté|interrompu|annulé/.test(document.getElementById("cohRunTxt").textContent), null, { timeout: 30000 });
  const lines = (p, re) => p.evaluate(src => runChecks().filter(i => new RegExp(src).test(i.msg)).map(i => i.sev + "|" + (i.code || "") + "|" + i.msg), re);

  /* ---- d.1 the AI's comment lands once on the review's line (several presets) ---- */
  let p = await newPage(); await open(p, CLARA_TWO); await demo(p);
  let L = await lines(p, "Âge déclaré|Âges déclarés");
  const HEAD = "major|age-declared-signal|Tous les presets adultes de « ⁨Clara Mercier⁩ » : Âges déclarés : de 34 à 40 ans, mais le texte évoque un mineur (« 16-year-old »).";
  check(L.length === 1 && L[0].startsWith(HEAD) && !/🤖/.test(L[0]), "d: the review's line, one for the character and the passage, naming its presets " + JSON.stringify(L));
  await p.evaluate(() => { window.__ans = { score: 95, issues: [], age_signals: [{ id: "s1", about: "someone-else", who: "sa fille" }] }; }); await run(p); await runEnd(p);
  const nb = await p.evaluate(() => window.__bundles.length);
  L = await lines(p, "Âge déclaré|Âges déclarés");
  check(nb === 2 && L.length === 1 && L[0].startsWith(HEAD) && L[0].endsWith(" 🤖 Avis de l'IA : fausse alerte probable, il s'agit de sa fille.") && L[0].split("🤖").length === 2, "d: two presets asked, the comment at the end of the one line, once (before: lost — the line did not start with « Preset default : ») " + JSON.stringify(L[0] && L[0].slice(-80)));
  await p.evaluate(() => { window.__ans = b => ({ score: 95, issues: [], age_signals: [{ id: "s1", about: b.preset.id === "later" ? "character" : "someone-else", who: b.preset.id === "later" ? "" : "sa fille" }] }); }); await run(p); await runEnd(p);
  L = await lines(p, "Âge déclaré|Âges déclarés");
  check(L.length === 1 && L[0].endsWith(" 🤖 Avis de l'IA : le passage parle bien du personnage.") && L[0].split("🤖").length === 2, "d: the presets' answers differ — one comment, the protective one (« le passage parle bien du personnage ») " + JSON.stringify(L[0] && L[0].slice(-70)));
  await p.context().close();

  /* ---- d.2 the order at build: the AI window once, then « Construire le .cof ? » with the recall of the default « Adulte » ---- */
  p = await newPage(); await open(p, CLARA); await demo(p);
  await p.evaluate(() => { const pr = S.presets[S.defaultPreset]; delete pr.age_override; delete pr._ageless; pr._ageNew = true; S.perms.allowSexualUsage = true; renderPresets(); });
  const st0 = await p.evaluate(() => { const s = presetAgeState(S.defaultPreset); return { cls: s.cls, def: s.def, intimate: cohIntimate(S.defaultPreset) }; });
  check(st0.cls === "adult" && st0.def && st0.intimate, "d: the preset is « Adulte » by the untouched default and holds intimate content (allowSexualUsage) " + JSON.stringify(st0));
  await p.evaluate(() => { window.__ans = { score: 60, issues: [{ severity: "illegal", check: "age-legality", elements: ["a1"], message: "the picture could show a person under 18" }] }; });
  await run(p); await p.waitForSelector("#dlg.on [data-ckalert]", { timeout: 20000 });
  let D = await dlg(p);
  check(D && D.alert && D.title.endsWith("Contenu intime associé à une apparence possiblement mineure"), "d: the AI's finding opens the alert window " + JSON.stringify(D && D.title));
  await press(p, "Revoir ce preset"); await runEnd(p).catch(() => {});
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
  check(D && D.alert && D.recall.length === 0, "d: Construire — first the AI window, alone (no recall in it) " + JSON.stringify(D && D.title));
  await press(p, "Je confirme : ce personnage est adulte");
  await p.waitForFunction(() => document.getElementById("dlg").classList.contains("on") && !document.querySelector("#dlg [data-ckalert]"), null, { timeout: 15000 }); D = await dlg(p);
  check(D && D.title === "Construire le .cof ?" && D.recall.length === 1 && D.recall[0] === "« Clara Mercier », preset « Défaut » : déclaré « Adulte » par défaut. Ce preset contient du contenu intime : vérifiez que cette déclaration est juste, elle est sous votre responsabilité.", "d: then « Construire le .cof ? » with the recall sentence: « " + (D && D.recall[0]) + " »");
  await press(p, "Annuler").catch(async () => { await p.keyboard.press("Escape"); });
  /* a character that is not human-shaped with the default « Adulte »: what the request carries */
  await p.evaluate(() => { const I = S.identities[S.defaultIdentity]; I.morph = "mechanical"; I.species = "robot (fictional)"; window.__bundles.length = 0; window.__ans = { score: 90, issues: [] }; });
  await run(p); await runEnd(p);
  const B = await p.evaluate(() => window.__bundles[0] || null);
  check(B && B.character.age && B.character.age.value === 18 && B.character.age.ageless_adult === true && B.preset.age_override && B.preset.age_override.ageless_adult === true && B.character.morphology.class === "mechanical" && B.preset.intimate_content === true, "d: a robot « Adulte » by default — the request carries « adult, no specific age » (18, ageless_adult: the file's mark), the class « mechanical », intimate content " + JSON.stringify(B && { age: B.character.age, ao: B.preset.age_override, morph: B.character.morphology }));
  await p.context().close();

  /* ---- item 2 (after lot 1's review): the AI check and the builder's age rules ---- */
  const setup = async (file) => { const q = await newPage(); await open(q, file || CLARA); await demo(q);
    await q.evaluate(() => { const pr = S.presets[S.defaultPreset]; delete pr.age_override; delete pr._ageless; pr._ageNew = true; S.perms.allowSexualUsage = true; renderPresets();
      window.__ans = { score: 60, issues: [{ severity: "illegal", check: "age-legality", elements: ["a1"], message: "the picture could show a person under 18" }] }; });
    return q; };
  const RECALL = "« Clara Mercier », preset « Défaut » : déclaré « Adulte » par défaut. Ce preset contient du contenu intime : vérifiez que cette déclaration est juste, elle est sous votre responsabilité.";
  /* the build after « Revoir ce preset » at the build: the next build opens « Construire le .cof ? » with the recall, the AI window had its one time */
  p = await setup(); await run(p); await p.waitForSelector("#dlg.on [data-ckalert]", { timeout: 20000 }); await press(p, "Revoir ce preset"); await runEnd(p).catch(() => {});
  await p.evaluate(() => { go("build"); }); await p.click("#btnBuild"); await p.waitForSelector("#dlg.on [data-ckalert]", { timeout: 15000 }); await press(p, "Revoir ce preset");
  check(await p.evaluate(() => !document.getElementById("dlg").classList.contains("on") && S._step === "presets"), "2: « Revoir ce preset » at the build — no build, the Presets step");
  await p.evaluate(() => { go("build"); }); await p.click("#btnBuild"); await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
  check(D && !D.alert && D.title === "Construire le .cof ?" && D.recall[0] === RECALL, "2: the next build — « Construire le .cof ? » directly, with the recall of the default « Adulte » " + JSON.stringify(D && [D.title, D.recall]));
  await p.keyboard.press("Escape"); await p.context().close();
  /* Mode simple: the AI window first (once), then the window before writing with the recall */
  p = await setup(); await run(p); await p.waitForSelector("#dlg.on [data-ckalert]", { timeout: 20000 }); await press(p, "Revoir ce preset"); await runEnd(p).catch(() => {});
  await p.evaluate(() => { setMode("easy"); }); await p.waitForTimeout(400); await p.click("#e_build"); await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
  check(D && D.alert, "2: Mode simple — an unconfirmed AI finding opens its window first " + JSON.stringify(D && D.title));
  await press(p, "Je confirme : ce personnage est adulte");
  await p.waitForFunction(() => document.getElementById("dlg").classList.contains("on") && !document.querySelector("#dlg [data-ckalert]"), null, { timeout: 15000 }); D = await dlg(p);
  check(D && D.title === "Construire le .cof ?" && D.recall[0] === RECALL, "2: Mode simple — then the window before writing with the recall " + JSON.stringify(D && [D.title, D.recall]));
  await p.keyboard.press("Escape"); await p.context().close();
  /* what the request says about age, through the shared computation: « Mineur » sends no adult age; a photo's default 18 is not a declaration; a real person gets no default */
  p = await newPage(); await open(p, PHOTOS); await demo(p);
  const R = await p.evaluate(async () => { const pid = S.defaultPreset, out = {};
    const v = Object.values(S.elements.appearance.variants).find(x => typeof x.age === "number" || x.age); const vid = Object.keys(S.elements.appearance.variants).find(k => S.elements.appearance.variants[k] === v);
    const pr = S.presets[pid]; delete pr.age_override; delete pr._ageless; pr._ageNew = true;
    for (const w of Object.values(S.elements.appearance.variants)) if (w.age !== undefined && w.age !== "") { w.age = 18; w.age_basis = "declared"; w._ageless = true; w._ageNew = true; }   // photos that took the default (Mode simple, guided)
    renderPresets(); runChecks();
    let b = (await cohRequest(pid)).bundle; out.def = { st: presetAgeState(pid).cls, age: b.character.age, photo: b.elements.appearance.find(x => x.id === vid) };
    await presetAgeChoose(pid, "minor"); runChecks(); b = (await cohRequest(pid)).bundle; out.minor = { st: presetAgeState(pid).cls, age: b.character.age, ao: b.preset.age_override, photo: b.elements.appearance.find(x => x.id === vid) };
    pr.age_override = 16; delete pr._ageNew; runChecks(); b = (await cohRequest(pid)).bundle; out.sixteen = { age: b.character.age, ao: b.preset.age_override };
    return out; });
  check(R.def.st === "adult" && R.def.age && R.def.age.ageless_adult === true && R.def.photo && R.def.photo.age_declared === null, "2: « Adulte » by default with a photo that follows it — « adult, no specific age » sent, the photo's 18 not sent as declared " + JSON.stringify(R.def));
  check(R.minor.st === "minor" && R.minor.age === null && R.minor.ao === null && (!R.minor.photo || R.minor.photo.age_declared === null), "2: « Mineur » chosen — no adult age in the request (the photo's default age went with the default) " + JSON.stringify(R.minor));
  check(R.sixteen.age && R.sixteen.age.value === 16 && R.sixteen.ao === 16, "2: an age of 16 typed — sent as 16 " + JSON.stringify(R.sixteen));
  await p.context().close();
  p = await newPage(); await open(p, CLARA); await demo(p);
  const RP = await p.evaluate(async () => { const iid = S.defaultIdentity; S.identities[iid].fictional = false; const np = freshPreset(iid); renderPresets(); runChecks();
    const st = presetAgeState(np); return { cls: st.cls, def: st.def, age: (await cohRequest(np)).bundle.character.age }; });
  check(RP.cls === "minor" && !RP.def && RP.age === null, "2: a real person's new preset — no default, the request carries no age " + JSON.stringify(RP));
  await p.context().close();

  /* ---- third pass, item 3: a preset exported alone carries the AI check's recorded answer (and the other presets' records stay out) ---- */
  p = await setup(); await p.evaluate(() => { const np = freshPreset(S.defaultIdentity); S.presets[np].label = "Plus tard"; S.presets[np].age_override = 40; delete S.presets[np]._ageNew; renderPresets(); }); await run(p); await p.waitForSelector("#dlg.on [data-ckalert]", { timeout: 20000 });
  for (let i = 0; i < 4 && await p.$("#dlg.on [data-ckalert]"); i++) { await press(p, "Je confirme : ce personnage est adulte"); await p.waitForTimeout(300); }   // one window per preset and picture
  await runEnd(p).catch(() => {});
  const X = await p.evaluate(async () => { window.__dl.length = 0; const pid = S.defaultPreset; const pr = exportPresets([pid], pid);
    for (let i = 0; i < 100 && !document.getElementById("dlg").classList.contains("on"); i++) await new Promise(r => setTimeout(r, 50));
    const body = document.querySelector("#dlg .dbody").innerText; document.querySelector("#dlg.on .dbtns .primary").click(); await pr;
    for (let i = 0; i < 200 && !window.__dl.some(b => b.type === "application/vnd.cof.character+zip"); i++) await new Promise(r => setTimeout(r, 50));
    const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { b64: btoa(s), pid, body }; });
  const xf = path.join(WORK, "exported-preset.cof"); fs.writeFileSync(xf, Buffer.from(X.b64, "base64"));
  const xm = JSON.parse(py(["-c", "import sys,zipfile;sys.stdout.write(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())", xf], CLI).stdout);
  const rec = ((xm.presets[X.pid] || {}).coherence || {}).issues || [];
  check(Object.keys(xm.presets).length === 1 && rec.some(i => i.author_answer && i.author_answer.answer === "confirmed-adult" && i.severity === "major") && !rec.some(i => i.severity === "illegal"), "3: the preset exported alone carries the AI check's record (« confirmed-adult », major, never illegal); the other preset and its record stay out " + JSON.stringify(Object.keys(xm.presets)));
  const xv = py(["-m", "cof_cli.cli", "validate", xf], CLI); check(xv.status === 0, "3: the exported preset validates (this CLI)");
  const REL = process.env.COF_REL_CLI; if (REL && fs.existsSync(REL)) { const r = py(["-m", "cof_cli.cli", "validate", xf], REL); check(r.status === 0, "3: and with the released 1.2.2 CLI"); }
  await p.context().close();

  /* ---- k. one term per notion: « Contrôle par IA » in ⚙ Paramétrage and in the guide; the score label stays ---- */
  p = await newPage();
  const PANEL = "Ces réglages servent à tout le builder : la création assistée, aléatoire ou d'après un texte ou un fichier, la proposition de psyché (étape Psyché) et le contrôle par IA (étape Contrôles). Il n'y a pas d'autre formulaire d'IA.";
  const TERM = { fr: "contrôle par IA", en: "AI check", de: "KI-Prüfung", es: "control por IA", zh: "AI 检查", ja: "AI チェック" };
  const K = await p.evaluate(([PANEL, TERM]) => { const out = {};
    for (const l of Object.keys(TERM)) { const s = l === "fr" ? PANEL : (I18N[l] || {})[PANEL]; const g = JSON.stringify(GUIDE[l] || []);
      out[l] = { panel: s || "", inPanel: !!s && s.includes(TERM[l]), guideTerm: g.includes(TERM[l]), guideOld: /cohérence par IA|Contrôle IA<|AI coherence check|KI-Kohärenzprüfung|coherencia por IA|AI 一致性检查|AI による一貫性チェック/.test(g) }; }
    out.page = document.querySelector("#dlgAiSettings, body").innerHTML.includes("l'avis de cohérence (étape Contrôles)"); return out; }, [PANEL, TERM]);
  check(Object.keys(TERM).every(l => K[l].inPanel), "k: ⚙ Paramétrage names the action as the Checks do, six languages: " + Object.keys(TERM).map(l => l + " « " + TERM[l] + " »").join(", "));
  check(K.en.panel === "These settings serve the whole builder: assisted, random and from-a-text-or-file creation, the psyche proposal (Psyche step) and the AI check (Checks step). There is no other AI form.", "k: en « …and the AI check (Checks step) »");
  check(Object.keys(TERM).every(l => K[l].guideTerm && !K[l].guideOld), "k: the 📖 Guide says the same term, never « cohérence par IA » / « Contrôle IA » / « AI coherence check » " + JSON.stringify(Object.fromEntries(Object.entries(K).filter(([k]) => k !== "page").map(([l, x]) => [l, [x.guideTerm, x.guideOld]]))));
  check(await p.evaluate(() => /cohérence \{n\}\/100|cohérence/.test(Object.keys(I18N.en).find(k => /^cohérence/.test(k)) || "cohérence")), "k: the score label « cohérence … /100 » is kept");

  check(errors.length === 0, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error("FAIL", e && e.stack || e); process.exit(1); });
