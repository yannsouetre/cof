#!/usr/bin/env node
/* Builder — K2 (1.2.4): a page served in http:// on a local network has no crypto.subtle (browsers keep it for https and localhost), and
   « Construire » stopped on « Cannot read properties of undefined (reading 'digest') ». The builder now computes the SHA-256 itself there:
   a file opened and built without crypto.subtle gets the same checksums as with it, and the plain-JavaScript SHA-256 gives Node's result
   on the sizes around a block's edges.
   Not in this subject: the creation from a text, a card or a file computes its own checksums in tools/shared/cofdraft.js (left to Development).
   Usage: node tests/builder/no_subtle_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const SAMPLE = fs.readFileSync(path.join(ROOT, "viewer", "samples", "clara-mercier.cof")).toString("base64");

(async () => {
  const browser = await chromium.launch();
  const run = async nosub => { const c = await browser.newContext(); await c.route(/^https?:\/\//, r => r.abort());
    if (nosub) await c.addInitScript(() => { Object.defineProperty(window.crypto, "subtle", { get: () => undefined, configurable: true }); });
    const p = await c.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept().catch(() => { }));
    await p.goto("file://" + path.join(ROOT, "builder", "index.html")); await p.waitForTimeout(300);
    const r = await p.evaluate(async b64 => { welcomeClose(); await openCofFile(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], "clara.cof")); await new Promise(r => setTimeout(r, 800));
      try { const { manifest, blob } = await buildBlob({ maxside: "0", fmt: "keep" }); return { ok: true, sub: !!(window.crypto && crypto.subtle), sums: manifest.assets.map(a => a.path + " " + a.sha256), size: blob.size }; }
      catch (e) { return { ok: false, msg: e.message }; } }, SAMPLE);
    r.errs = errs; r.page = p; r.ctx = c; return r; };

  const a = await run(false), z = await run(true);
  check(a.ok && a.sub, "with crypto.subtle: the sample builds");
  check(z.ok && !z.sub, "without crypto.subtle (http on a local network): the sample builds" + (z.ok ? "" : " — " + z.msg));
  check(a.ok && z.ok && a.sums.length > 10 && JSON.stringify(a.sums) === JSON.stringify(z.sums), `same checksums for its ${a.sums ? a.sums.length : 0} files`);

  /* the plain-JavaScript SHA-256 against Node's, around the 64-byte block edges */
  if (typeof z.page !== "undefined") {
    const sizes = [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 65537, 1048576 + 7];
    const bufs = sizes.map((n, i) => { const b = Buffer.alloc(n); for (let j = 0; j < n; j++) b[j] = (j * 31 + i * 7 + (j >> 8)) & 255; return b; });
    const got = await z.page.evaluate(list => list.map(b64 => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return sha256js(u); }), bufs.map(b => b.toString("base64")));
    const want = bufs.map(b => crypto.createHash("sha256").update(b).digest("hex"));
    const bad = sizes.filter((n, i) => got[i] !== want[i]);
    check(!bad.length, `sha256js equals Node's SHA-256 on ${sizes.length} sizes (0 to 1 MiB)${bad.length ? " — wrong at " + bad.join(", ") : ""}`);
    const abc = await z.page.evaluate(() => sha256js(new TextEncoder().encode("abc")));
    check(abc === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256js(« abc ») is the standard value");
  }
  check(!a.errs.length && !z.errs.length, "no page error" + (z.errs.length ? " — " + z.errs[0] : ""));
  await browser.close();
  console.log(ok ? "no_subtle_test: all passed" : "no_subtle_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
