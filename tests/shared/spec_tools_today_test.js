#!/usr/bin/env node
/* Specification — what the reference tools write today (1.2.4).
   I7: the specification announced `.charx` among the exports since 1.0, and the builder's « ancillary exports » listed `.charx` and `.vrm`;
       CHARX reached the tools in 1.2.3 (`cof export --format charx`, `cof import`), the builder does not export it (planned for 1.4) and no
       tool writes a `.vrm` or an OCI artifact. § 1.3 now says which tool writes which envelope; § 11.2 lists the builder's real exports.
   I8: the specification describes a separate `lorebook.json` that no tool writes: it now says the tools keep a card's lorebook inside
       `card.json` (`character_book`), that `cof export` reads a separate one when a file carries it and the builder keeps it as read.
   Usage: node tests/shared/spec_tools_today_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const en = fs.readFileSync(path.join(ROOT, "spec", "SPEC.md"), "utf8"), fr = fs.readFileSync(path.join(ROOT, "spec", "SPEC.fr.md"), "utf8");
const sec = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a) + 1));
/* I7 */
const e13 = sec(en, "### 1.3", "\n## "), f13 = sec(fr, "### 1.3", "\n## ");
check(/`cof export` writes the PNG card, the `\.charx` \(since 1\.2\.3/.test(e13) && /builder writes the PNG card and `SOUL\.md` \/ `IDENTITY\.md` \(its `\.charx` export is planned for 1\.4\)/.test(e13) && /No tool writes a `\.vrm` or an OCI artifact yet/.test(e13), "SPEC.md § 1.3: which tool writes which envelope");
check(/`cof export` écrit la carte PNG, le `\.charx` \(depuis la 1\.2\.3/.test(f13) && /son export `\.charx` est prévu en 1\.4/.test(f13) && /Aucun outil n'écrit encore de `\.vrm`/.test(f13), "SPEC.fr.md § 1.3: the same");
check(/ancillary exports \(PNG ccv3 and SOUL\/IDENTITY; `\.charx` planned for 1\.4\)/.test(en) && !/ancillary exports \(PNG ccv3, `\.charx`, SOUL\/IDENTITY, `\.vrm`\)/.test(en), "SPEC.md § 11.2: the builder's real exports");
check(/exports annexes \(PNG ccv3 et SOUL\/IDENTITY ; `\.charx` prévu en 1\.4\)/.test(fr), "SPEC.fr.md § 11.2: the same");
/* I7, review of packet 5: every format of `cof export` named — the card alone and hermes too */
check(/the card alone as JSON \(`--format card`\)/.test(e13) && /`--format hermes`, a Hermes Agent profile/.test(e13) && /`--format agent`/.test(e13), "SPEC.md § 1.3: card, agent and hermes named");
check(/la carte seule en JSON \(`--format card`\)/.test(f13) && /`--format hermes`, un profil Hermes Agent/.test(f13), "SPEC.fr.md § 1.3: the same");
/* I8 */
check(/the reference tools keep a card's lorebook inside `card\.json` as `character_book` and write no separate `lorebook\.json`/.test(en), "SPEC.md: where the tools keep a lorebook");
check(/except `cof migrate`, which moves the `lorebook` of a v0\.2 file to `elements\/personality\/p1\/lorebook\.json`/.test(en) && /sauf `cof migrate`, qui déplace le `lorebook` d'un fichier v0\.2 vers `elements\/personality\/p1\/lorebook\.json`/.test(fr), "review of packet 5: the exception named in both languages (cli/cof_cli/migrate.py)");
check(/les outils de référence gardent le lorebook d'une carte dans `card\.json` comme `character_book` et n'écrivent pas de `lorebook\.json` séparé/.test(fr), "SPEC.fr.md: the same");
console.log(ok ? "spec_tools_today_test: all passed" : "spec_tools_today_test: FAILURES"); process.exit(ok ? 0 : 1);
