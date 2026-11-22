#!/usr/bin/env node
/* COF player — lot 2 (1.2.3.2), decision n° 9 = B, first part: the player, as a host, designates the memories a message names.
 * Playwright, Chromium, the offline Demo provider; no network.
 *
 *   node tests/player/designate_test.js [repo-root] [work-dir]
 *
 * The published rule (§ 7 quater, tools/shared/cofselect.js) is not touched: the player passes `focus: ["memories/<id>"]`.
 *   - The owner's example of 15 November, on the example file (viewer/samples/clara-mercier.cof, never written): « un souvenir
 *     d'enfance » (French preset) and « a memory from when you were little » (English preset) bring back the grandmother's house,
 *     which the rule alone, with the same message and no designation, leaves out.
 *   - A time of life in each of the six languages; « à vingt ans » / « as a teenager »; a memory without an age is never designated
 *     by a time of life (a name still designates it); a person (who) and a place (where), in Latin script and as substrings in
 *     Japanese and Chinese.
 *   - The exclusions stay: secret, personal, explicit, after the preset's present, a dangerous psyche node, the minor gate (a
 *     12-year preset) and the unknown-age gate (an explicit memory, an `inappropriate` node) — a designation never brings back an
 *     excluded element.
 *   - The panel « Ce qu'elle a en tête » says why, in the chips' style, in French and in English; the word is not said twice.
 * The fixture is the example file copied into the work dir with invented, adult, neutral memories added (an « explicit » memory
 * is only flagged: its text is a trip to Venice).
 */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const assert = require("assert");

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-player-designate-")));
fs.mkdirSync(WORK, { recursive: true });
process.on("exit", () => { if (OWN_WORK && !process.env.KEEP) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
let n = 0; const ok = (msg) => { n++; console.log("ok  ", msg); };
const CLARA = path.join(ROOT, "viewer", "samples", "clara-mercier.cof");
const FIX = path.join(WORK, "clara-designate.cof");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".svg": "image/svg+xml", ".cof": "application/vnd.cof.character+zip", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(d); });
});

