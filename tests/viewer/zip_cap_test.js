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
  /* review of lot 2 (F-6, m-8): this archive (7.5 GiB declared from a few hundred KB) now meets the first rule of `cof validate`, the ratio in all */
  check(e1 && /suspicious compression ratio in all \(more than 100:1\) \(zip bomb\?\)/.test(e1), "declared sizes far beyond what the archive holds: refused at open — " + e1);
  const e2 = await open(good);
  check(e2 === null, "the same archive, honest: it opens " + e2);
  const run = await page.evaluate(async () => { const before = Z.inflated; TOTAL_CAP = Z.inflated + 250000; const out = { before };
    try { await bytes("notes/a.txt"); out.a = "read"; } catch (e) { out.a = e.message; }
    try { await bytes("notes/b.txt"); out.b = "read"; } catch (e) { out.b = e.message; }
    out.after = Z.inflated; TOTAL_CAP = 256 * 1024 * 1024; return out; });
  check(run.before > 0 && run.a === "read" && /notes\/b\.txt: the archive inflates beyond 0 MiB in total \(zip bomb\?\)|notes\/b\.txt: the archive inflates beyond \d+ MiB in total/.test(run.b) && run.after - run.before < 250000,
    "what is really inflated is counted: the member that would cross the ceiling is refused " + JSON.stringify(run));
  /* review of lot 2, F-6 / m-8: the explorer's rules are those of `cof validate` (container.expansion_errors), applied at open from the
     declared sizes, plus an in-memory ceiling of 256 MiB on what is inflated (the largest character the project plans is about 50 MB) */
  const fx = py(`
import os, sys, zipfile, struct, pathlib, shutil, subprocess
work = pathlib.Path(sys.argv[1]); good = pathlib.Path(sys.argv[2])
def bomb(out, n, pad=0):
    with zipfile.ZipFile(good) as zi, zipfile.ZipFile(out, "w") as zo:
        for i in zi.infolist(): zo.writestr(i, zi.read(i.filename))
        for k in range(n): zo.writestr(zipfile.ZipInfo(f"files/pad/z{k:05d}.txt"), b"\\0" * (1 << 20), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        if pad: zo.writestr(zipfile.ZipInfo("files/pad/noise.bin"), os.urandom(pad), compress_type=zipfile.ZIP_STORED)
bomb(work / "many.cof", 300)
bomb(work / "padded.cof", 120, 1_400_000)
# a deflated member of 16 MB of noise whose central directory declares 300 MiB: under 100:1 in all and under 64 MiB + 16 × the size, over 256 MiB in memory
out = work / "big.cof"
with zipfile.ZipFile(good) as zi, zipfile.ZipFile(out, "w") as zo:
    for i in zi.infolist(): zo.writestr(i, zi.read(i.filename))
    zo.writestr(zipfile.ZipInfo("files/big.bin"), os.urandom(16 << 20), compress_type=zipfile.ZIP_DEFLATED, compresslevel=1)
b = bytearray(out.read_bytes()); i = 0
while (i := b.find(b"PK\\x01\\x02", i)) >= 0:
    name = bytes(b[i+46:i+46+struct.unpack("<H", b[i+28:i+30])[0]])
    if name == b"files/big.bin": b[i+24:i+28] = struct.pack("<I", 300 << 20)
    i += 4
out.write_bytes(bytes(b))
# the examples, packed from copies
for d in sorted((pathlib.Path(sys.argv[3]) / "spec/examples").iterdir()):
    if (d / "manifest.json").is_file():
        c = work / ("ex-" + d.name); shutil.rmtree(c, ignore_errors=True); shutil.copytree(d, c)
        assert subprocess.run([sys.executable, "-m", "cof_cli.cli", "pack", str(c), "-o", str(work / ("ex-" + d.name + ".cof"))], capture_output=True).returncode == 0, d
        shutil.rmtree(c)
print("ok")`, WORK, good, ROOT);
  check(fx.status === 0 && fx.stdout.trim() === "ok", "bomb fixtures built " + fx.stderr.slice(-400));
  const e4 = await open(path.join(WORK, "many.cof"));
  check(e4 && /suspicious compression ratio in all/.test(e4), "300 entries of 1 MiB each, each at the per-entry floor: refused at open (the ratio in all) — " + e4);
  const e5 = await open(path.join(WORK, "padded.cof"));
  check(e5 && /beyond 64 MiB \+ 16 × the archive's size/.test(e5), "a bomb padded with stored noise to stay under 100:1 in all: refused at open (the ceiling proportionate to the archive) — " + e5);
  const e6 = await open(path.join(WORK, "big.cof"));
  check(e6 && /declared uncompressed size beyond 256 MiB in total/.test(e6), "300 MiB to inflate in memory: refused at open (256 MiB) — " + e6);
  const legit = [...fs.readdirSync(WORK).filter(f => /^ex-.*\.cof$/.test(f)).map(f => path.join(WORK, f)), ...fs.readdirSync(path.join(ROOT, "viewer", "samples")).filter(f => f.endsWith(".cof")).map(f => path.join(ROOT, "viewer", "samples", f))];
  const GAL = "/mnt/user-data/outputs/galerie-textes-v5"; if (fs.existsSync(GAL)) legit.push(...fs.readdirSync(GAL).filter(f => f.endsWith(".cof")).map(f => path.join(GAL, f)));
  const bad = [];
  for (const f of legit) { const e = await page.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); try { await zipRead(u.buffer); return null; } catch (e) { return e.message; } }, fs.readFileSync(f).toString("base64")); if (e) bad.push(path.basename(f) + ": " + e); }
  check(legit.length >= 9 + 3 + (fs.existsSync(GAL) ? 25 : 0) && bad.length === 0, `the nine examples, the three samples and the gallery files (${legit.length}) pass the rules ` + JSON.stringify(bad));
  const e3 = await open(path.join(ROOT, "viewer", "samples", "clara-mercier.cof"));
  check(e3 === null && await page.evaluate(() => !document.getElementById("app").hidden), "the published sample opens " + e3);
  check(errors.length === 0, "no page error " + errors.join(" | "));
  await browser.close(); server.close();
  if (!process.argv[3]) fs.rmSync(WORK, { recursive: true, force: true });
  console.log(ok ? "\nALL OK" : "\nFAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
