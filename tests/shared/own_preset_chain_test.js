#!/usr/bin/env node
/* K13, shared part (1.2.4): the preset chain of tools/shared/cofselect.js follows `extends` only when it is a string that names a preset of
 * the file, as cli/cof_cli/model.py does. A number (« extends: 1 » with a preset named "1") or a one-element list (["default"]) was followed
 * by the JavaScript side (hasOwnProperty turns them into "1" / "default") and not by cof-cli: the slots, the owner and the age of a preset
 * differed between the pages and the command line. Prototype names (« constructor », « __proto__ ») were already refused (own keys only).
 *   node tests/shared/own_preset_chain_test.js [repo-root] */
"use strict";
const assert = require("assert"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const X = require(path.join(ROOT, "tools", "shared", "cofselect.js"))._internal;
const m = { default_identity: "clara", identities: { clara: { name: "Clara" }, lou: { name: "Lou" } },
  elements: { appearance: { variants: { a1: { kind: "face", age: { value: 34, unit: "years" } }, a2: { kind: "face", age: { value: 70, unit: "years" } } } } },
  presets: { default: { slots: { appearance: ["a1"] } }, "1": { identity: "lou", slots: { appearance: ["a2"] } },
    num: { extends: 1 }, list: { extends: ["default"] }, proto: { extends: "constructor" }, str: { extends: "1" } } };
const PY = `
import json, sys
from cof_cli.model import resolve_preset_slots, preset_owner
m = json.loads(sys.argv[1]); out = {}
for pid in ("num", "proto", "str"):
    out[pid] = {"slots": resolve_preset_slots(m, pid), "owner": preset_owner(m, pid)}
print(json.dumps(out))`;
const py = JSON.parse(execFileSync("python3", ["-c", PY, JSON.stringify(m)], { cwd: path.join(ROOT, "cli"), encoding: "utf-8" }));
let n = 0;
for (const pid of ["num", "proto", "str"]) {
  assert.deepStrictEqual(X.resolvePresetSlots(m, pid), py[pid].slots, pid + ": slots differ from cof-cli " + JSON.stringify([X.resolvePresetSlots(m, pid), py[pid].slots]));
  assert.strictEqual(X.presetOwner(m, pid), py[pid].owner, pid + ": owner differs from cof-cli");
  n++;
}
assert.deepStrictEqual(X.resolvePresetSlots(m, "num"), {}, "a number is not a preset id");
assert.deepStrictEqual(X.resolvePresetSlots(m, "list"), {}, "a list is not a preset id (the schema refuses it; cof-cli stops on it)");
assert.strictEqual(X.presetOwner(m, "list"), "clara", "a list: no owner inherited, the default character");
assert.deepStrictEqual(X.resolvePresetSlots(m, "str"), { appearance: ["a2"] }, "the string \"1\" names preset \"1\": followed");
console.log(`own_preset_chain_test: ${n} presets compared with cof-cli, all passed`);
