#!/usr/bin/env node
/* import/ — conversations the import's keyword pass flags (merge of lot 1 into lot 2, r35; hard rule 1).
   The import page now writes what `cof import` and the builder's import write: a conversation whose messages the keyword pass
   (CAI.contentPass) reads as sexual carries the tag « mentions:sexual » on its memory node. Lot 1's rule for a character with no adult
   preset (review 6 R-A): while « Ce preset est… » is not « Adulte » (« Mineur », or no age), such a conversation is not written at all,
   and one line under the control says so, in the builder's words, before anything is written; « Adulte » writes it, flagged.
   The texts are innocent (a kitten at the vet): the keyword pass reads « sex » in them (= cli/tests/test_flagged_conversations.py).
   C1 (review of the r35 merge): typed 30 / 15 / none × with / without the avatar × flagged / ordinary — the screen's « Adulte | Mineur »
   equals the file's reading, a typed age is written with or without the avatar, both command lines validate.
   Also (review 5, passed from lot 1): the tab title follows the page's language.
   Usage: node tests/builder/import_page_flagged_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-impflag-")));
const OWN_WORK = !process.argv[3];
process.on("exit", () => { if (OWN_WORK) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const PY = process.env.PYTHON || "python3";
const py = (args, cwd) => spawnSync(PY, args, { encoding: "utf8", cwd: cwd || path.join(ROOT, "cli") });
const REL = process.env.COF_REL_CLI && fs.existsSync(path.join(process.env.COF_REL_CLI, "cof_cli")) ? process.env.COF_REL_CLI : "";
const FACTS = `import json,sys,zipfile
z=zipfile.ZipFile(sys.argv[1]);m=json.loads(z.read("manifest.json"));V=((m.get("elements") or {}).get("memories") or {}).get("variants") or {}
out={"moments":{},"slots":((m["presets"]["default"].get("slots") or {}).get("memories")) or [],"names":z.namelist(),"age":m["presets"]["default"].get("age_override")}
for v,x in V.items():
  if x.get("kind")=="moment":
    n=json.loads(z.read(x["memory"]));out["moments"][v]={"tags":n.get("tags") or [],"label":x.get("label")}
print(json.dumps(out))`;
const facts = f => JSON.parse(py(["-c", FACTS, f]).stdout);
const valid = (f, cli) => { const c = path.join(WORK, "v-" + path.basename(f)); fs.copyFileSync(f, c); const r = py(["-m", "cof_cli.cli", "validate", c], cli); fs.rmSync(c, { force: true }); return r.status === 0 ? "OK" : (r.stdout + r.stderr).split("\n").filter(l => /ERROR/.test(l)).slice(0, 3).join(" | "); };
function chat(file, lines, day) {
  const out = [JSON.stringify({ chat_metadata: { integrity: "00000000-0000-4000-8000-000000000000" }, user_name: "unused", character_name: "unused" })];
  lines.forEach((x, i) => out.push(JSON.stringify({ name: i % 2 ? "Sam" : "Wren Calloway", is_user: !!(i % 2), is_system: false, send_date: `2026-11-${day}T18:0${i}:00.000Z`, mes: x, extra: {} })));
  fs.writeFileSync(file, out.join("\n") + "\n"); return file;
}
const A = chat(path.join(WORK, "a.jsonl"), ["The vet says we cannot tell the kitten's sex yet.", "Then we wait.", "We wait, and we name it later."], "06");
const B = chat(path.join(WORK, "b.jsonl"), ["The orchard needs pruning before the frost.", "Can I help?", "Bring the ladder, then."], "07");
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  await new Promise(r => server.listen(0, r)); const BASE = `http://localhost:${server.address().port}/import/`;
  const browser = await chromium.launch(); const errors = [];
  const newPage = async lang => { const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept().catch(() => {}));
    await p.addInitScript(l => { try { localStorage.setItem("cofi-lang", l); } catch (e) {} }, lang); await p.goto(BASE); await p.waitForTimeout(400); return p; };
  const confirmRecall = async p => { for (let i = 0; i < 20; i++) { if (await p.evaluate(() => { const d = document.querySelector("#askBox.on"); return !!d; })) { await p.click('#askBox [data-ask="1"]'); return true; } await p.waitForTimeout(50); } return false; };
  const download = async (p, name) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }), p.click("#dlMine").then(() => confirmRecall(p))]); const out = path.join(WORK, name); await d.saveAs(out); return out; };
  const line = p => p.evaluate(() => { const e = document.getElementById("ageFlag"); return e && !e.hidden ? e.textContent : null; });

  /* review 5 (passed from lot 1): the tab title follows the page's language */
  { const titles = {}; for (const l of ["fr", "en", "de", "es", "zh", "ja"]) { const q = await newPage(l); titles[l] = await q.title(); await q.context().close(); }
    check(titles.fr === "Sauvez vos personnages Character.AI · COF" && titles.en === "Save your Character.AI bots · COF" && titles.de.startsWith("Retten Sie") && new Set(Object.values(titles)).size === 6, "the tab title in the page's language " + JSON.stringify(titles)); }
  const p = await newPage("fr");
  await p.setInputFiles("#file", [A, B]); await p.waitForFunction(() => window.cofImport.ST.ready, null, { timeout: 15000 }); await p.waitForTimeout(300);
  await p.fill("#name", "Wren Calloway");
  check(await line(p) === null, "« Adulte » (the default): no line — the flagged conversation is written, flagged");
  { const cfl = await p.evaluate(() => (document.querySelector("[data-chatflags]") || {}).textContent || "");
    check(/sexuel \(marqué sur la conversation ; pas dans le contenu signalé du fichier\)/.test(cfl) && !/sexuel \(non écrit dans le fichier\)/.test(cfl), "m-4 (review of the r35 merge): « Vos conversations mentionnent : sexuel (marqué sur la conversation ; pas dans le contenu signalé du fichier) » — " + cfl); }
  const fa = await download(p, "adult.cof"), FA = facts(fa);
  const flagged = Object.values(FA.moments).filter(x => x.tags.includes("mentions:sexual"));
  check(Object.keys(FA.moments).length === 2 && flagged.length === 1 && valid(fa, path.join(ROOT, "cli")) === "OK" && (!REL || valid(fa, REL) === "OK"),
    "« Adulte »: both conversations written, the flagged one carries « mentions:sexual » (as cof import writes it); both command lines validate " + JSON.stringify(FA.moments));
  await p.click('#ageSeg [data-agecls="minor"]'); await p.waitForTimeout(200);
  const L = await line(p);
  check(L === "⚠ Aucun preset écrit n'est « Adulte » : 1 souvenir, image ou conversation nu, intime ou explicite n'est pas écrit. Pour le garder, déclarez un preset « Adulte ».", "« Mineur »: one line under the control, the builder's words, before anything is written — " + L);
  const fm = await download(p, "minor.cof"), FM = facts(fm);
  const leak = FM.names.some(n => /chat-\d+\.md$/.test(n) && /kitten's sex/.test(py(["-c", "import sys,zipfile;sys.stdout.write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]).decode())", fm, n]).stdout));
  check(Object.keys(FM.moments).length === 1 && !Object.values(FM.moments).some(x => x.tags.includes("mentions:sexual")) && !leak && FM.age == null && valid(fm, path.join(ROOT, "cli")) === "OK" && (!REL || valid(fm, REL) === "OK"),
    "« Mineur » (no age in the file): the flagged conversation is not written at all — no node, no transcript; the other one is; both command lines validate " + JSON.stringify([FM.moments, FM.age]));
  await p.click('#ageSeg [data-agecls="adult"]'); await p.waitForTimeout(200);
  check(await line(p) === null, "back to « Adulte »: the line goes");
  for (const l of ["en", "de", "es", "zh", "ja"]) { await p.evaluate(l => { const s = document.getElementById("lang"); if (s) { s.value = l; s.dispatchEvent(new Event("change")); } }, l); }
  await p.click('#ageSeg [data-agecls="minor"]'); await p.waitForTimeout(200);
  const ja = await line(p);
  check(ja && !/souvenir/.test(ja) && /1/.test(ja), "the line in another language (the builder's translation, copied by gen.py): " + ja);
  await p.context().close();

  /* review of the r35 merge (C1): what the screen says is what the file says — a typed age is written whether or not the avatar is
     imported. Every combination: typed 30 / 15 / none × with / without the avatar × a flagged conversation / an ordinary one. The file
     validates with both command lines; the page's « Adulte | Mineur » equals the file's reading (cof info: an age of 18 or more =
     adult); the flagged conversation is written only when that reading is adult. */
  const CARD = path.join(ROOT, "tests", "fixtures", "platform-import", "caitools-card.png");
  const INFO = f => JSON.parse(py(["-m", "cof_cli.cli", "info", f]).stdout || "{}");
  for (const typed of ["30", "15", ""]) for (const noav of [false, true]) for (const flagged of [true, false]) {
    const tag = `typed ${typed || "none"}, ${noav ? "without" : "with"} the avatar, ${flagged ? "flagged" : "ordinary"} conversation`;
    const q = await newPage("fr");
    await q.setInputFiles("#file", [CARD, flagged ? A : B]); await q.waitForFunction(() => window.cofImport.ST.ready, null, { timeout: 15000 }); await q.waitForTimeout(300);
    if (typed) { await q.fill("#age", typed); await q.dispatchEvent("#age", "input"); }
    if (noav) { await q.check("#noav"); await q.dispatchEvent("#noav", "change"); }
    await q.waitForTimeout(200);
    const cls = await q.evaluate(() => { const b = document.querySelector('#ageSeg [aria-checked="true"]'); return b ? b.dataset.agecls : null; });
    let f = null; try { f = await download(q, `c1-${typed || "none"}-${noav ? "noav" : "av"}-${flagged ? "f" : "o"}.cof`); } catch (e) { f = null; }
    const F = f ? facts(f) : null, I = f ? INFO(f) : {}, age = I.age ? Object.values(I.age)[0] : undefined;
    const fileAdult = typeof age === "number" && age >= 18, flagWritten = F ? Object.values(F.moments).some(x => x.tags.includes("mentions:sexual")) : null;
    check(f && valid(f, path.join(ROOT, "cli")) === "OK" && (!REL || valid(f, REL) === "OK") && (cls === "adult") === fileAdult && flagWritten === (flagged && fileAdult) && (!typed || age === Number(typed)),
      `C1 ${tag}: the screen says « ${cls} », the file reads ${age === null || age === undefined ? "no age" : age}; the flagged conversation ${flagged ? (flagWritten ? "written" : "not written") : "—"}; both command lines validate`);
    await q.context().close();
  }
  check(!errors.length, "no page error " + JSON.stringify(errors));
  await browser.close(); server.close();
  console.log(ok ? "\nimport page, flagged conversations: all passed" : "\nimport page, flagged conversations: FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
