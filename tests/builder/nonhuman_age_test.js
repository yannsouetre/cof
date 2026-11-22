#!/usr/bin/env node
/* Builder 1.2.3.2 — « Adulte, sans âge précis » ticked by default for a character that is not human-shaped (owner's decision of 22 Nov. 2026).
   A new character whose class becomes mechanical: the box beside the preset's age is ticked, visibly, the field reads « adulte (âge non
   précisé) »; back to human: the default is removed (the age is to be declared again); unticked by the author, a later class change does not
   bring it back. An opened .cof (a robot without an age) keeps what it declares, even after a class change. The window before writing
   (« Construire le .cof ? ») recalls the default in one sentence when the preset has intimate content — not without intimate content, not once
   the author has touched the age. An age under 18 typed for a robot: one small help line next to the age, and the typed age wins (a minor's
   preset); none for a human. An intimate variant in a robot's preset aged 5 is refused by the Checks and by `cof validate`, as before; an
   intimate variant without an age, under the default, is refused by both. The file the builder writes from the default validates
   (age_override with the ageless-adult marker). The six languages of the two new sentences.
   Usage: node tests/builder/nonhuman_age_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-nonhuman-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd: cwd || path.join(ROOT, "cli") });
function robotFile() {   // example 01 (text only) as a robot without any age, packed as the builder would read any opened file
  const d = path.join(WORK, "robot"); fs.rmSync(d, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "spec", "examples", "01-clara-text-only"), d, { recursive: true });
  const mp = path.join(d, "manifest.json"), m = JSON.parse(fs.readFileSync(mp, "utf8"));
  for (const p of Object.values(m.presets)) delete p.age_override;
  m.name = "Rivet"; delete m.nickname; m.morphology = { class: "mechanical", species: "robot (fictional)" };
  fs.writeFileSync(mp, JSON.stringify(m, null, 1));
  const out = path.join(WORK, "robot.cof"); const r = py(["-m", "cof_cli.cli", "pack", d, "-o", out, "--force"]); if (r.status !== 0) throw new Error(r.stdout + r.stderr);
  fs.rmSync(d, { recursive: true, force: true }); return out;
}
const ROBOT = robotFile();
const AGELESS = JSON.stringify({ value: 18, unit: "years", basis: "declared", ageless_adult: true });
const RECALL_FR = "« Rivet » n'a pas forme humaine : il est déclaré « Adulte, sans âge précis » par défaut. Ce preset contient du contenu intime : vérifiez que cette déclaration est juste, elle est sous votre responsabilité.";
const HELP_FR = "Pour un robot, une créature ou une entité, l'âge compte en maturité, pas en années d'existence. Si ce n'est pas un enfant, choisissez « Adulte, sans âge précis » et écrivez son ancienneté dans la description.";
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, r)); const browser = await chromium.launch();
  const errors = [];
  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept().catch(() => {}));
    await page.addInitScript(() => { window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; });
    await page.goto(`http://localhost:${server.address().port}/builder/?nowelcome`); await page.waitForTimeout(700);
    await page.evaluate(() => setMode("advanced"));
    return page;
  };
  const setMorph = async (page, cls) => { await page.evaluate(() => go("identity")); await page.selectOption('#identityList [data-i="morph"]', cls); await page.waitForTimeout(150); };
  const preset = page => page.evaluate(() => { const pid = S.defaultPreset || Object.keys(S.presets)[0]; const p = S.presets[pid]; return { pid, ao: p.age_override, al: !!p._ageless, def: !!p._nhDefault, safety: presetAge(pid) }; });
  const boxState = async (page, pid) => { await page.evaluate(() => go("presets")); await page.waitForTimeout(200);
    return page.evaluate(pid => { const b = document.querySelector(`#presetList [data-ageless="p:${pid}"]`), f = document.querySelector(`#presetList .variant[data-pid="${pid}"] [data-pk="age_override"]`);
      return { checked: !!b && b.checked, visible: !!b && b.offsetParent !== null, label: b ? b.parentElement.textContent.trim() : "", ph: f ? f.placeholder : "", disabled: f ? f.disabled : null }; }, pid); };
  const dialogText = async (page, kind) => { await page.evaluate(k => { window.__cw = confirmWrite(k); }, kind); await page.waitForSelector("#dlg.on", { timeout: 15000 });
    const r = await page.evaluate(() => ({ nh: [...document.querySelectorAll("#dlg.on [data-nhadult]")].map(x => x.textContent), title: document.querySelector("#dlg.on h3, #dlg.on .dtitle")?.textContent || "" }));
    await page.evaluate(() => { const b = [...document.querySelectorAll("#dlg.on .dbtns button")].find(x => x.dataset.v === "false"); if (b) b.click(); }); await page.waitForTimeout(200); return r; };
  const addIntimate = (page, age) => page.evaluate(age => { const pid = S.defaultPreset || Object.keys(S.presets)[0]; const vid = addVariant("appearance", Object.assign({ kind: "intimate", label: "x" }, age === null ? {} : { age, age_basis: "declared" }));
    const sl = S.presets[pid].slots; sl.appearance = [...new Set((sl.appearance || []).concat(vid))]; return vid; }, age);
  const build = async (page) => {   // the builder's own writer (buildBlob), the Checks run apart: what « Construire » writes once they pass
    const b64 = await page.evaluate(async () => { const { blob } = await buildBlob({ maxside: "0", fmt: "keep", loaded: "keep" }); const u = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    const f = path.join(WORK, "b" + Math.random().toString(36).slice(2, 8) + ".cof"); fs.writeFileSync(f, Buffer.from(b64, "base64")); return f; };
  const manifestOf = f => JSON.parse(py(["-c", "import sys,zipfile;sys.stdout.write(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())", f]).stdout);

  // 1. a new character becomes a robot: the default, visible; back to human: removed
  let page = await newPage();
  await page.evaluate(() => { const I = S.identities[S.defaultIdentity]; I.name = "Rivet"; });
  let p0 = await preset(page);
  check(p0.ao === undefined && !p0.al && p0.safety === null, "a new human character: no age (unknown) " + JSON.stringify(p0));
  await setMorph(page, "mechanical");
  let p1 = await preset(page);
  check(p1.ao === 18 && p1.al && p1.def && p1.safety === 18, "class « mécanique »: the preset is declared « Adulte, sans âge précis » by default " + JSON.stringify(p1));
  let bx = await boxState(page, p1.pid);
  check(bx.checked && bx.visible && bx.label === "Adulte, sans âge précis" && bx.ph === "adulte (âge non précisé)" && bx.disabled, "Presets step: the box is ticked, visible, with its own words; the field reads « adulte (âge non précisé) » " + JSON.stringify(bx));
  await setMorph(page, "human");
  let p2 = await preset(page);
  check(p2.ao === undefined && !p2.al && !p2.def && p2.safety === null, "back to « humain » while untouched: the default is removed, the age is to be declared again " + JSON.stringify(p2));
  await setMorph(page, "humanoid"); p2 = await preset(page);
  check(p2.ao === undefined && !p2.al, "« humanoïde » (elf, android) is human-shaped: no default " + JSON.stringify(p2));
  await setMorph(page, "anthropomorphic-animal"); p2 = await preset(page);
  check(p2.ao === undefined && !p2.al, "« animal anthropomorphe » is human-shaped: no default");
  for (const c of ["quadruped", "avian", "aquatic", "amorphous", "other"]) { await setMorph(page, c); const q = await preset(page); check(q.ao === 18 && q.al && q.def, `« ${c} »: the default applies`); }
  // the author unticks: a later class change does not bring it back
  bx = await boxState(page, p1.pid);
  await page.click(`#presetList [data-ageless="p:${p1.pid}"]`); await page.waitForTimeout(200);
  let p3 = await preset(page);
  check(p3.ao === undefined && !p3.al && !p3.def, "unticked by the author: the age is unknown " + JSON.stringify(p3));
  await setMorph(page, "human"); await setMorph(page, "avian"); p3 = await preset(page);
  check(p3.ao === undefined && !p3.al, "after the author touched the age, a class change brings no default back " + JSON.stringify(p3));
  await page.context().close();

  // 2. the recall in the window before writing, the help line, the typed age wins
  page = await newPage();
  await page.evaluate(() => { S.identities[S.defaultIdentity].name = "Rivet"; });
  await setMorph(page, "mechanical");
  let d = await dialogText(page, "cof");
  check(d.nh.length === 0, "« Construire le .cof ? » without intimate content: no recall sentence " + JSON.stringify(d.nh));
  await addIntimate(page, 30);
  d = await dialogText(page, "cof");
  check(d.nh.length === 1 && d.nh[0] === RECALL_FR, "with an intimate variant: « " + (d.nh[0] || "") + " »");
  for (const k of ["player", "png", "soul"]) { const e = await dialogText(page, k); check(e.nh.length === 1 && e.nh[0] === RECALL_FR, `the window « ${k} » recalls it too`); }
  const issues = await page.evaluate(() => runChecks().filter(i => i.sev === "error" && !/sans fichier/.test(i.msg)).map(i => i.msg));   // the test variant has no file: that error is not the subject
  check(!issues.some(m => /intime|intimate|18/.test(m)), "Checks: an intimate variant aged 30 in the default « Adulte, sans âge précis » preset is not an age error " + JSON.stringify(issues).slice(0, 300));
  const f1 = await build(page); const m1 = manifestOf(f1); const pidB = Object.keys(m1.presets)[0];
  check(JSON.stringify(m1.presets[pidB].age_override) === AGELESS && m1.morphology.class === "mechanical", "built: age_override carries the ageless-adult marker, class mechanical");
  // the robot from the default without intimate content: cof validate OK
  // the author touches the box (unticks, ticks again): it is now the author's declaration, no recall
  const pidN = (await preset(page)).pid;
  await boxState(page, pidN); await page.click(`#presetList [data-ageless="p:${pidN}"]`); await page.waitForTimeout(150); await page.click(`#presetList [data-ageless="p:${pidN}"]`); await page.waitForTimeout(300);
  d = await dialogText(page, "cof");
  check(d.nh.length === 0 && (await preset(page)).al, "the author ticked the box himself: declared, no recall sentence");
  // the help line, and a typed 5 wins
  await page.click(`#presetList [data-ageless="p:${pidN}"]`); await page.waitForTimeout(250);
  await page.fill(`#presetList .variant[data-pid="${pidN}"] [data-pk="age_override"]`, "5"); await page.waitForTimeout(250);
  const h = await page.evaluate(pid => { const el = document.querySelector(`#presetList .variant[data-pid="${pid}"] [data-nhyoung]`); return { txt: el ? el.textContent : "", vis: !!el && el.offsetParent !== null, age: presetAge(pid) }; }, pidN);
  check(h.vis && h.txt === HELP_FR && h.age === 5, "a robot aged 5: the help line « " + h.txt.slice(0, 70) + "… » next to the age; the preset's age is 5 " + JSON.stringify(h).slice(0, 120));
  await page.evaluate(() => renderPresets()); await page.waitForTimeout(150);
  check(await page.evaluate(pid => !!document.querySelector(`#presetList .variant[data-pid="${pid}"] [data-nhyoung]`), pidN), "the help line is still there after the step is drawn again");
  const errs5 = await page.evaluate(() => runChecks().filter(i => i.sev === "error" && !/sans fichier/.test(i.msg)).map(i => i.msg));
  console.log("     (Checks, age 5: " + JSON.stringify(errs5).slice(0, 400) + ")");
  check(errs5.some(m => /intime|intimate/i.test(m) && /18/.test(m)), "Checks: an intimate variant in a robot's preset aged 5 is an error, as before: « " + (errs5.find(m => /intime|intimate/i.test(m) && /18/.test(m)) || "").slice(0, 140) + " »");
  const f5 = await build(page); const v5 = py(["-m", "cof_cli.cli", "validate", f5]);
  check(v5.status !== 0 && /ERROR/.test(v5.stdout), "cof validate refuses the same file (robot aged 5 with an intimate variant): " + (v5.stdout.match(/ERROR.*$/m) || [""])[0].slice(0, 140));
  await page.fill(`#presetList .variant[data-pid="${pidN}"] [data-pk="age_override"]`, "40"); await page.waitForTimeout(200);
  check(await page.evaluate(pid => !document.querySelector(`#presetList .variant[data-pid="${pid}"] [data-nhyoung]`), pidN), "an age of 40: no help line");
  // a human aged 5: no help line
  await setMorph(page, "human"); await page.evaluate(() => go("presets")); await page.waitForTimeout(150);
  await page.fill(`#presetList .variant[data-pid="${pidN}"] [data-pk="age_override"]`, "5"); await page.waitForTimeout(200);
  check(await page.evaluate(pid => !document.querySelector(`#presetList .variant[data-pid="${pid}"] [data-nhyoung]`), pidN), "a human aged 5: no help line (nothing changes for human-shaped characters)");
  await page.context().close();

  // 3. an intimate variant without an age under the default: refused by the Checks and cof validate
  page = await newPage();
  await page.evaluate(() => { S.identities[S.defaultIdentity].name = "Rivet"; }); await setMorph(page, "mechanical");
  const f0 = await build(page); const v0 = py(["-m", "cof_cli.cli", "validate", f0]);
  check(v0.status === 0 && /^OK/m.test(v0.stdout), "parity: the robot written from the default validates with cof validate " + (v0.stdout.match(/ERROR.*$/m) || [""])[0]);
  await addIntimate(page, null);
  const errsN = await page.evaluate(() => runChecks().filter(i => i.sev === "error").map(i => i.msg));
  check(errsN.some(m => /âge/i.test(m)), "Checks: an intimate variant without an age is refused whatever the class: « " + (errsN.find(m => /âge/i.test(m)) || "").slice(0, 110) + " »");
  const fN = await build(page); const vN = py(["-m", "cof_cli.cli", "validate", fN]);
  check(vN.status !== 0, "cof validate refuses it too: " + (vN.stdout.match(/ERROR.*$/m) || [""])[0].slice(0, 140));
  await page.context().close();

  // 4. an opened file keeps what it declares
  page = await newPage();
  await page.setInputFiles("#fileOpen", ROBOT); await page.waitForFunction(() => S.loadedManifest, null, { timeout: 60000 }); await page.waitForTimeout(800);
  let pl = await preset(page);
  check(pl.ao === undefined && !pl.al && pl.safety === null, "an opened robot without an age: no default (the file's declaration is kept) " + JSON.stringify(pl));
  await setMorph(page, "avian"); pl = await preset(page);
  check(pl.ao === undefined && !pl.al, "after a class change in the opened file: still no default");
  await page.context().close();

  // 5. six languages
  page = await newPage();
  const L = await page.evaluate(() => ["en", "de", "es", "zh", "ja"].map(l => [l, I18N[l]["« {n} » n'a pas forme humaine : il est déclaré « Adulte, sans âge précis » par défaut. Ce preset contient du contenu intime : vérifiez que cette déclaration est juste, elle est sous votre responsabilité."] || "",
    I18N[l]["Pour un robot, une créature ou une entité, l'âge compte en maturité, pas en années d'existence. Si ce n'est pas un enfant, choisissez « Adulte, sans âge précis » et écrivez son ancienneté dans la description."] || "", I18N[l]["Adulte, sans âge précis"]]));
  check(L.every(([l, a, b, lab]) => a.includes("{n}") && b && a.includes(lab) && b.includes(lab)), "the two sentences in five other languages, each naming the box with its own label: " + L.map(x => x[0] + ": " + x[1].slice(0, 40)).join(" | "));
  await page.context().close();

  check(errors.length === 0, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  if (OWN_WORK) fs.rmSync(WORK, { recursive: true, force: true });
  if (!ok) { console.log("FAIL some checks failed"); process.exit(1); }
  console.log("all checks passed");
})().catch(e => { console.log("FAIL", e && e.stack || e); process.exit(1); });
