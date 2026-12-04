#!/usr/bin/env node
/* Documents a user reads — J16 (1.2.4: « tout en anglais pour la 1.2.4 », ShadowKyogre's feedback of 21 Nov.). Six documents were in French
   only: docs/roadmap.md, docs/state-of-the-art.md, docs/design-notes-phase0.md, rfcs/0000-template.md, rfcs/0001-container.md,
   tools/seed/README.md. Each is now in English, its French text kept next to it as <name>.fr.md, the two linked to each other; the
   web links of the French text are all in the English one. LICENSES.md (which mixes the two languages) is left for Development: it is a
   licence text, outside this packet.
   Usage: node tests/shared/english_docs_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const DOCS = ["docs/roadmap.md", "docs/state-of-the-art.md", "docs/design-notes-phase0.md", "rfcs/0000-template.md", "rfcs/0001-container.md", "tools/seed/README.md"];
/* a rough language measure: the share of very common French and English words */
const FR = /\b(le|la|les|des|du|une|est|sont|pour|avec|dans|sur|pas|qui|que|et|ou|au|aux|ce|cette|leur|nous|vous|être|fait)\b/gi;
const EN = /\b(the|of|and|is|are|for|with|in|on|not|which|that|to|a|an|it|this|their|we|you|be|done|by|from|as)\b/gi;
const share = s => { const t = s.replace(/```[\s\S]*?```/g, "").replace(/`[^`]*`/g, "").replace(/\]\([^)]*\)/g, "]"); const f = (t.match(FR) || []).length, e = (t.match(EN) || []).length; return e / Math.max(1, e + f); };
const links = s => new Set([...s.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(m => m[1]));
for (const d of DOCS) {
  const fr = d.replace(/\.md$/, ".fr.md"), en = path.join(ROOT, d), frp = path.join(ROOT, fr);
  if (!fs.existsSync(en) || !fs.existsSync(frp)) { check(false, `${d} and ${fr} exist`); continue; }
  const e = fs.readFileSync(en, "utf8"), f = fs.readFileSync(frp, "utf8"), base = path.basename(d), fbase = path.basename(fr);
  check(share(e) > 0.85, `${d} is in English (English share ${share(e).toFixed(2)})`);
  check(share(f) < 0.5, `${fr} keeps the French text (English share ${share(f).toFixed(2)})`);
  check(e.includes(`(${fbase})`) && f.includes(`(${base})`), `${d} and ${fr} link to each other`);
  const lf = links(f), le = links(e), miss = [...lf].filter(u => !le.has(u));
  check(!miss.length, `${d}: all ${lf.size} web links of the French text are kept${miss.length ? " — missing " + miss.slice(0, 3).join(", ") : ""}`);
}
const sf = fs.readFileSync(path.join(ROOT, "spec", "SPEC.fr.md"), "utf8");
check(sf.includes("`docs/state-of-the-art.fr.md`"), "SPEC.fr.md points to the French survey");
console.log(ok ? "english_docs_test: all passed" : "english_docs_test: FAILURES"); process.exit(ok ? 0 : 1);
