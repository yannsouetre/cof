#!/usr/bin/env node
/* Release notes — P15 (1.2.4): an older note that announces a version for a date says when that version really came out, the planned text
   kept as written (docs/release-notes-1.2.2.md: « 1.2.3 — planned for 29 November 2026 », released on 22 November).
   Usage: node tests/shared/release_notes_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true; const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const s = fs.readFileSync(path.join(ROOT, "docs", "release-notes-1.2.2.md"), "utf8");
const line = s.split("\n").find(l => /1\.2\.3 — planned for 29 November 2026/.test(l)) || "";
check(line && /released earlier, on 22 November 2026: see \[release-notes-1\.2\.3\.md\]\(release-notes-1\.2\.3\.md\)/.test(line), "P15: the 1.2.2 note's planned 1.2.3 says it came out on 22 November, the planned text kept");
check(fs.existsSync(path.join(ROOT, "docs", "release-notes-1.2.3.md")), "P15: the link leads to an existing note");
console.log(ok ? "release_notes_test: all passed" : "release_notes_test: FAILURES"); process.exit(ok ? 0 : 1);
