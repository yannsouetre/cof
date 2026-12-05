#!/usr/bin/env node
/* Lot of 13 December (page mark r59), items a and b of the review of packet 6b — tools/shared, in Node, no network (fetch stubbed).
   E22: « Modèle local » read its model list at once from the default address (http://localhost:11434/v1/models), before the user typed
        the address of their server (LM Studio, another port): the automatic list now waits for a typed address, as for « Autre service
        en ligne »; an explicit test or list still uses the default address.
   E26: the illustration asked Gemini for no shape at all (an image of 592 × 1790 came back): COFAI.image now passes the size it is given
        as Gemini's imageConfig.aspectRatio (the closest ratio Gemini knows), and the player asks a landscape illustration (1536x1024).
   J3 (leftover in tools/shared/cofdraft.js): the Japanese psyche link « à cause de » is 「が原因で」, not the blaming 「のせいで」, in the
        draft's message too (the builder and the player carry a copy of it).
   Usage: node tests/shared/r59_items_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const COFAI = require(path.join(ROOT, "tools", "shared", "cofai.js"));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const store = new Map(), sess = new Map();
globalThis.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.sessionStorage = { getItem: k => (sess.has(k) ? sess.get(k) : null), setItem: (k, v) => sess.set(k, String(v)), removeItem: k => sess.delete(k) };
let calls = [];
const stub = responder => { calls = []; COFAI._fetch = async (url, init) => { calls.push({ url, body: typeof init.body === "string" ? JSON.parse(init.body) : init.body }); const r = responder(url); const st = r.status || 200; return { ok: st < 300, status: st, text: async () => JSON.stringify(r.body) }; }; };
const use = (provider, extra) => { COFAI.settings.save({ provider }); return COFAI.settings.save(Object.assign(COFAI.settings.load(), extra || {})); };
(async () => {
  /* E22 */
  COFAI.autoModels._reset(); stub(() => ({ body: { data: [{ id: "llama3.1" }] } }));
  use("local", { baseUrl: "" });
  const a0 = COFAI.modelsAuto(); await new Promise(r => setTimeout(r, 20));
  check(a0 === null && calls.length === 0 && COFAI.modelsState() === null, `E22: « Modèle local » without a typed address reads no model list on its own (${JSON.stringify({ a0, calls: calls.map(c => c.url) })})`);
  const lm = await COFAI.listModels();
  check(calls.length === 1 && calls[0].url === "http://localhost:11434/v1/models" && lm.ok, `E22: an explicit list (or test) still uses the default address (${JSON.stringify(calls.map(c => c.url))})`);
  COFAI.autoModels._reset(); stub(() => ({ body: { data: [{ id: "qwen" }] } }));
  use("local", { baseUrl: "http://localhost:1234/v1" });
  const a1 = COFAI.modelsAuto(); const r1 = a1 && await a1.promise;
  check(a1 && a1.fresh && calls.length === 1 && calls[0].url === "http://localhost:1234/v1/models" && r1 && r1.st === "ok", `E22: once the address is typed, the list is read from it, once (${JSON.stringify({ calls: calls.map(c => c.url), st: r1 && r1.st })})`);
  COFAI.autoModels._reset(); stub(() => ({ body: { data: [{ id: "gpt-x" }] } }));
  use("openai", { key: "sk-test-0123456789abcdef" });
  const a2 = COFAI.modelsAuto(); if (a2) await a2.promise;
  check(a2 && a2.fresh && calls.length === 1, "E22: a hosted provider with its key still reads its list on its own (unchanged)");

  /* E26 */
  use("gemini", { key: "AIza-test-0123456789" });
  const png = { candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: "iVBOR" } }] } }] };
  const ratioOf = async size => { stub(() => ({ body: png })); await COFAI.image(Object.assign({ prompt: "p" }, size ? { size } : {})); const g = calls[0].body.generationConfig || {}; return [g.imageConfig && g.imageConfig.aspectRatio, JSON.stringify(g.responseModalities)]; };
  const got = { land: await ratioOf("1536x1024"), port: await ratioOf("1024x1536"), sq: await ratioOf("1024x1024"), none: await ratioOf(null), odd: await ratioOf("1792x1024") };
  check(got.land[0] === "3:2" && got.port[0] === "2:3" && got.sq[0] === "1:1" && got.none[0] === "1:1" && got.odd[0] === "16:9" && Object.values(got).every(x => x[1] === '["IMAGE","TEXT"]'),
    `E26: Gemini receives the asked shape as imageConfig.aspectRatio (${JSON.stringify(got)})`);
  use("openai", { key: "sk-test-0123456789abcdef" });
  stub(() => ({ body: { data: [{ b64_json: "iVBOR" }] } })); await COFAI.image({ prompt: "p", size: "1536x1024" });
  check(calls[0].body.size === "1536x1024" && !("aspectRatio" in calls[0].body), "E26: OpenAI keeps its own size field");
  const pj = fs.readFileSync(path.join(ROOT, "tools", "player", "player.js"), "utf8"), ph = fs.readFileSync(path.join(ROOT, "player", "index.html"), "utf8");
  const illu = s => (s.match(/COFAI\.image\(\{ prompt, references,[^}]*\}/g) || []);
  check(illu(pj).length === 1 && /size: "1536x1024"/.test(illu(pj)[0]) && illu(ph).length === 1 && /size: "1536x1024"/.test(illu(ph)[0]), `E26: the player asks a landscape illustration, source and page (${JSON.stringify(illu(pj))})`);

  /* J3, cofdraft.js */
  for (const f of ["tools/shared/cofdraft.js", "builder/index.html", "player/index.html"]) {
    const s = fs.readFileSync(path.join(ROOT, f), "utf8"); const m = s.match(/becauseLoop: \{ fr:[^\n]*?ja: "([^"]*)"/);
    check(m && /「が原因で」/.test(m[1]) && !/のせいで/.test(m[1]), `J3: ${f} — the Japanese loop message names the link 「が原因で」 (${m && m[1].slice(0, 40)})`); }
  console.log(ok ? "r59_items_test: all passed" : "r59_items_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
