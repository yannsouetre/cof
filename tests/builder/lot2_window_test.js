#!/usr/bin/env node
/* Lot 2 (1.2.3.2, owner's decisions of 27 and 28 November): the window before building in two frames, every line unfolding
   « Pourquoi ? » / « Lesquels ? ».
   1. Frames: « Non écrit » (the « Mineur » preset's line, no box) and « Sensible : à vous de choisir — case cochée = gardé » (r40; the
      box lines); a frame with no line is not shown; no « réduit ou retiré » title.
   2. Two round icon buttons at the end of every line; a click unfolds a panel under the line, inside the window; one panel at a time;
      the open icon pressed (aria-pressed); ✕ folds it; Enter on a focused icon opens it.
   3. « Pourquoi »: the text of the line's kind.
   4. « Lesquels »: the notice, rows (code, title, « Y aller »), ten per page, the pager « ‹ 1–10 sur 23 › » with its arrows disabled
      at the ends.
   5. Frame 2's per-item boxes: the line's box all / none / indeterminate, « … : 21 gardés sur 23 », « 2 décochés : … »; the built file
      checked (not the screen): the two unticked personal memories are not written, the other 21 are; an explicit memory unticked alone
      leaves whole (no media) or keeps its text without its media; an intimate variant unticked alone leaves, the other stays; the file
      stays valid (`cof validate`, with the released command line too when COF_REL_CLI names it). The state in the builder is unchanged.
   6. « Y aller » closes the window and opens the item, builds nothing; coming back, the choices and the open panel are restored and the
      window says so once; since r40 an edit made elsewhere in the character keeps them; a Build-step setting that changes a line's
      default sends that line back to it, and the window says how many boxes could not be restored.
   9. (r40, owner's rule « un écran ne change jamais une coche sans le dire ») the choices survive edits made elsewhere: the summary
      edited → the two unticked memories stay unticked and are not written; one of them deleted → the other stays unticked; a new
      personal memory → at its line's default (not written), the line « en partie »; « Tout public » switched → the intimate line back
      to its default, one discreet line with the count; hard rule 1: the intimate line ticked with an adult preset, the only preset then
      « Mineur » → nothing intimate written.
   7. The six languages hold every new string; 390 px and 1400 px without horizontal overflow, « Confirmer et construire » reachable;
      the window is 840 px wide on a computer.
   8. Nothing unticked: the file written is byte for byte the one the PUBLISHED builder writes — LOT2_BASE_ROOT is an export of `1e6142a`
      (the published 1.2.3.1, `git archive 1e6142a`; skipped when absent): the owner's standing rule compares with what is published.
      Two differences are intended and named (earlier lot 2 commits, reviewed in r35): `metadata.dc:creator` written `[""]` by 1e6142a
      is no longer written (audit n° 25), and in a file of several characters each identity carries its own `tags` (audit n° 7). Any
      other difference fails. (Against `7df01cf`, the commit before the window, only build times differ; with LOT2_BASE_SAME=1 and a base
      from this lot, e.g. the previous pages, any difference but ids and build times fails.)
   Usage: node tests/builder/lot2_window_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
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
  const k=add("Kid");delete P[k].extends;P[k].slots={};typed(k,15);S._backstageOk=new Set(["appearance:"+iv,"appearance:"+nv]);renderPresets();return {pers,x1,x2,sec,dg,iv,nv,k}`;
const F2 = "Sensible : à vous de choisir — case cochée = gardé";   /* r40, owner's wording (until r39 « Sensible, gardé dans le fichier — décochez pour retirer ») */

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

  /* ---------- 1-6 at 1400 px ---------- */
  const p = await newPage();
  const ids = await setup(p);
  check(await openWin(p), "the window « Construire le .cof ? » opens");
  let w = await W(p);
  check(w.frames.length === 2 && w.frames[0].h === "Non écrit" && w.frames[1].h === F2 && w.frames.every(f => f.shown), "1. two frames, « Non écrit » then « " + F2 + " » " + JSON.stringify(w.frames));
  check(!/réduit ou retiré/.test(w.text), "1. no title says « réduit ou retiré »");
  const f1 = w.lines.filter(l => l.f === "1"), f2 = w.lines.filter(l => l.f === "2");
  check(f1.length === 1 && /Preset « Kid » \(« Mineur »\)/.test(f1[0].txt) && f1[0].box === null, "1. frame 1: the « Mineur » preset's line, no box " + JSON.stringify(f1.map(l => l.txt)));
  check(["personal", "intimate", "dangerous", "secret"].every(k => f2.some(l => l.k === k)) && f2.filter(l => l.box).length === 3 && line(w, "secret").box === null, "1. frame 2: three box lines and the secrets' locked line " + JSON.stringify(f2.map(l => l.k + ":" + !!l.box)));
  check(w.lines.every(l => l.icons.length === 2 && l.icons[0] === "why:Pourquoi ?:false" && l.icons[1] === "list:Lesquels ?:false"), "2. every line ends with « Pourquoi ? » and « Lesquels ? » (accessible names), not pressed");
  check(await p.evaluate(() => { const l = document.querySelector('#dlg.on [data-wline^="young"] .wl'); const r = l.getBoundingClientRect(), q = l.querySelector(".wic").getBoundingClientRect(); return q.right > r.right - 4 && q.top < r.top + 12; }), "2. the icons sit at the end of the line");
  /* « Pourquoi » under the « Mineur » line */
  await click(p, '[data-wline^="young"] [data-wq="why"]'); w = await W(p);
  const yk = f1[0].k;
  check(w.panels === 1 && line(w, yk).panel && /^Un preset « Mineur » ne liste jamais rien de nu/.test(line(w, yk).panel.txt.replace("✕", "").trim()) && line(w, yk).icons[0].endsWith(":true"), "3. « Pourquoi » unfolds under its line, its text, the icon pressed");
  check(await p.evaluate(() => { const pn = document.querySelector("#dlg.on [data-wpanel]"); return !!pn && !!pn.closest("#dlg .dbox") && pn.closest("[data-wline]") !== null && document.querySelectorAll(".dbox").length === 1; }), "2. the panel is inside the window (no second pop-up)");
  /* « Lesquels » of the same line: one panel at a time */
  await click(p, `[data-wline="${yk}"] [data-wq="list"]`); w = await W(p);
  check(w.panels === 1 && line(w, yk).icons[0].endsWith(":false") && line(w, yk).icons[1].endsWith(":true") && /« Y aller » ferme cette fenêtre et ouvre l'élément ; rien n'est construit\./.test(line(w, yk).panel.txt), "2-4. one panel at a time; « Lesquels » with its notice");
  check(line(w, yk).panel.rows.length >= 3 && line(w, yk).panel.rows.every(r => r.box === null && r.go && /^(ev|ep|val|wound|stance|contra|fear|want|hab|need|bel|rule|taste|[a-z]+)\d+$/.test(r.code)), "4-5. frame 1's list: codes, titles, « Y aller », no boxes " + JSON.stringify(line(w, yk).panel.rows.slice(0, 4)));
  /* ✕ folds; keyboard opens */
  await click(p, "[data-wfold]"); w = await W(p); check(w.panels === 0 && w.lines.every(l => l.icons.every(i => i.endsWith(":false"))), "2. ✕ folds the panel");
  await p.focus('#dlg.on [data-wline="dangerous"] [data-wq="why"]'); await p.keyboard.press("Enter"); w = await W(p);
  check(line(w, "dangerous").panel && /^Ces nœuds de psyché sont marqués inappropriés ou dangereux/.test(line(w, "dangerous").panel.txt.replace("✕", "").trim()) && await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-wline="dangerous"] [data-wq="why"]')), "2. Enter on a focused icon opens its panel; the focus stays on the icon");
  await p.keyboard.press("Enter"); w = await W(p); check(w.panels === 0, "2. Enter again folds it");
  /* every « Pourquoi » of this window */
  const whys = {}; for (const k of ["personal", "intimate", "dangerous", "secret"]) { await click(p, `[data-wline="${k}"] [data-wq="why"]`); w = await W(p); whys[k] = (line(w, k).panel || {}).txt || ""; }
  check(/^Ces souvenirs et nœuds de psyché sont marqués « personnels »/.test(whys.personal.replace("✕", "").trim()) && /^Ces déclinaisons et souvenirs sont marqués nus/.test(whys.intimate.replace("✕", "").trim()) && /^Les secrets restent dans le \.cof/.test(whys.secret.replace("✕", "").trim()), "3. each kind its own « Pourquoi »");
  /* « Lesquels » of the personal line: 23 rows, ten per page */
  await click(p, '[data-wline="personal"] [data-wq="list"]'); w = await W(p); let pl = line(w, "personal").panel;
  check(pl.rows.length === 10 && pl.pager && pl.pager.txt === "1–10 sur 23" && pl.pager.prev && !pl.pager.next, "4. ten rows, « 1–10 sur 23 », ‹ disabled " + JSON.stringify(pl.pager));
  check(pl.rows[0].title === TITLES[0] && pl.rows.every(r => /^ev\d+$/.test(r.code)), "4. rows: the memory's code (ev…) and its title");
  check(line(w, "personal").box && !line(w, "personal").box.on && pl.rows.every(r => r.box === false), "5. personal: left out by default (the build option) — the line's box and every item's empty");
  await click(p, '[data-wpg="1"]'); await click(p, '[data-wpg="1"]'); w = await W(p); pl = line(w, "personal").panel;
  check(pl.rows.length === 3 && pl.pager.txt === "21–23 sur 23" && !pl.pager.prev && pl.pager.next, "4. the last page: 3 rows, › disabled " + JSON.stringify(pl.pager));
  /* tri-state */
  await p.evaluate(() => { const c = document.querySelector('#dlg.on [data-wkeep="personal"]'); c.click(); }); w = await W(p); pl = line(w, "personal").panel;
  check(line(w, "personal").box.on && !line(w, "personal").box.ind && pl.rows.every(r => r.box === true) && !pl.un, "5. the line's box ticked: every item kept, on every page");
  await click(p, '[data-wpg="-1"]'); await click(p, '[data-wpg="-1"]');
  const un = [ids.pers[2], ids.pers[6]];
  for (const v of un) await p.evaluate(v => document.querySelector(`#dlg.on [data-wrb="memories:${v}"]`).click(), v);
  w = await W(p); pl = line(w, "personal").panel;
  check(line(w, "personal").box.on && line(w, "personal").box.ind && /: 21 gardés sur 23$/.test(line(w, "personal").txt.replace(/\s+/g, " ").trim()), "5. two unticked: the line's box indeterminate, « … : 21 gardés sur 23 » " + line(w, "personal").txt);
  check(pl.un === "2 décochés : ils ne seront pas écrits dans ce .cof.", "5. « 2 décochés : ils ne seront pas écrits dans ce .cof. » " + pl.un);
  check(/Avec :.*personnels/.test(w.text), "5. « Le fichier contiendra » counts the line as kept (« Avec : … »)");
  /* the intimate line: one explicit memory with a picture, one without, two variants — untick the memory without media and one variant */
  await click(p, '[data-wline="intimate"] [data-wq="list"]'); w = await W(p); const il = line(w, "intimate").panel;
  check(il && il.rows.length === 4 && il.rows.every(r => r.box === true), "5. the intimate line's four items, kept " + JSON.stringify(il && il.rows.map(r => r.code + ":" + r.title)));
  await p.evaluate(([a, b]) => { document.querySelector(`#dlg.on [data-wrb="memories:${a}"]`).click(); document.querySelector(`#dlg.on [data-wrb="appearance:${b}"]`).click(); }, [ids.x1, ids.iv]);
  w = await W(p); check(line(w, "intimate").box.ind && /2 gardés sur 4/.test(line(w, "intimate").txt), "5. intimate: indeterminate, « 2 gardés sur 4 »");
  /* 6. « Y aller » on a personal row: closes, opens the memory, builds nothing; coming back restores */
  await click(p, '[data-wline="personal"] [data-wq="list"]'); await click(p, '[data-wpg="1"]');
  const target = ids.pers[12];
  await p.evaluate(v => document.querySelector(`#dlg.on [data-wrb="memories:${v}"]`).closest("li").querySelector("[data-wgo]").click(), target); await p.waitForTimeout(700);
  const after = await p.evaluate(v => ({ dlg: !!document.querySelector("#dlg.on"), step: document.querySelector(".step.active")?.id, card: !!document.querySelector(`#memList .variant[data-vid="${v}"]`), dl: window.__dl.filter(b => b.type === "application/vnd.cof.character+zip").length, pers: Object.values(S.memories).filter(m => m.node.visibility === "personal").length }), target);
  check(!after.dlg && after.step === "step-memories" && after.card && after.dl === 0 && after.pers === 23, "6. « Y aller »: the window closes, the memory is shown, nothing built, the state untouched " + JSON.stringify(after));
  check(await openWin(p), "6. the window opens again"); w = await W(p);
  check(w.restored.length === 1 && w.restored[0] === "Vos choix précédents dans cette fenêtre sont repris.", "6. the window says once that the choices are restored " + JSON.stringify(w.restored));
  pl = line(w, "personal").panel;
  check(line(w, "personal").box.ind && /21 gardés sur 23/.test(line(w, "personal").txt) && line(w, "intimate").box.ind && pl && pl.pager.txt === "11–20 sur 23", "6. the per-item choices and the open panel (its page) are back");
  /* 5. build: check the FILE */
  const before = await p.evaluate(() => JSON.stringify([Object.keys(S.memories).length, Object.keys(S.elements.appearance.variants).length, $("#b_mem_droppers").checked]));
  const f = await builtCof(p, "lot2-two-unticked.cof"); const F = readCof(f);
  const has = v => !!F.mem[v];
  check(un.every(v => !has(v)) && ids.pers.filter(v => !un.includes(v)).every(has), "5. the file: the two unticked personal memories are not written, the 21 others are");
  check(!has(ids.x1) && has(ids.x2) && F.mem[ids.x2].media && F.mem[ids.x2].nudity === true, "5. the file: the explicit memory without media unticked alone leaves whole; the other keeps its picture");
  check(!F.app[ids.iv] && F.app[ids.nv] === "Tenue nue" && F.content.includes("nudity"), "5. the file: the intimate variant unticked alone leaves, the nude one stays, « nudity » stays declared " + JSON.stringify(F.app));
  check(F.psy && Object.values(F.psy).includes("Rage froide") && has(ids.sec), "5. the file: the dangerous node and the secret memory (lines kept) are written");
  const v1 = validate(f), v2 = REL ? validate(f, REL) : { ok: true, out: "skipped" };
  check(v1.ok && v2.ok, "5. the file is valid (cof validate" + (REL ? ", and the released command line" : "") + ") " + v1.out + " " + v2.out);
  const afterB = await p.evaluate(() => JSON.stringify([Object.keys(S.memories).length, Object.keys(S.elements.appearance.variants).length]));
  check(JSON.parse(afterB)[0] === JSON.parse(before)[0] && JSON.parse(afterB)[1] === JSON.parse(before)[1] && await p.evaluate(() => S._itemOff === null), "5. the file open in the builder is not modified; the per-item choices counted for this write only");
  /* r40: an edit made elsewhere keeps the choices (until r39: « a change of content forgets the choices ») */
  await p.evaluate(v => { S.memories[v].label = "Changé"; }, ids.pers[0]);
  check(await openWin(p), "6. the window opens after a change of content"); w = await W(p);
  check(w.restored.length === 1 && line(w, "personal").box.ind && /21 gardés sur 23/.test(line(w, "personal").txt) && !(await p.$("#dlg.on [data-wnotrestored]")), "6. content changed elsewhere (r40): the choices are kept, said once, nothing « not restored » " + JSON.stringify([w.restored, line(w, "personal").txt]));
  await click(p, ".dx"); await p.waitForTimeout(200); await p.evaluate(() => { setPurge(false, true); });
  await openWin(p); await click(p, '[data-wline="dangerous"] [data-wq="why"]'); await click(p, ".dx"); await p.waitForTimeout(200);
  await p.evaluate(() => { setPurge(false, false); });   /* the Build step's purges changed: the window's choices are forgotten (psyche_test t5) */
  check(await openWin(p), "6. the window opens after a change of the Build step's purges"); w = await W(p);
  { const nr = await p.evaluate(() => [...document.querySelectorAll("#dlg.on [data-wnotrestored]")].map(e => e.textContent));
    check(line(w, "dangerous").box.on && nr.length === 1 && nr[0] === "1 choix précédent dans cette fenêtre n'a pas pu être repris : sa case est revenue à son réglage par défaut.", "6. a Build-step option changed: the line returns to its new default, and the window says 1 box could not be restored (r40) " + JSON.stringify(nr)); }
  await click(p, ".dx" ); await p.waitForTimeout(200);
  check(await p.evaluate(() => !document.querySelector("#dlg .dbox").classList.contains("wplanbox")), "7. the window's width class leaves with it (other windows unchanged)");
  await p.context().close();

  /* ---------- 9. (r40) the choices survive edits made elsewhere; what cannot be restored is said ---------- */
  { const q = await newPage(); const I = await setup(q); const P9 = I.pers;
    const nr = () => q.evaluate(() => [...document.querySelectorAll("#dlg.on [data-wnotrestored]")].map(e => e.textContent));
    const cancel = async () => { await q.evaluate(() => [...document.querySelectorAll("#dlg.on .dbtns button")].find(b => b.dataset.v === "false").click()); await q.waitForTimeout(250); };
    await openWin(q); let w = await W(q);
    if (!line(w, "personal").box.on) await click(q, '[data-wkeep="personal"]');
    await click(q, '[data-wline="personal"] [data-wq="list"]');
    for (const v of [P9[0], P9[1]]) await q.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "memories:" + v);
    await click(q, '[data-wline="intimate"] [data-wq="list"]'); await q.evaluate(k => document.querySelector(`#dlg.on [data-wrb="${k}"]`).click(), "appearance:" + I.iv);
    w = await W(q); check(/21 gardés sur 23/.test(line(w, "personal").txt) && line(w, "intimate").box.ind, "9. two personal memories and the intimate variant unticked " + JSON.stringify([line(w, "personal").txt, line(w, "intimate").txt]));
    await cancel();
    /* the summary edited, as typed */
    await q.evaluate(() => { go("identity"); const ta = document.querySelector('textarea[data-i="summary"]'); ta.value = (ta.value || "") + " Elle dessine."; ta.dispatchEvent(new Event("input", { bubbles: true })); ta.dispatchEvent(new Event("change", { bubbles: true })); });
    check(await q.evaluate(() => /Elle dessine\./.test(JSON.stringify(S.identities))), "9. the summary is edited in the character");
    await openWin(q); w = await W(q);
    check(line(w, "personal").box.ind && /21 gardés sur 23/.test(line(w, "personal").txt) && line(w, "intimate").box.ind && w.restored.length === 1 && !(await nr()).length, "9. summary edited: the unticked boxes are still unticked, said once (« repris »), no « not restored » line " + JSON.stringify([line(w, "personal").txt, w.restored]));
    check((await q.evaluate(() => document.querySelector('#dlg.on [data-witem="personal"] [data-wstate]').textContent)) === "⚠ gardé en partie dans le fichier (21 sur 23)", "9. the line's note says « in part »");
    let F9 = readCof(await builtCof(q, "r40-summary.cof"));
    check(!F9.mem[P9[0]] && !F9.mem[P9[1]] && P9.slice(2).every(v => F9.mem[v]) && !F9.app[I.iv] && F9.app[I.nv], "9. the built file: the two unticked memories and the unticked variant are not written, the rest is");
    /* one unticked memory deleted: the other stays unticked */
    await q.waitForTimeout(300); await q.evaluate(v => { delete S.memories[v]; for (const k of Object.keys(S.memPresets || {})) if (Array.isArray(S.memPresets[k])) S.memPresets[k] = S.memPresets[k].filter(x => x !== v); }, P9[0]);
    await openWin(q); w = await W(q);
    check(line(w, "personal").box.ind && /21 gardés sur 22/.test(line(w, "personal").txt) && !(await nr()).length, "9. one unticked memory deleted: the other stays unticked (21 kept of 22), nothing « not restored » " + line(w, "personal").txt);
    await cancel();
    /* a new personal memory: at its line's default, not written */
    const nv9 = await q.evaluate(() => { go("presets"); memNew("moment"); const v = Object.keys(S.memories).pop(); const m = S.memories[v]; m.label = "Nouveau souvenir personnel"; m.node.gist.fr = "TXT-nouveau."; m.node.visibility = "personal"; m.node.who = [{ identity: "self", shown: true }]; m.node.when = { age: { value: 31 } }; m.age = 31; return v; });
    { const okw = await openWin(q); const why = okw ? "" : await q.evaluate(() => [(document.querySelector("#dlg.on") || {}).innerText || "no dialog", ($("#buildLog") || {}).textContent || ""].join(" / ")); check(okw, "9. the window opens after a memory is added " + why + " " + errors.slice(-3).join(" | ")); } w = await W(q);
    check(line(w, "personal").box.ind && /21 gardés sur 23/.test(line(w, "personal").txt), "9. a new personal memory: at the line's default (left out), the line « en partie » " + line(w, "personal").txt);
    F9 = readCof(await builtCof(q, "r40-new.cof"));
    check(!F9.mem[nv9] && !F9.mem[P9[1]] && P9.slice(2).every(v => F9.mem[v]), "9. the built file: the new personal memory is not written, nor the unticked one");
    /* « Tout public » switched: the intimate line returns to its default, said with the count */
    await q.waitForTimeout(300); await q.evaluate(() => { setPurge(true, purgeFlags().noRisk); });
    await openWin(q); w = await W(q); const n9 = await nr();
    check(!line(w, "intimate").box.on && !line(w, "intimate").box.ind && line(w, "personal").box.ind && n9.length === 1 && /^\d+ choix précédents dans cette fenêtre n'ont pas pu être repris : leurs cases sont revenues à leur réglage par défaut\.$/.test(n9[0]), "9. « Tout public »: the intimate line back to its default (unticked), the personal choices kept, one line with the count " + JSON.stringify(n9));
    check(await q.evaluate(() => ["en", "de", "es", "zh", "ja"].every(l => ["1 choix précédent dans cette fenêtre n'a pas pu être repris : sa case est revenue à son réglage par défaut.", "{n} choix précédents dans cette fenêtre n'ont pas pu être repris : leurs cases sont revenues à leur réglage par défaut."].every(k => I18N[l][k] && I18N[l][k] !== k && (k.includes("{n}") ? I18N[l][k].includes("{n}") : true)))), "9. the « not restored » line in the six languages");
    await cancel(); await q.context().close(); }
  /* hard rule 1: a restored « kept » never keeps what the minor strip removes */
  { const q = await newPage();
    const I = await q.evaluate(`(async([b64])=>{${R6.H}$("#b_imgfmt").value="keep";$("#b_maxside").value="0";go("presets");P.default.label="Base";await presetAgeChoose("default","adult");
      const x1=mem("moment","La nuit au port",26,{explicit:"intimate"},false,true);const x2=mem("moment","Le bain de minuit",27,{explicit:"intimate"},0,true);mem("moment","Le marché",30);renderPresets();setPurge(true,purgeFlags().noRisk);return {x1,x2}})(${JSON.stringify([PNG])})`);
    await openWin(q); let w = await W(q);
    if (line(w, "intimate").box && (!line(w, "intimate").box.on || line(w, "intimate").box.ind)) { await click(q, '[data-wkeep="intimate"]'); if (!(await W(q)).lines.find(l => l.k === "intimate").box.on) await click(q, '[data-wkeep="intimate"]'); }
    check(!line(w, "intimate").box.on, "9. hard rule 1: « Tout public » set, the intimate line starts unticked; the author ticks it");
    w = await W(q); check(line(w, "intimate").box && line(w, "intimate").box.on && !line(w, "intimate").box.ind, "9. hard rule 1: the intimate line ticked with an adult preset " + JSON.stringify(w.lines.map(l => [l.k, l.box])));
    await q.evaluate(() => [...document.querySelectorAll("#dlg.on .dbtns button")].find(b => b.dataset.v === "false").click()); await q.waitForTimeout(250);
    const cls = await q.evaluate(async () => { const P = S.presets.default; ageTouched("default"); P.age_override = 16; delete P._ageless; P._ageBasis = "declared"; renderPresets(); return presetAgeState("default").cls; });
    check(cls === "minor", "9. hard rule 1: the only preset is now « Mineur » (" + cls + ")");
    q.dialogs = []; q.on("dialog", d => q.dialogs.push(d.message()));
    check(await openWin(q), "9. hard rule 1: the window opens " + JSON.stringify(q.dialogs)); w = await W(q);
    check(!w.lines.some(l => l.k === "intimate") && w.lines.some(l => l.k === "minoronly" && l.f === "1"), "9. hard rule 1: the intimate line gives way to the « Non écrit » line, whatever was restored " + JSON.stringify(w.lines.map(l => l.k)));
    const F = readCof(await builtCof(q, "r40-minor.cof"));
    check(!F.mem[I.x1] && !F.mem[I.x2] && Object.values(F.mem).every(m => !m.nudity && !m.explicit) && Object.keys(F.mem).length === 1, "9. hard rule 1: nothing intimate, nude or explicit is written " + JSON.stringify([Object.keys(F.app), Object.keys(F.mem)]));
    await q.context().close(); }

  /* ---------- 7. sizes and languages ---------- */
  for (const [vw, vh] of [[1400, 900], [390, 844]]) {
    const q = await newPage(null, vw, vh); await setup(q); await openWin(q);
    await click(q, '[data-wline="personal"] [data-wq="list"]');
    const m = await q.evaluate(() => { const bx = document.querySelector("#dlg.on .dbox"); const r = bx.getBoundingClientRect(); const ok = document.querySelector('#dlg.on .dbtns button.primary[data-v="true"]'); ok.scrollIntoView({ block: "nearest" }); const o = ok.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), vh: innerHeight, vw: innerWidth, sw: document.documentElement.scrollWidth, bsw: bx.scrollWidth, bcw: bx.clientWidth, okIn: o.bottom <= innerHeight + 1 && o.top >= 0, rows: (e => e ? [e.scrollHeight, e.clientHeight] : null)(bx.querySelector(".wrows")), cut: [...bx.querySelectorAll(".tt,.tx")].filter(e => e.scrollWidth > e.clientWidth + 1).length }; });
    check(m.sw <= m.vw && m.bsw <= m.bcw + 1 && m.cut === 0, `7. ${vw} px: no horizontal overflow ` + JSON.stringify(m));
    check(m.h <= m.vh && m.okIn, `7. ${vw} px: never taller than the screen; « Confirmer et construire » reachable`);
    check(vw >= 900 ? m.w === 840 : m.w <= vw && m.w >= vw * 0.9 - 2, `7. ${vw} px: the window's width (${m.w})`);
    await q.context().close();
  }
  const q = await newPage(null, 1400, 900, "en");
  const langs = await q.evaluate(() => { const keys = [PLAN_F1, PLAN_F2, PLAN_GO_NOTE, PLAN_RESTORED, ...Object.values(PLAN_WHY), "Pourquoi ?", "Lesquels ?", "Replier", "Garder dans ce .cof : {t}", "Page précédente", "Page suivante", "{a}–{b} sur {n}", "1 décoché : il ne sera pas écrit dans ce .cof.", "{n} décochés : ils ne seront pas écrits dans ce .cof.", "1 gardé sur {n}", "{k} gardés sur {n}", "Y aller"];
    return ["en", "de", "es", "zh", "ja"].map(l => [l, keys.filter(k => !(I18N[l] && typeof I18N[l][k] === "string" && I18N[l][k] && I18N[l][k] !== k)).length, keys.length]); });
  check(langs.every(([, miss]) => miss === 0), "7. the six languages hold every new string " + JSON.stringify(langs));
  await setup(q); await openWin(q); const we = await W(q);
  check(we.frames[0].h === "Not written" && we.frames[1].h === "Sensitive: your choice — ticked box = kept" && we.lines.every(l => l.icons[0] === "why:Why?:false"), "7. English: the frames' titles and the icons' names " + JSON.stringify(we.frames.map(f => f.h)));
  await q.context().close();

  /* ---------- 8. nothing unticked: byte for byte as before ---------- */
  if (BB) {
    const sums = [];
    for (const base of [B, BB]) { const r = await newPage(base); await setup(r); await r.evaluate(() => { S.id = "01JDTEST0000000000000000AA"; }); await openWin(r);
      const g = await builtCof(r, base === B ? "same-new.cof" : "same-base.cof"); sums.push(readCof(g)); await r.context().close(); }
    const norm = m => Object.fromEntries(Object.entries(m.members).filter(([n]) => n !== "manifest.json"));
    /* the two intended differences with 1e6142a, and nothing else (review r36, S-2) */
    const intended = (nw, bs) => { const a = JSON.parse(JSON.stringify(nw)), b = JSON.parse(JSON.stringify(bs));
      if (process.env.LOT2_BASE_SAME) return JSON.stringify(a) === JSON.stringify(b);   /* a base from this lot (LOT2_BASE_SAME=1): no difference at all but ids and build times */
      if (b.metadata && JSON.stringify(b.metadata["dc:creator"]) === '[""]' && !(a.metadata && "dc:creator" in a.metadata)) delete b.metadata["dc:creator"];
      if (Object.keys(a.identities || {}).length > 1) {
        /* review r37 (S-a): the per-character tags tolerated only as the builder writes them — each character's flags and manual tags a part of
           the file's, and together exactly the file's (the rule of audit n° 7); the base carries none */
        const root = a.tags || {}, set = x => new Set((x || []).filter(v => v !== "none")), eq = (x, y) => x.size === y.size && [...x].every(v => y.has(v));
        const ids = Object.values(a.identities || {}).filter(I => I && typeof I === "object"), uc = new Set(), um = new Set();
        for (const I of ids) { const tc = set((I.tags || {}).content), tm = set((I.tags || {}).manual); if (![...tc].every(v => set(root.content).has(v)) || ![...tm].every(v => set(root.manual).has(v))) return false; tc.forEach(v => uc.add(v)); tm.forEach(v => um.add(v)); }
        if (!eq(uc, set(root.content)) || !eq(um, set(root.manual))) return false;
        if (Object.values(b.identities || {}).some(I => I && I.tags)) return false;
        for (const I of [...ids, ...Object.values(b.identities || {})]) if (I && typeof I === "object") delete I.tags; }
      return JSON.stringify(a) === JSON.stringify(b); };
    check(JSON.stringify(norm(sums[0])) === JSON.stringify(norm(sums[1])) && intended(sums[0].man, sums[1].man), "8. nothing unticked (the scenario): every member identical, byte for byte, to the published builder (1e6142a); the manifest too, but for its id, build times and the two named differences");
    /* the examples: opened, built with the window confirmed as it opens — byte for byte as before */
    for (const ex of ["03-clara-photos", "04-martien", "06-homme-medieval", "10-clara-mercier", "11-duo-clara-martien"]) {
      const d = path.join(WORK, "ex-" + ex); fs.rmSync(d, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "spec/examples", ex), d, { recursive: true });
      const cof = path.join(WORK, ex + ".cof"); spawnSync("python3", ["-m", "cof_cli.cli", "pack", d, "-o", cof, "--force"], { cwd: path.join(ROOT, "cli"), encoding: "utf8", env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: "1" }) });
      if (!fs.existsSync(cof)) { check(false, "8. " + ex + ": packed"); continue; }
      const got = [];
      for (const base of [B, BB]) { const r = await newPage(base); await r.evaluate(() => { window.__prev = S.loadedManifest; }); await r.setInputFiles("#fileOpen", cof); await r.waitForFunction(() => S.loadedManifest !== window.__prev && !document.getElementById("busy").classList.contains("on"), null, { timeout: 120000 }); await r.waitForTimeout(500);
        await r.evaluate(() => { S._backstageOk = new Set(backstage().map(([c, v]) => c + ":" + v)); }).catch(() => {});
        if (!(await openWin(r))) { got.push(null); await r.context().close(); continue; }
        const g = await builtCof(r, ex + (base === B ? "-new" : "-base") + ".cof"); got.push(readCof(g)); await r.context().close(); }
      check(got[0] && got[1] && JSON.stringify(norm(got[0])) === JSON.stringify(norm(got[1])) && intended(got[0].man, got[1].man), "8. example " + ex + ": built byte for byte as by the published builder (1e6142a), but for id, build times and the two named differences");
    }
  } else console.log("skip 8. (LOT2_BASE_ROOT not given)");

  check(errors.length === 0, "no page errors " + errors.slice(0, 3).join(" | "));
  await browser.close(); srv.close(); if (srvB) srvB.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
