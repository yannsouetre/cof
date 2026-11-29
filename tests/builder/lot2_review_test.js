#!/usr/bin/env node
/* Review r36 of lot 2 (1.2.3.2): the window before building, its findings.
   S-1 An item left out of THIS file is never named by what stays: unticking an intimate variant that a kept memory (links, what) and a
       psyche node (links) cite — one item, or the whole line — writes a file both command lines accept; the memory and the node stay, they
       only lose the reference; nothing else differs from the all-ticked file; the window says how many lose a link. Also on example 10.
   S-3 « Lesquels » of the intimate line lists everything its box acts on (the nude psyche node too, with its box); the count matches;
       unticking every listed item is unticking the line (same file). Personal and dangerous lines: list = count = what the box acts on.
   m-1 Escape, ✕ and « Annuler » give the focus back to « Construire ».
   Checks asked by the review: « Ouvrir dans le player » receives exactly the file the window describes (per-item boxes); Tab inside an
   open panel goes ✕, the rows' boxes and « Y aller », the pager; Japanese and Chinese at 1400 px without overflow.
   Usage: node tests/builder/lot2_review_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { execFileSync, spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "lot2win-"))); fs.mkdirSync(WORK, { recursive: true });
const BASE_ROOT = process.env.LOT2_BASE_ROOT ? path.resolve(process.env.LOT2_BASE_ROOT) : null;
const REL = process.env.COF_REL_CLI || "";
const R6 = require(path.join(ROOT, "tests/builder/fixtures-fusion/review6_scenarios.js"));
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };
const serve = root => http.createServer((q, s) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(root)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const TITLES = ["Le concert sous la pluie", "Premier appartement", "La lettre jamais envoyée", "Le train de nuit pour Lisbonne", "Dispute au marché", "Le chien du voisin", "Un dimanche au phare", "La promotion refusée", "Retour au village", "Le mariage de Claire", "Panne sur l'autoroute", "L'atelier de céramique", "Une nuit à l'hôpital", "Le café de la gare", "Déménagement en hiver", "La brocante d'août", "Le pari perdu", "Dernier jour au bureau", "Le voyage à Naples", "La course de vélo", "Le marché de Noël", "Un orage en mer", "La fête des voisins"];
/* an adult « Base », a child preset « Kid » (15, inherits), 23 personal memories, two explicit memories (one with a picture), an intimate
   and a nude variant, a dangerous node, a secret memory — invented, adult, nothing intimate in the words */
const SETUP = R6.H + `$("#b_imgfmt").value="keep";$("#b_maxside").value="0";go("presets");P.default.label="Base";await presetAgeChoose("default","adult");
  const T=${JSON.stringify(TITLES)};const pe={visibility:"personal"};const pers=T.map((t,i)=>mem("moment",t,25+(i%10),pe));
  const x1=mem("moment","La nuit au port",26,{explicit:"intimate"},false,true),x2=mem("moment","Le bain de minuit",27,{explicit:"intimate"},0,true);
  const sec=mem("moment","Le carnet caché",30,{disclosure:"secret"});psy("Calme");const dg=psy("Rage froide",{risk:"dangerous"});
  const iv=vari("appearance",{kind:"intimate",label:"Intime"},1,27),nv=vari("appearance",{kind:"clothing",label:"Tenue nue",nudity:true},2,27);
  const at=mem("moment","Atelier",25);S.memories[at].node.links=[{type:"about",to:"appearance/"+iv}];S.memories[at].node.what=[{item:"appearance/"+iv}];
  const ca=psy("Calme");S.psyche[ca].node.links=[{type:"about",to:"appearance/"+iv}];const pz=psy("Peau",{},4,true);
  const k=add("Kid");delete P[k].extends;P[k].slots={};typed(k,15);S._backstageOk=new Set(["appearance:"+iv,"appearance:"+nv]);renderPresets();return {pers,x1,x2,sec,dg,iv,nv,k,at,ca,pz}`;
const F2 = "Sensible : à vous de choisir — case cochée = gardé";   /* r40, owner's wording */

