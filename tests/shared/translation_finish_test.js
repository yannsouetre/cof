#!/usr/bin/env node
/* Translations — finishing touches of the sixth packet of the conversation Prototypes (1.2.4), one section per subject.
   J3: two open word choices, settled as a native reader would: in Chinese, an AI « token » is « token » (令牌 is a security token —
      the usage line of the builder and the player, and the guide's « token profiles »); in Japanese, the psyche link « à cause de » is
      「が原因で」 (「のせいで」 blames). The draft module's copy (tools/shared/cofdraft.js) is left to Development.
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

console.log(ok ? "translation_finish_test: all passed" : "translation_finish_test: FAILURES"); process.exit(ok ? 0 : 1);
