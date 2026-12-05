#!/usr/bin/env node
/* Translations — finishing touches of the sixth packet of the conversation Prototypes (1.2.4), one section per subject.
   J3: two open word choices, settled as a native reader would: in Chinese, an AI « token » is « token » (令牌 is a security token —
      the usage line of the builder and the player, and the guide's « token profiles »); in Japanese, the psyche link « à cause de » is
      「が原因で」 (「のせいで」 blames). The draft module's copy (tools/shared/cofdraft.js) is left to Development.
   J5: German terms — « fiche » is a Steckbrief (a personality sheet) or an Eintrag (an entry), « Karte » stays for character cards only, and
      « Construire » is Bauen (it was « Erstellen », the word of « Créer »). The consent texts (« usage personnel ») are not touched here.
   J8: of the reviewer's « to check » items, those outside the consent texts: « davon {z} Denken » (thinking tokens) reads « davon {z} fürs
      Nachdenken »; « zurückhaltend » for a guarded memory is kept (right). The others are consent texts, left as they are.
   J9: of the JA/ZH reviewer's « to check » items, the Chinese « 散装照片 » (« photos en vrac », read as « bulk photos ») becomes
      « 未分类照片 » (unsorted photos) everywhere; the age-basis gloss (« canonical ») is left as it is.
   Usage: node tests/shared/translation_finish_test.js [repo-root]. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, "..", ".."));
let ok = true; const check = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); ok = ok && !!c; };
const rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const B = rd("builder/index.html"), P = rd("tools/player/player.js"), G = rd("builder/guide_src.py"), I = rd("builder/i18n_src.py");

/* J3 */
check(!/令牌/.test(I) && /发送 \{i\} 个 token/.test(I) && /发送 \{i\} 个 token/.test(B), "J3: the builder's usage line says « token » in Chinese, not 令牌");
check(!/令牌/.test(P) && /发送 \{i\} 个 token/.test(P), "J3: the player's usage line too");
check(!/令牌/.test(G) && /、token <code>profiles<\/code>/.test(G), "J3: the guide's « token profiles » in Chinese");
check(/"à cause de":"が原因で"/.test(B) && !/"à cause de":"のせいで"/.test(B), "J3: the Japanese psyche link « à cause de » is 「が原因で」");

/* J5 */
const deOf = fr => { const m = I.split("\n").find(l => l.startsWith(JSON.stringify(fr) + ": (")); if (!m) return null; const parts = m.slice(m.indexOf("(") + 1).match(/"((?:[^"\\]|\\.)*)"/g); return parts && parts[1] ? JSON.parse(parts[1]) : null; };
check(deOf("Construire") === "Bauen" && deOf("Construire le fichier") === "Datei bauen" && deOf("Construire et télécharger le .cof") === ".cof bauen und herunterladen" && deOf("Créer") === "Erstellen", `J5: « Construire » is Bauen, « Créer » stays Erstellen (${deOf("Construire")}, ${deOf("Créer")})`);
check(/LoRA-\/Embedding-Eintrag: Basismodell erforderlich/.test(B) && /Einfacher Modus: ein Steckbrief, Fotos, eine Stimme\./.test(B) && /→ strukturierter Steckbrief;/.test(B) && /klicken führt zum Eintrag\./.test(B),
  "J5: « fiche » that is not a character card is no longer « Karte » in German");
check(!/Startblatt ohne KI|Zufällig gezogenes Blatt|Persönlichkeitsblatt|geführtes Blatt/.test(I) && /Zufällig gezogener Steckbrief: \{n\} Punkt zu prüfen/.test(B) && /der Persönlichkeits-Steckbrief \(\{v\}\) ist leer\. Füllen Sie ihn aus/.test(B),
  "J5: the personality sheet is a Steckbrief throughout the builder's own strings (« Blatt » gone)");

/* J8 */
check(deOf("dont {z} de réflexion") === "davon {z} fürs Nachdenken" && /"\(davon \{z\} fürs Nachdenken\)"/.test(P) && !/davon \{z\} Denken/.test(B + P), `J8: thinking tokens « davon {z} fürs Nachdenken » in the builder and the player (${deOf("dont {z} de réflexion")})`);

/* J9 */
check(!/散装照片/.test(B + I + G) && (B.match(/未分类照片/g) || []).length >= 4, "J9: « Photos en vrac » reads 未分类照片 in Chinese, never 散装照片");

console.log(ok ? "translation_finish_test: all passed" : "translation_finish_test: FAILURES"); process.exit(ok ? 0 : 1);