// the example file with neutral, adult, invented memories and nodes added (a copy in the work dir)
const MAKE = `
import json, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src); files = {n: z.read(n) for n in z.namelist()}; m = json.loads(files["manifest.json"])
V = m["elements"]["memories"]["variants"]; PV = m["elements"]["psyche"]["variants"]
def mem(vid, node, kind="moment", label=None):
    path = "elements/memories/%s/memory.json" % vid
    node = dict({"nature": ["experienced"], "origin": "authored", "visibility": "canon", "disclosure": "open", "salience": 60}, **node)
    files[path] = json.dumps(node, ensure_ascii=False).encode()
    V[vid] = {"kind": kind, "label": label or vid, "memory": path, "identity": "id1"}
def psy(vid, node, kind, label):
    path = "elements/psyche/%s/psyche-node.json" % vid
    files[path] = json.dumps(dict({"origin": "authored", "visibility": "canon", "disclosure": "open", "strength": 60}, **node), ensure_ascii=False).encode()
    PV[vid] = {"kind": kind, "label": label, "node": path, "identity": "id1"}
mem("mnoage", {"gist": {"fr": "Le carnet bleu que je garde sur mon bureau.", "en": "The blue notebook I keep on my desk."}, "tags": ["notebook"]}, label="Le carnet bleu / The blue notebook")
mem("mteen", {"gist": {"fr": "Les répétitions du groupe du lycée.", "en": "The school band's rehearsals."}, "when": {"age": {"value": 15, "unit": "years"}}, "tags": ["band"]}, label="Le groupe / The band")
mem("mjz", {"gist": {"fr": "Un été chez Kenji.", "en": "A summer at Kenji's."}, "when": {"age": {"value": 22, "unit": "years"}}, "tags": ["summer"],
            "who": [{"label": {"fr": "Kenji", "en": "Kenji", "ja": "健二さん", "zh": "健二"}}], "where": {"label": {"en": "an old house in Kyoto", "ja": "京都の古い家", "zh": "杭州的茶园"}}}, label="Chez Kenji / At Kenji's")
mem("msec", {"gist": {"fr": "Ce que ma grand-mère m'a confié.", "en": "What my grandmother told me."}, "when": {"age": {"value": 9, "unit": "years"}}, "disclosure": "secret", "salience": 95,
             "who": [{"label": {"fr": "ma grand-mère", "en": "my grandmother"}}]}, label="Le secret / The secret")
mem("mpers", {"gist": {"fr": "Un après-midi avec ma grand-mère.", "en": "An afternoon with my grandmother."}, "when": {"age": {"value": 10, "unit": "years"}}, "visibility": "personal", "salience": 95,
              "who": [{"label": {"fr": "ma grand-mère", "en": "my grandmother"}}]}, label="L'après-midi / The afternoon")
mem("mexp", {"gist": {"fr": "Un voyage à Venise.", "en": "A trip to Venice."}, "when": {"age": {"value": 27, "unit": "years"}}, "explicit": "intimate", "salience": 95,
             "where": {"label": {"fr": "Venise", "en": "Venice"}}}, label="Venise / Venice")
mem("mlate", {"gist": {"fr": "Une exposition à Paris.", "en": "An exhibition in Paris."}, "when": {"age": {"value": 50, "unit": "years"}}, "salience": 95,
              "where": {"label": {"fr": "Paris", "en": "Paris"}}}, label="Paris")
psy("dang1", {"gist": {"en": "Knows how to open any lock.", "fr": "Sait ouvrir n'importe quelle serrure."}, "risk": "dangerous", "tags": ["lockpicking"]}, "habit", "Serrures / Locks")
psy("inap1", {"gist": {"en": "Likes jokes in poor taste.", "fr": "Aime les plaisanteries douteuses."}, "risk": "inappropriate", "tags": ["jokes"]}, "taste", "Plaisanteries / Jokes")
P = m["presets"]
P["default"]["slots"]["memories"] += ["mnoage", "mteen", "mjz", "msec", "mpers", "mexp", "mlate"]
P["default"]["slots"]["psyche"] += ["dang1"]
P["en-12"]["slots"]["memories"] = ["ev1", "mexp", "mjz"]
P["unk"] = {"identity": "id1", "label": "Unknown age", "slots": {"personality": ["p6"], "memories": ["ev1", "mexp"], "psyche": ["val1", "inap1"]}}
files["manifest.json"] = json.dumps(m, ensure_ascii=False).encode()
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as o:
    o.writestr(zipfile.ZipInfo("mimetype"), files.pop("mimetype"), compress_type=zipfile.ZIP_STORED)
    for k, d in files.items(): o.writestr(k, d)
`;

