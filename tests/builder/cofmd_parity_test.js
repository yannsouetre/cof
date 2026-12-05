#!/usr/bin/env node
/* COF.md — G7 and D57 (1.2.4): the note written at the root of a .cof by the builder (selfDescription, the shared block the player copies)
   and by cof-cli (cof_cli/selfdesc.py self_description) was not the same text, and no check compared them: the builder lacked `cof psyche
   add`, `psyche-node.json`, the lived psyche paragraph and the newer psyche and memory lines; For every example of the repository, both texts are now identical but for the signature.
   Usage: node tests/builder/cofmd_parity_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
(async () => {
  const browser = await chromium.launch(); const ctx = await browser.newContext(); await ctx.route(/^https?:\/\//, r => r.abort());
  const p = await ctx.newPage(); await p.goto("file://" + path.join(ROOT, "builder", "index.html") + "?nowelcome"); await p.waitForTimeout(300);
  const exs = fs.readdirSync(path.join(ROOT, "spec", "examples")).filter(d => fs.existsSync(path.join(ROOT, "spec", "examples", d, "manifest.json")));
  for (const d of exs) { const mf = path.join(ROOT, "spec", "examples", d, "manifest.json"); const m = JSON.parse(fs.readFileSync(mf, "utf8"));
    const js = await p.evaluate(m => selfDescription(m), m);
    const py = execFileSync("python3", ["-c", "import json,sys\nfrom cof_cli.selfdesc import self_description\nsys.stdout.write(self_description(json.load(open(sys.argv[1], encoding='utf-8'))))", mf], { cwd: path.join(ROOT, "cli"), encoding: "utf8" });
    const a = js.trimEnd().split("\n"), b = py.trimEnd().split("\n");
    const body = JSON.stringify(a.slice(0, -1)) === JSON.stringify(b.slice(0, -1));
    const firstDiff = body ? -1 : a.findIndex((x, i) => x !== b[i]);
    check(body, `${d}: the builder's COF.md is cof-cli's but for the signature${body ? "" : " — first difference at line " + (firstDiff + 1) + ": « " + (a[firstDiff] || "").slice(0, 90) + " » / « " + (b[firstDiff] || "").slice(0, 90) + " »"}`);  }
  await browser.close();
  console.log(ok ? "cofmd_parity_test: all passed" : "cofmd_parity_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
