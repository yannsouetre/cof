#!/usr/bin/env node
/* J1 (owner's decision, 18 Nov.): the Spanish strings of the tools address the user as « tú », never « usted ». Lot 1 had unified the
   age strings to « usted » (review M7); lot 3 put every Spanish string to « tú ». This test fails if a « usted » form comes back:
   - in the Spanish tables the pages load: the builder's I18N.es (with its W2 / AICHECK / ECARTS blocks and the inlined shared code),
     the player's I18N.es, the explorer's T.es (viewer/ and viewer/character-ai/), the import page's UI (Spanish column);
   - in the Spanish parts of the sources: builder/i18n_src.py (Spanish column), builder/guide_src.py (G["es"]), the « es: » values of
     tools/shared/*.js and tools/player/player.js, the Spanish welcome of tools/viewer-cai/gen.py, the Spanish JSON of the home, compare,
     memories and psyche pages (tools/announce), README.es.md.
   The word list is small: « usted », « ustedes » and the « usted » imperatives this lot converted that cannot be a third person in these
   texts (« elija », « compruebe », « compruébela », « márquelo », « haga clic »…). Third-person subjunctives (« para que el host la
   pida », « hasta que se indique su edad ») are not in it.
   Usage: node tests/shared/spanish_tu_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true, n = 0;
const check = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); ok = ok && !!cond; n++; };
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); s.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f)); } catch (e) { s.writeHead(404); s.end(); } });

const USTED = ["usted", "ustedes", "elija", "elíjalo", "elíjala", "compruebe", "compruébelo", "compruébela", "compruébelos", "corrija", "corríjalos",
  "desmarque", "desmárquelo", "desmárquelos", "márquelo", "márquela", "seleccione", "inténtelo", "revíselo", "revísela", "revíselas", "quítelo", "quítela",
  "déjelo", "péguela", "péguelo", "impórtela", "ábralo", "rellénela", "indíquela", "indíquelo", "cópielo", "consérvelo", "consérvelos", "sustitúyalo",
  "sustitúyala", "añádalo", "añádalas", "recargue", "descargue", "suelte", "suéltelas", "pulse", "quédese", "asegúrese", "infórmelo", "guárdelo",
  "pídala", "créela", "genérela", "reemplácela", "ajústela", "muévala", "cuéntelo", "descríbalo", "arrástrelo", "anúlelo", "confírmelo", "llévelo",
  "úselo", "créelo", "véalo"];
const PHRASES = ["haga clic", "su declaración, bajo su responsabilidad"];
const RE = new RegExp("(?<![\\p{L}])(" + USTED.join("|") + ")(?![\\p{L}])|" + PHRASES.join("|"), "iu");
const hits = (label, arr) => arr.filter(s => typeof s === "string" && RE.test(s)).map(s => label + ": " + s.slice(0, 140));

/* the detector itself */
check(RE.test("Indique la edad o elija «Adulto».") && RE.test("Compruébela.") && RE.test("Usted decide") && RE.test("Haga clic aquí")
  && !RE.test("Indica la edad o elige «Adulto».") && !RE.test("Compruébala.") && !RE.test("Tú decides") && !RE.test("Haz clic aquí")
  && !RE.test("salvo que el host la pida explícitamente") && !RE.test("hasta que se indique su edad"), "the word list tells « usted » from « tú » and from a third person");