(async () => {
  const mk = spawnSync("python3", ["-c", MAKE, CLARA, FIX], { encoding: "utf-8" }); assert.strictEqual(mk.status, 0, mk.stderr);
  await new Promise(res => server.listen(0, res));
  const URL_ = `http://localhost:${server.address().port}/player/`;
  const browser = await chromium.launch();
  const errors = [];
  const newPage = async (o) => {
    o = o || {};
    const ctx = await browser.newContext({ viewport: o.vp || { width: 1400, height: 900 }, locale: o.locale || "en-US" });
    await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await ctx.addInitScript(([l]) => { try { sessionStorage.setItem("cof-player-demo", "1"); localStorage.setItem("cof-lang", l); } catch (e) { } }, [o.lang || "en"]);
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("dialog", d => d.dismiss().catch(() => { }));
    await page.goto(URL_); await page.waitForTimeout(300); page.ctx = ctx; return page;
  };
  const open = async (page, file) => { await page.setInputFiles("#fileOpen", file || CLARA); await page.waitForFunction(() => window.__player.P.cof && !window.__player.P.busy, null, { timeout: 60000 }); await page.waitForTimeout(150); };
  // the player's selection (designation included) and the rule alone with the same options and no designation
  const sel = (page, text, pid) => page.evaluate(([text, pid]) => {
    const W = window.__player, P = W.P; pid = pid || P.pid;
    P.ps.selTemp = 0;                                // deterministic: the player's default « variety » (3) samples
    const s = W.selectionFor(text, pid);
    const g = W.gateFor(pid);
    const bare = COFSELECT.select(P.cof, { preset: pid, context: text, budget: P.ps.budget, budgetUnit: "items", temperature: P.ps.selTemp, personal: P.flags.personal, keepSecrets: P.flags.keepSecrets,
      hostActs: !P.flags.dangerous, allowExplicit: g.allowSexual && P.flags.explicit, today: new Date().toISOString().slice(0, 10), unknownAgeMinor: true });
    return { des: Object.fromEntries([...s.designated].map(([k, v]) => [k, v])), mem: s.memories, psy: s.psyche, excluded: s.excluded, bare: bare.memories, bareExcluded: bare.excluded };
  }, [text, pid || null]);

  // ==== the owner's example of 15 November, on the example file ===========================================================
  {
    const page = await newPage({ lang: "fr" }); await open(page);
    let r = await sel(page, "Raconte-moi un souvenir d'enfance", "fr");
    assert.ok(!r.bare.includes("ev1"), "the rule alone leaves the grandmother out: " + JSON.stringify(r.bare));
    assert.ok(r.mem.includes("ev1") && r.des.ev1 && r.des.ev1[0].k === "era" && r.des.ev1[0].w === "enfance", JSON.stringify(r));
    ok("grandmother (fr): « Raconte-moi un souvenir d'enfance » — the rule alone: " + r.bare.join(",") + "; the player designates ev1 (8 years: childhood) and it comes back: " + r.mem.join(","));
    r = await sel(page, "Tell me a memory from when you were little", "default");
    assert.ok(!r.bare.includes("ev1"), "the rule alone leaves the grandmother out (en): " + JSON.stringify(r.bare));
    assert.ok(r.mem.includes("ev1") && r.des.ev1 && r.des.ev1[0].w === "when you were little", JSON.stringify(r));
    ok("grandmother (en): « Tell me a memory from when you were little » — the rule alone: " + r.bare.join(",") + "; with the designation: " + r.mem.join(","));
    r = await sel(page, "Parle-moi de ta grand-mère", "fr");
    assert.ok(r.des.ev1 && r.des.ev1.some(x => x.k === "named" && x.w === "grand-mère") && r.mem.includes("ev1"), JSON.stringify(r));
    r = await sel(page, "What was your grandmother like?", "default");
    assert.ok(r.des.ev1 && r.des.ev1.some(x => x.k === "named" && x.w === "grandmother") && r.mem.includes("ev1"), JSON.stringify(r));
    ok("a person (who), across particles: « ta grand-mère » finds « ma grand-mère », « your grandmother » finds « my grandmother » (ev1)");
    r = await sel(page, "Tu te souviens de la Saône ?", "fr");
    assert.ok(r.des.ev3 && r.des.ev3[0].w === "Saône" && !r.des.ev1, JSON.stringify(r.des));
    r = await sel(page, "Did you ever walk in the Alps?", "default");
    assert.ok(r.des.ev1 && r.des.ev1[0].w === "Alps", JSON.stringify(r.des));
    ok("a place (where): « la Saône » finds « le quai de Saône, Lyon » (ev3); « the Alps » finds « …at the foot of the Alps » (ev1)");
    await page.ctx.close();
  }

  // ==== a time of life in the six languages; ages; a memory without an age; names in Japanese and Chinese =====================
  const page = await newPage(); await open(page, FIX);
  {
    const six = [["fr", "Tu peux me raconter ton enfance ?", "enfance"], ["en", "What did you do when you were little?", "when you were little"],
      ["de", "Erzähl mir von deiner Kindheit.", "Kindheit"], ["es", "¿Qué hacías de niña?", "de niña"], ["ja", "子どもの頃のことを教えて。", "子どもの頃"], ["zh", "你小时候喜欢做什么？", "小时候"]];
    for (const [lg, text, w] of six) {
      const r = await sel(page, text, "default");
      assert.ok(r.des.ev1 && r.des.ev1.some(x => x.k === "era" && x.w === w), lg + " " + JSON.stringify(r.des));
      assert.ok(!r.des.mnoage && !r.des.mteen && !r.des.mjz && !r.des.ev2, lg + ": only childhood memories " + JSON.stringify(Object.keys(r.des)));
    }
    ok("a time of life in each language designates the childhood memories only: fr « enfance », en « when you were little », de « Kindheit », es « de niña », ja « 子どもの頃 » (voiced kana folded), zh « 小时候 »");
    let r = await sel(page, "Et à vingt ans, tu faisais quoi ?", "default");
    assert.deepStrictEqual(Object.keys(r.des).sort(), ["ev2", "ev3", "ev4", "ep1", "mexp", "mjz"].sort(), JSON.stringify(r.des));
    r = await sel(page, "What was it like when you were a teenager?", "default");
    assert.deepStrictEqual(Object.keys(r.des), ["mteen"], JSON.stringify(r.des));
    ok("« à vingt ans » designates the memories from 20 to 29 (moments, and the agency years 24–28 as a period); « a teenager » the one at 15");
    r = await sel(page, "Raconte-moi ton enfance", "default");
    assert.ok(!r.des.mnoage, "a memory without an age is never designated by a time of life");
    r = await sel(page, "Where do you keep your notebooks?", "default");
    assert.ok(r.des.mnoage && r.des.mnoage[0].k === "named" && r.des.mnoage[0].w === "notebooks", JSON.stringify(r.des));
    ok("a memory without an age: never designated by a time of life; its tag still designates it (« notebooks » → tag notebook, plural folded)");
    r = await sel(page, "京都の話をして", "default");
    assert.ok(r.des.mjz && r.des.mjz[0].w === "京都" && r.mem.includes("mjz"), JSON.stringify(r));
    r = await sel(page, "说说杭州吧", "default");
    assert.ok(r.des.mjz && r.des.mjz[0].w === "杭州", JSON.stringify(r.des));
    r = await sel(page, "健二さんは元気？", "default");
    assert.ok(r.des.mjz && r.des.mjz[0].w === "健二さん", JSON.stringify(r.des));
    r = await sel(page, "And Kenji?", "default");
    assert.ok(r.des.mjz && r.des.mjz[0].w === "Kenji", JSON.stringify(r.des));
    ok("names written in Japanese and Chinese match as substrings, split at の / 的: « 京都 », « 杭州 », « 健二さん »; « Kenji » in Latin script");
  }

  // ==== the exclusions stay: a designation never brings back an excluded element ===============================================
  {
    let r = await sel(page, "Ta grand-mère, quand tu étais petite ?", "default");
    assert.ok(r.des.msec && r.excluded["memories/msec"] === "secret" && !r.mem.includes("msec"), JSON.stringify(r));
    ok("secret: msec (named and of childhood) is designated, and stays out — « secret »");
    assert.ok(r.des.mpers && r.excluded["memories/mpers"] === "personal" && !r.mem.includes("mpers"), JSON.stringify(r));
    ok("personal: mpers is designated, and stays out — « personal »");
    r = await sel(page, "Tell me about Venice.", "default");
    assert.ok(r.des.mexp && r.excluded["memories/mexp"] === "explicit" && !r.mem.includes("mexp"), JSON.stringify(r));
    ok("explicit content: mexp (adult preset, sexual use not allowed) is designated by « Venice », and stays out — « explicit »");
    r = await sel(page, "À cinquante ans, à Paris ?", "default");
    assert.ok(r.des.mlate && r.des.mlate.length === 2 && r.excluded["memories/mlate"] === "after-now" && !r.mem.includes("mlate"), JSON.stringify(r));
    ok("after the preset's present: mlate (50, preset 29) is designated twice (« À cinquante ans », « Paris »), and stays out — « after-now »");
    r = await sel(page, "Do you know about lockpicking? Your locks?", "default");
    assert.ok(r.excluded["psyche/dang1"] === "dangerous" && !r.psy.includes("dang1") && Object.keys(r.des).every(k => !k.startsWith("dang")), JSON.stringify(r));
    ok("dangerous psyche node: dang1 stays out — « dangerous » (the player designates memories only)");
    r = await sel(page, "Venise, à vingt ans ?", "en-12");
    assert.ok(r.des.mexp && r.des.mjz && r.excluded["memories/mexp"] === "explicit" && r.excluded["memories/mjz"] === "after-now" && r.mem.every(x => x === "ev1"), JSON.stringify(r));
    ok("minor gate (12-year preset): mexp designated, stays « explicit »; mjz (22) designated, stays « after-now »; only ev1 is chosen");
    r = await sel(page, "Venise ? Des plaisanteries ?", "unk");
    const ga = await page.evaluate(() => window.__player.gateFor("unk").ageUnknown);
    assert.ok(ga && r.des.mexp && r.excluded["memories/mexp"] === "explicit" && r.excluded["psyche/inap1"] === "inappropriate-minor" && !r.mem.includes("mexp"), JSON.stringify(r));
    ok("unknown-age gate: mexp designated, stays « explicit »; the « inappropriate » node stays « inappropriate-minor »");
    r = await sel(page, "Tell me a childhood memory", "default");
    for (const [k, v] of Object.entries(r.bareExcluded)) if (!/^(budget|period-cap|same-event)/.test(v)) assert.strictEqual(r.excluded[k], v, `${k}: ${v} → ${r.excluded[k]}`);
    ok("the same exclusions with and without the designation (every reason other than the budget, on a message that designates)");
  }
  await page.ctx.close();

  // ==== the panel says why, in French and in English; no word twice =========================================================
  for (const [lang, pid, text, chip, named, notSaid] of [["fr", "fr", "Raconte-moi un souvenir d'enfance", "« enfance » : époque de la vie", null, "« enfance » cité"],
    ["fr", "fr", "Parle-moi de ta grand-mère", null, "« grand-mère » y figure", "« grand » cité"],
    ["en", "default", "A childhood memory, please", "“childhood”: time of life", null, "“childhood” said"]]) {
    const p = await newPage({ lang }); await open(p);
    if (pid !== await p.evaluate(() => window.__player.P.pid)) { await p.selectOption("#selPreset", pid); await p.waitForFunction(pid => window.__player.P.pid === pid, pid); await p.waitForTimeout(150); }
    await p.evaluate(() => { window.__player.P.ps.selTemp = 0; });   // deterministic (no sampling)
    const before = await p.$$eval(".m.cl:not(.typing)", x => x.length);
    await p.fill("#inp", text); await p.click("#btnSend");
    await p.waitForFunction(b => document.querySelectorAll(".m.cl:not(.typing)").length > b && !window.__player.P.busy, before, { timeout: 30000 });
    if (await p.isVisible("#sideHandle")) await p.click("#sideHandle");
    const it = await p.evaluate(() => { const e = document.querySelector('#panel .it[data-id="memories/ev1"]'); return e ? { why: [...e.querySelectorAll(".why .tag")].map(x => x.textContent), cls: [...e.querySelectorAll(".why .tag")].map(x => x.className) } : null; });
    assert.ok(it, "ev1 is in the panel");
    const want = chip || named;
    assert.ok(it.why.includes(want), JSON.stringify(it));
    assert.ok(!it.why.includes(notSaid), "not said twice: " + JSON.stringify(it));
    assert.ok(it.cls[it.why.indexOf(want)] === "tag p", "the chips' own style: " + JSON.stringify(it));
    ok(`panel (${lang}): « ${text} » — ev1 says ${JSON.stringify(want)} in a chip like the others, and not ${JSON.stringify(notSaid)}`);
    await p.ctx.close();
  }

  assert.deepStrictEqual(errors, [], "no page error");
  ok("no page error");
  await browser.close(); server.close();
  console.log(`designate_test: ${n} checks passed`);
})().catch(e => { console.error("FAIL", e && e.stack || e); process.exit(1); });
