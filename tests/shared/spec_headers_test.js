#!/usr/bin/env node
/* Specification and RFC headers — I6 (1.2.4, decision D2 of 20 Nov.: in 1.2.4). What a host reads first said stale things:
   the specification called itself « 1.0 » and its schemas « published at /schemas/1.0/ » while files say `cof: "1.2"`; § 11.0 listed neither
   `memory` nor `psyche-node`; the psyche-node schema was « draft for 1.2 » in its title and « FROZEN for 1.2 » in its description; RFC 0002 to
   0006 said « open for comments until » a date that has passed. Now: the headers (English and French) say the format is at 1.2 and where its
   additions are specified, § 11.0 lists the two sub-file schemas, the schema's title is « COF 1.2 » in its three copies, and the RFC headers
   say the comment period closed — they say nothing of an acceptance, which is not decided here.
   Usage: node tests/shared/spec_headers_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const en = read("spec/SPEC.md"), fr = read("spec/SPEC.fr.md");
check(/^## Specification 1\.0 .*format now at 1\.2$/m.test(en) && /\*\*Current format: 1\.2\*\*/.test(en), "SPEC.md: the header says the format is at 1.2");
check(/^## Spécification 1\.0 .*format aujourd'hui en 1\.2$/m.test(fr) && /\*\*Format actuel : 1\.2\*\*/.test(fr), "SPEC.fr.md: the same in French");
for (const [n, s] of [["SPEC.md", en], ["SPEC.fr.md", fr]]) {
  check(/schemas\/1\.0\/`, `…\/1\.1\/` (and|et) `…\/1\.2\/`/.test(s), `${n}: the three schema folders are named`);
  check(["0002", "0003", "0004", "0005", "0006"].every(r => s.includes("RFC " + r)), `${n}: the RFCs of 1.1 and 1.2 are named`);
  const s11 = s.slice(s.indexOf("### 11.0"), s.indexOf("### 11.1"));
  check(/`memory` \(RFC 0002\)/.test(s11) && /`psyche-node` \(RFC 0004\)/.test(s11), `${n} § 11.0 lists memory and psyche-node`);
}
const copies = ["spec/schemas/psyche-node.schema.json", "schemas/1.2/psyche-node.schema.json", "cli/cof_cli/schemas/psyche-node.schema.json"].map(f => JSON.parse(read(f)));
check(copies.every(c => c.title === "COF psyche node (RFC 0004, COF 1.2)"), "psyche-node schema: title « COF 1.2 » in its three copies (no « draft »)");
for (const f of fs.readdirSync(path.join(ROOT, "rfcs")).filter(f => /^000[2-6]-/.test(f))) {
  const head = read("rfcs/" + f).split("\n").slice(0, 4).join("\n");
  check(!/open for comments until/.test(head) && /comment period closed on (14|22) November 2026/.test(head) && !/\baccepted\b/i.test(head), `rfcs/${f}: comment period closed, no acceptance claimed`);
}
check(!/open for comments until/.test(read("docs/IMPLEMENTING.md")), "docs/IMPLEMENTING.md quotes the headers as they are now");
console.log(ok ? "spec_headers_test: all passed" : "spec_headers_test: FAILURES"); process.exit(ok ? 0 : 1);
