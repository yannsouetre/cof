/* COF — the item selector of the common top bar (lot 3, owner's review of 29 Nov.; Idéation's mock-up « MAQUETTE-selecteur-trois-outils »,
   fiche § 2.1 to 2.3). One piece for the three tools — wired in the player only for now; the builder and the explorer adopt it later.

   Closed: one pill at the left of the bar — a round portrait (the host's picture, or initials on a disc tinted per item), the item's name,
   under it a small line (the player: the preset; « Scène de groupe »), a caret. Open: a list of 360 px under the pill — a heading, the
   items of the file (round, name, kind in small; on the current item's line, the host may add a <select> — the player's preset —; a
   checkbox when several may be chosen — the player's group scene —, else a ✓ on the current item), then whatever the host adds below.

   The selector owns no rule: every choice goes back to the host through its callbacks, which call the tool's own functions (the player:
   the same handlers as its former lists — age gates, consent and rights notices unchanged).

   Markup the host writes (the same in the three tools):
     <div class="isel" id="…">
       <button type="button" class="ibtn" aria-expanded="false" aria-controls="…List">
         <span class="avs"><span class="av">…</span></span><span class="nm"><b>Name</b><small>line</small></span><span class="ar" aria-hidden="true">▾</span>
       </button>
       <div class="ilist" id="…List" hidden></div>
     </div>
   COFITEMSEL.attach(rootEl, { render(listEl) — fill the open list (helpers below) ; onOpen() ; onClose() })
     → { open(), close(focusPill), isOpen(), refresh() }
   Keyboard: the pill is a real button with aria-expanded and aria-haspopup; ↓ / ↑ (and Home / End) move between the list's rows — a <select>
   among them included, whose value they never change (it changes only from its opened popup: a click, Space, Enter or Alt+↓) —, Enter or Space acts,
   Escape closes and gives the focus back to the pill; a click outside closes. Tab leaves the list (it closes). */
