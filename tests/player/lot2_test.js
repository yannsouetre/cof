#!/usr/bin/env node
/* COF player — lot 2 (1.2.3.2): the player's quick wins from the list of planned developments. Playwright, Chromium, the
 * offline Demo provider; no network.
 *
 *   node tests/player/lot2_test.js [repo-root] [work-dir]
 *
 *   E19  « Resume a conversation » in a minor or unknown-age preset: a conversation whose text the intimate-word hint flags is
 *        refused (hard rule 1), whatever its origin (a transcript, a JSONL, a conversation saved in the file); an ordinary one is
 *        still resumed; an adult preset is unchanged.
 *   P26  a preset the builder named « Défaut » (its name in every language) is shown in the interface's language; an author's
 *        own name stays as written.
 *   E18  an adult preset whose character has intimate or nude pictures (never shown by the player) says how many in the notes
 *        (fixture: tests/fixtures/hardrules/f03, zipped as is, and a copy without its 15-year preset); a minor preset and a file
 *        without such pictures say nothing of the kind.
 *   P10  the footer links back to the project's home page, in the page's language (the six home pages exist).
 *   P29  the header's summary, when longer than its room, ends at a word with « … » (it was cut in the middle of a word).
 * The example file is read from viewer/samples (never written); derived copies and transcripts go to the work dir.
 */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const assert = require("assert");

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-player-lot2-")));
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
// a copy of a .cof with its manifest changed by a Python snippet (m = the manifest)
const DERIVE = `
import json, sys, zipfile
src, dst, code = sys.argv[1], sys.argv[2], sys.argv[3]
z = zipfile.ZipFile(src); files = {n: z.read(n) for n in z.namelist()}; m = json.loads(files["manifest.json"])
exec(code)
files["manifest.json"] = json.dumps(m, ensure_ascii=False).encode()
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as o:
    o.writestr(zipfile.ZipInfo("mimetype"), files.pop("mimetype"), compress_type=zipfile.ZIP_STORED)
    for k, d in files.items(): o.writestr(k, d)
`;
const derive = (src, name, code) => { const f = path.join(WORK, name + ".cof"); const r = spawnSync("python3", ["-c", DERIVE, src, f, code], { encoding: "utf-8" }); assert.strictEqual(r.status, 0, r.stderr); return f; };
const ZIP = `
import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, "w") as z:
    z.writestr(zipfile.ZipInfo("mimetype"), "application/vnd.cof.character+zip", compress_type=zipfile.ZIP_STORED)
    for d, _, fs in sorted(os.walk(src)):
        for f in sorted(fs):
            rel = os.path.relpath(os.path.join(d, f), src).replace(os.sep, "/")
            if rel != "mimetype": z.write(os.path.join(d, f), rel)
`;
const zipFixture = (name) => { const f = path.join(WORK, name + ".cof"); const r = spawnSync("python3", ["-c", ZIP, path.join(ROOT, "tests", "fixtures", "hardrules", name), f], { encoding: "utf-8" }); assert.strictEqual(r.status, 0, r.stderr); return f; };
const transcript = (name, preset, userText) => {
  const f = path.join(WORK, name + ".transcript.md");
  fs.writeFileSync(f, `---\ncof_transcript: 1\nsource: cof-player\npresets: ["${preset}"]\nuser_persona: You\n---\n\n## 1 · Clara Mercier · 2026-11-01T10:00:00Z\n> Hello.\n\n## 2 · You · 2026-11-01T10:01:00Z\n> ${userText}\n\n## 3 · Clara Mercier · 2026-11-01T10:02:00Z\n> Let us talk about something else.\n`);
  return f;
};

