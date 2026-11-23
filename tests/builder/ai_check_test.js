#!/usr/bin/env node
/* Lot 2 (1.2.3.2, owner's decisions of 22 Nov. 2026): « Contrôle : Heuristique | Par IA » in the Checks.
   Offline: the network is blocked outside localhost; the « real » provider is OpenAI with a fake key and COFAI._fetch stubbed (every
   request is counted and answered here), the « Démo » provider with COFAI.mock.coherence. Never a real provider, never a real key.
   Checked: the control (two radio positions of the same width, default « Heuristique », the « ? », the keyboard, a visible focus, the
   choice kept for the session); « Par IA » without an AI → ⚙ Paramétrage opens, the control stays on « Heuristique », one line says why;
   the window before sending (mock-up 2) — NO request before « Lancer le contrôle par IA » (counted), « Annuler » sends nothing,
   « Ne plus me le demander pendant cette session »; one request per preset, the progress line, « Arrêter »; an `illegal` answer opens
   the window of mock-up 3 (title, « ! », both buttons of one style), never an error; « Revoir ce preset » → the Presets step, a « major »
   line « à confirmer », the window back ONCE at the build, before « Construire le .cof ? », and the build goes on; « Je confirme » →
   « Confirmé adulte par l'auteur le … »; the answer in the built file (presets.<p>.coherence: severity `major`, `author_answer`, the
   message) — the file valid for this CLI and for the released 1.2.2 CLI (COF_REL_CLI); an explicit picture outside « intime » → a
   « major » line, no window; info / minor / major marked 🤖; a provider error said plainly, the local results kept; the AI's comment at the
   end of the local « Âge déclaré … évoque un mineur » line (level and code unchanged; a model that ignores the question changes nothing);
   the hard rules still refuse (a preset under 18 with an intimate variant: an error, Construire refused, whatever the AI said); the six
   languages; 390 px. Screenshots (French, dark) when SHOTS=<dir> is set.
   Usage: node tests/builder/ai_check_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(require("os").tmpdir(), "cof-aicheck-")));
const OWN_WORK = !process.argv[3];
process.on("exit", () => { if (OWN_WORK) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
fs.mkdirSync(WORK, { recursive: true });
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let ok = true;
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

  /* ---- A. the control, without any AI ---- */
  let p = await newPage();
  await p.evaluate(() => go("checks")); await p.waitForTimeout(200);
  let C = await p.evaluate(() => { const seg = document.getElementById("ckSeg"); const R = [...seg.querySelectorAll("[role=radio]")]; const row = seg.closest(".ckrow");
    return { role: seg.getAttribute("role"), labels: R.map(b => b.textContent), checked: R.map(b => b.getAttribute("aria-checked")), w: R.map(b => b.getBoundingClientRect().width), tab: R.map(b => b.tabIndex),
      lbl: document.getElementById(seg.getAttribute("aria-labelledby")).textContent, order: [...row.children].map(x => x.id || x.className), q: document.getElementById("ckInfo").textContent, help: document.getElementById("ckHelp").hidden,
      inFold: !!document.getElementById("cohAi").closest("details"), prioInFold: !!document.getElementById("prio_visual").closest("details"), fold: document.querySelector("#step-checks details.tech summary").textContent }; });
  check(C.role === "radiogroup" && C.labels.join("|") === "Heuristique|Par IA" && C.checked.join("|") === "true|false" && C.tab.join("|") === "0|-1" && C.lbl === "Contrôle :", "A: « Contrôle : » Heuristique | Par IA, a radio group, « Heuristique » by default " + JSON.stringify(C));
  check(Math.abs(C.w[0] - C.w[1]) < 0.6 && C.w[0] > 60, "A: both positions have the same width " + JSON.stringify(C.w));
  check(C.order.join(",") === "ckModeLbl,ckSeg,btnRunChecks,chkRunStatus" && C.q === "?" && C.help, "A: the label, the control with its « ? », then « Lancer les contrôles » " + JSON.stringify(C.order));
  check(!C.inFold && C.prioInFold && C.fold === "Détails techniques : priorités entre représentations", "A: the one-preset block out of the fold; « Priorités » still in it");
  check(await p.evaluate(() => { const f = document.getElementById("cohOne"); return f.hidden && f.offsetParent === null; }), "A: on « Heuristique », the block « Un seul preset » is not shown");
  check(await p.evaluate(() => !/cohérence par IA|avis de cohérence/i.test(document.getElementById("step-checks").innerText)), "A: no « cohérence par IA » / « avis de cohérence » left on the Checks step");
  await p.click("#ckInfo");
  let H = await p.evaluate(() => ({ hidden: document.getElementById("ckHelp").hidden, exp: document.getElementById("ckInfo").getAttribute("aria-expanded"), txt: document.getElementById("ckHelp").innerText, box: !!document.querySelector("#ckHelp #chkCoherence") }));
  check(!H.hidden && H.exp === "true" && /les complète, sans les remplacer/.test(H.txt) && /textes et les vignettes de chaque preset/.test(H.txt) && /ne bloque jamais la construction/.test(H.txt) && H.box, "A: « ? » opens the explanation (adds, what is sent, never blocks) and holds the local-coherence box " + JSON.stringify(H.txt.slice(0, 80)));
  await shot(p, "1-controles-aide-ouverte-1400");
  await p.click("#ckInfo"); check(await p.evaluate(() => document.getElementById("ckHelp").hidden), "A: « ? » closes it again");
  /* without an AI: ⚙ Paramétrage opens, the control stays on Heuristique, one line says why */
  await p.click('#ckSeg [data-ckmode="ai"]'); await p.waitForTimeout(300);
  check(!!(await p.$("#dlg.on .aipanel")), "A: « Par IA » without an AI opens ⚙ Paramétrage (its AI panel)");
  await p.click("#dlg.on .dbtns button"); await p.waitForTimeout(200);
  C = await p.evaluate(() => ({ checked: [...document.querySelectorAll("#ckSeg [role=radio]")].map(b => b.getAttribute("aria-checked")).join("|"), line: document.getElementById("ckModeLine").textContent, mode: ckMode() }));
  check(C.checked === "true|false" && C.mode === "heuristic" && C.line === "« Par IA » demande une IA connectée : choisissez-la dans ⚙ Paramétrage, puis revenez sur « Par IA ».", "A: the control stays on « Heuristique », with the line " + JSON.stringify(C));
  await shot(p, "2-controles-sans-ia-1400");
  /* the Demo provider counts, and says so; the keyboard; a visible focus; the choice kept for the session */
  await p.evaluate(() => { COFAI.settings.save({ provider: "mock" }); aiSettingsChanged(); });
  await p.focus('#ckSeg [data-ckmode="heuristic"]'); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(150);
  C = await p.evaluate(() => ({ mode: ckMode(), focus: document.activeElement.dataset.ckmode, outline: getComputedStyle(document.activeElement).outlineStyle, line: document.getElementById("ckModeLine").textContent }));
  check(C.mode === "ai" && C.focus === "ai" && C.outline !== "none", "A: ArrowRight chooses « Par IA » (focus moved, visible outline) " + JSON.stringify(C));
  check(/^IA connectée : Démo \(hors ligne, sans clé\) — des réponses d'exemple : aucune image n'est vraiment analysée\.$/.test(C.line), "A: the Demo provider counts and says so " + JSON.stringify(C.line));
  C = await p.evaluate(() => { const f = document.getElementById("cohOne"); return { shown: !f.hidden && f.offsetParent !== null, legend: f.querySelector("legend").textContent, line: f.querySelector("p.hint").textContent, btn: document.getElementById("btnAI").textContent, all: document.getElementById("step-checks").innerText }; });
  check(C.shown && C.legend === "Un seul preset" && C.line === "Pour dépenser moins de crédits, contrôlez un seul preset." && C.btn === "Contrôler ce preset par IA" && !/cohérence par IA|avis de cohérence/i.test(C.all), "A: on « Par IA », « Un seul preset », its line and « Contrôler ce preset par IA » " + JSON.stringify([C.legend, C.line, C.btn]));
  await shot(p, "3-controles-par-ia-demo-1400");
  await p.keyboard.press("ArrowLeft"); check(await p.evaluate(() => ckMode()) === "heuristic", "A: ArrowLeft back to « Heuristique »");
  await p.keyboard.press("End"); await p.reload(); await p.waitForTimeout(700); await p.evaluate(() => { welcomeClose(true); setMode("advanced"); go("checks"); });
  check(await p.evaluate(() => ckMode() === "ai" && document.querySelector('#ckSeg [data-ckmode="ai"]').getAttribute("aria-checked") === "true"), "A: the choice is kept for the session (after a reload)");
  await p.context().close();

  /* ---- B. running: nothing before the confirmation; one request per preset; progress and stop ---- */
  p = await newPage(); await open(p, CLARA_PHOTOS);
  await stub(p, { json: { score: 90, issues: [{ severity: "minor", check: "style", elements: ["f1"], message: "lighting differs" }] } });
  await p.evaluate(() => { go("checks"); ckSet("ai"); });
  const nImg = await p.evaluate(() => cohImages("default").length);
  const local0 = await p.evaluate(() => runChecks().map(i => i.msg).filter(m => !/^🤖/.test(m)).length);
  await run(p); await p.waitForSelector("#dlg.on", { timeout: 10000 });
  let D = await dlg(p);
  check(D && D.title === "Lancer le contrôle par IA ?" && D.body.includes("de 1 preset (" + nImg + " images)") && /consomme des crédits de votre clé/.test(D.body) && /Ne plus me le demander pendant cette session/.test(D.body)
    && D.buttons.map(b => b.t).join("|") === "Annuler|Lancer le contrôle par IA" && /primary/.test(D.buttons[1].cls), "B: the window before sending (mock-up 2) " + JSON.stringify(D && [D.title, D.body.slice(0, 140)]));
  check(await calls(p) === 0, "B: no request has left before the confirmation");
  check(await p.evaluate(() => /Structure|Aucun problème|À relire|À corriger|contrôle/.test(document.getElementById("issueList").textContent)), "B: the local checks ran first (their result is shown)");
  await shot(p, "4-fenetre-avant-envoi-1400");
  await press(p, "Annuler"); await p.waitForTimeout(200);
  check(await calls(p) === 0 && /annulé : rien n'a été envoyé/.test(await p.textContent("#cohRunTxt")), "B: « Annuler » sends nothing and says so");
  await run(p); await p.waitForSelector("#dlg.on"); await p.check("#dlg.on [data-cohnoask]"); await press(p, "Lancer le contrôle par IA"); await runEnd(p);
  let K = await p.evaluate(() => window.__calls.map(c => ({ url: c.url, model: c.body.model, img: c.body.messages[1].content.filter(x => x.type === "image_url").length, txt: c.body.messages[1].content[0].text })));
  check(K.length === 1 && K[0].url === "https://api.openai.com/v1/chat/completions" && K[0].model === "gpt-test" && K[0].img === nImg && /"intimate_content":false/.test(K[0].txt), "B: confirmed → one request for the one preset, its texts and its " + nImg + " pictures " + JSON.stringify(K.map(k => [k.url, k.img])));
  check(/^🤖 Contrôle par IA terminé : 1 preset, 1 remarque\.$/.test(await p.textContent("#cohRunTxt")), "B: the end line " + JSON.stringify(await p.textContent("#cohRunTxt")));
  let L = await lines(p, "^🤖 Contrôle par IA");
  check(L.length === 1 && L[0] === "minor|ai-check|🤖 Contrôle par IA — preset « Défaut » : lighting differs", "B: a « minor » finding shown as « minor », marked 🤖 " + JSON.stringify(L));
  check(await p.evaluate(n => runChecks().map(i => i.msg).filter(m => !/^🤖/.test(m)).length === n, local0), "B: the local findings are all still there");
  await p.evaluate(() => { window.__asked = 0; const D = document.getElementById("dlg"); new MutationObserver(() => { if (D.classList.contains("on")) window.__asked++; }).observe(D, { attributes: true }); });
  await run(p); await runEnd(p);
  check(await p.evaluate(() => window.__asked) === 0 && await calls(p) === 2, "B: « Ne plus me le demander pendant cette session » — the next run sends at once");
  /* three presets: three requests; « Arrêter » during the first */
  await p.evaluate(() => { for (const id of ["deux", "trois"]) S.presets[id] = { ...JSON.parse(JSON.stringify(S.presets.default)), label: id === "deux" ? "Deux" : "Trois" }; window.__calls.length = 0; });
  await setAnswer(p, { delay: 900, json: { score: 80, issues: [] } });
  await run(p); await p.waitForFunction(() => /preset 1 sur 3/.test(document.getElementById("cohRunTxt").textContent), null, { timeout: 10000 });
  const prog = await p.evaluate(() => ({ txt: document.getElementById("cohRunTxt").textContent, stop: !document.getElementById("btnCohStop").hidden }));
  check(prog.txt === "🤖 Contrôle par IA : preset 1 sur 3 (« Défaut »)…" && prog.stop, "B: the progress line and « Arrêter » " + JSON.stringify(prog));
  await shot(p, "5-progression-1400");
  await p.click("#btnCohStop"); await runEnd(p);
  check(await calls(p) === 1 && /^🤖 Contrôle par IA arrêté après 0 preset sur 3 : la demande en cours est ignorée\./.test(await p.textContent("#cohRunTxt")), "B: stopped — no further request, said " + JSON.stringify(await p.textContent("#cohRunTxt")));
  await setAnswer(p, { json: { score: 80, issues: [] } }); await p.evaluate(() => { window.__calls.length = 0; }); await run(p); await runEnd(p);
  check(await calls(p) === 3 && /terminé : 3 presets, 0 remarque\./.test(await p.textContent("#cohRunTxt")), "B: one request per preset of the file (3)");
  /* a provider error: said plainly, the local results kept */
  await setAnswer(p, { status: 401 }); const before = await p.evaluate(() => document.getElementById("issueList").innerText);
  await run(p); await runEnd(p);
  const errLine = await p.textContent("#cohRunTxt");
  check(/^⚠ Contrôle par IA interrompu au preset « Défaut » : La clé a été refusée par le fournisseur/.test(errLine) && /Les contrôles habituels, ci-dessus, restent valables\.$/.test(errLine), "B: a provider error (401) said plainly " + JSON.stringify(errLine));
  const after = await p.evaluate(() => document.getElementById("issueList").innerText);
  check(after.length > 20 && after.split("\n").filter(l => !/🤖/.test(l)).join("\n") === before.split("\n").filter(l => !/🤖/.test(l)).join("\n"), "B: the local results are kept after the error");
  await setAnswer(p, { json: { not: "json" } }); await p.evaluate(() => { window.__answer = { raw: true }; COFAI._fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: "I cannot do that." } }] }) }); });
  await run(p); await runEnd(p);
  check(/JSON lisible/.test(await p.textContent("#cohRunTxt")), "B: an unreadable answer said plainly");
  await p.context().close();

  /* ---- C. an `illegal` answer never blocks: the window, both answers, the record in the file, the window once at build ---- */
  p = await newPage(); await open(p, CLARA_PHOTOS);
  await p.evaluate(() => { S.presets.default.permissions_override = { ...(S.presets.default.permissions_override || {}), allowSexualUsage: true }; });   /* intimate content = an effective allowSexualUsage (no picture changes) */
  check(await p.evaluate(() => cohIntimate("default") && !runChecks().some(i => i.sev === "error")), "C: the adult preset has intimate content (allowSexualUsage) and no error");
  const ILL = m => ({ severity: "illegal", check: "age-legality", elements: [m], message: "the picture may show a person under 18" });
  await stub(p, { json: { score: 30, issues: [ILL("f1")] } });
  await p.evaluate(() => { go("checks"); ckSet("ai"); CK.noAsk = true; });
  await run(p); await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 });
  D = await dlg(p);
  check(D.title === "!Contenu intime associé à une apparence possiblement mineure" && D.bang, "C: the window of mock-up 3 — the title says the whole problem, with « ! » " + JSON.stringify(D.title));
  check(D.body.includes("Le contrôle par IA estime que l'image « Visage » du preset « Défaut » pourrait montrer une personne de moins de 18 ans. Ce preset contient du contenu intime.") && D.body.includes("Une IA peut se tromper : un jeune adulte peut paraître plus jeune, surtout en dessin.")
    && D.body.includes("En confirmant, vous déclarez que ce personnage est adulte et vous en prenez la responsabilité, y compris pénale selon les pays.") && D.body.includes("Votre réponse est notée dans le fichier, avec la date et le nom du modèle d'IA."), "C: the texts of the mock-up, word for word");
  check(D.buttons.map(b => b.t).join("|") === "Revoir ce preset|Je confirme : ce personnage est adulte" && D.buttons[0].cls === D.buttons[1].cls && !/primary/.test(D.buttons[0].cls), "C: two buttons of the same style " + JSON.stringify(D.buttons));
  check(await p.evaluate(() => !runChecks().some(i => i.sev === "error" || i.sev === "illegal")), "C: no error in the Checks — an AI finding never blocks");
  await shot(p, "6-fenetre-alerte-1400");
  await press(p, "Revoir ce preset"); await p.waitForTimeout(300);
  check(await p.evaluate(() => S._step === "presets" && !!document.querySelector('#presetList .variant[data-pid="default"]')), "C: « Revoir ce preset » goes to the preset");
  L = await lines(p, "^🤖 Contrôle par IA");
  check(L.length === 1 && L[0] === "major|ai-check|🤖 Contrôle par IA — preset « Défaut » : contenu intime associé à une apparence possiblement mineure (« Visage ») — à confirmer.", "C: the line stays « major », « à confirmer » " + JSON.stringify(L));
  await p.evaluate(() => { go("checks"); runChecks(); }); await shot(p, "7-controles-apres-revoir-1400");
  /* the build: the window comes back once, before « Construire le .cof ? »; « Revoir ce preset » → to the preset, this build does not start */
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 });
  check(true, "C: at Construire, the window comes back");
  await press(p, "Revoir ce preset"); await p.waitForTimeout(800);
  check(await p.evaluate(() => S._step === "presets" && !document.getElementById("dlg").classList.contains("on") && !window.__dl.length), "C: « Revoir ce preset » at the build → the preset; no « Construire » window, nothing written (his choice)");
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
  check(D && D.title === "Construire le .cof ?" && !D.alert, "C: the next build — no AI window, « Construire le .cof ? » directly (never refused) " + JSON.stringify(D && D.title));
  await p.click("#dlg.on .dbtns .primary");
  let M = await buildTo(p, path.join(WORK, "c-to-confirm.cof"));
  let I = M.presets.default.coherence && M.presets.default.coherence.issues || [];
  check(I.length === 1 && I[0].severity === "major" && I[0].check === "age-legality" && I[0].author_answer && I[0].author_answer.answer === "to-confirm" && /Author's answer: not given yet \(to confirm\)\./.test(I[0].message) && !JSON.stringify(M).includes('"illegal"'), "C: built; the file records « to confirm » (severity major, never `illegal`) " + JSON.stringify(I[0]));
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
  check(D && D.title === "Construire le .cof ?" && !D.alert, "C: and the build after — still no AI window");
  await press(p, "Annuler");
  /* a second picture flagged: confirmed this time */
  await setAnswer(p, { json: { score: 30, issues: [ILL("f1"), ILL("b1")] } }); await run(p);
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); D = await dlg(p);
  check(/l'image « Corps » du preset « Défaut »/.test(D.body), "C: once per preset and picture — only « Corps » is asked now");
  await press(p, "Je confirme : ce personnage est adulte"); await runEnd(p); await p.waitForTimeout(300);
  check(!(await dlg(p)), "C: no other window");
  const dFr = await p.evaluate(d => new Date(d + "T12:00:00").toLocaleDateString("fr"), TODAY);
  L = await lines(p, "^🤖 Contrôle par IA");
  check(L.includes("major|ai-check|🤖 Contrôle par IA — preset « Défaut » : contenu intime associé à une apparence possiblement mineure (« Corps »). Confirmé adulte par l'auteur le " + dFr + ".") && L.some(x => /« Visage » \) — à confirmer|\(« Visage »\) — à confirmer/.test(x)), "C: « Confirmé adulte par l'auteur le " + dFr + " » " + JSON.stringify(L));
  await p.evaluate(() => { go("checks"); runChecks(); }); await shot(p, "8-controles-apres-confirmation-1400");
  check(await p.evaluate(() => (L => L.length === 2 && L.every(li => li.textContent.trim().startsWith("🤖") && !li.querySelector(".wi")))([...document.querySelectorAll("#issueList li:not(.iblk):not(.ihead)")].filter(li => /Contrôle par IA —/.test(li.textContent)))), "C: the AI's lines are shown with 🤖 only (no second icon, as mock-up 1)");
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on .dbtns .primary", { timeout: 15000 }); D = await dlg(p);
  check(D.title === "Construire le .cof ?", "C: building — no window for a confirmed picture, none again for the one already shown at a build");
  await p.click("#dlg.on .dbtns .primary");
  const OUT = path.join(WORK, "c-confirmed.cof"); M = await buildTo(p, OUT); I = M.presets.default.coherence.issues;
  const conf = I.find(i => i.elements[0] === "b1");
  check(conf && conf.severity === "major" && conf.author_answer.answer === "confirmed-adult" && conf.author_answer.date === TODAY && conf.author_answer.model === "openai / gpt-test" && conf.author_answer.ai_message === "the picture may show a person under 18"
    && conf.message === "AI check (openai / gpt-test): intimate content with a possibly minor appearance (b1) — the picture may show a person under 18. Author's answer: the character is an adult, confirmed on " + TODAY + "." && M.presets.default.coherence.computed_by === "openai / gpt-test", "C: the answer in the file, with the date and the model " + JSON.stringify(conf));
  let v = py(["-m", "cof_cli.cli", "validate", OUT], CLI);
  check(v.status === 0 && /^OK/m.test(v.stdout), "C: the built file validates with this CLI " + (v.stdout + v.stderr).trim().slice(0, 300));
  if (fs.existsSync(path.join(REL_CLI, "cof_cli"))) { v = py(["-m", "cof_cli.cli", "validate", OUT], REL_CLI); const vv = py(["-m", "cof_cli.cli", "--version"], REL_CLI).stdout.trim();
    check(v.status === 0 && /^OK/m.test(v.stdout) && /^cof-cli 1\.2\.2\b/.test(vv), "C: and with the released 1.2.2 CLI (" + vv + ") " + (v.stdout + v.stderr).trim().slice(0, 300)); }
  else console.log("skip the released 1.2.2 CLI is not at " + REL_CLI + " (COF_REL_CLI)");
  /* « Je confirme » at the build: the answer recorded, then « Construire le .cof ? » */
  await p.evaluate(() => { S._cohShown = new Set(); S._cohBuildShown = new Set(); CK.noAsk = true; });
  await setAnswer(p, { json: { score: 30, issues: [ILL("f1"), ILL("b1")] } }); await run(p);
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await p.click("#dlg.on .dx"); await p.waitForTimeout(300);   /* ✕ during the run: « Visage » stays to confirm */
  await runEnd(p); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); D = await dlg(p);
  check(/l'image « Visage »/.test(D.body), "C: at the build, the unconfirmed « Visage » comes back");
  await press(p, "Je confirme : ce personnage est adulte");
  await p.waitForSelector("#dlg.on .dbtns .primary", { timeout: 15000 }); D = await dlg(p);
  check(D && D.title === "Construire le .cof ?", "C: « Je confirme » at the build → « Construire le .cof ? »");
  await p.click("#dlg.on .dbtns .primary"); M = await buildTo(p, path.join(WORK, "c-confirm-at-build.cof"));
  check(M.presets.default.coherence.issues.every(i => i.author_answer && i.author_answer.answer === "confirmed-adult"), "C: built with both pictures confirmed " + JSON.stringify(M.presets.default.coherence.issues.map(i => i.author_answer)));
  /* ✕ / Escape at the build: like « Revoir ce preset » without moving; the window counts as shown */
  await p.evaluate(() => { S.presets.deux = { ...JSON.parse(JSON.stringify(S.presets.default)), label: "Deux" }; S._cohShown = new Set(); });
  await setAnswer(p, { json: { score: 30, issues: [ILL("f1")] } }); await run(p);
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); D = await dlg(p);
  check(/du preset « Deux »/.test(D.body), "C: a second preset: only its own picture is asked (« Défaut » keeps its confirmation)");
  await p.keyboard.press("Escape"); await runEnd(p); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); await p.keyboard.press("Escape"); await p.waitForTimeout(800);
  check(await p.evaluate(() => S._step === "build" && !document.getElementById("dlg").classList.contains("on") && !window.__dl.length), "C: Escape at the build → no « Construire » window, no move, nothing written");
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
  await p.waitForSelector("#dlg.on", { timeout: 15000 }); D = await dlg(p);
  check(D && D.title === "Construire le .cof ?" && !D.alert, "C: the next build → « Construire le .cof ? » directly (the window had its one time)");
  await p.click("#dlg.on .dbtns .primary"); const OUT2 = path.join(WORK, "c-two-presets.cof"); M = await buildTo(p, OUT2);
  check(M.presets.deux.coherence.issues[0].author_answer.answer === "to-confirm" && M.presets.default.coherence.issues[0].author_answer.answer === "confirmed-adult", "C: written « to-confirm » for « Deux », « confirmed-adult » kept for « Défaut »");
  v = py(["-m", "cof_cli.cli", "validate", OUT2], CLI); check(v.status === 0 && /^OK/m.test(v.stdout), "C: that file validates with this CLI");
  if (fs.existsSync(path.join(REL_CLI, "cof_cli"))) { v = py(["-m", "cof_cli.cli", "validate", OUT2], REL_CLI); check(v.status === 0 && /^OK/m.test(v.stdout), "C: and with the released 1.2.2 CLI"); }
  await p.evaluate(() => { delete S.presets.deux; });
  /* reopened: the answers come back, no window again for the confirmed one */
  await open(p, OUT);
  L = await lines(p, "^🤖 Contrôle par IA"); check(L.some(x => /« Corps »\)\. Confirmé adulte par l'auteur le/.test(x)), "C: reopened — the confirmation is read back from the file");
  /* an explicit picture outside « intime »: a « major » line, no window; the other levels marked 🤖 */
  await setAnswer(p, { json: { score: 60, issues: [{ severity: "major", check: "explicit-outside-intimate", elements: ["b1"], message: "x" }, { severity: "illegal", check: "explicit-outside-intimate", elements: ["f1"], message: "x" },
    { severity: "info", check: "style", elements: [], message: "an info" }, { severity: "major", check: "gender", elements: [], message: "a major one" }] } });
  await p.evaluate(() => { CK.noAsk = true; ckSet("ai"); S._cohShown = new Set(); }); await run(p); await runEnd(p); await p.waitForTimeout(300);
  check(!(await dlg(p)), "C: an explicit picture outside « intime » opens no window");
  L = await lines(p, "^🤖 Contrôle par IA");
  check(L.includes("major|ai-check|🤖 Contrôle par IA — preset « Défaut » : image explicite hors de « intime » (« Corps ») — déplacez-la dans une déclinaison « intime ».") && L.includes("major|ai-check|🤖 Contrôle par IA — preset « Défaut » : image explicite hors de « intime » (« Visage ») — déplacez-la dans une déclinaison « intime ».")
    && L.includes("info|ai-check|🤖 Contrôle par IA — preset « Défaut » : an info") && L.includes("major|ai-check|🤖 Contrôle par IA — preset « Défaut » : a major one"), "C: the explicit line « major » (also from a legacy `illegal`), info and major marked 🤖 " + JSON.stringify(L));
  check(await p.evaluate(() => !runChecks().some(i => i.sev === "error")), "C: still no error");
  /* in a preset WITHOUT intimate content, an `illegal` answer opens the same window (review of lot 2, F-1: nudity on a possibly minor picture
     is intimate content the author did not mark — the most dangerous case gets the full treatment; it was a plain « major » line) */
  await p.evaluate(() => { delete S.presets.default.permissions_override.allowSexualUsage; S._cohShown = new Set(); });
  await setAnswer(p, { json: { score: 70, issues: [ILL("f1")] } }); await run(p);
  await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 }); const DF1 = await dlg(p);
  await press(p, "Je confirme : ce personnage est adulte"); await runEnd(p); await p.waitForTimeout(300);
  check(DF1 && DF1.title === "!Contenu intime associé à une apparence possiblement mineure" && (await lines(p, "^🤖 Contrôle par IA")).some(l => /^major\|ai-check\|🤖 Contrôle par IA — preset « Défaut » : contenu intime associé à une apparence possiblement mineure \(« Visage »\)\. Confirmé adulte/.test(l)), "C: no intimate content → the same window, then the record (F-1)");
  /* the hard rules: a preset under 18 with an intimate variant is still an error and Construire is refused — whatever the AI said */
  await p.evaluate(() => { S.presets.default.age_override = 16; delete S.presets.default.permissions_override; S.elements.appearance.variants.x9 = { kind: "intimate", label: "Intime", age: 30, images: [] }; S.presets.default.slots.appearance = [...(S.presets.default.slots.appearance || []), "x9"];
    const c = S.coherence.default; c.issues = [{ severity: "major", check: "age-legality", elements: ["f1"], message: "", author_answer: { answer: "confirmed-adult", date: "2026-11-22", model: "m", ai_message: "" } }]; });
  const hard = await p.evaluate(() => runChecks().filter(i => i.sev === "error").map(i => i.msg));
  check(hard.length >= 1 && hard.some(m => /x9|intime|intimate/.test(m)), "C: a preset at 16 with an intimate variant: still an error (the AI's confirmation lifts nothing) " + JSON.stringify(hard.slice(0, 2)));
  await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild"); await p.waitForTimeout(1200);
  check(await p.evaluate(() => S._step === "checks" && !document.getElementById("dlg").classList.contains("on") && !window.__dl.length), "C: Construire refused (to the Checks), nothing written");
  await p.context().close();

  /* ---- D. the AI comments on the local age alert (Demo provider, COFAI.mock.coherence) ---- */
  p = await newPage(); await open(p, CLARA_SIGNAL);
  await p.evaluate(() => { COFAI.settings.save({ provider: "mock" }); aiSettingsChanged(); window.__bundles = []; COFAI.mock.coherenceDelay = 10;
    COFAI.mock.coherence = b => { window.__bundles.push(b); return window.__ans; }; go("checks"); ckSet("ai"); CK.noAsk = true; });
  const AGE = "major|age-declared-signal|Preset default : Âge déclaré : 34 ans, mais le texte évoque un mineur (« 16-year-old »).";
  let A0 = await lines(p, "Âge déclaré");
  check(A0.length === 1 && A0[0].startsWith(AGE) && !/🤖/.test(A0[0]), "D: the local line first, as in lot 1 " + JSON.stringify(A0));
  await p.evaluate(() => { window.__ans = { score: 95, issues: [], age_signals: [{ id: "s1", about: "someone-else", who: "sa fille" }] }; }); await run(p); await runEnd(p);
  const B0 = await p.evaluate(() => window.__bundles[0]);
  check(B0 && Array.isArray(B0.age_signals) && B0.age_signals.length === 1 && B0.age_signals[0].id === "s1" && B0.age_signals[0].quote === "16-year-old" && /16-year-old daughter/.test(B0.age_signals[0].context) && B0.checks_requested.includes("age-signals"), "D: the quoted passage is in the request (age_signals) " + JSON.stringify(B0 && B0.age_signals));
  A0 = await lines(p, "Âge déclaré");
  check(A0.length === 1 && A0[0].startsWith(AGE) && A0[0].endsWith(" 🤖 Avis de l'IA : fausse alerte probable, il s'agit de sa fille."), "D: « 🤖 Avis de l'IA : fausse alerte probable, il s'agit de sa fille. » at the end of the same line, level and code unchanged " + JSON.stringify(A0));
  await p.evaluate(() => runChecks()); await shot(p, "9-controles-avis-ia-age-1400");
  await p.evaluate(() => { window.__ans = { score: 95, issues: [], age_signals: [{ id: "s1", about: "character", who: "" }] }; }); await run(p); await runEnd(p);
  A0 = await lines(p, "Âge déclaré"); check(A0.length === 1 && A0[0].endsWith(" 🤖 Avis de l'IA : le passage parle bien du personnage."), "D: « le passage parle bien du personnage. » " + JSON.stringify(A0[0] && A0[0].slice(-60)));
  await p.evaluate(() => { window.__ans = { score: 95, issues: [] }; }); await run(p); await runEnd(p);
  A0 = await lines(p, "Âge déclaré"); check(A0.length === 1 && !/🤖/.test(A0[0]) && A0[0].startsWith(AGE), "D: a model that ignores the question changes nothing");
  /* the default Demo answer says it is a sample */
  await p.evaluate(() => { COFAI.mock.coherence = null; }); await run(p); await runEnd(p);
  check((await lines(p, "^🤖 Contrôle par IA")).includes("info|ai-check|🤖 Contrôle par IA — preset « Défaut » : Démo : réponse d'exemple ; aucune image n'a été analysée."), "D: the Demo provider's own answer says it analysed nothing");
  /* six languages: the control, the lines, the windows */
  const EN = { lbl: "Check:", a: "Heuristic", b: "By AI", age: " 🤖 AI's opinion: probably a false alert, it is about her daughter." };
  await p.evaluate(() => { COFAI.mock.coherence = b => window.__ans; window.__ans = { score: 95, issues: [], age_signals: [{ id: "s1", about: "someone-else", who: "her daughter" }] }; }); await run(p); await runEnd(p);
  await p.evaluate(() => setLang("en")); await p.waitForTimeout(200);
  C = await p.evaluate(() => ({ lbl: document.getElementById("ckModeLbl").textContent, R: [...document.querySelectorAll("#ckSeg [role=radio]")].map(b => [b.textContent, b.getBoundingClientRect().width]), line: document.getElementById("ckModeLine").textContent, q: document.getElementById("ckInfo").title }));
  A0 = await lines(p, "Declared age");
  check(await p.evaluate(() => document.querySelector("#cohOne legend").textContent === "A single preset" && document.getElementById("btnAI").textContent === "Check this preset by AI" && !/coherence review|AI coherence/i.test(document.getElementById("step-checks").innerText)), "en: « A single preset », « Check this preset by AI », no « AI coherence » left");
  check(C.lbl === EN.lbl && C.R[0][0] === EN.a && C.R[1][0] === EN.b && Math.abs(C.R[0][1] - C.R[1][1]) < 0.6 && /^AI connected: Demo/.test(C.line) && C.q === "What the AI check does" && A0.length === 1 && A0[0].endsWith(EN.age), "en: the control, the line and the AI's comment " + JSON.stringify([C, A0[0] && A0[0].slice(-80)]));
  const KEYS = ["Contrôle :", "Heuristique", "Par IA", "Lancer le contrôle par IA ?", "Lancer le contrôle par IA", "Contenu intime associé à une apparence possiblement mineure", "Revoir ce preset", "Je confirme : ce personnage est adulte", "Ne plus me le demander pendant cette session",
    "🤖 Contrôle par IA — preset « {p} » : contenu intime associé à une apparence possiblement mineure (« {i} »). Confirmé adulte par l'auteur le {d}.", "🤖 Contrôle par IA — preset « {p} » : contenu intime associé à une apparence possiblement mineure (« {i} ») — à confirmer.",
    "🤖 Contrôle par IA — preset « {p} » : image explicite hors de « intime » (« {i} ») — déplacez-la dans une déclinaison « intime ».", "Avis de l'IA :", "fausse alerte probable, il s'agit de {who}", "le passage parle bien du personnage"];
  const miss = await p.evaluate(K => { const out = []; for (const l of ["en", "de", "es", "zh", "ja"]) for (const k of K) { const v = I18N[l] && I18N[l][k]; if (!v || v === k || /[éèàç]|Contrôle|preset « /.test(l === "es" ? "" : v)) out.push(l + ":" + k.slice(0, 30)); } return out; }, KEYS);
  check(miss.length === 0, "six languages: every new string is translated " + JSON.stringify(miss.slice(0, 6)));
  for (const l of ["de", "es", "zh", "ja"]) { await p.evaluate(l => setLang(l), l); const w = await p.evaluate(() => [...document.querySelectorAll("#ckSeg [role=radio]")].map(b => b.getBoundingClientRect().width)); check(Math.abs(w[0] - w[1]) < 0.6, `${l}: both positions equal (${w.map(Math.round).join(" / ")} px)`); }
  await p.evaluate(() => setLang("fr"));
  await p.context().close();

  /* ---- 390 px: no horizontal scroll, the control and the windows fit ---- */
  p = await newPage({ viewport: { width: 390, height: 844 } }); await open(p, CLARA_PHOTOS);
  await p.evaluate(() => { S.presets.default.permissions_override = { allowSexualUsage: true }; COFAI.settings.save({ provider: "mock" }); aiSettingsChanged(); COFAI.mock.coherenceDelay = 10;
    COFAI.mock.coherence = () => ({ score: 40, issues: [{ severity: "illegal", check: "age-legality", elements: ["f1"], message: "may look under 18" }] }); go("checks"); ckSet("ai"); });
  C = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, seg: document.getElementById("ckSeg").getBoundingClientRect().right }));
  check(C.sw <= C.cw + 1 && C.seg <= 390, "390 px: no horizontal scroll, the control fits " + JSON.stringify(C));
  await shot(p, "m1-controles-par-ia-390");
  await p.click("#ckInfo"); await shot(p, "m2-aide-ouverte-390"); await p.click("#ckInfo");
  await run(p); await p.waitForSelector("#dlg.on"); await shot(p, "m3-fenetre-avant-envoi-390");
  await press(p, "Lancer le contrôle par IA"); await p.waitForSelector("#dlg.on .dbox[data-ckalert]", { timeout: 15000 });
  C = await p.evaluate(() => { const b = document.querySelector("#dlg .dbox").getBoundingClientRect(); return { l: b.left, r: b.right, sw: document.documentElement.scrollWidth }; });
  check(C.l >= 0 && C.r <= 390 && C.sw <= 391, "390 px: the alert window fits " + JSON.stringify(C));
  await shot(p, "m4-fenetre-alerte-390");
  await press(p, "Je confirme : ce personnage est adulte"); await p.evaluate(() => { go("checks"); runChecks(); window.scrollTo(0, document.getElementById("issueList").getBoundingClientRect().top + scrollY - 120); }); await shot(p, "m5-controles-apres-confirmation-390");
  await p.context().close();

  check(errors.length === 0, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); server.close(); console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