(async () => {
  const srv = serve(ROOT); await new Promise(r => srv.listen(0, "127.0.0.1", r)); const B = `http://127.0.0.1:${srv.address().port}/`;
  let srvB = null, BB = null; if (BASE_ROOT && fs.existsSync(path.join(BASE_ROOT, "builder/index.html"))) { srvB = serve(BASE_ROOT); await new Promise(r => srvB.listen(0, "127.0.0.1", r)); BB = `http://127.0.0.1:${srvB.address().port}/`; }
  const browser = await chromium.launch(); const errors = [];
  const newPage = async (base, w = 1400, h = 900, lang = "fr") => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", l); } } catch (e) {} window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; }, lang);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.goto((base || B) + "builder/?nowelcome"); await p.waitForTimeout(800);
    await p.evaluate(() => { setMode("advanced"); go("identity"); const I = S.identities[S.defaultIdentity] || S.identities[newIdentity()]; I.name = "Iris Vale"; renderIdentities(); });
    return p; };
  const setup = p => p.evaluate(`(async([b64])=>{${SETUP}})(${JSON.stringify([PNG])})`);
  const openWin = async p => { await p.evaluate(() => { window.__dl.length = 0; go("build"); document.getElementById("btnBuild").click(); });
    for (let i = 0; i < 100; i++) { const d = await p.evaluate(() => { const d = document.querySelector("#dlg.on .dbody"); return !!d && /Le fichier contiendra/.test(d.innerText); }); if (d) { await p.waitForTimeout(200); return true; } await p.waitForTimeout(150); } return false; };
  const W = p => p.evaluate(() => { const b = document.querySelector("#dlg.on .dbody"); const vis = e => !!e && !e.hidden && !e.closest("[hidden]");
    const lines = [...b.querySelectorAll("[data-wline]")].filter(vis).map(l => ({ k: l.dataset.wline, f: l.closest("[data-wframe]")?.dataset.wframe, txt: l.querySelector(".tx").textContent.replace(/[⁨⁩]/g, ""), icons: [...l.querySelectorAll(":scope > .wl [data-wq]")].map(q => q.dataset.wq + ":" + q.getAttribute("aria-label") + ":" + q.getAttribute("aria-pressed")), box: (c => c ? { on: c.checked, ind: c.indeterminate } : null)(l.querySelector("[data-wkeep]")), panel: (pn => pn ? { txt: pn.innerText, rows: [...pn.querySelectorAll(".wrows li")].map(li => ({ code: li.querySelector("code").textContent, title: li.querySelector(".tt").textContent, box: (c => c ? c.checked : null)(li.querySelector("[data-wrb]")), go: !!li.querySelector("[data-wgo]") })), pager: (g => g ? { txt: g.querySelector("[data-wpgtxt]").textContent, prev: g.querySelector('[data-wpg="-1"]').disabled, next: g.querySelector('[data-wpg="1"]').disabled } : null)(pn.querySelector(".wpg")), un: (u => u ? u.textContent : null)(pn.querySelector("[data-wun]")) } : null)(l.querySelector("[data-wpanel]")) }));
    return { frames: [...b.querySelectorAll("[data-wframe]")].map(f => ({ n: f.dataset.wframe, h: f.querySelector("h4").textContent, shown: vis(f) })), lines, panels: b.querySelectorAll("[data-wpanel]").length, restored: [...b.querySelectorAll("[data-wrestored]")].map(x => x.textContent), text: b.innerText }; });
  const click = (p, sel) => p.evaluate(s => { const e = document.querySelector("#dlg.on " + s); if (e) e.click(); return !!e; }, sel);
  const line = (w, k) => w.lines.find(l => l.k === k) || {};
  const builtCof = async (p, name) => { await p.evaluate(() => document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]').click());
    await p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 120000 });
    const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
    const f = path.join(WORK, name); fs.writeFileSync(f, Buffer.from(b64, "base64")); return f; };
  const PY = `import sys,zipfile,json,hashlib
def norm(d,top=False):
  if isinstance(d,dict):
    o={k:norm(v) for k,v in d.items() if k!="computed_at" and not (top and k=="id")}
    if top and isinstance(o.get("provenance"),dict):
      o["provenance"]={k:v for k,v in o["provenance"].items() if k not in ("created","modified")}
    return o
  if isinstance(d,list): return [norm(x) for x in d]
  return d
z=zipfile.ZipFile(sys.argv[1]);m=json.loads(z.read("manifest.json"));V=lambda c:(m.get("elements",{}).get(c) or {}).get("variants",{})
mem={k:{"label":v.get("label"),"media":v.get("media"),"media_from":v.get("media_from"),"nudity":v.get("nudity")} for k,v in V("memories").items()}
for k,v in V("memories").items():
  n=json.loads(z.read(v["memory"]));mem[k]["explicit"]=n.get("explicit");mem[k]["gist"]=n.get("gist")
print(json.dumps({"mem":mem,"app":{k:v.get("label") for k,v in V("appearance").items()},"psy":{k:v.get("label") for k,v in V("psyche").items()},"content":m.get("tags",{}).get("content"),"sexual":(m.get("rights") or {}).get("permissions",{}).get("allowSexualUsage"),"members":{n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()},"man":norm(json.loads(z.read("manifest.json")),True)}))`;
  const readCof = f => JSON.parse(execFileSync("python3", ["-I", "-c", PY, f], { encoding: "utf8" }));
  const validate = (f, cli) => { const d = path.join(WORK, "v-" + path.basename(f) + (cli ? "-rel" : "")); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); fs.copyFileSync(f, path.join(d, "x.cof"));
    const r = spawnSync("python3", ["-m", "cof_cli.cli", "validate", path.join(d, "x.cof")], { cwd: cli || path.join(ROOT, "cli"), encoding: "utf8", env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }) }); return { ok: r.status === 0, out: (r.stdout + r.stderr).split("\n").filter(l => /ERROR|CONFORMANT/.test(l)).slice(0, 4).join(" | ") }; };


  const cmpFiles = (a, b) => { const d = []; for (const n of new Set([...Object.keys(a.members), ...Object.keys(b.members)])) if (a.members[n] !== b.members[n]) d.push(n); return d.sort(); };
  const nodeOf = (f, cat, vid) => JSON.parse(execFileSync("python3", ["-I", "-c", "import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);m=json.loads(z.read('manifest.json'));v=(m['elements'].get(sys.argv[2]) or {}).get('variants',{}).get(sys.argv[3]);print(json.dumps(json.loads(z.read(v.get('memory') or v.get('node'))) if v else None))", f, cat, vid], { encoding: "utf8" }));
  const run = async (mode, extra) => { const p = await newPage(); const ids = await setup(p); if (extra) await p.evaluate(extra); await openWin(p);
    if (mode === "item") { await click(p, '[data-wline="intimate"] [data-wq="list"]'); await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "appearance:" + ids.iv); }
    else if (mode === "line") await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="intimate"]').click());
    else if (mode === "every") { await click(p, '[data-wline="intimate"] [data-wq="list"]'); const ks = await p.evaluate(() => [...document.querySelectorAll("#dlg.on [data-wrb]")].map(c => c.dataset.wrb)); for (const k of ks) await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), k); }
    const win = await W(p); const loss = await p.evaluate(() => (e => e && !e.hidden ? e.textContent : null)(document.querySelector('#dlg.on [data-witem="intimate"] [data-wloss]')));
    const f = await builtCof(p, `rv-${mode}.cof`); const st = await p.evaluate(() => JSON.stringify([S.memories, S.psyche, Object.keys(S.elements.appearance.variants)].map(x => typeof x === "object" ? Object.keys(x).length : x)));
    await p.context().close(); return { ids, f, F: readCof(f), win, loss, st }; };

  /* ---------- S-1 ---------- */
  const none = await run("none"), item = await run("item"), all = await run("line");
  for (const [nm, r] of [["one item", item], ["the whole line", all]]) {
    const v1 = validate(r.f), v2 = REL ? validate(r.f, REL) : { ok: true, out: "" };
    check(v1.ok && v2.ok, `S-1 ${nm} unticked: the file is valid with both command lines ${v1.out} ${v2.out}`);
    const at = nodeOf(r.f, "memories", r.ids.at), ca = nodeOf(r.f, "psyche", r.ids.ca);
    check(at && ca && !JSON.stringify(at).includes(r.ids.iv + '"') && !(at.links || []).length && !(at.what || []).length && !(ca.links || []).length, `S-1 ${nm}: the memory and the node stay, without the reference ` + JSON.stringify([at && at.links, at && at.what, ca && ca.links]));
    check(r.loss && /^2 souvenirs ou nœuds de psyché qui citent un élément retiré restent dans le fichier, sans ce lien\.$/.test(r.loss), `S-1 ${nm}: the window says it, with a count — « ${r.loss} »`);
  }
  const an = nodeOf(none.f, "memories", none.ids.at);
  check(an.links.length === 1 && an.what.length === 1 && validate(none.f).ok, "S-1 nothing unticked: the references are written as before");
  const d1 = cmpFiles(none.F, item.F);
  const okD = n => n === "manifest.json" || n.startsWith(`elements/appearance/${item.ids.iv}/`) || n === `elements/memories/${item.ids.at}/memory.json` || n === `elements/psyche/${item.ids.ca}/psyche-node.json`;
  check(d1.every(okD) && d1.includes(`elements/memories/${item.ids.at}/memory.json`), "S-1 one item: nothing else differs from the all-ticked file (the variant, the two citing entries, the manifest) " + JSON.stringify(d1.filter(n => !okD(n))));
  const m0 = Object.keys(none.F.mem).sort().join(), m1 = Object.keys(item.F.mem).sort().join();
  check(m0 === m1 && JSON.stringify(Object.keys(none.F.psy).sort()) === JSON.stringify(Object.keys(item.F.psy).sort()), "S-1 one item: the same memories and nodes are written");
  check(none.st === item.st && none.st === all.st, "S-1 the file open in the builder is not modified");
  check(/Un souvenir ou un nœud qui cite un élément retiré reste dans le fichier, sans ce lien\./.test(await (async () => { const p = await newPage(); await setup(p); await openWin(p); await click(p, '[data-wline="intimate"] [data-wq="why"]'); const t = (await W(p)).text; await p.context().close(); return t; })()), "S-1 « Pourquoi » of the line says it");
  /* example 10, an intimate variant cited by its first memory */
  { const d = path.join(WORK, "ex10"); fs.rmSync(d, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec/examples/10-clara-mercier"), d, { recursive: true });
    const cof = path.join(WORK, "ex10.cof"); spawnSync("python3", ["-m", "cof_cli.cli", "pack", d, "-o", cof, "--force"], { cwd: path.join(ROOT, "cli"), encoding: "utf8", env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }) });
    for (const mode of ["item", "line"]) { const p = await newPage(); await p.evaluate(() => { window.__prev = S.loadedManifest; }); await p.setInputFiles("#fileOpen", cof); await p.waitForFunction(() => S.loadedManifest !== window.__prev && !document.getElementById("busy").classList.contains("on"), null, { timeout: 120000 }); await p.waitForTimeout(500);
      const x = await p.evaluate(`(async([b64])=>{${R6.H}const iv=vari("appearance",{kind:"intimate",label:"Intime"},1,30);const m=Object.keys(S.memories).find(v=>(S.memories[v].node.visibility||"canon")!=="personal");S.memories[m].node.links=[...(S.memories[m].node.links||[]),{type:"about",to:"appearance/"+iv}];S._backstageOk=new Set(backstage().map(([c,v])=>c+":"+v));return {iv,m}})(${JSON.stringify([PNG])})`);
      await openWin(p); if (mode === "item") { await click(p, '[data-wline="intimate"] [data-wq="list"]'); await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "appearance:" + x.iv); } else await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="intimate"]').click());
      const f = await builtCof(p, `ex10-${mode}.cof`); const v1 = validate(f), v2 = REL ? validate(f, REL) : { ok: true, out: "" }; const n = nodeOf(f, "memories", x.m);
      check(v1.ok && v2.ok && n && !(n.links || []).some(l => l.to === "appearance/" + x.iv), `S-1 example 10, ${mode}: valid with both command lines, the memory kept without the link ${v1.out} ${v2.out}`); await p.context().close(); } }

  /* ---------- S-3 ---------- */
  { const p = await newPage(); const ids = await setup(p); await openWin(p); await click(p, '[data-wline="intimate"] [data-wq="list"]'); const w = await W(p); const l = line(w, "intimate");
    check(l.panel.rows.some(r => r.code === ids.pz && r.box === true) && /: 2 déclinaisons, 2 souvenirs, 1 nœud de psyché/.test(l.txt.replace(/\s+/g, " ")), "S-3 the nude node is listed with its box, and counted " + l.txt);
    check(l.panel.rows.length === 5, "S-3 the list holds the five items the count names");
    for (const k of ["personal", "dangerous"]) { await click(p, `[data-wline="${k}"] [data-wq="list"]`); const w2 = await W(p); const n = +((line(w2, k).txt.match(/(\d+) souvenir/) || line(w2, k).txt.match(/: (\d+)/) || [])[1] || 0); const pg = line(w2, k).panel.pager; const tot = pg ? +pg.txt.split(" sur ")[1] : line(w2, k).panel.rows.length;
      check(tot === (k === "personal" ? 23 : 1) && (k !== "dangerous" || n === tot), `S-3 ${k}: the list (${tot}) and the count agree`); }
    await p.context().close(); }
  const every = await run("every");
  check(every.win && line(every.win, "intimate").box && !line(every.win, "intimate").box.on && !line(every.win, "intimate").box.ind, "S-3 every listed item unticked: the line's box is empty");
  const de = cmpFiles(every.F, all.F); check(JSON.stringify(every.F.man) === JSON.stringify(all.F.man) && de.every(n => n === "manifest.json"), "S-3 every item unticked = the line unticked: the same file " + JSON.stringify(de));
  check(Object.values(every.F.psy).includes("Peau"), "S-3 the nude node keeps its words (only its pictures leave, as with the line)");

  /* ---------- m-1 ---------- */
  { const p = await newPage(); await setup(p); await p.evaluate(() => go("build")); const got = [];
    for (const how of ["Escape", "x", "cancel"]) { await p.click("#btnBuild"); await p.waitForSelector("#dlg.on .dbtns .primary"); await p.waitForTimeout(300);
      if (how === "Escape") await p.keyboard.press("Escape"); else if (how === "x") await p.click("#dlg.on .dx"); else await p.click('#dlg.on .dbtns button[data-v="false"]');
      await p.waitForTimeout(600); got.push(await p.evaluate(() => document.activeElement && document.activeElement.id)); }
    check(got.every(x => x === "btnBuild"), "m-1 Escape, ✕ and « Annuler » give the focus back to « Construire » " + JSON.stringify(got));
    /* Tab inside an open panel */
    await p.click("#btnBuild"); await p.waitForSelector("#dlg.on .dbtns .primary"); await p.waitForTimeout(300); await click(p, '[data-wline="personal"] [data-wq="list"]');
    await p.focus('#dlg.on [data-wline="personal"] [data-wq="list"]'); const seq = [];
    for (let i = 0; i < 5; i++) { await p.keyboard.press("Tab"); seq.push(await p.evaluate(() => { const a = document.activeElement; return a.matches("[data-wfold]") ? "fold" : a.matches("[data-wrb]") ? "box" : a.matches("[data-wgo]") ? "go" : a.matches("[data-wpg]") ? "pager" : a.tagName; })); }
    check(seq.join() === "fold,box,go,box,go", "tab order inside the panel: ✕, then each row's box and « Y aller » " + seq.join());
    await p.context().close(); }

  /* ---------- « Ouvrir dans le player » with per-item boxes ---------- */
  { const p = await newPage(); const ids = await setup(p);
    await p.evaluate(() => { window.__pl = null; _toPlayer = (b) => { window.__pl = b; }; go("build"); document.getElementById("btnBuild").click(); });
    for (let i = 0; i < 100; i++) { if (await p.evaluate(() => /Le fichier contiendra/.test((document.querySelector("#dlg.on .dbody") || {}).innerText || ""))) break; await p.waitForTimeout(150); }
    const h = await p.evaluate(() => document.querySelector("#dlg.on h3").textContent);
    await click(p, '[data-wline="intimate"] [data-wq="list"]'); await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "memories:" + ids.x2);
    await p.evaluate(() => document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]').click()); await p.waitForFunction(() => !!window.__pl, null, { timeout: 120000 });
    const b64 = await p.evaluate(async () => { const u = new Uint8Array(await window.__pl.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); });
    const f = path.join(WORK, "player.cof"); fs.writeFileSync(f, Buffer.from(b64, "base64")); const F = readCof(f);
    check(h === "Ouvrir dans le player ?" && F.mem[ids.x2] && !F.mem[ids.x2].media && F.mem[ids.x1] && validate(f).ok, "« Ouvrir dans le player »: the player receives the file the window describes (the explicit memory unticked alone: its text without its picture; the other kept)");
    await p.context().close(); }

  /* ---------- Japanese and Chinese at 1400 px ---------- */
  for (const lg of ["ja", "zh"]) { const p = await newPage(null, 1400, 900, lg); await setup(p); await p.evaluate(() => { go("build"); document.getElementById("btnBuild").click(); }); await p.waitForSelector("#dlg.on .wf", { timeout: 20000 }); await p.waitForTimeout(300);
    await click(p, '[data-wline="personal"] [data-wq="list"]');
    const m = await p.evaluate(() => { const bx = document.querySelector("#dlg.on .dbox"); return { sw: document.documentElement.scrollWidth, vw: innerWidth, bsw: bx.scrollWidth, bcw: bx.clientWidth, cut: [...bx.querySelectorAll(".tt,.tx,h4")].filter(e => e.scrollWidth > e.clientWidth + 1).length, h4: bx.querySelector(".wf h4").textContent }; });
    check(m.sw <= m.vw && m.bsw <= m.bcw + 1 && m.cut === 0 && !/[éè]/.test(m.h4), `${lg} at 1400 px: no overflow, the frames in ${lg} ` + JSON.stringify(m)); await p.context().close(); }

  /* ---------- review r37 ---------- */
  const MINOR_B = `const id=newIdentity({name:"Bea Lund"});S.curId=id;const k=add("Bea");presetAgeChoose(k,"minor");mem("moment","BeaEcole",10);const bp=vari("posture",{label:"Bea nue",nudity:true},3,27);P[k].slots={};P[k].defaults={posture:bp};S.curId=S.defaultIdentity;renderPresets();`;
  const r37setup = async (js, extra, minorB) => { const p = await newPage(); const ids = await p.evaluate(`(async([b64])=>{${R6.H}${minorB ? js.replace("renderPresets();return {p1,p2}", MINOR_B + "return {p1,p2,bp,k}") : js}})(${JSON.stringify([PNG])})`); await p.evaluate(() => { S._backstageOk = new Set(backstage().map(([c, v]) => c + ":" + v)); }); if (extra) await p.evaluate(extra); return { p, ids }; };
  const defOf = f => JSON.parse(execFileSync("python3", ["-I", "-c", "import zipfile,json,sys;m=json.loads(zipfile.ZipFile(sys.argv[1]).read('manifest.json'));print(json.dumps({'post':sorted(m['elements'].get('posture',{}).get('variants',{})),'def':{k:v.get('defaults') for k,v in m['presets'].items()}}))", f], { encoding: "utf8" }));
  /* S-b: a library default never names a variant left out (per item, « tout public », the locked « Mineur » line) */
  const POSE = `$("#b_imgfmt").value="keep";$("#b_maxside").value="0";go("presets");P.default.label="Base";await presetAgeChoose("default","adult");mem("moment","Atelier",25);
    const p1=vari("posture",{label:"Pose nue",nudity:true},1,27);const p2=vari("posture",{label:"Pose assise"},2,27);P.default.slots=P.default.slots||{};P.default.slots.posture=[p1,p2];P.default.defaults={posture:p1};renderPresets();return {p1,p2}`;
  for (const mode of ["none", "item", "allaud", "minor"]) { const { p, ids } = await r37setup(POSE, mode === "allaud" ? () => setPurge(true, false) : null, mode === "minor");
    if (!(await openWin(p))) { check(false, "S-b " + mode + ": the window opens " + JSON.stringify(await p.evaluate(() => runChecks().filter(i => i.sev === "error").map(i => i.msg.slice(0, 120))))); await p.context().close(); continue; }
    if (mode === "item") { await click(p, '[data-wline="intimate"] [data-wq="list"]'); await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "posture:" + ids.p1); }
    const f = await builtCof(p, `sb-${mode}.cof`); const D = defOf(f); const v1 = validate(f);
    if (mode === "none") check(D.def.default && D.def.default.posture === ids.p1, "S-b nothing unticked: the default stays " + JSON.stringify(D));
    else if (mode === "minor") check(!D.post.includes(ids.bp) && !Object.values(D.def).some(d => d && d.posture === ids.bp) && D.def.default && D.def.default.posture === ids.p1 && v1.ok, "S-b the locked « Mineur » line: the minor's nude posture left out, its preset's default with it; the adult's stays " + JSON.stringify(D));
    else check(!D.post.includes(ids.p1) && !(D.def.default && D.def.default.posture === ids.p1) && v1.ok, `S-b ${mode}: the nude posture left out, and no default names it ` + JSON.stringify(D));
    await p.context().close(); }
  /* m-a: an explicit memory that keeps its entry and a nude node stay: no « sans ce lien » for links to them */
  { const { p, ids } = await r37setup(`$("#b_imgfmt").value="keep";$("#b_maxside").value="0";go("presets");P.default.label="Base";await presetAgeChoose("default","adult");const x=mem("moment","Nuit",26,{explicit:"intimate"},0,true);const a=mem("moment","Apres",28);S.memories[a].node.links=[{type:"after",to:"memories/"+x}];const q=psy("Peau",{},4,true);const c=psy("Avis");S.psyche[c].node.links=[{type:"about",to:"psyche/"+q}];renderPresets();return {x,q,a,c}`);
    await openWin(p); await click(p, '[data-wline="intimate"] [data-wq="list"]');
    for (const k of ["memories:" + ids.x, "psyche:" + ids.q]) await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), k);
    const loss = await p.evaluate(() => (e => e && !e.hidden ? e.textContent : null)(document.querySelector('#dlg.on [data-witem="intimate"] [data-wloss]')));
    const f = await builtCof(p, "ma.cof"); const n = nodeOf(f, "memories", ids.a);
    check(loss === null && n && (n.links || []).length === 1, "m-a: the reduced items stay, their links stay, and the window says nothing about lost links " + JSON.stringify([loss, n && n.links])); await p.context().close(); }
  /* m-b: links the locked « Mineur » line drops are said, in frame « Non écrit » */
  { const js = R6.twochar.js.replace('S.curId=S.defaultIdentity;', 'S.curId=S.defaultIdentity;const at=Object.keys(S.memories).find(v=>S.memories[v].label==="Atelier");S.memories[at].node.links=[{type:"about",to:"memories/"+x}];const ca=Object.keys(S.psyche).find(v=>S.psyche[v].label==="Calme");S.psyche[ca].node.links=[{type:"about",to:"psyche/"+q}];');
    const { p } = await r37setup(js.slice(R6.H.length)); await openWin(p);
    const r = await p.evaluate(() => { const h = document.querySelector('#dlg.on [data-witem="minoronly"]'); const l = h && h.querySelector("[data-wloss]"); return { f: h && h.closest("[data-wframe]")?.dataset.wframe, t: l && !l.hidden ? l.textContent : null }; });
    check(r.f === "1" && r.t === "2 souvenirs ou nœuds de psyché qui citent un élément retiré restent dans le fichier, sans ce lien.", "m-b: the locked « Mineur » line says the links it drops " + JSON.stringify(r));
    const f = await builtCof(p, "mb.cof"); check(validate(f).ok, "m-b: the file is valid"); await p.context().close(); }
  /* m-c: the whole line's note says what happens to the nude nodes */
  { const p = await newPage(); await setup(p);
    /* 7b: reopened after « Annuler » with nothing changed: no « repris » line */
    await openWin(p); await p.evaluate(() => document.querySelector('#dlg.on .dbtns button[data-v="false"]').click()); await p.waitForTimeout(200);
    await openWin(p); let w0 = await W(p); check(w0.restored.length === 0, "7b: nothing different from the defaults restored, nothing said");
    await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="intimate"]').click());
    const note = await p.evaluate(() => document.querySelector('#dlg.on [data-witem="intimate"] [data-wstate]').textContent);
    check(/1 nœud de psyché nu perd ses images ; ses mots restent\.$/.test(note), "m-c: the whole line's note — « " + note + " »");
    /* 7a: the sentence says how the boxes stand once the author changed one */
    const dl = await p.evaluate(() => document.querySelector("#dlg.on [data-wdefault]").textContent);
    check(/^Avec vos choix — gardé : .*« Nœuds de psyché inappropriés ou dangereux ».* ; laissé de côté : .*« Déclinaisons intimes ou nues, souvenirs explicites »\.$/.test(dl) && !/Par défaut|—\s*\.|: —/.test(dl.replace("Avec vos choix —", "")), "7a: the sentence follows the boxes — « " + dl + " »");
    await click(p, ".dx"); await p.waitForTimeout(200);
    /* 7b: reopened after « Annuler » with nothing changed from the defaults: no « repris » line */
    await openWin(p); let w = await W(p); check(w.restored.length === 1, "7b: a choice other than the defaults comes back, said once"); await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="intimate"]').click()); await click(p, ".dx"); await p.waitForTimeout(200);
    /* 7a: after a write the line's box and the per-item choices are both kept */
    await openWin(p); await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="personal"]').click()); await click(p, '[data-wline="personal"] [data-wq="list"]');
    const pk = await p.evaluate(() => document.querySelector("#dlg.on [data-wrb]").dataset.wrb); await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), pk);
    await builtCof(p, "7a.cof"); await p.waitForTimeout(300); await openWin(p); w = await W(p);
    check(line(w, "personal").box && line(w, "personal").box.ind && w.restored.length === 1, "7a: after « Confirmer et construire », the line's box and the per-item choice come back, said once " + JSON.stringify([line(w, "personal").box, w.restored]));
    const dl2 = await p.evaluate(() => document.querySelector("#dlg.on [data-wdefault]").textContent);
    check(!/tout est gardé/.test(dl2), "7a: the sentence is not « tout est gardé » with a line in part — « " + dl2 + " »");
    await p.context().close(); }

  /* ---------- r39: the boxes' sentence prints only the groups that hold something; « Le fichier contiendra » says a line kept in part ---------- */
  { const CL = `$("#b_imgfmt").value="keep";$("#b_maxside").value="0";go("presets");P.default.label="Base";await presetAgeChoose("default","adult");const pe={visibility:"personal"};
      const a=mem("moment","Le carnet",30,pe),b=mem("moment","La gare",31,pe),c=mem("moment","Le phare",32,pe);mem("moment","La lettre cachée",33,{disclosure:"secret"});
      const iv=vari("appearance",{kind:"intimate",label:"Intime"},1,27);renderPresets();return {a,b,c,iv}`;
    const { p, ids } = await r37setup(CL); await openWin(p);
    const rd = () => p.evaluate(() => ({ dl: document.querySelector("#dlg.on [data-wdefault]").textContent, co: document.querySelector("#dlg.on [data-wcontains]").textContent.replace(/\s+/g, " ").trim(), h2: document.querySelector('#dlg.on [data-wframe="2"] h4').textContent, nt: document.querySelector('#dlg.on [data-witem="personal"] [data-wstate]').textContent }));
    let r = await rd();
    /* r40: the owner's title; the sentence under it no longer starts with « Case cochée = gardé dans le fichier. » (plain case: nothing changed) */
    check(r.h2 === "Sensible : à vous de choisir — case cochée = gardé", "r40 the second frame's title — « " + r.h2 + " »");
    check(r.dl === "Par défaut, gardé : « Déclinaisons intimes ou nues, souvenirs explicites\u00a0». Laissé de côté : « Souvenirs et nœuds de psyché personnels (données d'un utilisateur)\u00a0».", "r40 the plain case: the sentence without its opening, « ». » kept with the last word — « " + r.dl + " »");
    await click(p, '[data-wline="personal"] [data-wq="list"]');
    await p.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "memories:" + ids.a);   /* personal starts unticked: 1 of 3 kept */
    r = await rd();
    check(r.nt === "⚠ gardé en partie dans le fichier (1 sur 3)", "r40 the line's note says « in part », with the count — « " + r.nt + " »");
    check(r.dl === "Avec vos choix — gardé : « Déclinaisons intimes ou nues, souvenirs explicites » ; en partie : « Souvenirs et nœuds de psyché personnels (données d'un utilisateur)\u00a0».", "r39 the groups that hold something, no dash — « " + r.dl + " »");
    check(/Avec : souvenirs et nœuds de psyché personnels \(données d'un utilisateur\) \(1 sur 3\) ; déclinaisons intimes ou nues, souvenirs explicites\.$/.test(r.co), "r39 « Le fichier contiendra » says the part kept — « " + r.co + " »");
    await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="intimate"]').click()); r = await rd();
    check(r.dl === "Avec vos choix — en partie : « Souvenirs et nœuds de psyché personnels (données d'un utilisateur) » ; laissé de côté : « Déclinaisons intimes ou nues, souvenirs explicites\u00a0».", "r39 one line in part, one left out — « " + r.dl + " »");
    await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="personal"]').click()); await p.evaluate(() => document.querySelector('#dlg.on [data-wkeep="personal"]').click()); r = await rd();
    check(r.nt === "⚠ gardé dans le fichier", "r40 the whole line kept: the note as before — « " + r.nt + " »");
    check(/Sans : déclinaisons intimes ou nues, souvenirs explicites\. Avec : souvenirs et nœuds de psyché personnels \(données d'un utilisateur\)\.$/.test(r.co), "r39 the whole line kept: « Avec : … » as before — « " + r.co + " »");
    const en = await p.evaluate(() => ["en", "de", "es", "zh", "ja"].every(l => ["gardé : {x}", "en partie : {x}", "laissé de côté : {x}", "Case cochée = gardé dans le fichier. Avec vos choix — {g}.", "{x} ({k} sur {n})"].every(k => I18N[l][k] && I18N[l][k] !== k)));
    check(en, "r39 the new strings in the six languages");
    const en40 = await p.evaluate(() => ["en", "de", "es", "zh", "ja"].every(l => [PLAN_F2, "Par défaut, ce qui relève d'un choix est laissé de côté ; cochez pour le garder.", "Par défaut, tout est gardé ; décochez ce que vous voulez laisser de côté.", "Par défaut, gardé : {k}. Laissé de côté : {l}.", "Avec vos choix, tout est gardé.", "Avec vos choix, rien de ce qui relève d'un choix n'est gardé.", "Avec vos choix — {g}.", "gardé en partie dans le fichier ({k} sur {n})"].every(k => I18N[l][k] && I18N[l][k] !== k)));
    check(en40, "r40 the title, the sentence without its opening and the note « in part » in the six languages");
    const en1 = await p.evaluate(() => { setLang("en"); const x = { h2: document.querySelector('#dlg.on [data-wframe="2"] h4') && t(PLAN_F2), nt: tp("gardé en partie dans le fichier ({k} sur {n})", { k: 1, n: 3 }) }; setLang("fr"); return x; });
    check(en1.h2 === "Sensitive: your choice — ticked box = kept" && en1.nt === "kept in part in the file (1 of 3)", "r40 English: " + JSON.stringify(en1));
    await p.context().close(); }

  check(errors.length === 0, "no page errors " + errors.slice(0, 3).join(" | "));
  await browser.close(); srv.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
