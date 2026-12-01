#!/usr/bin/env node
/* Builder — an image the browser cannot decode, in the three modes (1.2.4: P1, P2, P4, P5; P25 for an SVG).
   P1  the sentence advised « choisissez « conserver » pour la taille et le format des images », a choice of step 8 of the advanced mode only:
       the simple and guided modes now say « remplacez-la ou retirez-la » (the advanced mode keeps its sentence).
   P2  simple mode: the banner of a failed image stayed as it was after the file was put right on disk, until the image was removed. A build
       button now probes again what failed: a file changed on disk since it was chosen cannot be read by the browser any more, and the
       sentence says so — « choisissez-la de nouveau » —; chosen again, it builds.
   P4  « Exporter un personnage (.cof)… » with an unreadable image answered « Export refusé : les contrôles signalent des erreurs… » without
       naming it (20 Nov.): the refusal names the image (already so in the lot of 13 Dec. — « Première erreur : … », review 5 of r35 —; kept here).
   P5  an unreadable image was accepted without a word when added (every mode): a line under the images now says it at once — the sentence
       for one image, a count for several —, no window; a readable image draws no line.
   P25 the kit's portraits are SVG and the builder refused an SVG given as an image: it is now drawn by the browser into a PNG (an <img> never
       runs an SVG's script) and said so in a line; the file holds the PNG, never the SVG; an SVG that cannot be drawn is refused with its own
       sentence.
   Usage: node tests/builder/unreadable_image_test.js [repo-root] [work-dir]. ONLY=P1|P2|P4|P5|P25 runs one part. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-unread-")));
const OWN_WORK = !process.argv[3];
process.on("exit", () => { if (OWN_WORK && !process.env.KEEP) try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) { } });
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const part = k => !process.env.ONLY || process.env.ONLY === k;
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split("?")[0].split("#")[0]); let f = path.join(ROOT, u); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); const b = fs.readFileSync(f); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(b); } catch (e) { s.writeHead(404); s.end(); } });
const JPG = fs.readFileSync(path.join(ROOT, "spec", "examples", "10-clara-mercier", "elements", "appearance", "a1", "body.front.jpg"));
const F = (name, type, buf) => ({ name, type, b64: buf.toString("base64") });
const TEXT = F("texte.jpg", "image/jpeg", Buffer.from("ceci n'est pas une image\n".repeat(20)));
const GOOD = F("images.jfif", "image/jpeg", JPG);
const LONG = n => `L'image « ${n} » ne peut pas être lue (fichier abîmé ou format que ce navigateur ne décode pas) : remplacez-la, retirez-la, ou choisissez « conserver » pour la taille et le format des images.`;
const SHORT = n => `L'image « ${n} » ne peut pas être lue (fichier abîmé ou format que ce navigateur ne décode pas) : remplacez-la ou retirez-la.`;

(async () => {
  await new Promise(res => server.listen(0, "127.0.0.1", res)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async q => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } } catch (e) { }
      window.__dl = []; const oc = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { window.__dl.push(b); return oc(b); }; HTMLAnchorElement.prototype.click = function () { }; });
    const p = await ctx.newPage(); p.dialogs = []; p.errs = [];
    p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => { p.dialogs.push(d.message()); d.accept().catch(() => { }); });
    await p.goto(BASE + "/builder/" + q); await p.waitForTimeout(300); p.ctx = ctx; return p; };
  const close = async p => { await p.ctx.close(); };
  const W = p => p.waitForTimeout(80);
  const probeIdle = async p => { for (let i = 0; i < 60; i++) { const b = await p.evaluate(() => (typeof _probeRun !== "undefined" && (_probeRun || _probeQ.length))); if (!b) break; await p.waitForTimeout(100); } await p.waitForTimeout(300); };
  const fileIn = (p, sel, f) => p.evaluate(({ sel, f }) => { const i = document.querySelector(sel); const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.type })); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }, { sel, f });
  /* the three ways in */
  const advanced = async (p, f) => { await p.evaluate(() => { if (MODE !== "advanced") setMode("advanced"); }); await p.fill("#identityList [data-i=name]", "bip"); await W(p);
    await p.evaluate(() => { const vid = addVariant("appearance", { kind: "face", label: "Visage" }); variants("appearance")[vid].age = 30; window.__vid = vid; go("elements"); curCat = "appearance"; renderPanel(); }); await W(p);
    await p.evaluate(async ({ f }) => { const vid = window.__vid, v = variants("appearance")[vid]; await onFiles("appearance", vid, v, "image", [new File([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.type })]); for (const a of S.assets) if (v.images.includes(a.id)) a.age = 30; renderPanel(); }, { f }); await probeIdle(p); };
  const simple = async (p, f) => { await p.evaluate(() => { if (MODE !== "easy") setMode("easy"); }); await p.fill("#e_name", "bip"); await W(p); await fileIn(p, "#e_file", f); await p.waitForTimeout(400);
    await p.evaluate(() => { const a = document.getElementById("e_ageless"); if (a && !a.checked) a.click(); }); await probeIdle(p); };
  const guided = async (p, f) => { await p.fill("#gq_name", "bip"); await p.press("#gq_name", "Enter"); await W(p);
    await p.click('#welcome .gcur [data-gch="human"]'); await W(p); await p.click("#welcome .gcur [data-gok]"); await W(p); await p.click('#welcome .gcur [data-gch="fiction"]'); await W(p);
    const sec = await p.evaluate(() => GSECTIONS.findIndex(s_ => s_.qs && s_.qs.some(q => q.kind === "images"))); await p.evaluate(i => { G.sec = i; G.reached.add(i); gRender(); }, sec); await W(p);
    await fileIn(p, "#welcome [data-gimgfile]", f); await p.waitForTimeout(500); await probeIdle(p); };
  const unread = async p => { await p.evaluate(() => runChecks()); await probeIdle(p); return p.evaluate(() => runChecks().filter(i => i.code === "img-unreadable").map(i => i.msg)); };
  const gFile = async p => { await p.evaluate(() => { G.sec = GSECTIONS.length - 1; G.reached.add(G.sec); gRender(); }); await probeIdle(p);
    return p.evaluate(() => [...document.querySelectorAll("#welcome .gchecks .glist.err li")].map(x => x.textContent)); };

  if (part("P1")) {
    { const p = await open("?nowelcome"); await advanced(p, TEXT); const e = await unread(p);
      check(e.length === 1 && e[0] === LONG("texte.jpg"), "P1 advanced: the sentence keeps « conserver » (step 8 has the choice) " + JSON.stringify(e)); await close(p); }
    { const p = await open("?nowelcome"); await simple(p, TEXT); const e = await unread(p);
      check(e.length === 1 && e[0] === SHORT("texte.jpg"), "P1 simple: « remplacez-la ou retirez-la » " + JSON.stringify(e)); await close(p); }
    { const p = await open("?guide"); await guided(p, TEXT); const e = await gFile(p);
      check(e.some(x => x.includes(SHORT("texte.jpg"))) && !e.some(x => x.includes("conserver")), "P1 guided: « 8. Fichier » says « remplacez-la ou retirez-la » " + JSON.stringify(e)); await close(p); }
    { const p = await open("?nowelcome"); await p.evaluate(() => { localStorage.setItem("cof-lang", "es"); }); await p.reload(); await p.waitForTimeout(300); await simple(p, TEXT);
      const e = await unread(p);
      check(e.length === 1 && /reemplázala o quítala\.$/.test(e[0]), "P1 simple, in Spanish (tú): " + JSON.stringify(e)); await close(p); }
  }

  const nCof = p => p.evaluate(() => window.__dl.filter(b => b.type === "application/vnd.cof.character+zip").length);
  const build = async (p, click) => { const n0 = await nCof(p); await p.evaluate(click); await p.waitForTimeout(400);
    for (let i = 0; i < 120; i++) { if (await nCof(p) > n0) break; const d = await p.evaluate(() => { const d = document.querySelector("#dlg.on"); if (!d) return 0; const b = d.querySelector(".dbtns .primary"); if (b) b.click(); return 1; });
      if (!d && !(await p.evaluate(() => !!document.querySelector("#busy.on") || _building))) { await p.waitForTimeout(300); if (!(await p.evaluate(() => !!document.querySelector("#dlg.on")))) break; } await p.waitForTimeout(200); }
    return (await nCof(p)) > n0; };
  const banner = p => p.evaluate(() => (document.querySelector("#e_log [data-ebanner]") || {}).textContent || "");

  if (part("P2")) {
    const disk = path.join(WORK, "photo.jpg"); fs.writeFileSync(disk, Buffer.from("ceci n'est pas une image\n".repeat(20)));
    const p = await open("?nowelcome"); await p.evaluate(() => { if (MODE !== "easy") setMode("easy"); }); await p.fill("#e_name", "bip"); await W(p);
    await p.setInputFiles("#e_file", disk); await p.waitForTimeout(400); await p.evaluate(() => { const a = document.getElementById("e_ageless"); if (a && !a.checked) a.click(); }); await probeIdle(p);
    let built = await build(p, () => document.getElementById("e_build").click()); let b1 = await banner(p);
    check(!built && b1.includes(SHORT("photo.jpg")), "P2: an unreadable photo → « Construire » → the banner names it " + JSON.stringify(b1.slice(0, 160)));
    await p.waitForTimeout(1100); fs.writeFileSync(disk, JPG);                        // put right on disk — the browser will not read the chosen file again
    built = await build(p, () => document.getElementById("e_build").click()); const b2 = await banner(p);
    check(!built && b2.includes("L'image « photo.jpg » a changé sur le disque depuis que vous l'avez choisie : choisissez-la de nouveau") && !b2.includes(SHORT("photo.jpg")), "P2: put right on disk → « Construire » → the banner says what to do now (choose it again), not the old sentence " + JSON.stringify(b2.slice(0, 200)));
    await p.evaluate(() => { const b = document.querySelector("#e_files [data-frm]"); if (b) b.click(); }); await p.waitForTimeout(300);   // the files table's own « remove »
    await p.evaluate(() => { const d = document.querySelector("#dlg.on .dbtns .primary"); if (d) d.click(); }); await p.waitForTimeout(300);
    await p.setInputFiles("#e_file", disk); await p.waitForTimeout(400); await p.evaluate(() => { const a = document.getElementById("e_ageless"); if (a && !a.checked) a.click(); }); await probeIdle(p);
    built = await build(p, () => document.getElementById("e_build").click());
    check(built, "P2: chosen again → built " + JSON.stringify((await banner(p)).slice(0, 120)));
    check(!p.errs.length, "P2: no page error " + JSON.stringify(p.errs)); await close(p);
  }

  if (part("P4")) {
    const p = await open("?nowelcome"); await advanced(p, TEXT); p.dialogs.length = 0;
    await p.evaluate(() => exportPresets(Object.keys(S.presets), "bip")); await p.waitForTimeout(800);
    for (let i = 0; i < 20 && !p.dialogs.length; i++) { await p.evaluate(() => { const b = document.querySelector("#dlg.on .dbtns .primary"); if (b) b.click(); }); await p.waitForTimeout(250); }
    check(p.dialogs.some(d => d.includes("texte.jpg") && /ne peut pas être lue/.test(d)), "P4: the export refusal names the image " + JSON.stringify(p.dialogs.map(d => d.slice(0, 220))));
    check(!(await p.evaluate(() => window.__dl.some(b => b.type === "application/vnd.cof.character+zip"))), "P4: nothing exported"); await close(p);
  }

  if (part("P5")) {
    const line = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel + " [data-imgunread]")].map(x => x.textContent), sel);
    { const p = await open("?nowelcome"); await advanced(p, TEXT); const l = await line(p, "#elPanel");
      check(l.length === 1 && l[0] === "✖ " + LONG("texte.jpg") && !p.dialogs.length, "P5 advanced: added → the line under the variant's images, no window " + JSON.stringify(l)); await close(p); }
    { const p = await open("?nowelcome"); await advanced(p, GOOD); const l = await line(p, "#elPanel");
      check(l.length === 0, "P5 advanced: a readable image → no line " + JSON.stringify(l)); await close(p); }
    { const p = await open("?nowelcome"); await simple(p, TEXT); const l = await line(p, "#e_files");
      check(l.length === 1 && l[0] === "✖ " + SHORT("texte.jpg") && !p.dialogs.length && !(await banner(p)), "P5 simple: added → the line under the files, before any « Construire », no window " + JSON.stringify(l));
      await close(p); }
    { const p = await open("?nowelcome"); await advanced(p, TEXT);                       // a second one in the same variant (the simple mode takes one image)
      await p.evaluate(async () => { const vid = window.__vid, v = variants("appearance")[vid]; await onFiles("appearance", vid, v, "image", [new File(["pas une image non plus"], "autre.jpg", { type: "image/jpeg" })]); renderPanel(); }); await probeIdle(p);
      const l2 = await line(p, "#elPanel");
      check(l2.length === 1 && /^✖ 2 images ne peuvent pas être lues .* les Contrôles disent lesquelles\.$/.test(l2[0]) && !/texte\.jpg|autre\.jpg/.test(l2[0]), "P5 advanced: two of them → one line with a count, no names " + JSON.stringify(l2)); await close(p); }
    { const p = await open("?guide"); await guided(p, TEXT); const l = await line(p, "#welcome");
      check(l.length === 1 && l[0] === "✖ " + SHORT("texte.jpg") && !p.dialogs.length, "P5 guided: added → the line under the images of the question, no window " + JSON.stringify(l)); await close(p); }
    { const p = await open("?guide"); await guided(p, GOOD); const l = await line(p, "#welcome");
      check(l.length === 0, "P5 guided: a readable image → no line " + JSON.stringify(l)); await close(p); }
  }

  if (part("P25")) {
    const KIT = fs.readFileSync(path.join(ROOT, "kit", "portraits", "human-elder", "head.flat.slate.svg"));
    const EVIL = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><script>parent.__pwned=1;window.__pwned=1</script><rect width="64" height="64" fill="#c33" onload="parent.__pwned=1"/><image href="http://example.com/x.png" width="10" height="10"/></svg>');
    const BROKEN = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect');
    const kept = p => p.evaluate(() => S.assets.filter(a => a.role === "view" || a.role === "reference").map(a => ({ name: a._name, path: a.path, mt: a.mediaType, png: S.files.get(a.path) instanceof Blob && S.files.get(a.path).type })));
    { const p = await open("?nowelcome"); await advanced(p, F("head.flat.slate.svg", "image/svg+xml", KIT)); const k = await kept(p);
      const note = await p.evaluate(() => [...document.querySelectorAll("#elPanel [data-imgsvg]")].map(x => x.textContent));
      const e = await unread(p);
      check(k.length === 1 && k[0].mt === "image/png" && /\.png$/.test(k[0].path) && k[0].png === "image/png" && !e.length, "P25 advanced: the kit's SVG portrait is kept as a PNG, no error " + JSON.stringify({ k, e }));
      check(note.length === 1 && note[0] === "ℹ « head.flat.slate.svg » est un dessin SVG : il est gardé en PNG (l'image, jamais le code qu'un SVG peut contenir).", "P25 advanced: said in a line " + JSON.stringify(note));
      const dims = await p.evaluate(async () => { const a = S.assets.find(x => x.role === "view"); const bm = await createImageBitmap(S.files.get(a.path)); return [bm.width, bm.height]; });
      check(dims[0] === 1024 && dims[1] === 1024, "P25: drawn at the SVG's own size " + JSON.stringify(dims)); await close(p); }
    { const p = await open("?nowelcome"); await simple(p, F("portrait.svg", "image/svg+xml", KIT)); const k = await kept(p);
      const r = await build(p, () => document.getElementById("e_build").click());
      const names = await p.evaluate(async () => { const b = window.__dl.filter(x => x.type === "application/vnd.cof.character+zip").pop(); if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); const z = await zipRead(u.buffer); return [...z.keys()]; }).catch(e => String(e));
      check(k.length === 1 && k[0].mt === "image/png" && r && Array.isArray(names) && !names.some(n => /\.svg$/i.test(n)), "P25 simple: kept as a PNG, built, no SVG in the file " + JSON.stringify({ k, built: r, names: Array.isArray(names) ? names.filter(n => /appearance/.test(n)) : names })); await close(p); }
    { const p = await open("?guide"); await guided(p, F("portrait.svg", "image/svg+xml", KIT)); const k = await kept(p);
      const note = await p.evaluate(() => [...document.querySelectorAll("#welcome [data-imgsvg]")].map(x => x.textContent));
      check(k.length === 1 && k[0].mt === "image/png" && note.length === 1, "P25 guided: kept as a PNG, said in a line " + JSON.stringify({ k, note })); await close(p); }
    { const p = await open("?nowelcome"); await advanced(p, F("evil.svg", "image/svg+xml", EVIL)); const k = await kept(p);
      const pw = await p.evaluate(() => !!window.__pwned);
      check(k.length === 1 && k[0].mt === "image/png" && !pw, "P25: an SVG with a script and an outside picture → only its pixels (PNG), the script never ran " + JSON.stringify({ k, pw })); await close(p); }
    { const p = await open("?nowelcome"); await advanced(p, F("cassé.svg", "image/svg+xml", BROKEN)); const k = await kept(p);
      check(!k.length && p.dialogs.some(d => d === "« cassé.svg » est un dessin SVG que le builder n'a pas pu convertir en image : exportez-le en PNG ou en JPEG."), "P25: an SVG that cannot be drawn → refused, its own sentence " + JSON.stringify({ k, d: p.dialogs })); await close(p); }
    { const p = await open("?guide"); await guided(p, F("cassé.svg", "image/svg+xml", BROKEN));
      const err = await p.evaluate(() => (document.querySelector("#welcome .gcur p.gerr") || {}).textContent || "");
      check(/« cassé\.svg » est un dessin SVG que le builder n'a pas pu convertir en image/.test(err) && !p.dialogs.length, "P25 guided: refused in the question's line, no window " + JSON.stringify({ err, d: p.dialogs })); await close(p); }
  }

  await browser.close(); server.close();
  console.log(ok ? "ALL OK" : "SOME FAILED"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
