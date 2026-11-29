#!/usr/bin/env node
/* Lot 2 (1.2.3.2), small items:
   3a. A psyche node of a kind this builder does not know (written by a later minor) keeps its `about` at build; a known kind other than
       `stance` still loses it.
   3b. Identity step: « Résumé en une phrase » (six languages), a character counter while typing, a discreet warning above 200
       characters, never a refusal (the long summary is written).
   3c. « Les décocher » (Presets step, a « Mineur » preset's red ticks) can be undone: « Rétablir les cases décochées » puts the lists back.
   Usage: node tests/builder/lot2_leftovers_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "lot2left-"))); fs.mkdirSync(WORK, { recursive: true });
const R6 = require(path.join(ROOT, "tests/builder/fixtures-fusion/review6_scenarios.js"));
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
(async () => {
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const B = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch(); const errors = [];
  const newPage = async (lang = "fr") => { const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) {} window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; }, lang);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto(B + "builder/?nowelcome"); await p.waitForTimeout(800);
    await p.evaluate(() => { setMode("advanced"); go("identity"); const I = S.identities[S.defaultIdentity] || S.identities[newIdentity()]; I.name = "Iris Vale"; renderIdentities(); }); return p; };
  const build = async p => { await p.evaluate(() => { window.__dl.length = 0; go("build"); document.getElementById("btnBuild").click(); });
    for (let i = 0; i < 100; i++) { const on = await p.evaluate(() => !!document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]')); if (on) break; await p.waitForTimeout(150); }
    await p.evaluate(() => document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]').click());
    await p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 120000 });
    const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
    const f = path.join(WORK, "b" + Date.now() + ".cof"); fs.writeFileSync(f, Buffer.from(b64, "base64")); return f; };
  const PY = `import sys,zipfile,json
z=zipfile.ZipFile(sys.argv[1]);m=json.loads(z.read("manifest.json"));P=(m["elements"].get("psyche") or {}).get("variants",{})
print(json.dumps({"summary":m.get("summary"),"psy":{k:{"kind":v["kind"],"about":json.loads(z.read(v["node"])).get("about")} for k,v in P.items()}}))`;
  const read = f => JSON.parse(execFileSync("python3", ["-I", "-c", PY, f], { encoding: "utf8" }));

  /* 3a + 3b */
  const p = await newPage();
  const ids = await p.evaluate(`(async([b64])=>{${R6.H}go("presets");P.default.label="Base";await presetAgeChoose("default","adult");
    const a=psy("Humeur",{about:{user:true}});S.psyche[a].kind="mood";const b=psy("Valeur",{about:{user:true}});renderPresets();return {a,b}})(${JSON.stringify([PNG])})`);
  await p.evaluate(() => go("identity"));
  const lab = await p.evaluate(() => [...document.querySelectorAll("label")].map(l => l.textContent).filter(x => /^Résumé/.test(x)));
  check(lab.includes("Résumé en une phrase"), "3b. the label « Résumé en une phrase » " + JSON.stringify(lab));
  const ta = 'textarea[data-i="summary"]';
  await p.click(ta); await p.keyboard.type("Une libraire qui collectionne les cartes postales.");
  let st = await p.evaluate(() => { const c = document.querySelector("[data-sumcount]"), w = document.querySelector("[data-sumwarn]"); return { c: c && !c.hidden ? c.textContent : null, w: w && !w.hidden }; });
  check(st.c === "50 caractères" && !st.w, "3b. a counter while typing, no warning under 200 " + JSON.stringify(st));
  const long = "Une libraire de Lyon qui collectionne les cartes postales anciennes, répare les vélos de ses voisins le dimanche, écrit des lettres qu'elle n'envoie jamais et rêve d'ouvrir un café-librairie au bord de la mer depuis l'enfance.";
  await p.fill(ta, long); await p.dispatchEvent(ta, "input");
  st = await p.evaluate(() => { const c = document.querySelector("[data-sumcount]"), w = document.querySelector("[data-sumwarn]"); return { c: c && !c.hidden ? c.textContent : null, w: w && !w.hidden ? w.textContent : null }; });
  check(/^2\d\d caractères$/.test(st.c || "") && st.w === "Plus de 200 caractères : ce champ est fait pour une phrase.", "3b. above 200: the counter and the discreet warning " + JSON.stringify(st));
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  st = await p.evaluate(() => ({ c: !document.querySelector("[data-sumcount]").hidden, w: !document.querySelector("[data-sumwarn]").hidden }));
  check(!st.c && st.w, "3b. the counter only while typing; the warning stays");
  /* review r36 (m-5): the same counter in the assisted creation's field (« text mode ») and the guided mode's summary */
  const other = await p.evaluate(() => { const out = {}; for (const [k, h] of [["af", '<div class="af wide"><label>x</label><textarea data-af="identity.summary"></textarea></div>'], ["gq", '<div><input id="gq_summary" type="text"></div>']]) { const d = document.createElement("div"); d.innerHTML = h; document.body.appendChild(d); const el = d.querySelector("textarea,input"); el.value = "x".repeat(201); el.dispatchEvent(new Event("input", { bubbles: true })); const c = d.querySelector("[data-sumcount]"), w = d.querySelector("[data-sumwarn]"); out[k] = [c && c.textContent, w && !w.hidden]; d.remove(); } return out; });
  check(other.af[0] === "201 caractères" && other.af[1] && other.gq[0] === "201 caractères" && other.gq[1], "3b (review r36, m-5). the counter and the warning in the assisted and guided fields too " + JSON.stringify(other));
  const F = read(await build(p));
  check(F.summary === long, "3b. never a refusal: the long summary is written");
  check(F.psy[ids.a] && F.psy[ids.a].kind === "mood" && F.psy[ids.a].about && F.psy[ids.a].about.user === true, "3a. a node of an unknown kind keeps its `about` " + JSON.stringify(F.psy[ids.a]));
  check(F.psy[ids.b] && F.psy[ids.b].kind === "value" && F.psy[ids.b].about == null, "3a. a known kind other than stance still loses it");
  await p.context().close();
  const q = await newPage("en");
  const tr = await q.evaluate(() => ["en", "de", "es", "zh", "ja"].map(l => ["Résumé en une phrase", "Plus de 200 caractères : ce champ est fait pour une phrase.", "{n} caractère(s)", "Rétablir les cases décochées"].every(k => I18N[l][k] && I18N[l][k] !== k)));
  check(tr.every(Boolean), "3b-3c. the new strings in the six languages " + JSON.stringify(tr));
  await q.context().close();

  /* 3c. « Les décocher » undone */
  const r = await newPage();
  const k = await r.evaluate(`(async([b64])=>{${R6.H}go("presets");P.default.label="Base";await presetAgeChoose("default","adult");mem("moment","Atelier",25);const x=mem("moment","La nuit au port",26,{explicit:"intimate"},false,true);const k=add("Kid");typed(k,15);S.memPresets[k]=[...memHeld("default")];renderPresets();return {k,x}})(${JSON.stringify([PNG])})`);
  const before = await r.evaluate(k => JSON.stringify(S.memPresets[k]), k.k);
  const hasBtn = await r.evaluate(k => !!document.querySelector(`[data-agebox="${k}"] [data-ageuntick]`), k.k);
  check(hasBtn, "3c. the « Mineur » preset shows « Les décocher »");
  await r.evaluate(k => document.querySelector(`[data-agebox="${k}"] [data-ageuntick]`).click(), k.k); await r.waitForTimeout(200);
  const mid = await r.evaluate(k => ({ l: JSON.stringify(S.memPresets[k]), undo: (b => b ? b.textContent : null)(document.querySelector(`[data-agebox="${k}"] [data-ageundo]`)) }), k.k);
  check(mid.l !== before && !JSON.parse(mid.l).includes(k.x) && mid.undo === "Rétablir les cases décochées", "3c. unticked, and « Rétablir les cases décochées » is offered " + JSON.stringify(mid));
  await r.evaluate(k => document.querySelector(`[data-agebox="${k}"] [data-ageundo]`).click(), k.k); await r.waitForTimeout(200);
  const aft = await r.evaluate(k => ({ l: JSON.stringify(S.memPresets[k]), undo: !!document.querySelector(`[data-agebox="${k}"] [data-ageundo]`) }), k.k);
  check(aft.l === before && !aft.undo, "3c. the lists are back as they were; the button leaves");
  const said = await r.evaluate(k => (e => e ? e.textContent : null)(document.querySelector(`[data-agebox="${k}"] [data-ageundone]`)), k.k);
  check(said === "1 case rétablie : la liste de ce preset est revenue comme avant « Les décocher ».", "3c (review r36, m-2). the undo says what it did, in a line that stays " + said);
  await r.evaluate(k => { S.memPresets[k] = []; renderPresets(); }, k.k);
  check(await r.evaluate(k => !document.querySelector(`[data-agebox="${k}"] [data-ageundone]`), k.k), "3c. the line leaves once the list is changed otherwise");
  await r.evaluate(k => { S.memPresets[k] = JSON.parse(JSON.stringify([...memHeld("default")])); renderPresets(); }, k.k);
  await r.evaluate(k => document.querySelector(`[data-agebox="${k}"] [data-ageuntick]`)?.click(), k.k); await r.waitForTimeout(150);
  await r.evaluate(k => { S.memPresets[k] = []; renderPresets(); }, k.k);
  check(await r.evaluate(k => !document.querySelector(`[data-agebox="${k}"] [data-ageundo]`), k.k), "3c. a list changed after « Les décocher »: no stale undo offered");
  await r.context().close();
  /* review r37 (m-d): a period removed along with its red moment counts among the boxes restored */
  { const q = await newPage(); const k2 = await q.evaluate(`(async([b64])=>{${R6.H}go("presets");P.default.label="Base";await presetAgeChoose("default","adult");mem("moment","Atelier",25);const ep=mem("period","Un été",26);const x=mem("moment","La nuit au port",26,{explicit:"intimate"},false,true);S.memories[x].node.links=[{type:"part-of",to:"memories/"+ep}];const k=add("Kid");typed(k,15);S.memPresets[k]=[...memHeld("default")];renderPresets();return {k,x,ep,list:[...S.memPresets[k]]}})(${JSON.stringify([PNG])})`);
    await q.evaluate(k => document.querySelector(`[data-agebox="${k}"] [data-ageuntick]`).click(), k2.k); await q.waitForTimeout(150);
    const after = await q.evaluate(k => [...memExpand(memPresetList(k, true).list, lifeAge(k), null)], k2.k);
    await q.evaluate(k => document.querySelector(`[data-agebox="${k}"] [data-ageundo]`).click(), k2.k); await q.waitForTimeout(150);
    const said = await q.evaluate(k => (e => e ? e.textContent : null)(document.querySelector(`[data-agebox="${k}"] [data-ageundone]`)), k2.k);
    check(!after.includes(k2.ep) && !after.includes(k2.x) && said === "2 cases rétablies : la liste de ce preset est revenue comme avant « Les décocher ».", "m-d. the moment and its period: « " + said + " »");
    await q.context().close(); }
  check(errors.length === 0, "no page errors " + errors.slice(0, 3).join(" | "));
  await browser.close(); srv.close(); console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
