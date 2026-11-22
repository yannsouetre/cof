#!/usr/bin/env node
/* Explorer (viewer/index.html) — F3 (1.2.3.2): a total decompression ceiling. Each member was capped (1 GiB, 100:1) but nothing capped the
   sum of the members inflated one by one and kept. Checks: an archive whose declared sizes add up beyond 4 GiB is refused at open (the
   CLI's `uncompressed size > 4 GiB`); what is really inflated is counted and stops at the ceiling (lowered here for the test); the
   published sample still opens. Usage: node tests/viewer/zip_cap_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-vzip-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const PY = process.env.PYTHON || "python3";
const py = (code, ...args) => spawnSync(PY, ["-c", code, ...args], { encoding: "utf8", cwd: path.join(ROOT, "cli") });
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  /* fixtures: example 01 packed, with three deflated 200 KB members; the same with the central directory declaring 3.75 GiB twice */
  const good = path.join(WORK, "notes.cof"), bomb = path.join(WORK, "declared.cof");
  const r = py(`
import shutil, sys, struct, zipfile, pathlib, subprocess
root, work = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
d = work / "clara"; shutil.rmtree(d, ignore_errors=True); shutil.copytree(root / "spec/examples/01-clara-text-only", d)
import random
rnd = random.Random(7); words = "star chart quiet lamp harbour river stone glass rope ink map tide wind bell oak salt".split()
for k in "abc":
    (d / "notes").mkdir(exist_ok=True); (d / "notes" / f"{k}.txt").write_text(" ".join(rnd.choice(words) + str(rnd.randrange(1000)) for _ in range(30000)), "utf-8")
assert subprocess.run([sys.executable, "-m", "cof_cli.cli", "pack", str(d), "-o", sys.argv[3]], capture_output=True).returncode == 0
b = bytearray(pathlib.Path(sys.argv[3]).read_bytes()); i = 0; n = 0
while (i := b.find(b"PK\\x01\\x02", i)) >= 0:
    name = bytes(b[i+46:i+46+struct.unpack("<H", b[i+28:i+30])[0]])
    if name.startswith(b"notes/") and n < 2: b[i+24:i+28] = struct.pack("<I", 0xF0000000); n += 1
    i += 4
pathlib.Path(sys.argv[4]).write_bytes(bytes(b)); print(n)`, ROOT, WORK, good, bomb);
  check(r.status === 0 && r.stdout.trim() === "2", "fixtures built " + r.stderr.slice(-400));

  await new Promise(res => server.listen(0, "127.0.0.1", res)); const BASE = `http://127.0.0.1:${server.address().port}/viewer/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.route("**/*", rt => /^http:\/\/127\.0\.0\.1:/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.dismiss().catch(() => {}));
  await page.addInitScript(() => { try { localStorage.setItem("cofv-lang", "en") } catch (e) {} });
  await page.goto(BASE); await page.waitForTimeout(400);
  const open = async (file) => page.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    await openBuffer(u.buffer, "x.cof"); const e = document.getElementById("loadErr"); return e.hidden ? null : e.textContent; }, fs.readFileSync(file).toString("base64"));

  const e1 = await open(bomb);
  check(e1 && /declared uncompressed size beyond 4096 MiB in total \(zip bomb\?\)/.test(e1), "declared sizes beyond 4 GiB in total: refused at open — " + e1);
  const e2 = await open(good);
  check(e2 === null, "the same archive, honest: it opens " + e2);
  const run = await page.evaluate(async () => { const before = Z.inflated; TOTAL_CAP = Z.inflated + 250000; const out = { before };
    try { await bytes("notes/a.txt"); out.a = "read"; } catch (e) { out.a = e.message; }
    try { await bytes("notes/b.txt"); out.b = "read"; } catch (e) { out.b = e.message; }
    out.after = Z.inflated; TOTAL_CAP = 4 * 1024 * 1024 * 1024; return out; });
  check(run.before > 0 && run.a === "read" && /notes\/b\.txt: the archive inflates beyond 0 MiB in total \(zip bomb\?\)|notes\/b\.txt: the archive inflates beyond \d+ MiB in total/.test(run.b) && run.after - run.before < 250000,
    "what is really inflated is counted: the member that would cross the ceiling is refused " + JSON.stringify(run));
  const e3 = await open(path.join(ROOT, "viewer", "samples", "clara-mercier.cof"));
  check(e3 === null && await page.evaluate(() => !document.getElementById("app").hidden), "the published sample opens " + e3);
  check(errors.length === 0, "no page error " + errors.join(" | "));
  await browser.close(); server.close();
  if (!process.argv[3]) fs.rmSync(WORK, { recursive: true, force: true });
  console.log(ok ? "\nALL OK" : "\nFAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
