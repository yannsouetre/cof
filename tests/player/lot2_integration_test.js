#!/usr/bin/env node
/* COF player — integration of lot 2 (1.2.3.2): what the four branches needed once they lived together. Playwright, Chromium, the
 * offline Demo provider (COFAI.complete stubbed where a model's answer is needed); no network.
 *
 *   node tests/player/lot2_integration_test.js [repo-root] [work-dir]
 *
 *   h  « Intégrer en souvenir » and hard rule 1: in a preset of a minor (12), of unknown age, or a group with a minor, the prompt says
 *      the rule; a proposed memory or psyche revision whose text the intimate-word hint flags is dropped with ONE line and can never be
 *      ticked (nor an edited text the hint flags); an adult preset is unchanged (no rule line, nothing dropped). The revision note says
 *      that the preset lists both nodes, the author's and the new one (six languages).
 *   h2 (merge of the final lot 1, r35) « La conversation elle-même, en souvenir » writes the whole transcript: in such a preset, a
 *      conversation the broad pass flags is not written (box unticked and disabled, one line); unchanged elsewhere.
 *   i  a conversation saved in the file WITHOUT the import's flag (imported before 1.2.3.1) whose transcript the hint flags is not
 *      selected in a minor's or an unknown-age preset (« Laissés de côté : … mineur »), is selected as before in the adult preset; the
 *      file is never changed.
 * The example file is read from viewer/samples (never written); derived copies go to the work dir.
 */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const assert = require("assert");

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-player-lot2i-")));
fs.mkdirSync(WORK, { recursive: true });
process.on("exit", () => { if (OWN_WORK && !process.env.KEEP) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
let n = 0; const ok = (msg) => { n++; console.log("ok  ", msg); };
const CLARA = path.join(ROOT, "viewer", "samples", "clara-mercier.cof");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".svg": "image/svg+xml", ".cof": "application/vnd.cof.character+zip", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(d); });
});
/* a copy of a .cof with its manifest changed by a Python snippet (m = the manifest; put(path, text) adds a member) */
const DERIVE = `
import json, sys, zipfile
src, dst, code = sys.argv[1], sys.argv[2], sys.argv[3]
z = zipfile.ZipFile(src); files = {n: z.read(n) for n in z.namelist()}; m = json.loads(files["manifest.json"])
def put(p, data): files[p] = data.encode() if isinstance(data, str) else data
exec(code)
files["manifest.json"] = json.dumps(m, ensure_ascii=False).encode()
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as o:
    o.writestr(zipfile.ZipInfo("mimetype"), files.pop("mimetype"), compress_type=zipfile.ZIP_STORED)
    for k, d in files.items(): o.writestr(k, d)
`;
const derive = (name, code) => { const f = path.join(WORK, name + ".cof"); const r = spawnSync("python3", ["-c", DERIVE, CLARA, f, code], { encoding: "utf-8" }); assert.strictEqual(r.status, 0, r.stderr); return f; };
/* an unknown-age preset « unk » (no age anywhere in its chain), listing every memory of the default preset */
const UNK = `sl0 = m["presets"][m["default_preset"]].get("slots") or {}
m["presets"]["unk"] = {"identity": m["presets"][m["default_preset"]].get("identity", "id1"), "label": "Unknown age", "slots": {k: list(sl0[k]) for k in ("personality", "psyche") if k in sl0}}
m["presets"]["unk"]["slots"]["memories"] = ["ev1"]
`;   // only slots whose variants carry no age (an aged voice, picture or memory moment would give the preset an age)
/* a conversation saved in the file before the import's flag existed: tags without mentions:sexual, a transcript the hint flags */
const OLDCONV = UNK + `
tr = "---\\ncof_transcript: 1\\nsource: import:sillytavern/jsonl\\ncharacter: Clara Mercier\\nuser_persona: Sam\\n---\\n\\n## 1 · Clara Mercier · undated\\n> Good morning.\\n\\n## 2 · Sam · undated\\n> Ils ont fait l'amour, puis ils ont parlé de tes croquis.\\n\\n## 3 · Clara Mercier · undated\\n> They are only drafts.\\n"
put("elements/memories/evo/chat-1.md", tr)
m["assets"].append({"id": "a-mem-evo-chat-1", "path": "elements/memories/evo/chat-1.md", "role": "memory-media", "mediaType": "text/markdown", "language": "en", "bytes": len(tr.encode()), "sha256": "0" * 64, "license": "LicenseRef-Personal"})
m["elements"]["memories"]["variants"]["evo"] = {"kind": "moment", "label": "The sketches", "memory": "elements/memories/evo/memory.json", "media": ["a-mem-evo-chat-1"], "identity": "id1"}
put("elements/memories/evo/memory.json", json.dumps({"gist": {"en": "A conversation with Sam about my sketches."}, "nature": ["experienced"], "origin": "lived", "visibility": "canon", "disclosure": "open", "salience": 100, "tags": ["sillytavern", "imported"]}))
for pid in ("unk", "en-12", m["default_preset"]):
    sl = m["presets"][pid].setdefault("slots", {})
    sl["memories"] = list(sl.get("memories") or []) + ["evo"]
`;

