#!/usr/bin/env node
/* K12's message (lot of 13 Dec., review of Prototypes' packet 6a): every AI request refuses a redirection (`redirect: "error"`), so a
   legitimate « Autre service en ligne » address that redirects (http → https, /v1 → /v1/) now fails. The page cannot tell this failure
   from a network or CORS refusal: the browser rejects both with the same opaque TypeError (checked below on a real 302 and a closed
   port, both on 127.0.0.1). So the existing hint of an unreachable « Autre service en ligne » gains the possibility, in plain words and
   six languages (Spanish « tú »): « Une adresse qui redirige vers une autre est aussi refusée : indiquez l'adresse finale. »
   - tools/shared/cofai.js: the English hint of a `custom` network error says it (the technical log);
   - the builder: asErrText() of such an error, in the six languages;
   - the player: errParts() of such an error, in the six languages; the other providers' hints are unchanged.
   Usage: node tests/shared/redirect_hint_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true, n = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; n++; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, s) => {
  if (q.url.startsWith("/redirect")) { s.writeHead(302, { location: "/final", "access-control-allow-origin": "*" }); return s.end(); }
  if (q.url.startsWith("/final")) { s.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }); return s.end("{}"); }
  let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); }
});
const LANGS = ["fr", "en", "de", "es", "zh", "ja"];
const SAYS = { fr: /Une adresse qui redirige vers une autre est aussi refusée : indiquez l'adresse finale\./, en: /An address that redirects to another one is refused too: give the final address\./,
  de: /Eine Adresse, die auf eine andere umleitet, wird ebenfalls abgelehnt: Geben Sie die endgültige Adresse an\./, es: /Una dirección que redirige a otra también se rechaza: indica la dirección final\./,
  zh: /会重定向到其他地址的地址也会被拒绝：请填写最终地址。/, ja: /別のアドレスへリダイレクトするアドレスも拒否されます。最終的なアドレスを入力してください。/ };
const ANY = new RegExp(Object.values(SAYS).map(r => r.source).join("|"));

(async () => {
  /* 1. cofai.js, in Node: the English hint of a custom network error */
  {
    const COFAI = require(path.join(ROOT, "tools", "shared", "cofai.js"));
    const mem = new Map(); globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
    globalThis.sessionStorage = globalThis.localStorage;
    const err = async (provider, extra) => { COFAI.settings._reset && COFAI.settings._reset(); COFAI.settings.save({ provider }); COFAI.settings.save(Object.assign(COFAI.settings.load(), { model: "m-1" }, extra));
      COFAI._fetch = async () => { throw new TypeError("Failed to fetch"); };
      try { await COFAI.complete({ messages: [{ role: "user", content: "x" }] }); return null; } catch (e) { return e; } };
    const c = await err("custom", { key: "sk-x", baseUrl: "https://llm.example.org/v1" });
    check(c && c.code === COFAI.errors.NETWORK && c.hintCode === "custom" && /An address that redirects to another one is refused too: give the final address\./.test(c.hint || ""), "cofai.js: a custom address that fails says that a redirecting address is refused (" + (c && c.hint) + ")");
    const o = await err("openai", { key: "sk-x" });
    check(o && o.code === COFAI.errors.NETWORK && !/redirect/i.test(o.hint || ""), "cofai.js: a hosted provider's hint is unchanged");
    COFAI._fetch = null;
  }
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext();
    await ctx.route(u => !/^https?:\/\/127\.0\.0\.1[:/]/.test(String(u)) && !/^(data|blob):/.test(String(u)), r => r.abort());
    /* 2. the browser cannot tell a refused redirection from a network error: same opaque TypeError */
    const p0 = await ctx.newPage(); await p0.goto(base + "/builder/index.html");
    const seen = await p0.evaluate(async b => { const one = async u => { try { await fetch(u, { method: "POST", body: "{}", redirect: "error" }); return "answered"; } catch (e) { return e.name + ": " + e.message; } };
      return { redirect: await one(b + "/redirect"), closed: await one("http://127.0.0.1:9/v1") }; }, base);
    check(/^TypeError/.test(seen.redirect) && seen.redirect === seen.closed, "a refused redirection and a closed port give the same error to the page (" + JSON.stringify(seen) + "): the hint can only list the possibility");
    /* 3. the builder: asErrText of a custom network error, six languages */
    const b = await p0.evaluate(L => { const o = {}; const L0 = LANG; const e = { code: COFAI.errors.NETWORK, hintCode: "custom", message: "network error or CORS refusal" };
      const g = { code: COFAI.errors.NETWORK, hintCode: "generic", message: "network error or CORS refusal" };
      for (const l of L) { LANG = l; o[l] = [asErrText(e), asErrText(g)]; } LANG = L0; return o; }, LANGS);
    for (const l of LANGS) check(SAYS[l].test(b[l][0]) && !ANY.test(b[l][1]), `builder (${l}): « Autre service en ligne » unreachable says the redirection — « ${b[l][0].slice(-110)} »; another provider's line does not`);
    /* 4. the player: errParts of the same error, six languages */
    const p1 = await ctx.newPage(); await p1.goto(base + "/player/index.html");
    const pl = await p1.evaluate(L => { const o = {}; const L0 = LANG; const mk = h => ({ code: "network", hintCode: h, message: "network error or CORS refusal", baseUrl: "https://llm.example.org/v1" });
      for (const l of L) { LANG = l; o[l] = [errParts(mk("custom")).content, errParts(mk("generic")).content, errParts(mk("local")).content]; } LANG = L0; return o; }, LANGS);
    for (const l of LANGS) check(SAYS[l].test(pl[l][0]) && !ANY.test(pl[l][1]) && !ANY.test(pl[l][2]), `player (${l}): the same sentence for « Autre service en ligne », not for the other providers — « ${pl[l][0].slice(-110)} »`);
    check(/\bindica\b/.test(b.es[0]) && /\bindica\b/.test(pl.es[0]) && !/\bindique\b/.test(b.es[0] + pl.es[0]), "Spanish « tú »: « indica »");
  } finally { await browser.close(); server.close(); }
  console.log(ok ? `redirect_hint_test: ${n} checks, all passed` : "redirect_hint_test: FAILURES");
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