/* static: the Spanish parts of the sources */
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const JSSTR = /"((?:[^"\\\n]|\\.)*)"/g, uq = s => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const strs = t => [...t.matchAll(JSSTR)].map(m => uq(m[1]));
{ // builder/i18n_src.py: "fr": ("en","de","es","zh","ja")
  const t = read("builder/i18n_src.py"), es = [...t.matchAll(/^"(?:[^"\\\n]|\\.)*"\s*:\s*\(\s*"(?:[^"\\\n]|\\.)*"\s*,\s*"(?:[^"\\\n]|\\.)*"\s*,\s*"((?:[^"\\\n]|\\.)*)"/gm)].map(m => uq(m[1]));
  const h = hits("i18n_src", es); check(es.length > 1500 && h.length === 0, `builder/i18n_src.py: ${es.length} Spanish strings, none with « usted »` + (h.length ? " — " + h.slice(0, 6).join(" | ") : "")); }
{ const t = read("builder/guide_src.py"), i = t.indexOf('G["es"]'), j = t.indexOf('G["', i + 5), es = strs(t.slice(i, j > 0 ? j : undefined));
  const h = hits("guide", es); check(i > 0 && es.length > 30 && h.length === 0, `builder/guide_src.py G["es"]: ${es.length} strings, none with « usted »` + (h.length ? " — " + h.slice(0, 6).join(" | ") : "")); }
{ const files = ["tools/player/player.js", ...fs.readdirSync(path.join(ROOT, "tools/shared")).filter(f => f.endsWith(".js")).map(f => "tools/shared/" + f)];
  const es = []; for (const f of files) for (const m of read(f).matchAll(/(?<![\w$])["']?es["']?\s*:\s*"((?:[^"\\\n]|\\.)*)"/g)) es.push(uq(m[1]));
  const h = hits("es:", es); check(es.length > 50 && h.length === 0, `« es: » values of the player and tools/shared: ${es.length}, none with « usted »` + (h.length ? " — " + h.slice(0, 6).join(" | ") : "")); }
{ const t = read("tools/viewer-cai/gen.py"), m = t.match(/"es":\s*\[([\s\S]*?)\]/), es = m ? strs(m[1]) : [];
  const h = hits("viewer-cai", es); check(es.length >= 5 && h.length === 0, `tools/viewer-cai/gen.py Spanish welcome: ${es.length} strings, none with « usted »` + (h.length ? " — " + h.join(" | ") : "")); }
{ const out = []; const walk = d => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = d + "/" + f; if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (/(^|[./])es\.json$/.test(f)) out.push(p); } };
  walk("tools/announce"); const es = []; const flat = v => typeof v === "string" ? es.push(v) : v && typeof v === "object" && Object.values(v).forEach(flat);
  for (const f of out) flat(JSON.parse(read(f)));
  const h = hits("announce", es); check(out.length >= 6 && h.length === 0, `Spanish home, compare, memories and psyche pages (${out.length} files, ${es.length} strings): none with « usted »` + (h.length ? " — " + h.slice(0, 6).join(" | ") : "")); }
{ const g = read("builder/guide_src.py"), i = g.indexOf('G["es"]'), j = g.indexOf('G["', i + 5), es = g.slice(i, j > 0 ? j : undefined);
  check(es.includes("«Confirmar: adulto» es tu declaración") && es.includes("«Tu personaje está listo para revisar»") && es.includes("parte de tu descripción")
    && es.includes("tus mensajes llevan el nombre que indiques") && !/«Confirmar: adulto» es su declaración|«Su personaje/.test(es),
    "builder/guide_src.py G[\"es\"] (second reader): « es tu declaración », « Tu personaje está listo », « tu descripción », « tus mensajes »"); }
{ const t = read("tools/viewer-cai/gen.py"), cai = read("tools/import-page/template.html"), rd = read("README.es.md");
  check(t.includes('"Te damos la bienvenida — tus conversaciones de Character.AI"') && t.includes("grafo de los recuerdos del personaje")
    && cai.includes("sigue siendo de esa persona: tu archivo") && rd.includes("Todo ocurre en tu navegador") && !rd.includes("en su navegador"),
    "explorer welcome, import page and README.es.md (second reader): « Te damos la bienvenida », « los recuerdos del personaje », « de esa persona », « tu navegador »"); }
{ const lines = read("README.es.md").split("\n"); const h = hits("README.es.md", lines);
  check(h.length === 0, "README.es.md: no « usted »" + (h.length ? " — " + h.join(" | ") : "")); }

/* runtime: the tables the pages load */
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(); const ctx = await browser.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
  try {
    for (const [pg, expr] of [["builder/", "Object.values(I18N.es)"], ["player/", "Object.values(I18N.es)"], ["viewer/", "Object.values(T.es)"], ["viewer/character-ai/", "Object.values(T.es)"],
                              ["import/", "Object.values(UI).map(v => v[2])"]]) {
      const p = await ctx.newPage(); p.on("dialog", d => d.dismiss().catch(() => {}));
      await p.goto(BASE + pg); await p.waitForTimeout(800);
      const es = await p.evaluate(e => { try { return eval(e); } catch (x) { return null; } }, expr);
      const h = hits(pg, es || []);
      check(Array.isArray(es) && es.length > 40 && h.length === 0, `${pg}: ${es ? es.length : 0} Spanish strings loaded, none with « usted »` + (h.length ? " — " + h.slice(0, 6).join(" | ") : ""));
      if (pg === "builder/") check(await p.evaluate(() => I18N.es["Choix par défaut : vérifiez-le."] === "Opción por defecto: compruébala." && I18N.es["Sensible : à vous de choisir — case cochée = gardé"] === "Sensible: tú decides — casilla marcada = guardado"),
        "builder: « compruébala » and « tú decides » (the strings lot 1 and r40 had written with « usted »)");
      if (pg === "builder/") check(await p.evaluate(() => /cuando quieras:/.test(I18N.es["Rouvrir à tout moment : bouton 🏠 de l'en-tête."]) && /cuando quieras:/.test(I18N.es["Revenir à cet écran à tout moment : bouton 🏠 de l'en-tête."])
          && I18N.es["Précisez son genre"] === "Indica su género" && /si tienes dudas\.$/.test(I18N.es["Différent du modèle de texte : laissez la valeur proposée si vous ne savez pas."])
          && I18N.es["Bienvenue dans le builder COF"] === "Te damos la bienvenida al builder de COF"),
        "builder (second reader): « cuando quieras », « Indica su género », « si tienes dudas », « Te damos la bienvenida » (no « quiera », no masculine « seguro » / « Bienvenido » for the user)");
      await p.close();
    }
  } finally { await browser.close(); server.close(); }
  console.log(`${n} checks`); process.exit(ok ? 0 : 1);
})();