(async () => {
  await new Promise(res => server.listen(0, res));
  const URL_ = `http://localhost:${server.address().port}/player/`;
  const browser = await chromium.launch();
  const errors = [];
  const newPage = async (lang) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "en-US" });
    await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await ctx.addInitScript(l => { try { sessionStorage.setItem("cof-player-demo", "1"); localStorage.setItem("cof-lang", l); } catch (e) { } }, lang || "en");
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("dialog", d => d.dismiss().catch(() => { }));
    await page.goto(URL_); await page.waitForTimeout(300); page.ctx = ctx; return page;
  };
  const open = async (page, file) => { await page.setInputFiles("#fileOpen", file); await page.waitForFunction(() => window.__player.P.cof && !window.__player.P.busy, null, { timeout: 60000 }); await page.waitForTimeout(200); if (await page.isVisible("#dlgSetup.on")) await page.keyboard.press("Escape"); };
  const FLAGGED = "Tell me the naked truth about your sketches.";   // a neutral sentence the hint flags (« naked »), as in lot2_test
  /* proposeLived with a stubbed model: the system prompt it got, what it returns, the one line, the ticked items */
  const propose = (page, pid) => page.evaluate(async ([pid, FLAGGED]) => {
    const W = window.__player, P = W.P, c0 = COFAI.complete; let sys = "", rev = null;
    const keep = P.msgs.slice(); P.msgs.length = 0;
    P.msgs.push({ role: "user", content: "Do you still draw every morning?" }, { role: "assistant", content: "Every morning, by the window." });
    try {
      COFAI.complete = async o => { sys = o.system; return { text: "", json: { memories: [] }, usage: {} }; };
      await W.proposeLived(pid);
      rev = (/REVISABLE: (\S+) —/.exec(sys) || [])[1] || null;
      COFAI.complete = async o => ({ text: "", usage: {}, json: { memories: [
        { gist: "I told Sam that I still draw every morning by the window.", label: "Drawing by the window", when: "2026-11-15" },
        { gist: FLAGGED, label: "The sketches", when: "2026-11-15" },
        { gist: "That evening Sam and I made love in the studio.", label: "The studio", when: "2026-11-15" }],   // third pass: a phrase only the broad pass (COFDRAFT.sexualHits) catches
        revisions: rev ? [{ of: rev, gist: "I now think drawing is a naked confession.", strength_delta: 5 }] : [] } });
      const out = await W.proposeLived(pid);
      return { sys, rev, n: out.length, dropped: out.dropped, gists: out.map(x => x.gist), types: out.map(x => x.type) };
    } finally { COFAI.complete = c0; P.msgs.length = 0; P.msgs.push(...keep); }
  }, [pid, FLAGGED]);

  // ==== h: a minor's preset, an unknown-age preset, an adult one ===============================================================
  const fUnk = derive("unk", UNK);
  {
    const page = await newPage(); await open(page, fUnk);
    for (const [pid, label, rule] of [["en-12", "a minor's preset (12)", /HARD RULE: in this preset the character is a minor \(12\): no memory and no revision may hold anything romantic, sexual, flirtatious or intimate/],
                                      ["unk", "an unknown-age preset", /HARD RULE: the age of the character is unknown in this preset, so it is treated as a minor's: no memory and no revision may hold/]]) {
      await page.evaluate(pid => window.__player.P.pid = pid, pid);
      const r = await propose(page, pid);
      assert.ok(rule.test(r.sys), label + ": the prompt says the rule " + r.sys.slice(0, 400));
      assert.ok(r.dropped === (r.rev ? 3 : 2) && r.n === 1 && r.gists[0].startsWith("I told Sam") && !r.gists.some(g => /naked/.test(g)), label + ": " + JSON.stringify(r));
      ok(`h: ${label} — the prompt carries the hard rule; the proposed memory${r.rev ? " and the psyche revision" : ""} the hint flags are dropped (${r.dropped}), the ordinary memory is kept`);
    }
    // the one line in the dialog; a dropped proposal cannot be ticked; an edited text the hint flags cannot be kept
    await page.evaluate(() => window.__player.P.pid = "unk");
    const d = await page.evaluate(async FLAGGED => {
      const W = window.__player, P = W.P; document.querySelector("#dlgLived").classList.add("on");
      const list = Object.assign([{ type: "memory", gist: "I told Sam about the window.", gist0: "", gistPrimary: "", label: "Window", when: "2026-11-15", lang: "en", people: [], places: [], salience: 50, felt: "interested", pleasure: 0, arousal: 0, about: null, on: false, pid: "unk" }], { epoch: P.epoch, dropped: 2 });
      P.livedList = list; W.renderLived(list);
      const line = (document.querySelector("#livedList [data-lived-dropped]") || {}).textContent || "";
      const cb = document.querySelector("#livedList .mem input[type=checkbox]"), ta = document.querySelector("#livedList .mem textarea");
      cb.click(); const tickedPlain = list[0].on;
      ta.value = FLAGGED; ta.dispatchEvent(new Event("input"));
      const after = { on: list[0].on, disabled: cb.disabled, hit: (document.querySelector("#livedList [data-lived-hit]") || {}).textContent || "", n: document.querySelector("#btnDownload").textContent };
      cb.disabled = false; cb.click(); const forced = list[0].on;
      document.querySelector("#dlgLived").classList.remove("on");
      return { line, tickedPlain, after, forced };
    }, FLAGGED);
    assert.strictEqual(d.line, "2 AI proposals left out: words look intimate, and a character of this conversation is a minor or of unknown age.");
    assert.ok(d.tickedPlain && !d.after.on && d.after.disabled && d.after.hit === "Words look intimate, and a character of this conversation is a minor or of unknown age: this text cannot be kept." && !d.forced, JSON.stringify(d));
    ok("h: one line « 2 AI proposals left out: words look intimate, and a character of this conversation is a minor or of unknown age. »; an ordinary proposal can be ticked; edited into words the hint flags, it is unticked, cannot be ticked again (even forced), and says why");
    await page.evaluate(() => window.__player.P.pid = window.__player.P.cof.manifest.default_preset);
    const a = await propose(page, await page.evaluate(() => window.__player.P.pid));
    assert.ok(!/HARD RULE/.test(a.sys) && !a.dropped && a.n === (a.rev ? 4 : 3), "adult preset unchanged: " + JSON.stringify(a));
    ok("h: an adult preset — no rule line in the prompt, nothing dropped (unchanged)");
    const notes = await page.evaluate(() => ["fr", "en", "de", "es", "zh", "ja"].map(l => [l, window.__player.I18N[l].revNote, window.__player.I18N[l].livedDropped, window.__player.I18N[l].livedEditDropped]));
    assert.ok(notes.every(([l, a, b, c]) => a && b && c && b.includes("{n}")), JSON.stringify(notes));
    assert.strictEqual(notes[0][1], "Le nœud d'origine n'est pas modifié : un nouveau nœud en dérive, et ce preset liste désormais les deux : le nœud de l'auteur et le nouveau.");
    assert.strictEqual(notes[1][1], "The original node is not modified: a new node derives from it, and this preset now lists both: the author's node and the new one.");
    ok("h: the revision note says the preset lists both nodes (the author's and the new one), and the two new lines exist, in the six languages");
    await page.ctx.close();
  }
  // a group with a minor: the adult member's proposals follow the rule of the scene
  {
    const DUO = path.join(WORK, "duo.cof");
    const r0 = spawnSync("python3", ["-c", "import sys, json, shutil; from pathlib import Path; from cof_cli.container import pack; d = Path(sys.argv[2]); shutil.rmtree(d, ignore_errors=True); shutil.copytree(sys.argv[1], d); mp = d / 'manifest.json'; m = json.loads(mp.read_text()); m['presets']['m1-default']['age_override'] = {'value': 12, 'unit': 'years', 'basis': 'declared'}; mp.write_text(json.dumps(m)); pack(d, sys.argv[3]); shutil.rmtree(d)",
      path.join(ROOT, "spec", "examples", "11-duo-clara-martien"), path.join(WORK, "duo-src"), DUO], { cwd: path.join(ROOT, "cli"), encoding: "utf-8" });
    assert.strictEqual(r0.status, 0, r0.stderr);
    const page = await newPage(); await open(page, DUO);
    await page.evaluate(() => window.__player.startGroup(["default", "m1-default"])); await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => window.__player.P.group && window.__player.P.group.minorScene));
    const r = await propose(page, "default");
    assert.ok(/HARD RULE: a participant of this scene is a minor or of unknown age, so the whole scene is treated as with a minor: no memory and no revision/.test(r.sys) && r.dropped >= 1 && !r.gists.some(g => /naked/.test(g)), JSON.stringify(r));
    ok("h: a group with a minor — the adult member's prompt carries the scene's rule, the flagged proposals are dropped");
    await page.ctx.close();
  }

  // ==== h2 (merge of the final lot 1, r35): « La conversation elle-même, en souvenir » in a young preset ==========================
  {
    const page = await newPage(); await open(page, fUnk);
    const r = await page.evaluate(async () => { const W = window.__player, P = W.P, keep = P.msgs.slice(), out = {};
      try {
        P.msgs.length = 0; P.msgs.push({ role: "user", content: "That evening Sam and I made love in the studio." }, { role: "assistant", content: "I would rather talk about the window." });
        for (const pid of ["unk", "en-12", P.cof.manifest.default_preset]) {
          P.pid = pid; P.gate = W.gateFor(pid); P.livedBusy = false; { const b = document.getElementById("btnLived"); b.disabled = false; b.click(); } await new Promise(r => setTimeout(r, 400));
          const a = document.getElementById("intAOn"), h = document.getElementById("intAHit");
          out[pid] = { checked: a.checked, disabled: a.disabled, line: h && !h.hidden ? h.textContent : null };
          document.getElementById("dlgLived").classList.remove("on"); }
        /* review of the r35 merge (m-2): a message longer than 20 000 characters with the words after that point */
        P.msgs.length = 0; P.msgs.push({ role: "user", content: "The orchard needs pruning. ".repeat(900) + "That evening Sam and I made love in the studio." }, { role: "assistant", content: "I see." });
        P.pid = "unk"; P.gate = W.gateFor("unk"); out.far = !!W.livedConvHit();
        P.msgs.length = 0; P.msgs.push({ role: "user", content: "Tell me about the window." }, { role: "assistant", content: "It faces the river." });
        P.pid = "unk"; P.gate = W.gateFor("unk"); P.livedBusy = false; { const b = document.getElementById("btnLived"); b.disabled = false; b.click(); } await new Promise(r => setTimeout(r, 400));
        out.plain = { checked: document.getElementById("intAOn").checked, disabled: document.getElementById("intAOn").disabled };
        document.getElementById("dlgLived").classList.remove("on");
      } finally { P.msgs.length = 0; P.msgs.push(...keep); }
      out.tails = ["fr", "en", "de", "es", "zh", "ja"].map(l => [W.I18N[l].intTailMinor, W.I18N[l].intTailUnknown, W.I18N[l].intTailGroup].every(Boolean));
      return out; });
    assert.ok(!r.unk.checked && r.unk.disabled && r.unk.line === "⚠ This conversation has words that look intimate. No age in the file: this preset is treated as a minor, so it is not kept as a memory.", JSON.stringify(r.unk));
    assert.ok(!r["en-12"].checked && r["en-12"].disabled && /This preset is “Minor”: it is not kept as a memory\.$/.test(r["en-12"].line || ""), JSON.stringify(r["en-12"]));
    const ad = r[Object.keys(r).find(k => !["unk", "en-12", "plain", "tails"].includes(k))];
    assert.ok(ad.checked && !ad.disabled && ad.line === null, "adult preset unchanged " + JSON.stringify(ad));
    assert.ok(r.plain.checked && !r.plain.disabled && r.tails.every(Boolean) && r.far === true, JSON.stringify([r.plain, r.tails, r.far]));
    ok("h2: « The conversation itself, as a memory » — in the unknown-age and the minor's presets a conversation the broad pass flags is not kept (box unticked and disabled, one line with « Reprendre »'s lead); an ordinary conversation, and the adult preset, unchanged; six languages");
    await page.ctx.close();
  }

  // ==== i: an unflagged conversation whose transcript the hint flags =======================================================
  {
    const f = derive("oldconv", OLDCONV);
    const page = await newPage("fr"); await open(page, f);
    const st = await page.evaluate(() => { const W = window.__player, P = W.P, out = {};
      out.scan = [...(P.convWords || [])];
      out.tags = P.cof.memories.evo.tags.slice();
      for (const pid of ["unk", "en-12", P.cof.manifest.default_preset]) { const s = W.selectionFor("Tell me about your sketches", pid); out[pid] = { ex: s.excluded["memories/evo"] || null, sel: s.memories.includes("evo") }; }
      P.pid = "unk"; P.gate = W.gateFor("unk"); P.lastSel = W.selectionFor("Tell me about your sketches", "unk"); W.renderPanel();
      out.panel = (document.querySelector("#panel .left") || {}).textContent || "";
      return out; });
    assert.deepStrictEqual(st.scan, ["evo"], JSON.stringify(st));
    assert.ok(!st.tags.includes("mentions:sexual"), "the file's node is not changed " + JSON.stringify(st.tags));
    assert.ok(st.unk.ex === "inappropriate-minor" && !st.unk.sel && st["en-12"].ex === "inappropriate-minor" && !st["en-12"].sel, JSON.stringify(st));
    const ad = st[Object.keys(st).find(k => !["scan", "tags", "unk", "en-12", "panel"].includes(k))];
    assert.ok(ad.ex !== "inappropriate-minor", "adult preset: not left out on that ground " + JSON.stringify(ad));
    assert.ok(/^Laissés de côté :.*mineur 1/.test(st.panel), "« Ce qu'elle a en tête » says it with the existing « left out » words: " + st.panel);
    ok("i: an unflagged conversation whose transcript the broad pass flags (« Ils ont fait l'amour », missed by the hint) — left out in the unknown-age and the minor's presets (« " + st.panel.slice(0, 60) + "… »), not on that ground in the adult one; the file's node unchanged");
    await page.ctx.close();
  }

  assert.deepStrictEqual(errors, [], "page errors: " + errors.join(" | "));
  await browser.close(); server.close();
  console.log(`lot2_integration_test: ${n} checks passed`);
})().catch(e => { console.log("FAIL", e && e.stack || e); process.exit(1); });
