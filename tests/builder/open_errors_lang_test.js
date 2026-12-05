#!/usr/bin/env node
/* Builder and explorer — J11 (1.2.4): a file that cannot be opened is said in the interface language.
   Already so (lot 15, Q8): an empty, missing or non-JSON manifest.json gets a translated sentence, the raw detail after it in brackets.
   Fixed here: a file that is not a ZIP said « ZIP invalide » in every language in the builder and « no ZIP directory » after a French
   sentence in the explorer; a manifest without presets said « manifest.json has no presets object » in the explorer; a manifest without a
   format version said « version undefined » in the builder. Each now has its own sentence, in each language.
   Usage: node tests/builder/open_errors_lang_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
/* a minimal ZIP writer (stored entries), enough for these files */
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const zip = files => { const parts = [], cen = []; let off = 0;
  for (const [name, text] of files) { const n = Buffer.from(name), d = Buffer.from(text), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc(d), 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    parts.push(h, n, d); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc(d), 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42); cen.push(c, n); off += 30 + n.length + d.length; }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]); };
const MIME = ["mimetype", "application/vnd.cof.character+zip"];
const FILES = { notzip: Buffer.from("hello world ".repeat(10)), empty: zip([MIME, ["manifest.json", ""]]), notjson: zip([MIME, ["manifest.json", "{not json"]]),
  nopresets: zip([MIME, ["manifest.json", '{"cof":"1.2","presets":{}}']]), noversion: zip([MIME, ["manifest.json", '{"presets":{"a":{}}}']]) };
const WANT = {
  builder: { fr: { notzip: "Ouverture impossible : ce n'est pas une archive ZIP (fichier abîmé, ou pas un .cof)", empty: /^Ouverture impossible : le manifest\.json de ce fichier est absent ou n'est pas du JSON valide\. \(/,
                   noversion: /^Ouverture impossible : version du format absente : lancez `cof migrate`/ },
             en: { notzip: "Cannot open : this is not a ZIP archive (damaged file, or not a .cof)", empty: /^Cannot open : this file's manifest\.json is missing or is not valid JSON\. \(/, noversion: /^Cannot open : format version missing : run `cof migrate`/ },
             de: { notzip: /das ist kein ZIP-Archiv \(beschädigte Datei oder keine \.cof\)$/ } },
  viewer: { fr: { notzip: "Ce fichier n'est pas un .cof lisible : ce n'est pas une archive ZIP (fichier abîmé, ou pas un .cof).", notjson: /^Ce fichier n'est pas un \.cof lisible : son manifest\.json est absent ou n'est pas du JSON valide\. \(/,
                  nopresets: "Ce fichier n'est pas un .cof lisible : son manifest.json ne déclare aucun preset (un objet « presets » non vide est attendu)." },
            en: { notzip: "This file is not a readable .cof: it is not a ZIP archive (damaged file, or not a .cof).", nopresets: "This file is not a readable .cof: its manifest.json declares no preset (a non-empty « presets » object is expected)." },
            ja: { nopresets: /manifest\.json にプリセットがありません/ } } };
const match = (w, s) => typeof w === "string" ? s === w : w.test(s || "");

(async () => {
  const browser = await chromium.launch();
  for (const [page, langs] of Object.entries(WANT)) for (const [lang, cases] of Object.entries(langs)) for (const [k, want] of Object.entries(cases)) {
    const ctx = await browser.newContext(); await ctx.route(/^https?:\/\//, r => r.abort());
    await ctx.addInitScript(l => { try { localStorage.clear(); localStorage.setItem("cof-lang", l); localStorage.setItem("cofv-lang", l); } catch (e) { } }, lang);
    const p = await ctx.newPage(); const msgs = [], errs = []; p.on("dialog", d => { msgs.push(d.message()); d.accept().catch(() => { }); }); p.on("pageerror", e => errs.push(e.message));
    await p.goto("file://" + path.join(ROOT, page === "builder" ? "builder/index.html" : "viewer/index.html")); await p.waitForTimeout(300);
    const b64 = FILES[k].toString("base64"); let got;
    if (page === "builder") { await p.evaluate(async b64 => { welcomeClose(); await openCofFile(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "x.cof")); }, b64); await p.waitForTimeout(300); got = msgs[0]; }
    else { await p.evaluate(b64 => { const i = document.querySelector("input[type=file]"); const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "x.cof")); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, b64);
      await p.waitForTimeout(800); got = await p.evaluate(() => { const e = document.getElementById("loadErr"); return e && !e.hidden ? e.textContent : null; }) || msgs[0]; }
    check(match(want, got), `${page}, ${lang}, ${k}: ${JSON.stringify(got)}`);
    check(!errs.length, `${page}, ${lang}, ${k}: no page error ${errs.join(" | ")}`);
    await ctx.close();
  }
  await browser.close();
  console.log(ok ? "open_errors_lang_test: all passed" : "open_errors_lang_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
