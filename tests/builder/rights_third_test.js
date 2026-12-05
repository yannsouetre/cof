#!/usr/bin/env node
/* Builder — the rights follow the character, third pass (lot of 13 December 2026, page mark r51; hard rule 2).
   § 1: « not original » with no work named (owner's decision of 4 Dec. 2026; fourth pass, r52: it warns and never blocks) — default or
        not, typed, opened or imported (a card of unknown origin): blocked by nothing that 0e4017f (r50) did not block; the owner's
        sentence in the Checks (a warning, a count for several characters) and in the window before building; `cof export` exports it
        with its warning, `cof validate` accepts it. What « protected » means in fact, checked: the file says « not original », missing
        rights read as closed by cof-cli, the player refuses to embody it unless the embodiment right is « everyone ».
   § 2: a licensed character that is not the default and has no stated rights is written with the closed value as its own rights
        (identities.<id>.rights), never left to follow the file's root; said in the persistent line; a character with stated rights
        and an original character are written as before.
   § 3: plain words — the persistent lines of the first two passes are one or two short sentences, a count rather than names, no
        parenthesis, nothing technical, in the six languages.
   § 4: the radio « par défaut » with the keyboard — ↑ / ↓ move the focus, never the default; Space (or Enter) makes the focused
        character the default exactly as a click does, and the focus stays on it.
   § 5: plain words, the two leftovers (fourth pass, r52) — the window before building gives each blocking character's reason without
        parenthesis nor quoted field; the facts under the character list stand one per line.
   Test characters: invented adults (Paul Vasseur, Lina Sorel, Nora Kell, Iris Brand), nothing intimate. No network, no provider.
   Usage: node tests/builder/rights_third_test.js [repo-root] [work-dir]. COF_ONLY=1,3: only those sections. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-rightsthird-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const want = n => !process.env.COF_ONLY || process.env.COF_ONLY.split(",").includes(String(n));
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd: cwd || path.join(ROOT, "cli") });
function packed(name, edit, cli) {
  const d = path.join(WORK, name); fs.rmSync(d, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "spec", "examples", "01-clara-text-only"), d, { recursive: true });
  const p = path.join(d, "manifest.json"); const m = JSON.parse(fs.readFileSync(p, "utf8")); edit(m); fs.writeFileSync(p, JSON.stringify(m, null, 1));
  const out = path.join(WORK, name + ".cof"); const r = py(["-m", "cof_cli.cli", "pack", d, "-o", out, "--force"], cli); if (r.status !== 0) throw new Error(r.stdout + r.stderr);
  fs.rmSync(d, { recursive: true, force: true }); return out;
}
const manifestOf = f => JSON.parse(py(["-c", "import sys,zipfile;sys.stdout.write(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())", f]).stdout);
const validate = f => py(["-m", "cof_cli.cli", "validate", f]);
const PAUL = packed("paul", m => { m.name = "Paul Vasseur"; m.nickname = "Polo"; m.rights.permissions.modification = "allowModification"; });
const LINA = packed("lina", m => { m.name = "Lina Sorel"; m.nickname = "Li"; m.tags.ip = { original: false, franchise: "Une Saga", based_on: "Studio X" }; m.rights.permissions.modification = "prohibited"; });
const LINA_OK = packed("lina-ok", m => { m.name = "Lina Sorel"; m.nickname = "Li"; m.tags.ip = { original: false, franchise: "Une Saga", based_on: "Studio X" }; m.rights.permissions.modification = "allowModification"; });
const NORA = packed("nora", m => { m.name = "Nora Kell"; m.nickname = "No"; m.rights.permissions.modification = "allowModification"; });
const NOWORK = packed("nowork", m => { m.name = "Nora Kell"; m.nickname = "No"; m.tags.ip = { original: false, franchise: null, based_on: null }; m.rights.permissions.modification = "prohibited"; }, process.env.COF_REL_CLI);   /* packed by the published cof-cli when COF_REL_CLI is set */
const NOWORK_OK = packed("nowork-ok", m => { m.name = "Nora Kell"; m.nickname = "No"; m.tags.ip = { original: false, franchise: null, based_on: null }; m.rights.permissions.modification = "allowModification"; });
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const browser = await chromium.launch();
  const errors = [], net = [];
  const BASE = "http://127.0.0.1:" + server.address().port;
  const fresh = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.route(/.*/, rt => { const u = rt.request().url(); if (u.startsWith(BASE) || u.startsWith("data:") || u.startsWith("blob:")) return rt.continue(); net.push(u.slice(0, 120)); rt.abort(); });
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } } catch (e) { }
      window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () { }; });
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto(BASE + "/builder/index.html"); await p.waitForFunction(() => typeof S === "object" && typeof writePlan === "function");
    await p.evaluate(() => { if (welcomeIsOn()) welcomeClose(); if (typeof setMode === "function" && MODE !== "advanced") setMode("advanced"); }); p.ctx = ctx; return p;
  };
  const openF = async (p, f) => { await p.setInputFiles("#fileOpen", f); await p.waitForFunction(() => S.loadedManifest && !document.getElementById("busy").classList.contains("on"), null, { timeout: 60000 }); await p.waitForTimeout(300); };
  const importF = async (p, f) => { await p.setInputFiles("#fileMerge", f); await p.waitForFunction(() => !document.getElementById("busy").classList.contains("on"), null, { timeout: 60000 }); await p.waitForTimeout(500); };
  /* the state as the exports judge it: the rule 2 / 3 blocks of each export, the manifest as it would be written, the rights in memory */
  const st = p => p.evaluate(async () => {
    const o = { blocks: {} };
    for (const k of ["soul", "png", "player"]) { const P = await writePlan(k); o.blocks[k] = P.blocks.filter(b => b.rule === 2 || b.rule === 3).map(b => b.msg); }
    const m = (await assemble(null)).manifest;
    o.rootMod = ((m.rights || {}).permissions || {}).modification; o.rootAvatar = ((m.rights || {}).permissions || {}).avatarPermission; o.def = m.default_identity; o.dp = m.default_preset;
    o.ids = Object.fromEntries(Object.entries(m.identities || {}).map(([k, I]) => [I.name, I.rights ? I.rights.permissions.modification : null]));
    o.mem = Object.fromEntries(Object.values(S.identities).map(I => [I.name, I.perms ? I.perms.modification : null])); o.file = S.perms.modification;
    const n = document.getElementById("idRightsNote"); o.note = n && !n.hidden ? n.textContent : ""; o.closed = typeof closedLine === "function" ? closedLine() : "";
    o.own = Object.fromEntries(Object.entries(S.identities).map(([k, I]) => [I.name, k !== S.defaultIdentity && !!I.perms]));
    return o; });
  /* a character typed by hand into the open file (as the « + Ajouter un personnage » button, then its card) */
  const addChar = (p, K) => p.evaluate(K => { const id = newIdentity(); const I = S.identities[id]; Object.assign(I, { name: K.name, _nameEdited: true, ip: K.franchise || K.notOrig ? "franchise" : "original", franchise: K.franchise || "" });
    if (K.real) { I.fictional = false; I.public = false; I.consent = null; } if (K.mod) I.perms = { ...S.perms, modification: K.mod }; renderIdentities(); return id; }, K);
  /* the page's own radio « personnage par défaut », clicked */
  const radio = async (p, name) => { const i = await p.evaluate(n => { go("identity"); return Object.values(S.identities).findIndex(I => I.name === n); }, name); await p.locator("#identityList input[name=defid]").nth(i).check(); await p.waitForTimeout(150); };
  const blocked = (o, k) => o.blocks[k].length > 0;
  /* « Construire » (or any writer started by `start`), its confirmation windows accepted; the .cof written, saved in WORK */
  const buildWith = async (p, name, start) => {
    await p.evaluate(s => { window.__dl.length = 0; setTimeout(() => (0, eval)(s), 0); }, start || "$('#btnBuild').onclick()");
    for (let i = 0; i < 4; i++) {
      const got = await Promise.race([p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 60000 }).then(() => "dl"),
        p.waitForSelector("#dlg.on .dbtns .primary", { timeout: 60000 }).then(() => "dlg")]);
      if (got === "dl") break; await p.click("#dlg.on .dbtns .primary"); await p.waitForTimeout(300);
    }
    const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    const f = path.join(WORK, name + ".cof"); fs.writeFileSync(f, Buffer.from(b64, "base64")); return f;
  };
  /* the page's own « supprimer » on a character's card, then « Supprimer » in its window */
  const delChar = async (p, name) => { const i = await p.evaluate(n => { go("identity"); return Object.values(S.identities).findIndex(I => I.name === n); }, name);
    await p.locator("#identityList > .variant").nth(i).locator("[data-idel]").click(); await p.waitForSelector("#dlg.on .dbtns .primary"); await p.click("#dlg.on .dbtns .primary"); await p.waitForTimeout(300); };
  const soulExport = f => py(["-m", "cof_cli.cli", "export", f, "--format", "soul", "-o", f.replace(/\.cof$/, "-soul"), "--overwrite"]);
  const setRight = (p, k, v) => p.evaluate(([k, v]) => { go("rights"); S.curId = S.defaultIdentity; renderPerms(); const d = [...document.querySelectorAll("#permGrid > div")].find(x => (x.querySelector("code") || {}).textContent === k); const sel = d.querySelector("select"); sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); go("identity"); }, [k, v]);


  const OWNER_FR = "Personnage déclaré non original, sans œuvre nommée : le fichier sera marqué comme protégé. Nommez l'œuvre ou précisez vos droits à l'étape Droits.";
  const checksOf = p => p.evaluate(() => { go("checks"); const L = runChecks(); const x = L.filter(i => i.code === "ip-no-work"); const shown = document.getElementById("issueList").textContent; go("identity"); return { list: x.map(i => i.sev + " " + i.msg), shown, errs: L.filter(i => i.sev === "error" || i.sev === "illegal").map(i => i.msg) }; });
  const windowOf = (p, kind) => p.evaluate(async k => { const P = await writePlan(k || "cof"); return [...P.rights, ...P.lines].join(" | "); }, kind);
  if (want(1)) {
    console.log("§ 1 — « not original », no work named: a warning, never a block (r52)");
    // a file packed by the published tools in this state (tags.ip.original false, no franchise, no based_on; modification prohibited)
    let p = await fresh(); await openF(p, NOWORK); let s = await st(p);
    check(!blocked(s, "soul") && !blocked(s, "png") && !blocked(s, "player"), "opened: SOUL.md, PNG and « Ouvrir dans le player » blocked by nothing, as at r50 (r51 blocked them: " + s.blocks.soul.length + " / " + s.blocks.png.length + " / " + s.blocks.player.length + ")");
    let c = await checksOf(p);
    check(c.list.length === 1 && c.list[0] === "major " + OWNER_FR && c.shown.includes(OWNER_FR) && !c.errs.some(e => /non original/.test(e)), "the Checks: the owner's sentence, a warning (« À relire »), never an error");
    let w = await windowOf(p);
    check(w.includes(OWNER_FR) && !/⚠ /.test(w.split(" | ").filter(x => /non original|sous licence/.test(x) && x !== OWNER_FR).join(" ")), "the window before building: the sentence, and no ⚠ « ne pourra être ni joué ni exporté » for it");
    check(await p.evaluate(() => !document.querySelector("#dlg.on")), "no pop-up");
    let f = await buildWith(p, "nowork-built"); await p.ctx.close();
    const mf = manifestOf(f);
    check(mf.tags.ip.original === false && !mf.tags.ip.franchise && validate(f).status === 0, "« protected » (1): the built file says « not original », no work; cof validate accepts it");
    let x = soulExport(f);
    check(x.status === 0 && /tags\.ip\.original is false/.test(x.stdout + x.stderr), "cof export --format soul: exported with its warning, as published (r51 refused it)");
    x = soulExport(NOWORK);
    check(x.status === 0 && validate(NOWORK).status === 0, "the published tools' file: cof validate OK, cof export exports it");
    // « protected » (2): missing rights read as closed by cof-cli
    const eff = py(["-c", "import json,sys;from cof_cli.model import effective_permissions;m={'rights':{'permissions':{}},'presets':{'default':{}},'default_preset':'default','tags':{'ip':{'original':False}}};print(json.dumps(effective_permissions(m,'default')))"]);
    let effP = {}; try { effP = JSON.parse(eff.stdout); } catch (e) { }
    check(effP.modification === undefined && effP.avatarPermission === undefined, "« protected » (2): cof-cli invents no right for a missing one (" + (eff.stdout || eff.stderr).trim().slice(0, 80) + "); it reads a missing modification as prohibited only in the named-work rule");
    // « protected » (3): the player refuses to embody it unless the embodiment right is « everyone »
    const gate = async file => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/.*/, rt => { const u = rt.request().url(); if (u.startsWith(BASE) || u.startsWith("data:") || u.startsWith("blob:")) return rt.continue(); net.push(u.slice(0, 120)); rt.abort(); });
      await ctx.addInitScript(() => { try { localStorage.setItem("cof-lang", "fr"); } catch (e) { } }); const q = await ctx.newPage(); q.on("pageerror", e => errors.push(e.message)); await q.goto(BASE + "/player/index.html");
      await q.setInputFiles("#fileOpen", file); await q.waitForFunction(() => window.__player && window.__player.P.cof && window.__player.P.gate && !window.__player.P.busy, null, { timeout: 60000 }); await q.waitForTimeout(300);
      const b = await q.evaluate(() => window.__player.P.gate.block || ""); await ctx.close(); return b; };
    const NOWORK_ALL = packed("nowork-all", m => { m.name = "Nora Kell"; m.tags.ip = { original: false, franchise: null, based_on: null }; m.rights.permissions.modification = "prohibited"; m.rights.permissions.avatarPermission = "everyone"; });
    const NOWORK_AUTH = packed("nowork-auth", m => { m.name = "Nora Kell"; m.tags.ip = { original: false, franchise: null, based_on: null }; m.rights.permissions.modification = "prohibited"; m.rights.permissions.avatarPermission = "onlyAuthor"; });
    const NOWORK_MISS = packed("nowork-miss", m => { m.name = "Nora Kell"; m.tags.ip = { original: false, franchise: null, based_on: null }; delete m.rights.permissions.avatarPermission; });
    const g1 = await gate(NOWORK_AUTH), g2 = await gate(NOWORK_ALL), g3 = await gate(NOWORK_MISS);
    check(/non original — œuvre non précisée/.test(g3), "« protected » (2b): the player reads a missing embodiment right as closed — refused");
    check(/non original — œuvre non précisée/.test(g1) && /avatarPermission : onlyAuthor/.test(g1), "« protected » (3): the player refuses to embody it with « onlyAuthor » — « " + g1.slice(0, 100) + " »");
    check(g2 === "", "… and plays it when the embodiment right is « everyone »");
    // typed into Paul's file, not the default and then the default: nothing that r50 did not block
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell", notOrig: true }); s = await st(p);
    check(!blocked(s, "player") && !blocked(s, "soul") && s.note === "", "Nora (not original, no work) as a second character: nothing blocked, no « sans droits » line (as r50)");
    c = await checksOf(p); w = await windowOf(p);
    check(c.list[0] === "major " + OWNER_FR && w.includes(OWNER_FR), "the Checks and the window: the owner's sentence");
    let r = await p.evaluate(async () => { const m = (await assemble(null)).manifest; return Object.fromEntries(Object.values(m.identities).map(I => [I.name, I.rights ? I.rights.permissions.modification : null])); });
    check(r["Nora Kell"] === null, "written without rights of her own, as at r50 (the closed value is for a named work only)");
    await radio(p, "Nora Kell"); s = await st(p);
    check(s.rootMod === "allowModification" && !blocked(s, "soul") && !blocked(s, "png") && !s.closed, "made the default: the file's rights, nothing blocked, no closed-rights line (as r50)");
    await p.ctx.close();
    // two of them: one counted line
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell", notOrig: true }); await addChar(p, { name: "Iris Brand", notOrig: true }); c = await checksOf(p); w = await windowOf(p);
    const two = "2 personnages déclarés non originaux, sans œuvre nommée : le fichier sera marqué comme protégé. Nommez les œuvres ou précisez vos droits à l'étape Droits.";
    check(c.list.length === 1 && c.list[0] === "major " + two && w.includes(two), "two characters: one line, a count");
    const langs = await p.evaluate(async () => { const o = {}; const L0 = LANG; for (const l of ["en", "de", "es", "zh", "ja"]) { LANG = l; o[l] = [t("Personnage déclaré non original, sans œuvre nommée : le fichier sera marqué comme protégé. Nommez l'œuvre ou précisez vos droits à l'étape Droits."), t("{n} personnages déclarés non originaux, sans œuvre nommée : le fichier sera marqué comme protégé. Nommez les œuvres ou précisez vos droits à l'étape Droits.")]; } LANG = L0; return o; });
    check(Object.values(langs).every(([a, b]) => a && b && !/œuvre nommée/.test(a + b)) && /\b(Indica|precisa)\b/.test(langs.es.join(" ")), "the sentence in the six languages (Spanish « tú »)");
    /* lot of 13 Dec. (review of packet 6a, item c): the file is MARKED as protected (it says « not original »), not « treated » as one — the builder and
       cof export still export it; the six languages say « marked », never « treated » */
    const MARKED = { en: /will be marked as protected/, de: /als geschützt markiert/, es: /se marcará como protegido/, zh: /标记为受保护/, ja: /保護対象としてマークされます/ };
    check(Object.entries(MARKED).every(([l, re]) => langs[l].every(x => re.test(x))) && !/treated|behandelt|tratará|处理|扱われ/.test(Object.values(langs).flat().join(" ")), "the sentence says « marked » (not « treated ») in the six languages " + JSON.stringify(langs).slice(0, 300));
    await p.ctx.close();
    // a card of unknown origin imported in the builder (Character.AI card): usable as at r50
    p = await fresh(); const cb64 = fs.readFileSync(path.join(ROOT, "tests", "fixtures", "platform-import", "caitools-card.png")).toString("base64");
    p.evaluate(async b64 => { const fl = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "caitools-card.png", { type: "image/png" }); await importCardFile(fl); }, cb64).catch(() => { });
    for (let i = 0; i < 40 && !(await p.evaluate(() => S.assets.length)); i++) await p.waitForTimeout(300); await p.waitForTimeout(800);
    for (let i = 0; i < 4; i++) { if (await p.$("#dlg.on")) { await p.click("#dlg.on .dbtns .primary"); await p.waitForTimeout(500); } }
    s = await st(p); c = await checksOf(p);
    const ipCard = await p.evaluate(() => { const I = S.identities[S.defaultIdentity]; return I.ip + "|" + (I.franchise || ""); });
    check(ipCard === "franchise|" && !blocked(s, "soul") && !blocked(s, "png") && !blocked(s, "player"), "an imported card of unknown origin (« not original », no work): SOUL.md, PNG and « Ouvrir dans le player » blocked by nothing (r51 blocked them)");
    check(c.list[0] === "major " + OWNER_FR, "… and the Checks say the owner's sentence");
    await p.ctx.close();
    // an original character: untouched
    p = await fresh(); await openF(p, PAUL); s = await st(p); c = await checksOf(p); w = await windowOf(p);
    check(!blocked(s, "soul") && !blocked(s, "player") && !c.list.length && !w.includes("non original"), "Paul (original) alone: nothing blocked, nothing said");
    await p.ctx.close();
  }

  if (want(2)) {
    console.log("§ 2 — a licensed character, not the default, without stated rights: the closed value written as its own");
    let p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); await addChar(p, { name: "Nora Kell", mod: "allowModification" }); await addChar(p, { name: "Iris Brand" });
    const own = () => p.evaluate(async () => { const m = (await assemble(null)).manifest; return { root: m.rights.permissions, ids: Object.fromEntries(Object.values(m.identities).map(I => [I.name, I.rights ? I.rights.permissions : null])) }; });
    let r = await own(), s = await st(p);
    const L = r.ids["Lina Sorel"];
    check(!!L && L.modification === "prohibited" && L.avatarPermission === "onlyAuthor" && L.commercialUsage === "personalNonProfit" && L.allowRedistribution === false && L.allowTraining === "none" && L.aiDisclosure === true, "Lina (« Une Saga », no rights stated, not the default): identities.<id>.rights = the closed value (was: none — every other reader applied Paul's root to her)");
    check(L && L.ageRating === r.root.ageRating && L.minUserAge === r.root.minUserAge, "the file's ageRating / minUserAge kept in it, as for the default case");
    check(r.ids["Nora Kell"] && r.ids["Nora Kell"].modification === "allowModification" && r.ids["Iris Brand"] === null && r.ids["Paul Vasseur"] === null && r.root.modification === "allowModification", "Nora (stated rights) written as hers; Iris (original) and Paul (default) written as before");
    check(s.blocks.player.some(m => /^Lina Sorel : Personnage sous licence \(« Une Saga »\) sans droits propres/.test(m)), "the builder still says why she is blocked: no rights stated");
    check(s.note === "1 personnage sous licence n'a pas de droits indiqués : le fichier lui donne les droits les plus fermés et ses exports restent bloqués. Indiquez ses droits à l'étape Droits.", "the persistent line says it — « " + s.note + " »");
    const f = await buildWith(p, "closed-own"); await p.ctx.close();
    const mf = manifestOf(f); const lid = Object.keys(mf.identities).find(k => mf.identities[k].name === "Lina Sorel");
    check(validate(f).status === 0 && mf.identities[lid].rights.permissions.modification === "prohibited" && mf.identities[lid].rights.permissions.avatarPermission === "onlyAuthor", "the built file: Lina's own rights are the closed value; cof validate accepts it");
    p = await fresh(); await openF(p, f); s = await st(p);
    check(s.blocks.player.some(m => /^Lina Sorel : /.test(m)) && !blocked(s, "soul"), "reopened: Lina still blocked in « Ouvrir dans le player », Paul's cards open");
    await p.ctx.close();
    // a character declared not original, no work named (§ 1): the same
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell", notOrig: true }); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); r = await own(); s = await st(p);
    check(r.ids["Nora Kell"] === null && r.ids["Lina Sorel"] && r.ids["Lina Sorel"].modification === "prohibited", "r52: Nora (not original, no work named) is not touched — written without rights of her own, as at r50; Lina (named) gets the closed value");
    check(s.note === "1 personnage sous licence n'a pas de droits indiqués : le fichier lui donne les droits les plus fermés et ses exports restent bloqués. Indiquez ses droits à l'étape Droits.", "the line counts Lina only (Nora, no work named, is not blocked) — « " + s.note + " »");
    await p.ctx.close();
    // a single-character original file: written as before (no identities block change)
    p = await fresh(); await openF(p, PAUL); r = await own();
    check(Object.values(r.ids).every(x => x === null), "a one-character file: no rights of its own written, as before");
    await p.ctx.close();
  }

  if (want(3)) {
    console.log("§ 3 — plain words: the persistent lines are short, counted, without names nor parenthesis, in six languages");
    const NAMES = /Paul|Lina|Nora|Marc|Une Saga|Studio X/;
    const plain = (x, why) => { const sents = (x.match(/[.!?。](\s|$)/g) || []).length;
      check(x && !NAMES.test(x) && !/[()（）]/.test(x) && !/[a-z]+[A-Z][a-zA-Z]*|\bmodification\b.*\bavatarPermission\b/.test(x.replace(/SOUL\.md|PNG/g, "")) && sents <= 2 && x.length <= 210, why + ": one or two short sentences, no name, no parenthesis (" + x.length + " chars) — « " + x + " »"); };
    /* the same line in the five other languages: the page's own translation, plain too */
    const others = (p, fn) => p.evaluate(fn => { const L0 = LANG, o = {}; for (const l of ["en", "de", "es", "zh", "ja"]) { LANG = l; o[l] = (0, eval)(fn)(); } LANG = L0; return o; }, fn.toString());
    const allPlain = (o, fr, why) => check(Object.values(o).every(x => x && x !== fr && !NAMES.test(x) && !/[()（）]/.test(x)), why + ": translated in the five other languages, plain");
    const noteNow = () => { syncIdNote(); const n = document.getElementById("idRightsNote"); return n && !n.hidden ? n.textContent : ""; };
    // the radio: own rights kept
    let p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await radio(p, "Lina Sorel");
    let s = await st(p);
    check(s.note === "Les droits suivent chaque personnage : 1 personnage garde ses propres droits. Rien n'est élargi ni restreint.", "the radio's line — « " + s.note + " »"); plain(s.note, "the radio's line");
    allPlain(await others(p, noteNow), s.note, "the radio's line");
    await p.ctx.close();
    // the closed rights of a licensed default without stated rights
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); await radio(p, "Lina Sorel"); s = await st(p);
    const CL = "Le personnage par défaut est sous licence et n'a pas de droits indiqués : le fichier lui donne les droits les plus fermés. Indiquez ses droits à l'étape Droits.";
    check(s.closed === CL && s.note.includes(CL), "the closed-rights line — « " + s.closed + " »"); plain(s.closed, "the closed-rights line");
    allPlain(await others(p, () => closedLine()), s.closed, "the closed-rights line");
    const rs = await p.evaluate(() => { go("rights"); S.curId = S.defaultIdentity; renderPerms(); const n = document.getElementById("closedNote"); return n && !n.hidden ? n.textContent : ""; });
    check(rs === CL, "the same line above the Rights grid");
    // its default has no preset: the Checks' line
    const dnp = await p.evaluate(() => { go("checks"); const x = runChecks().find(i => i.code === "default-no-preset"); return x ? x.msg : ""; });
    check(dnp === "Le personnage par défaut n'a aucun preset : le fichier garde celui d'un autre personnage. Ajoutez-lui un preset à l'étape Presets.", "the Checks' « no preset » line — « " + dnp + " »"); plain(dnp, "the « no preset » line");
    await p.ctx.close();
    // the tick « ses propres droits » for a licensed character
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" });
    await p.evaluate(() => { go("rights"); S.curId = Object.keys(S.identities).find(k => S.identities[k].name === "Lina Sorel"); renderPerms(); }); await p.locator("#ownPermsCb").check(); await p.waitForTimeout(100);
    const oh = await p.evaluate(() => (document.getElementById("ownClosedHint") || {}).textContent || "");
    check(oh === "Droits les plus fermés au départ : choisissez ci-dessous ceux que l'ayant droit accorde.", "the tick's line — « " + oh + " »"); plain(oh, "the tick's line");
    await p.ctx.close();
    // deleting the default character
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await delChar(p, "Paul Vasseur"); s = await st(p);
    check(s.note === "Le personnage par défaut a été supprimé : les droits du fichier sont maintenant ceux du nouveau personnage par défaut. Chacun garde les siens.", "the deletion's line — « " + s.note + " »"); plain(s.note, "the deletion's line");
    allPlain(await others(p, noteNow), s.note, "the deletion's line");
    await p.ctx.close();
    // the file's one mark on a character of a several-character file
    p = await fresh(); await openF(p, LINA); await addChar(p, { name: "Paul Vasseur" }); const f = await buildWith(p, "plain-s4"); await p.ctx.close();
    p = await fresh(); await openF(p, f); s = await st(p);
    check(s.note === "1 personnage porte l'œuvre nommée par le fichier, sans droits indiqués : ses exports restent bloqués. Indiquez ses droits à l'étape Droits, ou retirez l'œuvre de sa fiche s'il est original.", "the file's-mark line — « " + s.note + " »"); plain(s.note, "the file's-mark line");
    allPlain(await others(p, noteNow), s.note, "the file's-mark line");
    await p.ctx.close();
    // the Checks: the other characters that block the player
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Marc Martin", real: true }); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" });
    const ck = await p.evaluate(() => { go("checks"); const x = runChecks().find(i => i.code === "rights-other-chars"); return x ? x.sev + " " + x.msg : ""; });
    check(ck === "major 2 autres personnages bloquent « Ouvrir dans le player » : 1 sous licence sans droit de modification, 1 personne réelle sans consentement valable. La carte PNG et SOUL.md ne sont pas concernées.", "the Checks' count — « " + ck.slice(6) + " »"); plain(ck.slice(6), "the Checks' count");
    allPlain(await others(p, () => (runChecks().find(i => i.code === "rights-other-chars") || {}).msg), ck.slice(6), "the Checks' count");
    await p.ctx.close();
  }

  if (want(4)) {
    console.log("§ 4 — the radio « par défaut » with the keyboard: the arrows move the focus, Space or Enter acts as a click");
    const p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await addChar(p, { name: "Nora Kell" });
    await p.evaluate(() => go("identity"));
    const where = () => p.evaluate(() => { const all = [...document.querySelectorAll("#identityList input[name=defid]")]; return { def: S.identities[S.defaultIdentity].name, focus: all.indexOf(document.activeElement), note: (document.getElementById("idRightsNote") || {}).hidden === false }; });
    await p.locator("#identityList input[name=defid]").first().focus();
    await p.keyboard.press("ArrowDown"); let w = await where();
    check(w.def === "Paul Vasseur" && w.focus === 1 && !w.note, "↓ on Paul's radio: the focus goes to Lina's, the default stays Paul (was: Lina made the default at the key)");
    await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowUp"); w = await where();
    check(w.def === "Paul Vasseur" && w.focus === 1, "↓ then ↑: still Paul, the focus back on Lina's radio — going through the list changes nothing");
    await p.keyboard.press("Space"); await p.waitForTimeout(150); const sK = await st(p); w = await where();
    check(w.def === "Lina Sorel" && w.focus === 1 && sK.rootMod === "prohibited" && sK.mem["Paul Vasseur"] === "allowModification" && /1 personnage garde ses propres droits|2 personnages gardent/.test(sK.note), "Space: Lina made the default exactly as a click (her rights the file's, Paul keeps his own, the line), the focus stays on her radio");
    await p.keyboard.press("ArrowUp"); w = await where();
    check(w.def === "Lina Sorel" && w.focus === 0, "↑: the focus on Paul's radio, Lina still the default");
    await p.keyboard.press("Enter"); await p.waitForTimeout(150); w = await where(); const sE = await st(p);
    check(w.def === "Paul Vasseur" && w.focus === 0 && sE.rootMod === "allowModification" && sE.ids["Lina Sorel"] === "prohibited", "Enter: Paul made the default again, as a click (Lina keeps her « prohibited »)");
    // the same state as with the mouse
    const q = await fresh(); await openF(q, PAUL); await addChar(q, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await addChar(q, { name: "Nora Kell" });
    await radio(q, "Lina Sorel"); const sC = await st(q);
    check(JSON.stringify(sC.ids) === JSON.stringify(sK.ids) && sC.rootMod === sK.rootMod && sC.note === sK.note, "Space gave the same file and the same line as a click");
    await q.ctx.close(); await p.ctx.close();
  }

  if (want(5)) {
    console.log("§ 5 — plain words: the window's per-character reasons, and one line per fact under the list");
    const KEEP = "Ce .cof reste possible pour un usage personnel ; le personnage ne pourra être ni joué ni exporté.";
    let p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); await addChar(p, { name: "Iris Brand", franchise: "Autre Monde", mod: "prohibited" });
    const lines = await p.evaluate(async () => (await writePlan("cof")).lines.filter(l => /^⚠ /.test(l)));
    const lina = lines.find(l => /^⚠ Lina Sorel : /.test(l)) || "", iris = lines.find(l => /^⚠ Iris Brand : /.test(l)) || "";
    check(lina === "⚠ Lina Sorel : sous licence, sans droits indiqués. " + KEEP + " Indiquez ses droits à l'étape Droits.", "no rights stated: « " + lina + " »");
    check(iris === "⚠ Iris Brand : sous licence, ses droits n'autorisent pas la modification. " + KEEP + " Indiquez à l'étape Droits si l'ayant droit l'autorise.", "rights that forbid it: « " + iris + " »");
    check([lina, iris].every(l => !/[()（）]/.test(l) && !/Ce personnage a ses propres droits|« modification »/.test(l)), "no parenthesis, no quoted field");
    const en = await p.evaluate(async () => { const L0 = LANG; LANG = "en"; const o = (await writePlan("cof")).lines.filter(l => /^⚠ /.test(l)); LANG = L0; return o; });
    check(en.some(l => /^⚠ Lina Sorel : licensed, no rights stated\. /.test(l)) && en.every(l => !/[()]/.test(l)), "in English too — « " + (en[0] || "") + " »");
    const pl = await p.evaluate(async () => (await writePlan("player")).blocks.map(b => b.msg));
    check(pl.some(m => /^Lina Sorel : /.test(m)), "« Ouvrir dans le player » still names the character that blocks");
    await p.ctx.close();
    // a one-character licensed file: the reason names the work, no parenthesis
    p = await fresh(); await openF(p, LINA);
    const one = await p.evaluate(async () => (await writePlan("cof")).lines.filter(l => /^⚠ /.test(l)));
    check(one.length === 1 && one[0] === "⚠ Personnage sous licence « Une Saga » : ses droits n'autorisent pas la modification. " + KEEP + " Indiquez à l'étape Droits si l'ayant droit l'autorise.", "one character: « " + (one[0] || "") + " »");
    await p.ctx.close();
    // the facts under the list: one line each
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); await addChar(p, { name: "Iris Brand", franchise: "Autre Monde" }); await radio(p, "Lina Sorel");
    const rows = await p.evaluate(() => { const n = document.getElementById("idRightsNote"); return [...n.children].map(c => ({ t: c.textContent, h: Math.round(c.getBoundingClientRect().top) })); });
    check(rows.length === 3 && new Set(rows.map(r => r.h)).size === 3 && /^Les droits suivent/.test(rows[0].t) && /^Le personnage par défaut est sous licence/.test(rows[1].t) && /^1 personnage sous licence/.test(rows[2].t), "three facts, three lines (was: one paragraph) — " + JSON.stringify(rows.map(r => r.t.slice(0, 30))));
    await p.ctx.close();
  }
  /* SECTIONS */

  check(!errors.length, "no page error" + (errors.length ? " — " + errors.slice(0, 3).join(" | ") : ""));
  check(!net.length, "no request outside 127.0.0.1" + (net.length ? " — " + net.slice(0, 3).join(" ") : ""));
  await browser.close(); server.close();
  if (OWN_WORK) fs.rmSync(WORK, { recursive: true, force: true });
  console.log(ok ? "\nALL OK" : "\nFAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); try { server.close(); } catch (x) { } process.exit(1); });
