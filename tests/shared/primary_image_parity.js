#!/usr/bin/env node
/* I17 (1.2.4): parity of the primary image between tools/shared/cofsoul.js (primaryImage, the IDENTITY.md « Avatar » line) and cof-cli
 * (model.preset_primary_image, convert.export_soul) — on example 10 with en-65's own primary_image removed: en-65 redeclares appearance,
 * so the inherited image of « default » (not applied by en-65) gives way to en-65's automatic one; every preset compared.
 *   node tests/shared/primary_image_parity.js [repo-root] */
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const S = require(path.join(ROOT, "tools", "shared", "cofsoul.js"));
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "cof-i17-"));
const d = path.join(WORK, "ex10"); fs.cpSync(path.join(ROOT, "spec", "examples", "10-clara-mercier"), d, { recursive: true });
const m = JSON.parse(fs.readFileSync(path.join(d, "manifest.json"), "utf-8")); delete m.presets["en-65"].primary_image;
fs.writeFileSync(path.join(d, "manifest.json"), JSON.stringify(m, null, 2));
const read = rel => { try { return JSON.parse(fs.readFileSync(path.join(d, rel), "utf-8")); } catch (e) { return null; } };
const PY = `
import json, sys
from pathlib import Path
from cof_cli.model import preset_primary_image
from cof_cli.convert import export_soul
src = Path(sys.argv[1]); m = json.loads((src / "manifest.json").read_text("utf-8"))
print(json.dumps({pid: {"pim": preset_primary_image(m, pid), "identity": export_soul(src, pid)[1]} for pid in m["presets"]}))`;
const py = JSON.parse(execFileSync("python3", ["-c", PY, d], { cwd: path.join(ROOT, "cli"), encoding: "utf-8", maxBuffer: 1 << 26 }));
const A = {}; for (const a of m.assets || []) A[a.id] = a;
let n = 0;
for (const pid of Object.keys(m.presets)) {
  const js = S.primaryImage(m, pid, S.resolved(m, pid), A);
  assert.strictEqual(js, py[pid].pim, pid + ": primary image differs (js " + js + ", py " + py[pid].pim + ")");
  assert.strictEqual(S.exportSoul(m, read, pid, {}).identity, py[pid].identity, pid + ": IDENTITY.md differs");
  n++;
}
assert.strictEqual(py["en-65"].pim, "a-appearance-a3-face-2u2o", "en-65: its own automatic image, not default's (" + py["en-65"].pim + ")");
assert.ok(/Avatar: elements\/appearance\/a3\//.test(py["en-65"].identity), "en-65: the IDENTITY.md avatar is its own");
assert.strictEqual(py["fr"].pim, m.presets.default.primary_image, "fr: the inherited image it still applies is kept");
console.log(`primary_image_parity: ${n} presets, cofsoul.js = cof-cli`);
