#!/usr/bin/env node
/* Builder (lot 3, review of 30 Nov., F1 — the twin of `cof merge`): « Importer un personnage (.cof) » (#fileMerge) renames the
   imported file's asset ids that collide with the open file's, and the voice profiles follow for their samples and engines' files —
   but a profile's `consent_asset` (voice-profile.schema.json: the asset that records the speaker's consent) was kept as read, so the
   imported character's voice named the OPEN character's consent record. Now it follows the same renames.
   Scenario: example 10 (Clara) and a copy renamed « Mara Vidal » whose files have other bytes (same ids and paths), every voice profile
   naming its own first sample as `consent_asset`; open Clara, import Mara, build; each built profile names its own sample, and Mara's
   record is Mara's bytes. Reference bookkeeping only: the manifest's `rights` and each identity's consent are compared with the
   build of the same merge without `consent_asset`.
   Usage: node tests/builder/merge_consent_asset_test.js [repo-root] [work-dir]. Exit code 1 on failure. */
const fs = require("fs"), path = require("path"), http = require("http"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(require("os").tmpdir(), "cof-merge-consent-")));
const OWN_WORK = !process.argv[3];
process.on("exit", () => { if (OWN_WORK) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const py = (args, cwd) => spawnSync(process.env.PYTHON || "python3", args, { encoding: "utf8", cwd: cwd || path.join(ROOT, "cli"), maxBuffer: 1 << 26 });
fs.mkdirSync(WORK, { recursive: true });
/* the two sources, made by the cli test's own helper (cli/tests/test_merge_voice_consent_asset.py) */
const sources = consent => { const d = path.join(WORK, consent ? "with" : "without"); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d);
  const r = py(["-c", "import sys;from pathlib import Path;sys.path.insert(0,'tests');import test_merge_voice_consent_asset as T;a,b=T._sources(Path(sys.argv[1]),sys.argv[2]=='1');print(a);print(b)", d, consent ? "1" : "0"]);
  if (r.status !== 0) throw new Error(r.stdout + r.stderr); return r.stdout.trim().split("\n").slice(-2); };
/* what the built file says: per voice variant, its identity's name, the profile's first sample, consent_asset and whether that asset is Mara's bytes */
const facts = f => JSON.parse(py(["-c", `import json,sys,zipfile
z=zipfile.ZipFile(sys.argv[1]);m=json.loads(z.read("manifest.json"));A={a["id"]:a for a in m["assets"]}
names={i:x.get("name") for i,x in (m.get("identities") or {}).items()};rows=[]
for vid,v in m["elements"].get("voice",{}).get("variants",{}).items():
    if not v.get("profile"): continue
    p=json.loads(z.read(v["profile"]));ca=p.get("consent_asset");s0=(p.get("samples") or [{}])[0].get("id")
    rows.append({"vid":vid,"who":names.get(v.get("identity")),"s0":s0,"ca":ca,"inVariant":ca in (v.get("samples") or []),"mara":bool(ca in A and A[ca].get("path") and z.read(A[ca]["path"]).endswith(b"\\0other"))})
print(json.dumps({"rows":rows,"rights":m.get("rights"),"consent":{i:x.get("consent") for i,x in (m.get("identities") or {}).items()},"names":sorted(names.values())}))`, f]).stdout || "{}");
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}/builder/`;
  const browser = await chromium.launch(); const errors = [];
  const run = async (tag, first, other) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); localStorage.setItem("cof-mode", "advanced"); } } catch (e) {} window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () {}; });
    const p = await ctx.newPage(); const dialogs = []; p.on("pageerror", e => errors.push(tag + ": " + e.message)); p.on("dialog", d => { dialogs.push(d.message()); d.accept().catch(() => {}); });
    await p.goto(BASE + "?nowelcome"); await p.waitForTimeout(500);
    await p.setInputFiles("#fileOpen", first); await p.waitForFunction(() => S.loadedManifest, null, { timeout: 60000 }); await p.waitForTimeout(800);
    const n0 = await p.evaluate(() => Object.keys(S.presets).length); await p.setInputFiles("#fileMerge", other);
    await p.waitForFunction(n => Object.keys(S.presets).length >= n + 4, n0, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__dl.length = 0; go("build"); }); await p.click("#btnBuild");
    for (let i = 0; i < 4; i++) { const has = await p.waitForSelector("#dlg.on .dbtns .primary", { timeout: 15000 }).then(() => true).catch(() => false); if (!has) break; await p.click("#dlg.on .dbtns .primary"); await p.waitForTimeout(600); if (await p.evaluate(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"))) break; }
    await p.waitForFunction(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"), null, { timeout: 90000 }).catch(() => {});
    const b64 = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); if (!b) return ""; const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    const out = path.join(WORK, tag + ".cof"); if (b64) fs.writeFileSync(out, Buffer.from(b64, "base64"));
    await ctx.close();
    return { refused: dialogs.find(d => /Corrigez d'abord/.test(d)) || "", out: b64 ? out : "" };
  };
  const [ca, ma] = sources(true), [c0, m0] = sources(false);
  const r = await run("with", ca, ma), r0 = await run("without", c0, m0);
  check(!r.refused && r.out && !r0.refused && r0.out, "both merges are built " + r.refused.slice(0, 160) + r0.refused.slice(0, 160));
  if (r.out && r0.out) {
    const F = facts(r.out), F0 = facts(r0.out);
    check(JSON.stringify(F.names) === JSON.stringify(["Clara Mercier", "Mara Vidal"]), "two characters: " + JSON.stringify(F.names));
    const rows = F.rows || [], mara = rows.filter(x => x.who === "Mara Vidal"), clara = rows.filter(x => x.who === "Clara Mercier");
    check(mara.length >= 1 && clara.length >= 1, `voice profiles of both characters (${clara.length} + ${mara.length})`);
    check(rows.every(x => x.ca && x.ca === x.s0 && x.inVariant), "each profile's consent_asset is its own first sample, an asset of its own variant " + JSON.stringify(rows.filter(x => !(x.ca === x.s0 && x.inVariant)).slice(0, 3)));
    check(mara.every(x => x.mara) && clara.every(x => !x.mara), "Mara's consent record is Mara's bytes, Clara's is Clara's " + JSON.stringify(rows.filter(x => x.mara !== (x.who === "Mara Vidal")).slice(0, 3)));
    check(JSON.stringify(F.rights) === JSON.stringify(F0.rights) && JSON.stringify(F.consent) === JSON.stringify(F0.consent), "rights and each identity's consent: the same as the merge without consent_asset");
    check(/^OK/m.test(py(["-m", "cof_cli.cli", "validate", r.out]).stdout), "the merged file passes cof validate");
  }
  check(errors.length === 0, "no page errors " + errors.join(" | ").slice(0, 400));
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