(function (root) {
  "use strict";
  const CSS = `
.isel{position:relative;flex:none;min-width:0;max-width:100%}
.ibtn{display:inline-flex;align-items:center;gap:9px;height:40px;padding:3px 12px 3px 4px;border:1px solid var(--is-accent,#4cc2a8);border-radius:999px;background:var(--is-pill,#0d1312);color:var(--is-ink,#f0ede6);cursor:pointer;text-align:left;max-width:100%;min-width:0;font:inherit}
.ibtn:hover{border-color:var(--is-accent-hi,var(--is-accent,#4cc2a8));box-shadow:0 0 0 1px var(--is-accent,#4cc2a8) inset}
.ibtn[disabled]{cursor:not-allowed;opacity:.7}
.ibtn .nm{min-width:0;line-height:1.15;flex:0 1 auto}
.ibtn .nm b{display:block;font:600 13.5px var(--body,system-ui);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ibtn .nm small{display:block;font:400 11.5px var(--body,system-ui);color:var(--is-muted,#a9b8b3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ibtn .ar{flex:none;color:var(--is-muted,#a9b8b3);font-size:11px;transition:transform .15s}
.ibtn[aria-expanded=true] .ar{transform:rotate(180deg)}
.isel .avs{display:flex;flex:none}
.isel .av{flex:none;width:30px;height:30px;border-radius:50%;display:inline-grid;place-items:center;font:600 11.5px/1 var(--body,system-ui);letter-spacing:.02em;color:#fff;background:var(--c,#3b4a47);position:relative;overflow:hidden}
.isel .av img{width:100%;height:100%;object-fit:cover;display:block}
.isel .avs .av+.av{margin-left:-10px;box-shadow:0 0 0 2px var(--is-pill,#0d1312)}
.isel .avs .av:first-child{z-index:2}
.ilist{position:absolute;top:calc(100% + 8px);left:0;width:360px;max-width:calc(100vw - 24px);max-height:calc(100vh - 90px);overflow:auto;background:var(--is-panel,#18201f);color:var(--is-ink2,#eef3f1);border:1px solid var(--is-line,#2a3533);border-radius:12px;padding:6px;box-shadow:0 10px 30px rgba(0,0,0,.3);z-index:40;font:14px/1.4 var(--body,system-ui);text-align:left}
.ilist .grp{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--is-muted2,#93a39e);padding:4px 8px 2px}
.ilist .sep{border-top:1px solid var(--is-line,#2a3533);margin:6px 2px}
.ilist .it{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;border:1px solid transparent;border-radius:8px;padding:6px 8px;color:inherit}
.ilist .it:hover,.ilist .it:focus-within{border-color:var(--is-accent,#4cc2a8)}
.ilist .it.cur{background:color-mix(in srgb,var(--is-accent,#4cc2a8) 12%,var(--is-panel,#18201f))}
.ilist .it.off{opacity:.6}
.ilist .it-go{display:flex;align-items:center;gap:10px;flex:1;min-width:0;background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
.ilist .it-go:focus-visible{outline:2px solid var(--is-accent,#4cc2a8);outline-offset:3px;border-radius:6px}
.ilist .it-go[aria-disabled=true]{cursor:default}
.ilist .it .t{flex:1;min-width:0}
.ilist .it .t>span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;overflow-wrap:break-word}
.ilist .it small{display:block;color:var(--is-muted2,#93a39e);font-size:12px;font-weight:400}
.ilist .it .mk{flex:none;width:18px;text-align:center;color:var(--is-accent,#4cc2a8);font-weight:600}
.ilist .it input[type=checkbox]{flex:none;width:16px;height:16px;margin:0 1px;accent-color:var(--is-accent,#4cc2a8)}
.ilist .it select{flex:none;width:auto;max-width:200px;height:auto;padding:2px 6px;font:12.5px var(--body,system-ui);border:1px solid var(--is-line,#2a3533);border-radius:6px;background:var(--is-bg,#0d1312);color:inherit}
.ilist .it.stack{flex-wrap:wrap;row-gap:4px}.ilist .it.stack .it-go{flex:1 1 calc(100% - 40px)}.ilist .it.stack select{order:3;max-width:calc(100% - 40px);margin-left:40px}   /* r40-barre4 (third look, S4): a long name keeps its row, the preset list goes under it */
.ilist .hint{font-size:12.5px;color:var(--is-muted2,#93a39e);margin:4px 8px}
.ilist .ibox{margin:2px 4px 4px;padding:6px 8px;border-radius:8px;font-size:12.5px;color:var(--is-muted2,#93a39e)}
@media (max-width:600px){.ibtn{height:36px;gap:7px;padding:2px 10px 2px 3px}.isel .av{width:28px;height:28px}}
`;
  function injectCss(doc) {
    doc = doc || document;
    if (doc.getElementById("cofitemsel-css")) return;
    const s = doc.createElement("style"); s.id = "cofitemsel-css"; s.textContent = CSS; (doc.head || doc.documentElement).appendChild(s);
  }
  /* initials of a name (two letters at most: « Clara Mercier » → « CM », « Le Martien » → « LM ») and a tint per item, the same in the three tools */
  function initials(name) {
    const w = String(name || "").trim().split(/[\s\-–—_.,]+/).filter(Boolean);
    if (!w.length) return "?";
    const a = [...w[0]][0] || "", b = w.length > 1 ? [...w[w.length - 1]][0] || "" : [...w[0]][1] || "";
    return (a + (w.length > 1 ? b : "")).toUpperCase();
  }
  function hue(key) { let h = 0; for (const ch of String(key || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h % 360; }
  function tint(key) { return `hsl(${hue(key)} 38% 42%)`; }
  /* a round: a picture (url) or initials on a tinted disc */
  function avatar(doc, { url, name, key } = {}) {
    const e = doc.createElement("span"); e.className = "av"; e.setAttribute("aria-hidden", "true");
    if (url) { const i = doc.createElement("img"); i.src = url; i.alt = ""; e.appendChild(i); }
    else { e.textContent = initials(name); e.style.setProperty("--c", tint(key || name)); }
    return e;
  }

  function attach(rootEl, opts) {
    opts = opts || {};
    const doc = rootEl.ownerDocument; injectCss(doc);
    const pill = rootEl.querySelector(":scope > .ibtn"), list = rootEl.querySelector(":scope > .ilist");
    if (!pill || !list) throw new Error("cofitemsel: .ibtn and .ilist expected");
    pill.setAttribute("aria-expanded", "false"); pill.setAttribute("aria-haspopup", "true"); if (list.id) pill.setAttribute("aria-controls", list.id);
    const rows = () => [...list.querySelectorAll(".it-go:not([aria-disabled=true]), .it input:not([disabled]), .it select:not([disabled]), .it-act:not([disabled])")].filter(e => e.getClientRects().length);
    const isOpen = () => !list.hidden;
    function refresh() { if (isOpen() && typeof opts.render === "function") { const f = doc.activeElement && list.contains(doc.activeElement) ? focusKey(doc.activeElement) : null; list.textContent = ""; opts.render(list, api); fit(); if (f) { const e = list.querySelector(f); if (e) e.focus(); } } }
    /* r40-barre4 (third look, S4): a line whose name would get less than the larger share of the row beside its <select> and does not hold on one
       line there puts the select under the name (.stack): the name keeps the row's width, on two lines at most with « … » */
    function fit() {
      for (const row of list.querySelectorAll(".it")) {
        const s = row.querySelector(":scope > select"), nm = row.querySelector(".t > span"); row.classList.remove("stack"); if (!s || !nm) continue;
        const lh = parseFloat(doc.defaultView.getComputedStyle(nm).lineHeight) || 20, go = row.querySelector(".it-go");
        if (go.getBoundingClientRect().width < row.clientWidth * 0.55 && nm.getBoundingClientRect().height > lh * 1.5) row.classList.add("stack");
      }
    }
    doc.defaultView.addEventListener("resize", () => { if (isOpen()) fit(); });
    function focusKey(e) { const r = e.closest("[data-id]"); if (!r) return null; const kind = e.matches("select") ? "select" : e.matches("input") ? "input" : ".it-go"; return `[data-id="${CSS_ESC(r.dataset.id)}"] ${kind}`; }
    function open(focusFirst) {
      if (pill.disabled) return;
      list.hidden = false; pill.setAttribute("aria-expanded", "true"); refresh();
      if (typeof opts.onOpen === "function") opts.onOpen();
      if (focusFirst) { const cur = list.querySelector(".it.cur .it-go") || rows()[0]; if (cur) cur.focus(); }
    }
    function close(focusPill) {
      if (!isOpen()) return;
      list.hidden = true; pill.setAttribute("aria-expanded", "false");
      if (typeof opts.onClose === "function") opts.onClose();
      if (focusPill) pill.focus();
    }
    pill.addEventListener("click", e => { e.stopPropagation(); isOpen() ? close(false) : open(e.detail === 0); });
    pill.addEventListener("keydown", e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(true); } });
    list.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); return; }
      /* r40-barre3 (second look, B2): a closed <select> changes its value on the arrows, Home / End, Page keys and a typed letter (Chromium
         on Linux and Windows) — each one a silent change of choice. Those keys never reach its native handling here: ↓ / ↑ / Home / End move
         between the rows like everywhere in the list, the others do nothing; the select changes only by a deliberate choice, its popup opened
         by a click, Space, Alt+↓ or Enter (opened here), then an option chosen. An open popup takes its keys before the page does. */
      /* r40-barre4 (third look, S2): Alt+↓ / Alt+↑ on a preset list open its popup (the browser's own key) — never a move to another row */
      if (e.target.matches("select") && e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) return;
      if (e.target.matches("select") && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === "Enter") { e.preventDefault(); try { e.target.showPicker(); } catch (x) { } return; }
        if (SELECT_KEYS.has(e.key) || (e.key.length === 1 && e.key !== " ")) { e.preventDefault(); if (!ROW_KEYS.has(e.key)) return; }
      }
      const r = rows(), i = r.indexOf(doc.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!r.length) return; const n = i < 0 ? 0 : (i + (e.key === "ArrowDown" ? 1 : r.length - 1)) % r.length; r[n].focus(); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); if (r.length) r[e.key === "Home" ? 0 : r.length - 1].focus(); }
      else if (e.key === "Tab") { setTimeout(() => { if (!rootEl.contains(doc.activeElement)) close(false); }, 0); }
    });
    doc.addEventListener("click", e => { if (isOpen() && !rootEl.contains(e.target)) close(false); });
    doc.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen() && !list.contains(e.target)) { close(rootEl.contains(doc.activeElement) || doc.activeElement === doc.body); } });
    const api = { open, close, isOpen, refresh, pill, list };
    return api;
  }
  const SELECT_KEYS = new Set(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]), ROW_KEYS = new Set(["ArrowDown", "ArrowUp", "Home", "End"]);
  const CSS_ESC = s => (root.CSS && root.CSS.escape) ? root.CSS.escape(s) : String(s).replace(/["\\]/g, "\\$&");

  /* helpers to fill the open list — the host's render() calls them */
  function heading(doc, text) { const e = doc.createElement("div"); e.className = "grp"; e.textContent = text; return e; }
  function sep(doc) { const e = doc.createElement("div"); e.className = "sep"; e.setAttribute("role", "separator"); return e; }
  function hint(doc, text) { const e = doc.createElement("p"); e.className = "hint"; e.textContent = text; return e; }
  /* one item's line: { id, name, sub, avatar (a node), current, disabled, reason, onPick, select: { label, options:[{value,label}], value,
     disabled, onChange }, check: { label, checked, disabled, onChange } } */
  function item(doc, x) {
    const row = doc.createElement("div"); row.className = "it" + (x.current ? " cur" : "") + (x.disabled ? " off" : ""); row.dataset.id = x.id;
    const go = doc.createElement("button"); go.type = "button"; go.className = "it-go";
    if (x.current) go.setAttribute("aria-current", "true");
    if (x.disabled || !x.onPick) go.setAttribute("aria-disabled", "true");
    if (x.reason) go.title = x.reason;
    if (x.avatar) go.appendChild(x.avatar);
    const t = doc.createElement("span"); t.className = "t";
    const nm = doc.createElement("span"); nm.textContent = x.name; nm.title = x.name; t.appendChild(nm);   // two lines at most, with « … »; the whole name in the tooltip (M7)
    if (x.sub) { const s = doc.createElement("small"); s.textContent = x.sub; t.appendChild(s); }
    go.appendChild(t);
    go.addEventListener("click", e => { e.stopPropagation(); if (!x.disabled && x.onPick) x.onPick(); });
    row.appendChild(go);
    if (x.select) {
      const s = doc.createElement("select"); s.setAttribute("aria-label", x.select.label); s.disabled = !!x.select.disabled;
      for (const o of x.select.options) { const op = doc.createElement("option"); op.value = o.value; op.textContent = o.label; if (o.value === x.select.value) op.selected = true; s.appendChild(op); }
      s.addEventListener("click", e => e.stopPropagation());
      s.addEventListener("change", () => x.select.onChange(s.value));
      row.appendChild(s);
    }
    if (x.check) {
      const c = doc.createElement("input"); c.type = "checkbox"; c.checked = !!x.check.checked; c.disabled = !!x.check.disabled; c.setAttribute("aria-label", x.check.label);
      if (x.check.title) c.title = x.check.title;
      c.addEventListener("click", e => e.stopPropagation());
      c.addEventListener("change", () => x.check.onChange(c.checked, c));
      row.appendChild(c);
    } else if (x.current) { const m = doc.createElement("span"); m.className = "mk"; m.setAttribute("aria-hidden", "true"); m.textContent = "✓"; row.appendChild(m); }
    return row;
  }

  const API = { attach, injectCss, initials, tint, hue, avatar, heading, sep, hint, item, CSS };
  if (typeof module === "object" && module.exports) module.exports = API;
  root.COFITEMSEL = API;
})(typeof window !== "undefined" ? window : globalThis);
