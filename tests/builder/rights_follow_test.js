#!/usr/bin/env node
/* Builder — the rights follow the character (lot of 13 December 2026, page mark r47; hard rule 2, a flaw of the published builder found
   by the study of 2 Dec., cases a to h). The file's rights are the DEFAULT character's; a character that is not original (a work named on
   its card) has its exports blocked until its rights allow modification.
   § 1: the radio « par défaut » moves — every character keeps exactly the rights it had before the click (the new default's own rights
        become the file's; the old default, and a character that followed the file's, get their own copy when they differ); nothing is
        widened or narrowed; one line under the list counts the characters that received their own rights; a round trip restores
        the start; a one-character file is unchanged.
   § 2: a licensed character without rights of its own does not borrow the file's: blocked (named), one persistent counted line under
        the character list, lifted when the Rights step states its rights (« Ce personnage a ses propres droits »).
   § 3: rule 2 (real person without valid consent) and rule 3 evaluated for EVERY character written (« Ouvrir dans le player »), the
        cards judged for the default character they export; the Checks count the non-default characters concerned.
   § 4: after the radio moves, « Construire » writes a file that `cof validate` accepts (default_preset follows the default character;
        a default character without any preset is said in the Checks).
   § 5: case h — a licensed character imported with the same rights as the open file keeps them as its own: widening the file's rights
        at the Rights step no longer lifts its block.
   Second pass (r50, review of r47 — one principle: a character that is not original never gets a right its author did not state FOR IT;
   where the format needs a value for it, the closed one: modification prohibited, embodiment by the author only, …):
   § 6: B1 — a licensed character without stated rights made the default: the closed rights at the root (cards, player and the build
        blocked), Paul keeps his own, one persistent line, lifted by the Rights step; the radio back restores the start.
   § 7: B2 / S3 — deleting a character (the default one or another) never hands its rights to a survivor nor narrows a survivor's: each
        keeps exactly its own; a root changed by the deletion is said in one persistent line.
   § 8: B3 — a part exported of a licensed character without stated rights writes the closed value at its root: what the window's ⚠
        says (« ne pourra être ni joué ni exporté ») and what the file then does agree.
   § 9: S1 — « Ce personnage a ses propres droits » ticked for a licensed character opens its rights closed (never a copy of the
        file's), said in one line; for an original character, a copy of the file's as before.
   § 10: S2 — a radio round trip leaves every tick as it was (an original character's own rights equal to the file's stay ticked).
   § 11: S4 — opening a file of several characters never calls an original character « sous licence » (the file's one mark does not say
        whose work it names): still blocked without rights, said in other words; removing the work from its card frees it.
   § 12: S5 — the counted lines (under the character list, and in Contrôles) count the present state, not the last move; the line under
        the list stands above the list, next to the radios.
   § 13: minor — « ses propres droits » ticked for an original character copies the file's ageRating and minUserAge too.
   Test characters: invented adults (Paul Vasseur, Lina Sorel, Nora Kell, Marc Martin), nothing intimate. No network, no provider.
   Usage: node tests/builder/rights_follow_test.js [repo-root] [work-dir]. COF_ONLY=1,3: only those sections. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-rightsfollow-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const want = n => !process.env.COF_ONLY || process.env.COF_ONLY.split(",").includes(String(n));
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd: cwd || path.join(ROOT, "cli") });
function packed(name, edit) {
  const d = path.join(WORK, name); fs.rmSync(d, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, "spec", "examples", "01-clara-text-only"), d, { recursive: true });
  const p = path.join(d, "manifest.json"); const m = JSON.parse(fs.readFileSync(p, "utf8")); edit(m); fs.writeFileSync(p, JSON.stringify(m, null, 1));
  const out = path.join(WORK, name + ".cof"); const r = py(["-m", "cof_cli.cli", "pack", d, "-o", out, "--force"]); if (r.status !== 0) throw new Error(r.stdout + r.stderr);
  fs.rmSync(d, { recursive: true, force: true }); return out;
}
const manifestOf = f => JSON.parse(py(["-c", "import sys,zipfile;sys.stdout.write(zipfile.ZipFile(sys.argv[1]).read('manifest.json').decode())", f]).stdout);
const validate = f => py(["-m", "cof_cli.cli", "validate", f]);
const PAUL = packed("paul", m => { m.name = "Paul Vasseur"; m.nickname = "Polo"; m.rights.permissions.modification = "allowModification"; });
const LINA = packed("lina", m => { m.name = "Lina Sorel"; m.nickname = "Li"; m.tags.ip = { original: false, franchise: "Une Saga", based_on: "Studio X" }; m.rights.permissions.modification = "prohibited"; });
const LINA_OK = packed("lina-ok", m => { m.name = "Lina Sorel"; m.nickname = "Li"; m.tags.ip = { original: false, franchise: "Une Saga", based_on: "Studio X" }; m.rights.permissions.modification = "allowModification"; });
const NORA = packed("nora", m => { m.name = "Nora Kell"; m.nickname = "No"; m.rights.permissions.modification = "allowModification"; });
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
  const addChar = (p, K) => p.evaluate(K => { const id = newIdentity(); const I = S.identities[id]; Object.assign(I, { name: K.name, _nameEdited: true, ip: K.franchise ? "franchise" : "original", franchise: K.franchise || "" });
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

  if (want(1)) {
    console.log("§ 1 — the radio « par défaut » moves: each character keeps its rights");
    // case c: Paul (original, file « allowModification »), Lina (licensed, her own « prohibited ») made the default
    let p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" });
    const s0 = await st(p);
    check(s0.rootMod === "allowModification" && s0.ids["Lina Sorel"] === "prohibited" && blocked(s0, "player") && !blocked(s0, "soul"), "before the click: Lina's own « prohibited » written, the player blocked for her, Paul's cards open");
    await radio(p, "Lina Sorel"); let s1 = await st(p);
    check(s1.def !== s0.def && s1.file === "prohibited" && s1.rootMod === "prohibited", "Lina made the default: her « prohibited » becomes the file's (root rights), not Paul's « allowModification » (was: " + s1.rootMod + ")");
    check(s1.ids["Paul Vasseur"] === "allowModification" && s1.mem["Paul Vasseur"] === "allowModification" && s1.ids["Lina Sorel"] === null, "Paul keeps his « allowModification » as his own rights (identities.<id>.rights); Lina's are the root's");
    check(blocked(s1, "soul") && blocked(s1, "png") && blocked(s1, "player"), "the cards and the player, which now export Lina, stay blocked");
    check(/droits propres gardés pour 1 personnage \(/.test(s1.note) && /Rien n'est élargi ni restreint/.test(s1.note), "one line under the list counts the character that received its own rights: « " + s1.note + " »");
    await radio(p, "Paul Vasseur"); const s2 = await st(p);
    check(s2.rootMod === "allowModification" && s2.ids["Lina Sorel"] === "prohibited" && s2.ids["Paul Vasseur"] === null && JSON.stringify(s2.blocks) === JSON.stringify(s0.blocks), "back to Paul: the start again (Lina's « prohibited » her own, Paul's the file's, the same blocks)");
    await p.ctx.close();
    // the mirror: Lina (licensed) is the default with the file's « prohibited », Paul her second character with his own « allowModification »
    p = await fresh(); await openF(p, LINA); await addChar(p, { name: "Paul Vasseur", mod: "allowModification" });
    await radio(p, "Paul Vasseur"); s1 = await st(p);
    check(s1.rootMod === "allowModification" && s1.mem["Paul Vasseur"] === null && s1.file === "allowModification", "mirror: Paul made the default keeps his « allowModification » (he does not take Lina's « prohibited »; was: " + s1.rootMod + ")");
    check(s1.ids["Lina Sorel"] === "prohibited" && blocked(s1, "player") && s1.blocks.player.some(m => /^Lina Sorel : /.test(m)), "Lina keeps her « prohibited » as her own: the player stays blocked, for her");
    await p.ctx.close();
    // a third character that followed the file's rights keeps them too
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await addChar(p, { name: "Nora Kell" });
    await radio(p, "Lina Sorel"); s1 = await st(p);
    check(s1.ids["Nora Kell"] === "allowModification" && s1.ids["Paul Vasseur"] === "allowModification" && s1.rootMod === "prohibited" && /pour 2 personnages/.test(s1.note), "Nora, who followed the file's « allowModification », keeps it as her own; the line counts 2 characters");
    await p.ctx.close();
    // the same rights everywhere: nothing to keep, nothing ticked, no line
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell" }); await radio(p, "Nora Kell"); s1 = await st(p);
    check(s1.rootMod === "allowModification" && s1.ids["Paul Vasseur"] === null && s1.mem["Paul Vasseur"] === null && s1.note === "", "two originals with the file's rights: the click ticks nothing and says nothing");
    await p.ctx.close();
    // a one-character file: the radio is the only one; the file written is the same
    p = await fresh(); await openF(p, PAUL);
    const one = () => p.evaluate(async () => { const m = (await assemble(null)).manifest; delete m.provenance; return JSON.stringify(m).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "T"); });   /* build times apart */
    const m0 = await one(); await p.locator("#identityList input[name=defid]").first().check(); await p.waitForTimeout(100);
    const m1 = await one(), n1 = (await st(p)).note;
    check(m1 === m0 && n1 === "", "one character: the radio changes nothing, no line" + (m1 === m0 ? "" : " — written file differs at « " + m1.slice([...m1].findIndex((c, i) => c !== m0[i]) - 40).slice(0, 120) + " »"));
    await p.ctx.close();
  }

  if (want(2)) {
    console.log("§ 2 — a licensed character without rights of its own does not borrow the file's");
    // case b: Lina typed into Paul's file (the file says « allowModification », stated for Paul), no rights of her own
    const p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" });
    let s = await st(p);
    check(s.blocks.player.some(m => /^Lina Sorel : Personnage sous licence \(« Une Saga »\) sans droits propres/.test(m)), "« Ouvrir dans le player » blocked, Lina named, her missing rights said (was: nothing blocked)");
    check(!blocked(s, "soul") && !blocked(s, "png"), "Paul's cards (the default character they export) stay open");
    check(/^1 personnage sous licence n'a pas de droits indiqués : /.test(s.note) && !/Lina/.test(s.note), "one persistent line under the list: a count, no name — « " + s.note + " »");
    check(await p.evaluate(() => !document.querySelector("#dlg.on")), "no pop-up");
    // widening the file's rights does not lift her block (she does not follow them)
    await p.evaluate(() => { S.perms.modification = "allowModificationRedistribution"; }); s = await st(p);
    check(blocked(s, "player"), "the file's rights widened: Lina still blocked");
    // the Rights step states her rights: « Ce personnage a ses propres droits » ticked
    await p.evaluate(() => { go("rights"); S.curId = Object.keys(S.identities).find(k => S.identities[k].name === "Lina Sorel"); renderPerms(); });
    await p.locator("#ownPermsCb").check(); await p.waitForTimeout(100); s = await st(p);
    /* r50 (S1): the tick opens her rights closed — it no longer copies the file's « allowModificationRedistribution » (updated) */
    check(blocked(s, "player") && s.ids["Lina Sorel"] === "prohibited" && s.note === "", "« Ce personnage a ses propres droits » ticked: her own rights, closed until chosen — still blocked; the « sans droits propres » line gone");
    await p.evaluate(() => { const d = [...document.querySelectorAll("#permGrid > div")].find(x => (x.querySelector("code") || {}).textContent === "modification"); const sel = d.querySelector("select"); sel.value = "allowModificationRedistribution"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
    s = await st(p);
    check(!blocked(s, "player") && s.ids["Lina Sorel"] === "allowModificationRedistribution" && s.note === "", "her « modification » chosen at the Rights step: written as her own, the block gone");
    await p.locator("#ownPermsCb").uncheck(); await p.waitForTimeout(100); s = await st(p);
    check(blocked(s, "player") && /^1 personnage sous licence n'a pas de droits indiqués/.test(s.note), "unticked again: blocked again, the line back");
    await p.ctx.close();
    // a one-character licensed file: its rights are the file's, as today
    const q = await fresh(); await openF(q, LINA); s = await st(q);
    check(blocked(s, "soul") && blocked(s, "player") && s.note === "" && s.blocks.player.every(m => /^Personnage sous licence \(« Une Saga »\) : la licence ne permet pas/.test(m)), "Lina alone: blocked as today, by the file's « prohibited », no line");
    await q.ctx.close();
  }

  if (want(3)) {
    console.log("§ 3 — rules 2 and 3 evaluated for every character, each export judged for the character it exports");
    const p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Marc Martin", real: true });
    let s = await st(p);
    check(s.blocks.player.some(m => /^Marc Martin : Personne réelle non publique sans consentement valable/.test(m)), "Marc (real, no consent) as the 2nd character: « Ouvrir dans le player » blocked, Marc named (was: not blocked)");
    check(!blocked(s, "soul") && !blocked(s, "png"), "Paul's cards (the default character) stay open");
    const cof = await p.evaluate(async () => (await writePlan("cof")).lines.filter(l => /^⚠ Marc Martin : /.test(l)).length);
    check(cof === 1, "« Construire »: one ⚠ line for Marc (the .cof stays possible for personal use)");
    await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" });
    await p.evaluate(() => go("checks")); await p.waitForTimeout(200);
    const line = await p.evaluate(() => { const L = runChecks(); const x = L.find(i => i.code === "rights-other-chars"); return x ? x.sev + " " + x.msg : ""; });
    check(/^major Personnages autres que celui par défaut qui bloquent « Ouvrir dans le player » : 2 \(sous licence sans droit de modification : 1 ; personne réelle sans consentement valable : 1\)/.test(line), "the Checks count the non-default characters concerned: « " + line.slice(6, 150) + "… »");
    const shown = await p.evaluate(() => /qui bloquent « Ouvrir dans le player » : 2 /.test(document.getElementById("issueList").textContent));
    check(shown, "the line is on the Checks screen");
    if (process.env.SHOT) { const el = p.locator("#step-checks"); await el.screenshot({ path: process.env.SHOT }); console.log("     screenshot: " + process.env.SHOT); }
    await radio(p, "Marc Martin"); s = await st(p);
    check(blocked(s, "soul") && s.blocks.soul.some(m => /^Personne réelle non publique/.test(m)), "Marc made the default: his cards blocked, as today");
    await p.ctx.close();
    const q = await fresh(); await openF(q, PAUL); await addChar(q, { name: "Nora Kell" });
    const none = await q.evaluate(() => { go("checks"); return runChecks().some(i => i.code === "rights-other-chars"); });
    check(!none && !blocked(await st(q), "player"), "two originals: no line, nothing blocked");
    await q.ctx.close();
  }

  if (want(4)) {
    console.log("§ 4 — after the radio moves, « Construire » writes a file that cof validate accepts");
    const build = async (p, name) => {
      await p.evaluate(() => { window.__dl.length = 0; setTimeout(() => $("#btnBuild").onclick(), 0); });
      for (let i = 0; i < 4; i++) {
        const got = await Promise.race([p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 60000 }).then(() => "dl"),
          p.waitForSelector("#dlg.on .dbtns .primary", { timeout: 60000 }).then(() => "dlg")]);
        if (got === "dl") break; await p.click("#dlg.on .dbtns .primary"); await p.waitForTimeout(300);
      }
      const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
      const f = path.join(WORK, name + ".cof"); fs.writeFileSync(f, Buffer.from(b64, "base64")); return f;
    };
    const owner = (m, pid) => { let q = pid; const seen = new Set(); while (q && m.presets[q] && !seen.has(q)) { seen.add(q); if (m.presets[q].identity) return m.presets[q].identity; q = m.presets[q].extends; } return m.default_identity; };
    // case d then c: Nora imported into Paul's file (« Importer un personnage (.cof) »), then made the default
    let p = await fresh(); await openF(p, PAUL); await importF(p, NORA); await radio(p, "Nora Kell");
    let f = await build(p, "d-then-c"), v = validate(f), m = manifestOf(f);
    check(v.status === 0, "Nora imported then made the default: cof validate accepts the built file" + (v.status ? " — " + (v.stdout + v.stderr).split("\n").filter(l => /error|default_preset/i.test(l)).slice(0, 2).join(" | ") : ""));
    check(owner(m, m.default_preset) === m.default_identity && m.identities[m.default_identity].name === "Nora Kell", "default_preset (« " + m.default_preset + " ») is the new default character's");
    const paulId = Object.keys(m.identities).find(k => m.identities[k].name === "Paul Vasseur");
    check(m.identities[paulId].default_preset && owner(m, m.identities[paulId].default_preset) === paulId, "Paul keeps his own default preset (« " + m.identities[paulId].default_preset + " »)");
    await p.ctx.close();
    // case b then c: Nora typed by hand (no preset of her own yet), then made the default
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell" }); await radio(p, "Nora Kell");
    const line = await p.evaluate(() => { const x = runChecks().find(i => i.code === "default-no-preset"); return x ? x.msg : ""; });
    check(/^Le personnage par défaut « Nora Kell » n'a aucun preset : le preset par défaut du fichier reste « .+ », d'un autre personnage\./.test(line), "Nora typed, no preset, made the default: the Checks say why the file's default preset stays Paul's");
    f = await build(p, "b-then-c"); v = validate(f); m = manifestOf(f);
    const pid0 = Object.keys(m.identities).find(k => m.identities[k].name === "Paul Vasseur");
    check(v.status === 0 && owner(m, m.default_preset) === pid0 && Object.values(m.presets).every(x => x.identity === pid0), "the built file is accepted; Paul's presets stay Paul's (pinned to him), not handed to Nora");
    await p.ctx.close();
  }

  if (want(5)) {
    console.log("§ 5 — case h: a licensed character imported with the open file's rights keeps them as its own");
    /* the open file's rights made exactly the imported file's (same keys, same order: what two files written by the builder carry) */
    const same = (p, f) => p.evaluate(r => { S.perms = { ...r }; S.permsExtra = {}; }, manifestOf(f).rights.permissions);
    let p = await fresh(); await openF(p, PAUL); await same(p, LINA); await importF(p, LINA);
    let s = await st(p);
    check(s.mem["Lina Sorel"] === "prohibited" && s.blocks.player.some(m => /^Lina Sorel : Personnage sous licence \(« Une Saga »\) : la licence ne permet pas/.test(m)), "Lina imported with the same « prohibited » as the open file: kept as her own rights (was: none of her own)");
    await p.evaluate(() => { go("rights"); S.curId = S.defaultIdentity; renderPerms(); const d = [...document.querySelectorAll("#permGrid > div")].find(x => (x.querySelector("code") || {}).textContent === "modification"); const sel = d.querySelector("select"); sel.value = "allowModification"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
    s = await st(p);
    check(s.file === "allowModification" && s.mem["Lina Sorel"] === "prohibited" && blocked(s, "player"), "Paul's (the file's) « modification » widened at the Rights step: Lina keeps her « prohibited », still blocked (was: nothing blocked)");
    await p.ctx.close();
    p = await fresh(); await openF(p, PAUL); await same(p, LINA_OK); await importF(p, LINA_OK); s = await st(p);
    check(s.mem["Lina Sorel"] === "allowModification" && !blocked(s, "player"), "Lina imported with « allowModification », the same as the open file: kept as her own, not blocked");
    await p.ctx.close();
  }

  if (want(6)) {
    console.log("§ 6 — B1: a licensed character without stated rights made the default gets the closed rights, never the file's");
    let p = await fresh(); await openF(p, PAUL); const lid = await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" });
    await p.evaluate(id => freshPreset(id), lid);   /* a preset of her own: the file's default preset follows her (what cof export reads) */
    const s0 = await st(p);
    await radio(p, "Lina Sorel"); let s = await st(p);
    check(s.rootMod === "prohibited" && s.rootAvatar === "onlyAuthor", "Lina made the default: the root says the closed rights (modification prohibited, embodiment by the author only), not Paul's (was: " + s.rootMod + ", " + s.rootAvatar + ")");
    check(blocked(s, "soul") && blocked(s, "png") && blocked(s, "player"), "SOUL.md, the PNG card and the player stay blocked (was: 0 blocks)");
    check(s.ids["Paul Vasseur"] === "allowModification" && s.mem["Paul Vasseur"] === "allowModification", "Paul, the old default, keeps his « allowModification » as his own");
    check(/^Lina Sorel \(par défaut\) a une œuvre nommée sur sa fiche \(« Une Saga »\) et aucun droit indiqué pour ce personnage : le fichier dit les droits les plus fermés/.test(s.closed) && s.note.includes(s.closed), "one persistent line under the list says it: « " + s.closed.slice(0, 110) + "… »");
    const cofLines = await p.evaluate(async () => (await writePlan("cof")).lines.filter(l => /^⚠/.test(l)).length);
    check(cofLines > 0, "« Construire »: the window says ⚠ (the build is for personal use only)");
    const f = await buildWith(p, "b1-built"), m = manifestOf(f), v = validate(f), ex = soulExport(f);
    check(m.rights.permissions.modification === "prohibited" && m.rights.permissions.avatarPermission === "onlyAuthor" && v.status === 0, "the built file says the closed value at its root; cof validate accepts it");
    check(ex.status !== 0 && /hard rule 3/.test(ex.stdout + ex.stderr), "cof export --format soul refuses the built file, hard rule 3 (was: exported)");
    await p.evaluate(() => { go("rights"); S.curId = S.defaultIdentity; renderPerms(); });
    const shown = await p.evaluate(() => { const n = document.getElementById("closedNote"); return n && !n.hidden ? n.textContent : ""; });
    check(shown === s.closed, "the same line at the Rights step, above the rights");
    await setRight(p, "modification", "allowModification"); s = await st(p);
    check(!s.closed && !blocked(s, "soul") && s.rootMod === "allowModification" && s.rootAvatar === "onlyAuthor", "her rights stated at the Rights step (modification chosen): the line goes, what was chosen is written, the rest stays closed");
    await p.ctx.close();
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" });
    await radio(p, "Lina Sorel"); await radio(p, "Paul Vasseur"); s = await st(p);
    check(s.rootMod === "allowModification" && s.mem["Lina Sorel"] === null && s.mem["Paul Vasseur"] === null && JSON.stringify(s.blocks) === JSON.stringify(s0.blocks) && /^1 personnage sous licence n'a pas de droits indiqués/.test(s.note) && !s.closed, "the radio back to Paul: the start again (Lina without rights of her own, blocked by name, Paul's the file's)");
    await p.ctx.close();
  }

  if (want(7)) {
    console.log("§ 7 — B2 / S3: deleting a character never hands its rights to a survivor, nor narrows a survivor's without a word");
    // B2: Lina imported into Paul's file (her own « prohibited »), then Paul (the default) deleted
    let p = await fresh(); await openF(p, PAUL); await importF(p, LINA); await delChar(p, "Paul Vasseur"); let s = await st(p);
    check(Object.keys(s.mem).join() === "Lina Sorel" && s.rootMod === "prohibited" && s.file === "prohibited", "Paul deleted: Lina, alone and default, keeps her « prohibited » at the root (was: " + s.rootMod + ", Paul's)");
    check(blocked(s, "soul") && blocked(s, "png") && blocked(s, "player"), "SOUL.md, the PNG card and the player stay blocked for her (was: 0 blocks)");
    check(/^« Lina Sorel » est maintenant le personnage par défaut \(le précédent a été supprimé\) : les droits du fichier sont désormais les siens\./.test(s.note), "one persistent line under the list says the root changed: « " + s.note.slice(0, 100) + "… »");
    let f = await buildWith(p, "b2-built"); let ex = soulExport(f);
    check(manifestOf(f).rights.permissions.modification === "prohibited" && ex.status !== 0, "the built file says « prohibited »; cof export --format soul refuses it (was: exported)");
    await p.ctx.close();
    // S3, the mirror: Lina the default (« prohibited »), Paul with his own « allowModification »; Lina deleted
    p = await fresh(); await openF(p, LINA); await addChar(p, { name: "Paul Vasseur", mod: "allowModification" }); await delChar(p, "Lina Sorel"); s = await st(p);
    check(s.rootMod === "allowModification" && !blocked(s, "soul") && /^« Paul Vasseur » est maintenant le personnage par défaut/.test(s.note), "Lina deleted: Paul keeps his « allowModification » (was: narrowed to « prohibited » in silence), and the line says the root changed");
    await p.ctx.close();
    // a licensed survivor without stated rights: the closed value, said
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); await delChar(p, "Paul Vasseur"); s = await st(p);
    check(s.rootMod === "prohibited" && s.rootAvatar === "onlyAuthor" && blocked(s, "soul") && s.closed && s.note.includes(s.closed), "Paul deleted, Lina had no rights stated: the closed rights at the root, blocked, the line says it (was: Paul's « allowModification »)");
    await p.ctx.close();
    // three characters: Paul (default), Lina (own « prohibited »), Nora (the file's) — Paul deleted
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await addChar(p, { name: "Nora Kell" });
    await delChar(p, "Paul Vasseur"); s = await st(p);
    check(s.rootMod === "prohibited" && s.ids["Nora Kell"] === "allowModification" && blocked(s, "soul"), "Paul deleted, Lina the first survivor: her « prohibited » at the root; Nora keeps « allowModification » as her own (not narrowed)");
    await delChar(p, "Nora Kell"); const s2 = await st(p);
    check(s2.rootMod === "prohibited" && s2.note === s.note, "a character that is not the default deleted: the root unchanged, nothing new said");
    await p.ctx.close();
    // two originals with the same rights: nothing changes, nothing said
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell" }); await delChar(p, "Paul Vasseur"); s = await st(p);
    check(s.rootMod === "allowModification" && s.note === "", "two originals with the file's rights, the default deleted: the same root, no line");
    await p.ctx.close();
  }

  if (want(8)) {
    console.log("§ 8 — B3: a part of a licensed character without stated rights says the closed value at its root");
    const part = async (p, name, file) => { const id = await p.evaluate(n => { const k = Object.keys(S.identities).find(x => S.identities[x].name === n); if (!presetsOfChar(k).length) freshPreset(k); return k; }, name);
      return buildWith(p, file, "exportPresets(presetsOfChar(" + JSON.stringify(id) + ")," + JSON.stringify(name) + ")"); };
    let p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" });
    const warn = await p.evaluate(async () => { const k = Object.keys(S.identities).find(x => S.identities[x].name === "Lina Sorel"); if (!presetsOfChar(k).length) freshPreset(k); S._planOnly = new Set([k]); S._planPids = new Set(presetsOfChar(k)); try { return (await writePlan("part")).lines.filter(l => /^⚠ Lina Sorel : /.test(l)).join(" ") } finally { S._planOnly = null; S._planPids = null } });
    check(/sans droits propres/.test(warn), "the part's window: ⚠ for Lina, no rights of her own — « " + warn.slice(0, 120) + "… »");
    let f = await part(p, "Lina Sorel", "b3-part"), m = manifestOf(f), ex = soulExport(f);
    check(Object.keys(m.identities || { x: 1 }).length <= 1 && m.rights.permissions.modification === "prohibited" && m.rights.permissions.avatarPermission === "onlyAuthor", "the part (Lina alone) says the closed rights at its root (was: " + m.rights.permissions.modification + ", Paul's)");
    check(validate(f).status === 0 && ex.status !== 0 && /hard rule 3/.test(ex.stdout + ex.stderr), "cof validate accepts it; cof export --format soul refuses it (was: exported)");
    const sAfter = await st(p);
    check(sAfter.rootMod === "allowModification" && sAfter.mem["Lina Sorel"] === null, "the open file is unchanged by the export (Paul's root, Lina still without rights of her own)");
    await p.ctx.close();
    const q = await fresh(); await openF(q, f); let s = await st(q);
    check(blocked(s, "soul") && blocked(s, "png") && blocked(s, "player"), "the part opened in the builder: SOUL.md, PNG and the player blocked — as the ⚠ said (was: 0 blocks)");
    await q.ctx.close();
    // her rights stated: the part says them; an original character's part: the file's, as before
    p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "allowModificationRedistribution" }); await addChar(p, { name: "Nora Kell" });
    f = await part(p, "Lina Sorel", "b3-own"); m = manifestOf(f);
    check(m.rights.permissions.modification === "allowModificationRedistribution", "Lina with her own rights: the part says them, as before");
    f = await part(p, "Nora Kell", "b3-nora"); m = manifestOf(f);
    check(m.rights.permissions.modification === "allowModification" && m.rights.permissions.avatarPermission === "everyone", "Nora (original, the file's rights): the part says the file's, as before");
    await p.ctx.close();
  }

  if (want(9)) {
    console.log("§ 9 — S1: « ses propres droits » ticked for a licensed character does not copy the file's rights");
    const p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X" }); await addChar(p, { name: "Nora Kell" });
    const tick = name => p.evaluate(n => { go("rights"); S.curId = Object.keys(S.identities).find(k => S.identities[k].name === n); renderPerms(); }, name).then(() => p.locator("#ownPermsCb").check()).then(() => p.waitForTimeout(100));
    await tick("Lina Sorel"); let s = await st(p);
    const lina = await p.evaluate(() => { const I = Object.values(S.identities).find(x => x.name === "Lina Sorel"); const h = document.getElementById("ownClosedHint"); return { perms: I.perms, hint: h ? h.textContent : "" }; });
    check(lina.perms.modification === "prohibited" && lina.perms.avatarPermission === "onlyAuthor" && lina.perms.allowRedistribution === false && lina.perms.commercialUsage === "personalNonProfit", "Lina ticked: her own rights open closed (modification prohibited, embodiment by the author only, …), not Paul's (was: a copy of « allowModification », « everyone »)");
    check(blocked(s, "player") && s.blocks.player.some(m => /^Lina Sorel : Personnage sous licence \(« Une Saga »\) : la licence ne permet pas/.test(m)), "the tick alone does not lift her block (was: lifted at once)");
    check(/^Droits fermés au départ \(modification interdite, incarnation par l'auteur seul…\) : choisissez ci-dessous/.test(lina.hint), "one line under the box says so: « " + lina.hint.slice(0, 90) + "… »");
    await tick("Nora Kell"); s = await st(p);
    const nora = await p.evaluate(() => { const h = document.getElementById("ownClosedHint"); return { mod: Object.values(S.identities).find(x => x.name === "Nora Kell").perms.modification, hint: !!h }; });
    check(nora.mod === "allowModification" && !nora.hint, "Nora (original) ticked: a copy of the file's rights, as before, no line");
    await p.ctx.close();
  }

  if (want(10)) {
    console.log("§ 10 — S2: a radio round trip leaves every tick as it was");
    let p = await fresh(); await openF(p, PAUL); const nid = await addChar(p, { name: "Nora Kell" }); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" });
    await p.evaluate(id => { S.identities[id].perms = { ...(S.permsExtra || {}), ...S.perms }; }, nid);   /* her own rights, exactly the file's (as an import of the same rights) */
    const s0 = await st(p);
    check(s0.own["Nora Kell"] && s0.ids["Nora Kell"] === "allowModification", "before: Nora's own rights (equal to the file's) ticked and written");
    await radio(p, "Nora Kell"); await radio(p, "Paul Vasseur"); let s = await st(p);
    check(s.own["Nora Kell"] && s.ids["Nora Kell"] === "allowModification" && !s.own["Paul Vasseur"] && s.ids["Lina Sorel"] === "prohibited", "Paul → Nora → Paul: Nora's box still ticked, her rights still written as her own (was: unticked in silence)");
    await radio(p, "Lina Sorel"); await radio(p, "Nora Kell"); await radio(p, "Paul Vasseur"); s = await st(p);
    check(JSON.stringify(s.own) === JSON.stringify(s0.own) && JSON.stringify(s.ids) === JSON.stringify(s0.ids) && s.rootMod === s0.rootMod, "Paul → Lina → Nora → Paul: every tick and every right as at the start");
    await p.ctx.close();
  }

  if (want(11)) {
    console.log("§ 11 — S4: opening a several-character file never calls an original character « sous licence »");
    let p = await fresh(); await openF(p, LINA); await addChar(p, { name: "Paul Vasseur" });
    const f = await buildWith(p, "s4-two"); await p.ctx.close();
    check(manifestOf(f).tags.ip.franchise === "Une Saga" && Object.keys(manifestOf(f).identities).length === 2, "a file of two characters (Lina, licensed, default; Paul, original) with the file's one mark « Une Saga »");
    p = await fresh(); await openF(p, f); let s = await st(p);
    const all = () => p.evaluate(async () => { go("checks"); const L = runChecks(); const x = L.find(i => i.code === "rights-other-chars"); go("identity"); const P = await writePlan("player"); return { checks: x ? x.msg : "", player: P.blocks.map(b => b.msg).join(" | "), note: (document.getElementById("idRightsNote") || {}).textContent || "" }; });
    let a = await all();
    check(!/Paul Vasseur : Personnage sous licence/.test(a.player) && !/sous licence n'a pas de droits indiqués/.test(a.note) && !/personnages? sous licence n/.test(a.note), "reopened: Paul is not called « sous licence » (was: « Paul Vasseur : Personnage sous licence (« Une Saga ») sans droits propres »)");
    check(/Paul Vasseur : Œuvre nommée par le fichier \(« Une Saga »\) sans dire pour quel personnage, et aucun droit propre/.test(a.player), "Paul is still blocked (hard rule 2), in words true of him: « " + (a.player.match(/Paul Vasseur : [^|]*/) || [""])[0].slice(0, 120) + "… »");
    check(/^Œuvre nommée par le fichier sans dire pour quel personnage, sans droits propres : 1 personnage\./.test(a.note), "the counted line under the list says the same, a count: « " + a.note.slice(0, 90) + "… »");
    check(/ : 1 \(sous licence sans droit de modification : 0 ; personne réelle sans consentement valable : 0\)\..* Dont 1 avec une œuvre nommée par le fichier sans dire pour quel personnage/.test(a.checks), "the Checks count him apart: « " + a.checks.slice(-110) + " »");
    check(blocked(s, "soul") && s.blocks.soul.every(m => /^Personnage sous licence|^Œuvre nommée par le fichier/.test(m)), "Lina, the default: her cards blocked as before");
    // the work removed from Paul's card (he is original): free
    await p.evaluate(() => { go("identity"); });
    const i = await p.evaluate(() => Object.values(S.identities).findIndex(I => I.name === "Paul Vasseur"));
    await p.evaluate(i => { const d = document.querySelectorAll("#identityList > .variant")[i]; const fr = d.querySelector("[data-i=franchise]"); fr.value = ""; fr.dispatchEvent(new Event("input", { bubbles: true })); const ip = d.querySelector("[data-i=ip]"); ip.value = "original"; ip.dispatchEvent(new Event("change", { bubbles: true })); }, i);
    a = await all(); s = await st(p);
    check(!/Paul Vasseur/.test(a.player) && a.note === "" && !a.checks, "the work removed from Paul's card: nothing blocks him, no line");
    await p.ctx.close();
  }

  if (want(12)) {
    console.log("§ 12 — S5: the counted lines count the present state");
    const p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Lina Sorel", franchise: "Une Saga — Studio X", mod: "prohibited" }); await addChar(p, { name: "Nora Kell" });
    await radio(p, "Lina Sorel"); await radio(p, "Paul Vasseur"); let s = await st(p);
    check(s.own["Lina Sorel"] && s.own["Nora Kell"] && /droits propres gardés pour 2 personnages/.test(s.note), "Paul → Lina → Paul: Lina and Nora have their own rights, the line says 2 (was: 1, the last click's count) — « " + s.note.slice(0, 80) + "… »");
    await p.evaluate(() => { go("rights"); S.curId = Object.keys(S.identities).find(k => S.identities[k].name === "Nora Kell"); renderPerms(); });
    await p.locator("#ownPermsCb").uncheck(); await p.waitForTimeout(100); s = await st(p);
    check(!s.own["Nora Kell"] && /droits propres gardés pour 1 personnage \(/.test(s.note), "Nora's box unticked later at the Rights step: the line follows, 1 (was: unchanged)");
    const before = await p.evaluate(() => { go("checks"); return (runChecks().find(i => i.code === "rights-other-chars") || {}).msg || ""; });
    await p.evaluate(() => { go("rights"); S.curId = Object.keys(S.identities).find(k => S.identities[k].name === "Lina Sorel"); renderPerms(); const d = [...document.querySelectorAll("#permGrid > div")].find(x => (x.querySelector("code") || {}).textContent === "modification"); const sel = d.querySelector("select"); sel.value = "allowModification"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
    const after = await p.evaluate(() => { go("checks"); return (runChecks().find(i => i.code === "rights-other-chars") || {}).msg || ""; });
    check(/ : 1 \(sous licence sans droit de modification : 1 ;/.test(before) && after === "", "Contrôles: Lina counted while « prohibited », no line once her « modification » allows it (the present state)");
    const pos = await p.evaluate(() => { go("identity"); const n = document.getElementById("idRightsNote"), L = document.getElementById("identityList"); return !!(n && L && (n.compareDocumentPosition(L) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(pos, "the line stands above the character list (was: below the last card)");
    await p.ctx.close();
  }

  if (want(13)) {
    console.log("§ 13 — minor: the tick copies the file's ageRating and minUserAge");
    const p = await fresh(); await openF(p, PAUL); await addChar(p, { name: "Nora Kell" });
    await p.evaluate(() => { go("rights"); S.curId = Object.keys(S.identities).find(k => S.identities[k].name === "Nora Kell"); renderPerms(); });
    await p.locator("#ownPermsCb").check(); await p.waitForTimeout(100);
    const r = await p.evaluate(async () => { const m = (await assemble(null)).manifest; const k = Object.keys(m.identities).find(x => m.identities[x].name === "Nora Kell"); return { file: m.rights.permissions, own: m.identities[k].rights.permissions }; });
    check(r.file.ageRating !== undefined && r.own.ageRating === r.file.ageRating && r.own.minUserAge === r.file.minUserAge && r.own.modification === r.file.modification, "Nora's own rights: the file's, ageRating « " + r.own.ageRating + " » and minUserAge « " + r.own.minUserAge + " » included (were dropped)");
    await p.ctx.close();
  }

  check(!errors.length, "no page error" + (errors.length ? " — " + errors.slice(0, 3).join(" | ") : ""));
  check(!net.length, "no request outside 127.0.0.1" + (net.length ? " — " + net.slice(0, 3).join(" ") : ""));
  await browser.close(); server.close();
  if (OWN_WORK) fs.rmSync(WORK, { recursive: true, force: true });
  console.log(ok ? "\nALL OK" : "\nFAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); try { server.close(); } catch (x) { } process.exit(1); });
