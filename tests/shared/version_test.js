#!/usr/bin/env node
/* The tools' version, four parts since 1.2.3.1 (an update of 1.2.3: tools only, the format stays 1.2). No browser, no network.
   - tools/og-cards/version.js reads a three- or four-part version from a page and gives the major.minor the share cards print
     (the regular expression it replaces only read three parts);
   - every place that states the tools' version agrees: cof-cli (`__version__`, pyproject, `cof --version`), the browser layer
     (COFAI.version in tools/shared/cofai.js and its inlined copies in the builder and the player), COFSELECT, the builder's header
     « outils … » (and its five translations), the explorer's « explorer … » (and its Character.AI version), the player's transcript
     stamp, CITATION.cff; the page revision is the same in the builder and the player; the format version stays « 1.2 ».
   Usage: node tests/shared/version_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const { toolVersion, majorMinor } = require(path.join(ROOT, "tools", "og-cards", "version.js"));
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const all = (s, re) => [...s.matchAll(re)].map(m => m[1]);

// 1. three and four parts
for (const [html, v, mm] of [["<span>explorer 1.2.3</span>", "1.2.3", "1.2"], ["<span>explorer 1.2.3.1</span>", "1.2.3.1", "1.2"], ["explorer 1.2.3.12 ·", "1.2.3.12", "1.2"], ["explorer 1.3.0", "1.3.0", "1.3"], ["explorer 2.0", "2.0", "2.0"]])
  check(toolVersion(html, "explorer") === v && majorMinor(toolVersion(html, "explorer")) === mm, `« ${html} » → ${toolVersion(html, "explorer")} → major.minor ${majorMinor(v)}`);
check(toolVersion("no version here", "explorer") === null, "no version → null");
// what the former expression read from a four-part version: three parts only
check((/explorer (\d+\.\d+\.\d+)/.exec("explorer 1.2.3.1") || [])[1] === "1.2.3", "the former expression read « 1.2.3 » from « explorer 1.2.3.1 » (fixed: it reads the four parts)");

// 2. one version for the tools
const cliInit = read("cli/cof_cli/__init__.py"), V = (/__version__ = "([^"]+)"/.exec(cliInit) || [])[1];
check(/^\d+(\.\d+){2,3}$/.test(V || ""), `cof-cli __version__ « ${V} »: a release version of three or four numbers (PEP 440)`);
check((/^SPEC_VERSION = "([^"]+)"/m.exec(cliInit) || [])[1] === "1.2", "the format version stays 1.2 (SPEC_VERSION)");
check((/^version = "([^"]+)"/m.exec(read("cli/pyproject.toml")) || [])[1] === V, "cli/pyproject.toml has the same version");
{ const r = spawnSync(process.env.PYTHON || "python3", ["-m", "cof_cli.cli", "--version"], { encoding: "utf8", cwd: path.join(ROOT, "cli") });
  check((r.stdout || "").trim() === "cof-cli " + V, `cof --version → « ${(r.stdout || r.stderr || "").trim()} »`); }
const cofai = read("tools/shared/cofai.js"), B = read("builder/index.html"), P = read("player/index.html");
const cv = all(cofai, /const COFAI = \{ version: "([^"]+)", pageBuild: "([^"]+)"/g)[0], build = (/const COFAI = \{ version: "[^"]+", pageBuild: "([^"]+)"/.exec(cofai) || [])[1];
check(cv === V, `tools/shared/cofai.js COFAI.version « ${cv} »`);
for (const [f, s] of [["builder/index.html", B], ["player/index.html", P]]) {
  const got = /const COFAI = \{ version: "([^"]+)", pageBuild: "([^"]+)"/.exec(s) || [];
  check(got[1] === V && got[2] === build, `${f}: its inlined COFAI is ${got[1]} · page ${got[2]} (the shared file: ${V} · page ${build})`);
  check(all(s, /return \{ version: "([^"]+)", WEIGHTS/g).every(x => x === V), `${f}: COFSELECT.version ${V}`);
}
check((/return \{ version: "([^"]+)", WEIGHTS/.exec(read("tools/shared/cofselect.js")) || [])[1] === V, "tools/shared/cofselect.js: COFSELECT.version " + V);
check(/^r\d+(-[a-z][a-z0-9]*)?$/.test(build || ""), `the page revision « ${build} » (r + a number, with a lowercase suffix for a page set that is not a release: « r39-barre », « r39-barre2 », lot 3 on 1.2.3.2)`);
{ const h = (/const VER_LINE="([^"]+)",VER_TIP="([^"]+)";/.exec(B) || []);   // lot 3 (A1): the version line left the header's title for the foot of « ⚙ Paramétrage »
  check(h[1] === `· format 1.2 · outils ${V} · builder ${V}` && h[2].includes(`Outils : COF ${V}.`) && h[2].includes(`Builder : ${V}.`) && /<h1>COF Builder<\/h1>/.test(B), `builder version line (foot of ⚙ Paramétrage) « COF Builder ${h[1]} », the header's title « COF Builder »`);
  /* P30 (lot of 13 Dec., r49): the builder's own number follows the tools' version, as the explorer's and the player's do (it said
     « builder 0.15.0 » / « cof-builder/0.15.0 » from 15 Nov. on, whatever the pages became): the version line, its tip, their five
     translations, and every « cof-builder/… » stamp the page writes (provenance.generator, completeness.computed_by) */
  { const lines = [...all(B, /const VER_LINE="([^"]+)"/g), ...all(B, /VER_TIP="([^"]+)"/g), ...all(B, /"· format 1\.2 · outils [^"]+":"([^"]+)"/g), ...all(B, /"Format du fichier : COF 1\.2 [^"]+":"([^"]+)"/g)].join("\n");
    const nums = all(lines, /[Bb]uilder ?[:：]? ?(\d+\.\d+\.\d+(?:\.\d+)?)/g), stamps = all(B, /cof-builder\/(\d[\d.]*\d)/g);
    check(nums.length === 12 && nums.every(x => x === V), `the builder's number in the version line, its tip and their translations is ${V} (${nums.length} places: ${[...new Set(nums)].join(", ")})`);
    check(stamps.length >= 4 && stamps.every(x => x === V), `every « cof-builder/… » the builder writes says cof-builder/${V} (${stamps.length} places: ${[...new Set(stamps)].join(", ")})`); }
  const tr = all(B, /"· format 1\.2 · outils [^"]+":"([^"]+)"/g);
  check(tr.length === 5 && tr.every(x => x.includes(V + " ·") && !x.includes("1.2.3 ·")), `the header's five translations carry ${V}: ${tr.map(x => x.replace(/ · builder.*/, "")).join(" | ")}`); }
for (const f of ["viewer/index.html", "viewer/character-ai/index.html"]) check(toolVersion(read(f), "explorer") === V, `${f}: « explorer ${toolVersion(read(f), "explorer")} »`);
check(read("tools/player/player.js").includes(`"exported_by: cof-player ${V}"`) && P.includes(`"exported_by: cof-player ${V}"`), `the player's transcripts say « exported_by: cof-player ${V} »`);
check((/^version: (.+)$/m.exec(read("CITATION.cff")) || [])[1] === V, "CITATION.cff: version " + V);

console.log(ok ? "ALL OK" : "SOME CHECKS FAILED"); process.exit(ok ? 0 : 1);