(async () => {
  await new Promise(res => server.listen(0, res));
  const URL_ = `http://localhost:${server.address().port}/player/`;
  const browser = await chromium.launch();
  const errors = [];
  const newPage = async (o) => {
    o = o || {};
    const ctx = await browser.newContext({ viewport: o.vp || { width: 1400, height: 900 }, locale: o.locale || "en-US", colorScheme: o.dark ? "dark" : "light" });
    await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    await ctx.addInitScript(([l]) => { try { sessionStorage.setItem("cof-player-demo", "1"); localStorage.setItem("cof-lang", l); } catch (e) { } }, [o.lang || "en"]);
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("dialog", d => d.dismiss().catch(() => { }));
    await page.goto(o.url || URL_); await page.waitForTimeout(300); page.ctx = ctx; return page;
  };
  const open = async (page, file) => { await page.setInputFiles("#fileOpen", file || CLARA); await page.waitForFunction(() => window.__player.P.cof && !window.__player.P.busy, null, { timeout: 60000 }); await page.waitForTimeout(150); };
  const resume = async (page, f) => {
    await page.click("#btnResume"); await page.setInputFiles("#resFile", f);
    await page.waitForFunction(() => !document.querySelector("#dlgResume").classList.contains("on") || document.querySelector("#resMsg").textContent, null, { timeout: 10000 });
    const st = await page.evaluate(() => ({ err: document.querySelector("#resMsg").textContent, users: window.__player.P.msgs.filter(x => x.role === "user").map(x => x.content), pid: window.__player.P.pid }));
    if (await page.isVisible("#dlgResume")) await page.click("#dlgResume .x");
    return st;
  };

  // ==== E19: « Resume a conversation » in a minor or unknown-age preset passes the text through the intimate-word hint =========
  {
    const minor = derive(CLARA, "minor", `m["default_preset"] = "en-12"`);
    const unknown = derive(CLARA, "unknown", `m["presets"]["unk"] = {"identity": "id1", "label": "Unknown age", "slots": {"personality": ["p6"], "memories": ["ev1"]}}; m["default_preset"] = "unk"`);
    const flagged = "Tell me the naked truth about your sketches.";     // a neutral sentence the hint flags (« naked »)
    for (const [file, pid, label] of [[minor, "en-12", "a 12-year preset"], [unknown, "unk", "an unknown-age preset"]]) {
      const page = await newPage(); await open(page, file);
      assert.strictEqual(await page.evaluate(() => window.__player.P.pid), pid);
      let st = await resume(page, transcript("flag-" + pid, pid, flagged));
      assert.ok(/words that look intimate/.test(st.err) && !st.users.includes(flagged), label + ": " + JSON.stringify(st));
      const jl = path.join(WORK, "flag-" + pid + ".chat.jsonl");
      fs.writeFileSync(jl, [JSON.stringify({ user_name: "You", character_name: "Clara Mercier" }), JSON.stringify({ name: "Clara Mercier", is_user: false, mes: "Hello." }), JSON.stringify({ name: "You", is_user: true, mes: flagged })].join("\n") + "\n");
      st = await resume(page, jl);
      assert.ok(/words that look intimate/.test(st.err) && !st.users.includes(flagged), label + " (JSONL): " + JSON.stringify(st));
      st = await resume(page, transcript("plain-" + pid, pid, "Tell me about your sketches."));
      assert.ok(st.err === "" && st.users.includes("Tell me about your sketches."), label + ", an ordinary conversation: " + JSON.stringify(st));
      ok(`E19: ${label} — a transcript and a JSONL whose text the hint flags are refused with the reason; an ordinary one is resumed`);
      await page.ctx.close();
    }
    const page = await newPage({ lang: "fr" }); await open(page, minor);
    const st = await resume(page, transcript("flag-fr", "en-12", flagged));
    assert.ok(/semblent intimes/.test(st.err), st.err);
    await page.ctx.close();
    const adult = await newPage(); await open(adult);
    const sa = await resume(adult, transcript("flag-adult", "default", flagged));
    assert.ok(sa.err === "" && sa.users.includes(flagged), "an adult preset is unchanged: " + JSON.stringify(sa));
    await adult.ctx.close();
    ok("E19: the reason in French; an adult preset resumes the same conversation as before");
    /* review 2 of lot 1 (T-1): the tools' hard-rule keyword pass (COFDRAFT.sexualHits) on every message, besides the « Illustrer » list */
    const PH = ["That night they made love by the fire.", "He felt horny all evening.", "She reached orgasm.", "They watched porn together.", "Let us do some nsfw roleplay.", "She gave him a blowjob.", "Ils ont fait l'amour toute la nuit.", "Elle a couché avec lui hier soir.",
      /* review 3 of lot 1 (M-2): the extended shared pass */ "He fucked her hard.", "Elle a joui deux fois.", "Ils ont couché ensemble.", "They made out on the couch.", "s\u0435x tonight"];
    const jsonl = (name, text) => { const f = path.join(WORK, name + ".chat.jsonl"); fs.writeFileSync(f, [JSON.stringify({ user_name: "You", character_name: "Clara Mercier" }), JSON.stringify({ name: "Clara Mercier", is_user: false, mes: "Hello." }), JSON.stringify({ name: "You", is_user: true, mes: text })].join("\n") + "\n"); return f; };
    const young = await newPage(); await open(young, minor);
    for (const [i, ph] of PH.entries()) {
      const y = await resume(young, jsonl("ph-y" + i, ph)); assert.ok(/words that look intimate/.test(y.err) && !y.users.includes(ph), "refused in a 12-year preset: " + ph + " " + JSON.stringify(y));
      const adultP = await newPage(); await open(adultP); const a = await resume(adultP, jsonl("ph-a" + i, ph)); assert.ok(a.err === "" && a.users.includes(ph), "resumed in the adult preset: " + ph + " " + JSON.stringify(a)); await adultP.ctx.close();
    }
    await young.ctx.close();
    ok("T-1 (review 2): the eight phrases of the review are refused in a young preset (the same reason) and resumed in an adult one");
  }

  // ==== P26: the builder's « Défaut » in the interface's language =================================================================
  {
    const f = derive(CLARA, "defaut", `m["presets"]["default"]["label"] = "Défaut"`);
    const seen = {};
    for (const lg of ["en", "fr", "de", "es", "ja", "zh"]) {
      const page = await newPage({ lang: lg }); await open(page, f);
      const o = await page.evaluate(() => [...document.querySelectorAll("#selPreset option")].map(x => [x.value, x.textContent]));
      seen[lg] = o.find(x => x[0] === "default")[1];
      assert.ok(o.find(x => x[0] === "en-65")[1] === "Clara at 65 (EN)", "an author's name stays: " + JSON.stringify(o));
      await page.ctx.close();
    }
    assert.deepStrictEqual(seen, { en: "Default", fr: "Défaut", de: "Standard", es: "Por defecto", ja: "既定", zh: "默认" });
    ok("P26: the preset the builder named « Défaut » reads " + Object.values(seen).join(" / ") + " (en, fr, de, es, ja, zh); « Clara at 65 (EN) » stays as written");
  }

  // ==== E18: an adult preset says that the character's intimate pictures exist (the player never shows them) =====================
  {
    const f03 = zipFixture("f03-shared-asset-intimate-adult-face15");
    const adultOnly = derive(f03, "f03-adult-only", `del m["presets"]["jeune"]; del m["elements"]["appearance"]["variants"]["face"]; m["default_preset"] = "adulte"`);
    const notes = (page) => page.evaluate(() => window.__player.P.gate.notes.map(x => x.text));
    let page = await newPage(); await open(page, adultOnly);
    let nt = await notes(page);
    assert.ok(await page.evaluate(() => window.__player.P.gate.adult), "the preset is adult");
    assert.ok(nt.includes("This file holds 1 intimate picture of the character, which the player never shows."), JSON.stringify(nt));
    assert.ok(/intimate picture/.test(await page.evaluate(() => document.querySelector("#notesPop").textContent + document.querySelector("#msgs").textContent)), "said in the notes, on the page");
    await page.ctx.close();
    page = await newPage({ lang: "fr" }); await open(page, adultOnly);
    nt = await notes(page);
    assert.ok(nt.includes("Ce fichier contient 1 image intime du personnage, que le player ne montre jamais."), JSON.stringify(nt));
    await page.ctx.close();
    ok("E18: an adult preset with an intimate picture says « This file holds 1 intimate picture of the character, which the player never shows. » (fr: « Ce fichier contient 1 image intime du personnage, que le player ne montre jamais. »)");
    page = await newPage(); await open(page, f03);
    for (const pid of ["adulte", "jeune"]) {
      await page.selectOption("#selPreset", pid); await page.waitForFunction(p => window.__player.P.pid === p, pid); await page.waitForTimeout(200);
      const g = await page.evaluate(() => ({ adult: window.__player.P.gate.adult, notes: window.__player.P.gate.notes.map(x => x.text) }));
      assert.strictEqual(g.notes.some(x => /intimate picture/.test(x)), g.adult, pid + ": " + JSON.stringify(g));
    }
    await page.ctx.close();
    page = await newPage(); await open(page);
    assert.ok(!(await notes(page)).some(x => /intimate picture/.test(x)), "Clara: nothing of the kind");
    await page.ctx.close();
    ok("E18: never in a preset that is not adult (f03, its 15-year preset), never for a file without such pictures (Clara)");
  }

  // ==== P29: the header's summary ends at a word ================================================================================
  {
    const long = "Horlogère du vieux Lyon qui répare les pendules du quartier et parle volontiers des mécanismes anciens et de leurs secrets.";
    const f = derive(CLARA, "long-summary", `m["identities"]["id1"]["summary"] = ${JSON.stringify(long)}`);
    const page = await newPage({ lang: "fr" }); await open(page, f);
    const sub = await page.textContent("#charSub"), first = sub.split(" · ")[0];
    assert.ok(first.endsWith("…"), sub);
    const kept = first.slice(0, -1);
    assert.ok(long.startsWith(kept) && /[\s,.]/.test(long[kept.length]) && [...kept].length <= 90, JSON.stringify({ kept, next: long[kept.length] }));
    const short = derive(CLARA, "short-summary", `m["identities"]["id1"]["summary"] = "Horlogère du vieux Lyon."`);
    await open(page, short);
    assert.strictEqual((await page.textContent("#charSub")).split(" · ")[0], "Horlogère du vieux Lyon.");
    await page.ctx.close();
    ok("P29: a long summary reads « " + first + " » (cut at a word, with « … »); a short one is untouched");
  }

  // ==== P10: the way back to the home page, from the footer ======================================================================
  {
    const seen = [];
    for (const lg of ["en", "fr", "de", "es", "ja", "zh"]) {
      const page = await newPage({ lang: lg });
      const a = await page.evaluate(() => { const h = document.querySelector("footer #homeLink"); return h ? { href: h.getAttribute("href"), text: h.textContent, vis: h.getClientRects().length > 0 } : null; });
      const want = lg === "en" ? "../index.html" : `../index.${lg}.html`;
      assert.ok(a && a.href === want && a.text === "Character Open File" && a.vis, lg + ": " + JSON.stringify(a));
      assert.ok(fs.existsSync(path.join(ROOT, want.slice(3))), want + " exists");
      await page.click("footer #homeLink"); await page.waitForLoadState();
      assert.ok(page.url().endsWith(want.slice(2)) && (await page.evaluate(() => document.documentElement.lang)).startsWith(lg), lg + ": " + page.url());
      seen.push(want.slice(3));
      await page.ctx.close();
    }
    ok("P10: the footer's « Character Open File » leads back to the home page in the page's language: " + seen.join(", "));
  }

  assert.deepStrictEqual(errors, [], "no page error");
  ok("no page error");
  await browser.close(); server.close();
  console.log(`lot2_test: ${n} checks passed`);
})().catch(e => { console.error("FAIL", e && e.stack || e); process.exit(1); });
