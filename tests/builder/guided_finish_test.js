#!/usr/bin/env node
/* Builder, guided mode — finishing touches of the sixth packet of the conversation Prototypes (1.2.4).
   D6 (Yann, 19 Nov.): an image loaded, then « Section suivante »: the Appearance section was « passée » in the list unless « Terminé » had been
      clicked first — it is now « fait ».
   D7 (Yann, 19 Nov.): the same image file dropped a second time in Appearance is said and added only if confirmed — never refused; a
      different file (same size or name allowed) goes in without a question.
   D5: a described voice (« grave, douce, accent des Vosges. ») was cut at its commas with the full stop kept on the last word; the file's
      timbre is now ["grave", "douce", "accent des Vosges"] (also cut at « ， », « 、 », « ; »).
   D8: an image (or a recording) removed with « retirer » after the file was built was not seen by the page guard: leaving lost it without a
      question. The removal now counts as a change.
   D58: a second refused file replaced the first refusal's sentence on screen; each refusal now names its file, and they add up while the
      error line still shows refusals (a success or a navigation clears it as before).
   D66 (film of the guided mode, 21 Nov.): the end screen « Votre personnage est construit » showed no image of the character; it now shows
      the thumbnail the built file carries (none when the file has none).
   Network cut. Usage: node tests/builder/guided_finish_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const IMG = path.join(ROOT, "spec", "examples", "10-clara-mercier", "elements", "appearance", "a1", "body.front.jpg");
let ok = true;
const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(); const errors = [];
  const open = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.clear(); localStorage.setItem("cof-lang", "fr"); } } catch (e) { } });
    const p = await ctx.newPage(); p.dialogs = []; p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => { p.dialogs.push(d.message()); (p.dismissNext ? d.dismiss() : d.accept()).catch(() => { }); p.dismissNext = false; });
    await p.goto(BASE + "/builder/?guide"); await p.waitForTimeout(300); return p; };
  const W = p => p.waitForTimeout(120);
  const pick = async (p, v) => { await p.click(`#welcome .gcur [data-gch="${v}"]`); await W(p); };
  const skipAll = async p => { for (let i = 0; i < 8; i++) { const sk = await p.$("#welcome .gcur [data-gskip]"); if (!sk) break; await sk.click(); await W(p); } };
  const next = async p => { await p.click("#welcome [data-gnext]"); await W(p); };
  const nav = p => p.evaluate(() => [...document.querySelectorAll("#welcome .gnav li")].map(li => li.querySelector("small").textContent));
  const toAppearance = async (p, age) => { await p.fill("#gq_name", "Clara"); await p.press("#gq_name", "Enter"); await W(p); await pick(p, "human"); if (age) await p.fill("#gq_age", age); await p.click("#welcome .gcur [data-gok]"); await W(p);
    await pick(p, "fiction"); await skipAll(p); await next(p); await skipAll(p); await next(p); };
  const img = async (p, f) => { await p.setInputFiles("#welcome [data-gimgfile]", f || IMG); await p.waitForTimeout(700); };

  /* D6 */
  { const p = await open(); await toAppearance(p); await img(p); await next(p); const n = await nav(p);
    check(n[2] === "fait", `D6: an image loaded, then « Section suivante »: Appearance is « fait » in the list (${n[2]})`);
    const p2 = await open(); await toAppearance(p2); await next(p2); const n2 = await nav(p2);
    check(n2[2] === "passée", `D6: without an image, « Section suivante » leaves it « passée » (${n2[2]})`); }

  /* D7 */
  { const os = require("os"); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cof-d7-")); const copy = path.join(tmp, "same-bytes-other-name.jpg"); fs.copyFileSync(IMG, copy);
    const other = path.join(tmp, "body.front.jpg"); const buf = fs.readFileSync(IMG); buf[buf.length - 3] ^= 1; fs.writeFileSync(other, buf);
    const count = p => p.evaluate(() => gImgList().reduce((n, [, v]) => n + (v.images || []).length, 0));
    const p = await open(); await toAppearance(p); await img(p); p.dialogs = [];
    p.dismissNext = true; await img(p, copy);
    check(p.dialogs.length === 1 && /déjà ajoutée \(« body\.front\.jpg »\).*L'ajouter quand même \?/.test(p.dialogs[0]), `D7: the same bytes again are said, with the first file's name (${JSON.stringify(p.dialogs[0] || "").slice(0, 120)})`);
    check(await count(p) === 1 && /Image non ajoutée : elle l'était déjà\./.test(await p.evaluate(() => document.querySelector("#welcome .gmain").innerText)), "D7: declined, nothing is added and a line says why");
    p.dialogs = []; await img(p, copy);
    check(p.dialogs.length === 1 && await count(p) === 2, "D7: confirmed, it is added (a warning, never a refusal)");
    p.dialogs = []; await img(p, other);
    check(p.dialogs.length === 0 && await count(p) === 3, "D7: a different file of the same name and size goes in without a question"); }

  /* D5 */
  { const p = await open(); await toAppearance(p, "34"); await p.click("#welcome .gcur [data-gnoimg]"); await W(p); await skipAll(p); await next(p);
    await pick(p, "desc"); await p.fill("#gq_vtimbre", "grave, douce, accent des Vosges."); await p.click("#welcome .gcur [data-gok]"); await W(p);
    const tb = await p.evaluate(async () => { const { blob } = await buildBlob({}); const files = await zipRead(await blob.arrayBuffer());
      const get = k => files instanceof Map ? files.get(k) : files[k]; const keys = files instanceof Map ? [...files.keys()] : Object.keys(files);
      const k = keys.find(x => /^elements\/voice\/.*profile\.json$/.test(x)); if (!k) return { keys: keys.slice(0, 20) };
      const prof = JSON.parse(new TextDecoder().decode(get(k))); return { timbre: prof.canonical && prof.canonical.timbre }; });
    check(JSON.stringify(tb.timbre) === JSON.stringify(["grave", "douce", "accent des Vosges"]), `D5: the built voice profile's timbre is three words, no full stop (${JSON.stringify(tb)})`);
    const one = await p.evaluate(() => { const v = Object.values(variants("voice"))[0]; v.timbre = "低沉、温柔，略带沙哑。"; return true; });
    const tb2 = await p.evaluate(async () => { const { blob } = await buildBlob({}); const files = await zipRead(await blob.arrayBuffer());
      const get = k => files instanceof Map ? files.get(k) : files[k]; const keys = files instanceof Map ? [...files.keys()] : Object.keys(files); const k = keys.find(x => /^elements\/voice\/.*profile\.json$/.test(x));
      return JSON.parse(new TextDecoder().decode(get(k))).canonical.timbre; });
    check(JSON.stringify(tb2) === JSON.stringify(["低沉", "温柔", "略带沙哑"]), `D5: Chinese commas and the ideographic full stop too (${JSON.stringify(tb2)})`); }

  /* D8 */
  { const p = await open(); await toAppearance(p); await img(p);
    await p.evaluate(() => { S._builtAt = Date.now(); S._editedAfterBuild = false; });   /* as just after « Construire » */
    const before = await p.evaluate(() => leaveGuardOn());
    await p.click("#welcome [data-gimgdel]"); await W(p);
    const after = await p.evaluate(() => ({ g: leaveGuardOn(), n: gImgList().length }));
    check(before === false && after.n === 0 && after.g === true, `D8: built, then an image removed: the page guard asks before leaving (before ${before}, after ${JSON.stringify(after)})`); }

  /* D58 */
  { const p = await open(); await toAppearance(p);
    const drop = (name, inZone) => p.evaluate(([n, z]) => { const f = new File(["not an image"], n, { type: "text/plain" });
      if (z) gDropInto(document.querySelector("#welcome [data-gimgfile]"), [f]); else gDropOutside([f]); }, [name, inZone]);
    const line = () => p.evaluate(() => { const e = document.querySelector("#welcome .gcur p.gerr"); return e && !e.hidden ? e.textContent : ""; });
    await drop("first.txt", false); await W(p); const l1 = await line();
    await drop("second.txt", true); await p.waitForTimeout(400); const l2 = await line();
    check(/« first\.txt » : Rien n'a été ajouté/.test(l1) && /« first\.txt » : Rien n'a été ajouté/.test(l2) && /« second\.txt » : Ce fichier n'est pas une image\./.test(l2),
      `D58: a second refused file keeps the first refusal on screen, each with its name (${JSON.stringify(l2).slice(0, 220)})`);
    await drop("second.txt", true); await p.waitForTimeout(400);
    check((await line()).split("second.txt").length === 2, "D58: the same refusal twice is said once");
    await img(p); check(await line() === "", "D58: a file accepted clears the refusals");
    await drop("third.txt", true); await p.waitForTimeout(400); const l3 = await line();
    check(/« third\.txt »/.test(l3) && !/first|second/.test(l3), `D58: after that, a new refusal starts a new line (${JSON.stringify(l3).slice(0, 120)})`); }

  /* D66 */
  { const build = async p => { await p.evaluate(() => { G.sec = GSECTIONS.length - 1; G.reached.add(G.sec); G.editing = null; gRender(); }); await W(p);
      await p.click("#welcome [data-gbuild]");
      for (let i = 0; i < 80 && !(await p.evaluate(() => !!G.built)); i++) { const b = await p.$("#dlg.on .dbtns .primary"); if (b) await b.click(); await p.waitForTimeout(250); }
      await p.waitForTimeout(300);
      return p.evaluate(() => { const im = document.querySelector("#welcome [data-gend] img[data-gendpic]");
        return { end: !!document.querySelector("#welcome [data-gend] h3"), img: !!im, w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0, thumb: !!(G.built && G.built.thumb) }; }); };
    const p = await open(); await toAppearance(p, "34"); await img(p); const r = await build(p);
    check(r.end && r.img && r.w > 0 && r.w <= 256 && r.h <= 256 && r.thumb, `D66: the end screen shows the built file's thumbnail (${JSON.stringify(r)})`);
    const p2 = await open(); await toAppearance(p2, "34"); await p2.click("#welcome .gcur [data-gnoimg]"); await W(p2); const r2 = await build(p2);
    check(r2.end && !r2.img, `D66: no image loaded, no picture on the end screen (${JSON.stringify(r2)})`); }

  check(!errors.length, "no page error " + errors.slice(0, 2).join(" | "));
  await browser.close(); server.close();
  console.log(ok ? "guided_finish_test: all passed" : "guided_finish_test: FAILURES"); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
