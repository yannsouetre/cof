#!/usr/bin/env node
/* Explorer — one line when the file shown is not conformant (F1, 1.2.4). The explorer opened, without a word, archives with a declared
   file missing, a false SHA-256, an absolute or « .. » path, a wrong mimetype; duplicate members were said in a window listing names.
   It now says it in one line above the presets — a count per kind, no name, no window — and still shows the file (it says, it does not
   block). A conformant file shows no line; closing the file takes the line away.
   Archives made from the published sample wren-calloway.cof. Network cut.
   Usage: node tests/viewer/conformity_line_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-conf-")));
fs.mkdirSync(WORK, { recursive: true });
process.on("exit", () => { if (OWN && !process.env.KEEP) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
let ok = true;
const check = (c, msg) => { console.log((c ? "ok   " : "FAIL ") + msg); ok = ok && !!c; };

/* the archives, written by Python's zipfile from the sample */
const MAKE = String.raw`
import json, sys, zipfile, warnings
src, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src); infos = z.infolist(); data = {i.filename: z.read(i.filename) for i in infos}
m = json.loads(data["manifest.json"])
imgs = [a for a in m["assets"] if a.get("path") in data and str(a.get("mediaType", "")).startswith("image/")]
st = next(a for a in imgs if z.getinfo(a["path"]).compress_type == 0)                        # a stored picture
dfl = next(a for a in m["assets"] if a.get("path") in data and z.getinfo(a["path"]).compress_type != 0 and len(data[a["path"]]) < 8 << 20)   # a compressed file
def write(name, man, extra=(), drop=(), dup=(), mime=b"application/vnd.cof.character+zip"):
    with zipfile.ZipFile(f"{out}/{name}.cof", "w") as w, warnings.catch_warnings():
        warnings.simplefilter("ignore")
        w.writestr(zipfile.ZipInfo("mimetype"), mime)
        for i in infos:
            if i.filename == "mimetype" or i.filename in drop: continue
            b = json.dumps(man).encode() if i.filename == "manifest.json" else data[i.filename]
            w.writestr(i.filename, b, compress_type=i.compress_type)
            if i.filename in dup: w.writestr(i.filename, b, compress_type=i.compress_type)
        for n, b in extra: w.writestr(n, b)
def mm(): return json.loads(data["manifest.json"])
def asset(man, path): return next(a for a in man["assets"] if a.get("path") == path)
write("good", mm())
write("missing", mm(), drop=(st["path"],))
x = mm(); asset(x, st["path"])["sha256"] = "0" * 64; asset(x, dfl["path"])["sha256"] = "f" * 64; write("hash", x)
x = mm(); asset(x, st["path"])["bytes"] = asset(x, st["path"]).get("bytes", 0) + 1; write("size", x)
write("paths", mm(), extra=(("../evil.txt", b"x"), ("/etc/abs.txt", b"x"), ("C:/win.txt", b"x")))
write("dup", mm(), dup=("COF.md", "manifest.json"))
write("mime", mm(), mime=b"application/zip")
print("ok")`;
const mk = spawnSync(process.env.PYTHON || "python3", ["-c", MAKE, path.join(ROOT, "viewer", "samples", "wren-calloway.cof"), WORK], { encoding: "utf8" });
if (!/ok/.test(mk.stdout)) { console.log("FAIL the archives could not be made: " + mk.stdout + mk.stderr); process.exit(1); }
const B = n => fs.readFileSync(path.join(WORK, n + ".cof")).toString("base64");
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}/viewer/`;
  const browser = await chromium.launch();
  const page0 = async (lang, sub = "") => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.route("**/*", r => /^http:\/\/127\.0\.0\.1:/.test(r.request().url()) ? r.continue() : r.abort());
    const page = await ctx.newPage(); page.errors = []; page.dialogs = []; page.on("pageerror", e => page.errors.push(e.message)); page.on("dialog", d => { page.dialogs.push(d.message()); d.dismiss().catch(() => {}); });
    await page.addInitScript(l => { try { localStorage.setItem("cofv-lang", l) } catch (e) {} }, lang);
    await page.goto(BASE + sub); await page.waitForTimeout(300); return page;
  };
  const open = async (page, n) => { page.dialogs.length = 0;
    await page.evaluate(async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await openBuffer(u.buffer, "x.cof"); }, B(n));
    await page.waitForTimeout(900);
    return page.evaluate(() => { const el = document.getElementById("confLine"); return { shown: !!el && !el.hidden && el.getBoundingClientRect().height > 0, text: el ? el.textContent : "", app: !document.getElementById("app").hidden }; }); };

  const fr = await page0("fr");
  let r = await open(fr, "good");
  check(r.app && !r.shown, "a conformant file: no line");
  const cases = { missing: ["1 fichier déclaré absent"], hash: ["2 fichiers dont la taille ou l'empreinte ne correspond pas"], size: ["1 fichier dont la taille ou l'empreinte ne correspond pas"],
    paths: ["3 chemins dangereux"], dup: ["2 membres en double (la dernière copie est lue) : « manifest.json », « COF.md »"], mime: ["le marqueur « mimetype » manque ou est faux"] };
  for (const [n, want] of Object.entries(cases)) {
    r = await open(fr, n);
    check(r.app && r.shown && r.text.startsWith("⚠ Ce fichier n'est pas conforme :") && want.every(w => r.text.includes(w)) && /cof validate/.test(r.text) && !fr.dialogs.length,
      `${n}: the file is shown, with one line (${r.text}) and no window (${fr.dialogs.join(" | ")})`);
    /* acceptance 3-4: the duplicate members are named, as the window the line replaced named them; the other kinds name no file */
    if (n !== "dup") check(!/evil|abs\.txt|win\.txt|COF\.md|manifest\.json|\.png|\.jpg|\.webp/.test(r.text), `${n}: the line names no file`);
  }
  for (const f of fs.readdirSync(path.join(ROOT, "viewer", "samples")).filter(x => x.endsWith(".cof"))) {      // the published samples: no line
    fs.copyFileSync(path.join(ROOT, "viewer", "samples", f), path.join(WORK, "sample-" + f));
    r = await open(fr, "sample-" + f.replace(/\.cof$/, "")); check(r.app && !r.shown, `sample ${f}: no line (${r.text})`);
  }
  await fr.evaluate(() => closeFile()); await fr.waitForTimeout(200);
  check(await fr.evaluate(() => document.getElementById("confLine").hidden), "closing the file takes the line away");
  r = await open(fr, "good"); check(!r.shown, "the next file, conformant, shows no line");
  check(!fr.errors.length, "fr: no page error (" + fr.errors.join(" | ") + ")");
  await fr.context().close();

  { const p = await page0("fr", "character-ai/"); r = await open(p, "paths");               // the Character.AI version, made from the explorer
    check(r.shown && r.text.includes("3 chemins dangereux") && !p.errors.length, `the Character.AI version says it too (${r.text}; ${p.errors.join(" | ")})`); await p.context().close(); }
  const heads = { en: "⚠ This file is not conformant:", de: "⚠ Diese Datei ist nicht konform:", es: "⚠ Este archivo no es conforme:", zh: "⚠ 此文件不合规：", ja: "⚠ このファイルは規格に適合していません：" };
  const one = { en: "3 unsafe paths", de: "3 unsichere Pfade", es: "3 rutas peligrosas", zh: "3 个不安全路径", ja: "危険なパス 3 件" };
  for (const [lang, h] of Object.entries(heads)) {
    const p = await page0(lang); r = await open(p, "paths");
    check(r.shown && r.text.startsWith(h) && r.text.includes(one[lang]) && /cof validate/.test(r.text), `${lang}: ${r.text}`);
    check(!p.errors.length, `${lang}: no page error (${p.errors.join(" | ")})`); await p.context().close();
  }
  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
