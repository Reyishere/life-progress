'use strict';
/* Language switch (English / Czech).
   The app's screens are written in English; in Czech mode every text on screen is translated
   as it appears, using the dictionary in i18n-cs.js (exact texts + patterns for texts with numbers).
   User content (your habit names, notes, journal, coach answers) is never translated. */

const LANG_KEY = 'lifeprogress.lang';
function getLang() { try { return localStorage.getItem(LANG_KEY) === 'cs' ? 'cs' : 'en'; } catch { return 'en'; } }
function setLang(l) { try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ } location.reload(); }
const LANG = getLang();
// Dates are always day/month/year and times 24-hour, whatever the phone's own settings:
// Czech uses cs-CZ ("30. 11. 2026"), English uses en-GB ("30 Nov 2026"), never US month-first or AM/PM.
const DATE_LOCALE = LANG === 'cs' ? 'cs-CZ' : 'en-GB';
const appLocale = () => DATE_LOCALE;
document.documentElement.lang = LANG;

// Czech plural: 1 den · 2–4 dny · 5+ dní
const plCs = (n, one, few, many) => { n = Math.abs(+n); return n === 1 ? one : n >= 2 && n <= 4 && n % 1 === 0 ? few : many; };

{
  const tld = Date.prototype.toLocaleDateString, tlt = Date.prototype.toLocaleTimeString, tls = Date.prototype.toLocaleString;
  Date.prototype.toLocaleDateString = function (loc, opts) { return tld.call(this, loc ?? DATE_LOCALE, opts); };
  Date.prototype.toLocaleTimeString = function (loc, opts) { return tlt.call(this, loc ?? DATE_LOCALE, { hour12: false, ...opts }); };
  Date.prototype.toLocaleString = function (loc, opts) { return tls.call(this, loc ?? DATE_LOCALE, { hour12: false, ...opts }); };
}
if (LANG === 'cs') {
  const nls = Number.prototype.toLocaleString;
  Number.prototype.toLocaleString = function (loc, opts) { return nls.call(this, loc ?? 'cs-CZ', opts); };
}

/* ---------- Translation ---------- */
let CS = new Map();       // exact English text → Czech
let CS_PATTERNS = [];     // [RegExp, (match…) → Czech]
function registerCs(dict, patterns) { CS = new Map(Object.entries(dict)); CS_PATTERNS = patterns; }

function trCore(core) {
  const hit = CS.get(core);
  if (hit != null) return hit;
  const p = patternOnly(core);
  if (p != null) return p;
  // "Every day · 8 glasses a day · 50%": translate each part
  if (core.includes(' · ')) {
    const parts = core.split(' · '), out = parts.map(p => trCore(p.trim()) ?? p);
    return out.some((o, i) => o !== parts[i]) ? out.join(' · ') : null;
  }
  // "🍲 Lunch", "+ New goal", "Next ›": keep symbols, translate the words
  const m = core.match(/^([^A-Za-z0-9]*?)([A-Za-z0-9][\s\S]*?)([\s›→…:·]*)$/);
  if (m && (m[1] || m[3])) {
    const inner = CS.get(m[2]) ?? patternOnly(m[2]) ?? (m[2].includes(' · ') ? trCore(m[2]) : null);
    if (inner != null) return m[1] + inner + m[3];
  }
  return null;
}
// A pattern's function may return null to say "not mine"; then the next pattern is tried.
function patternOnly(s) {
  for (const [re, fn] of CS_PATTERNS) {
    const m = s.match(re);
    if (m) { const v = fn(...m); if (v != null && v !== s) return v; }
  }
  return null;
}
const TR_CACHE = new Map(); // the same texts repeat a lot; remember results
function tr(s) {
  if (LANG !== 'cs' || !s) return s;
  const hit = TR_CACHE.get(s);
  if (hit !== undefined) return hit;
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim();
  let out = s;
  if (core && /[A-Za-z]/.test(core)) { const t = trCore(core); if (t != null) out = lead + t + trail; }
  if (TR_CACHE.size > 5000) TR_CACHE.clear();
  TR_CACHE.set(s, out);
  return out;
}
// The user's own content is never translated (chat messages, journal text, names of foods…).
const SKIP = '.md, .no-tr, textarea, script, style, .fr-name, .goal-title, .er-main > span:first-child, .entry p, .mem-list, .habit-name b, .msg.user';
function translateAttrs(el) {
  for (const a of ['placeholder', 'title', 'aria-label']) {
    const v = el.getAttribute(a);
    if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); }
  }
}
function translateTree(root) {
  if (LANG !== 'cs' || !root) return;
  if (root.nodeType === 3) { const p = root.parentElement; if (p && !p.closest(SKIP)) { const v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; } return; }
  if (root.nodeType !== 1) return;
  // placeholders / tooltips (also on text areas)
  [root, ...root.querySelectorAll('[placeholder],[title],[aria-label]')].forEach(el => {
    if (el.nodeType === 1 && el.matches('[placeholder],[title],[aria-label]') && !el.closest('.md, .msg.user, .no-tr')) translateAttrs(el);
  });
  if (root.closest?.(SKIP)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: n => n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  }
}
if (LANG === 'cs') {
  // Translate everything that appears on screen, including pop-up sheets and toasts.
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'characterData') translateTree(m.target);
      else m.addedNodes.forEach(translateTree);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  document.addEventListener('DOMContentLoaded', () => translateTree(document.body));
  // Native confirm() texts.
  const nativeConfirm = window.confirm.bind(window);
  window.confirm = msg => nativeConfirm(tr(String(msg)));
}

/* ---------- Switch ---------- */
function langSwitch() {
  return `<div class="lang-switch no-tr" role="group" aria-label="Language">
    <button class="${LANG === 'en' ? 'on' : ''}" data-action="set-lang" data-id="en" aria-pressed="${LANG === 'en'}">EN</button>
    <button class="${LANG === 'cs' ? 'on' : ''}" data-action="set-lang" data-id="cs" aria-pressed="${LANG === 'cs'}">CZ</button>
  </div>`;
}
