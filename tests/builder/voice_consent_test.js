#!/usr/bin/env node
/* Builder 1.2.3.2 — decision n° 16: the consent line for a real person's voice, shown when the voice is loaded.
   A character declared a real person whose consent lacks the scope « voice-synthesis »: when an audio sample is added to a voice of kind
   « samples » (Elements step, Voix), the Checks' own line appears next to the voice, with the same words (not a window); the Checks keep
   their line (code voice-consent-scope). With the scope granted: no line in either place. A fictional character: no line. Six languages
   (the Checks' own translations).
   Usage: node tests/builder/voice_consent_test.js [repo-root] [work-dir]. Exit code 1 on any failure. */
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
const OWN_WORK = !process.argv[3];
const WORK = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), "cof-voicecons-")));
fs.mkdirSync(WORK, { recursive: true });
let ok = true;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; };
const MP3 = path.join(ROOT, "spec", "examples", "10-clara-mercier", "elements", "voice", "v1", "samples", "clara-mercier.mp3");
const LINE = "voix d'une personne réelle sans la portée de consentement « synthèse vocale » (voice-synthesis) — le fichier reste possible, mais un outil qui respecte le format ne doit pas synthétiser cette voix tant que cette portée manque.";
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });
(async () => {
  await new Promise(r => server.listen(0, r)); const browser = await chromium.launch();
  const errors = [];
  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "fr-FR" }); await ctx.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
    const page = await ctx.newPage(); page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept().catch(() => {}));
    await page.goto(`http://localhost:${server.address().port}/builder/?nowelcome`); await page.waitForTimeout(700);
    await page.evaluate(() => setMode("advanced")); return page;
  };
  /* the character: real (private) or fictional; the consent form of the Rights step, with or without « voice-synthesis » */
  const setup = (page, real, scopes) => page.evaluate(({ real, scopes }) => {
    const I = S.identities[S.defaultIdentity]; I.name = "Jeanne Testard"; I.fictional = !real; I.public = false;
    if (real) { $("#c_real").value = "yes"; const ci = $("#c_identity"); if (ci) ci.value = S.defaultIdentity; for (const o of $("#c_scope").options) o.selected = scopes.includes(o.value); }
  }, { real, scopes });
  const addVoice = async page => {
    const vid = await page.evaluate(() => { const vid = addVariant("voice", { kind: "samples", label: "Voix" }); curCat = "voice"; go("elements"); renderTabs && renderTabs(); renderPanel(); return vid; });
    await page.waitForTimeout(300);
    await page.setInputFiles(`#elPanel .variant[data-vid="${vid}"] input[data-file="sample"]`, MP3);
    await page.waitForFunction(v => (S.elements.voice.variants[v].samples || []).length === 1, vid, { timeout: 20000 }); await page.waitForTimeout(500);
    return vid;
  };
  const lineOf = (page, vid) => page.evaluate(v => { const el = document.querySelector(`#elPanel .variant[data-vid="${v}"] [data-voiceconsent]`);
    return el ? { txt: el.textContent.replace(/^⚠\s*/, "").replace(/^./, c => c.toLowerCase()), vis: el.offsetParent !== null, dlg: !!document.querySelector("#dlg.on") } : null; }, vid);
  const checksLine = page => page.evaluate(() => runChecks().filter(i => i.code === "voice-consent-scope").map(i => i.sev + "|" + i.msg));

  // 1. a real person, consent without voice-synthesis: the line next to the voice, the Checks keep theirs
  let page = await newPage(); await setup(page, true, ["conversational-persona"]);
  let vid = await addVoice(page);
  let l = await lineOf(page, vid);
  check(l && l.vis && l.txt === LINE && !l.dlg, "a sample added to a real person's voice: the line next to the voice, the Checks' words (first letter capitalised), no window « " + (l ? l.txt.slice(0, 60) : "none") + "… »");
  let c = await checksLine(page);
  check(c.length === 1 && c[0].startsWith("major|") && c[0].endsWith(LINE), "the Checks keep their line (voice-consent-scope, « À relire ») " + JSON.stringify(c).slice(0, 160));
  const bg = await page.evaluate(v => { const el = document.querySelector(`#elPanel .variant[data-vid="${v}"] [data-voiceconsent]`); const cs = getComputedStyle(el); return { tag: el.tagName, border: cs.borderStyle, fs: parseFloat(cs.fontSize) }; }, vid);
  check(bg.tag === "P" && bg.fs <= 13, "sober: a small line of text " + JSON.stringify(bg));
  const langs = await page.evaluate(v => ["en", "de", "es", "zh", "ja"].map(lg => { setLang(lg); renderPanel(); const el = document.querySelector(`#elPanel .variant[data-vid="${v}"] [data-voiceconsent]`); return el ? el.textContent : ""; }), vid);
  check(langs.every(x => x && !/personne réelle/.test(x)) && new Set(langs).size === 5, "in five other languages: " + langs.map(x => x.slice(0, 40)).join(" | "));
  await page.evaluate(() => setLang("fr"));
  await page.context().close();

  // 2. the scope granted: no line anywhere
  page = await newPage(); await setup(page, true, ["conversational-persona", "voice-synthesis"]);
  vid = await addVoice(page);
  check(await lineOf(page, vid) === null && (await checksLine(page)).length === 0, "with the scope « voice-synthesis »: no line next to the voice, none in the Checks");
  await page.context().close();

  // 3. a fictional character: no line
  page = await newPage(); await setup(page, false, []);
  vid = await addVoice(page);
  check(await lineOf(page, vid) === null && (await checksLine(page)).length === 0, "a fictional character: no line");
  await page.context().close();

  check(errors.length === 0, "no page error " + errors.slice(0, 3).join(" | "));
  await browser.close(); server.close();
  if (OWN_WORK) fs.rmSync(WORK, { recursive: true, force: true });
  if (!ok) { console.log("FAIL some checks failed"); process.exit(1); }
  console.log("all checks passed");
})().catch(e => { console.log("FAIL", e && e.stack || e); process.exit(1); });
