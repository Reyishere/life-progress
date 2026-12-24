'use strict';
/* Mobile UI layer: week strip, swipe between the main pages, the More page, the add-food sheet, the macro card, the
   "For you" carousel, loading skeletons, empty states, swipe-down to close pop-ups, Settings. */

/* ---------- Days: week strip; swiping between pages ---------- */
// Pages that show one day, how to read/change their day, and whether a day has anything logged.
const DAY_PAGES = {
  today: { get: () => todayDate, set: k => { todayDate = k; },
    has: k => dayEntries(k).length > 0 || waterTotal(k) > 0 || !!state.journal[k]?.mood || state.habits.some(h => hCount(h, k) > 0) },
  food: { get: () => foodDate, set: k => { foodDate = k; }, has: k => dayEntries(k).length > 0 },
  activity: { get: () => activityDate, set: k => { activityDate = k; },
    has: k => !!act().sleep[k] || stepsOn(k) > 0 || cardioOn(k).length > 0 },
};
let dayAnim = ''; // 'next' / 'prev': which way the page slides after a day change

function goDay(page, k, dir) {
  const P = DAY_PAGES[page], today = dkey();
  if (!P || k > today || k === P.get()) return;
  dayAnim = dir || (k > P.get() ? 'next' : 'prev');
  P.set(k);
  navigator.vibrate?.(8);
  render();
}

// Mon–Sun of the week being viewed; dots mark days with entries.
function weekStrip(page) {
  const P = DAY_PAGES[page], k = P.get(), today = dkey();
  const start = parseKey(weekStart(parseKey(k)));
  const days = Array.from({ length: 7 }, (_, i) => dkey(addDays(start, i)));
  // ‹ › move a whole week (same weekday, never past today); the days themselves are one tap away.
  const prevDay = dkey(addDays(parseKey(k), -7)), nextDay = dkey(addDays(parseKey(k), 7)), lastWeek = days[6] >= today;
  return `<div class="week-strip" data-page="${page}">
    <button class="ws-arrow" data-action="ws-go" data-page="${page}" data-date="${prevDay}" aria-label="${L2('Previous week', 'Předchozí týden')}">${icon('left')}</button>
    ${days.map(d => {
      const dt = parseKey(d), future = d > today;
      return `<button class="ws-day ${d === k ? 'on' : ''} ${d === today ? 'is-today' : ''}" data-action="ws-go" data-page="${page}" data-date="${d}" ${future ? 'disabled' : ''}>
        <span class="ws-dow">${dt.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
        <span class="ws-num num">${dt.getDate()}</span>
        <span class="ws-dot ${!future && P.has(d) ? 'has' : ''}"></span></button>`;
    }).join('')}
    <button class="ws-arrow" data-action="ws-go" data-page="${page}" data-date="${nextDay}" ${lastWeek ? 'disabled' : ''} aria-label="${L2('Next week', 'Další týden')}">${icon('right')}</button>
  </div>
  ${k !== today ? `<button class="back-today" data-action="ws-go" data-page="${page}" data-date="${today}">Back to today</button>` : ''}`;
}

// Swipe left/right anywhere on a main page (except on things that scroll sideways) to go to the next one in the menu.
const SWIPE_PAGES = ['today', 'food', 'coach', 'you'];
let pageAnim = ''; // 'next' / 'prev': which side the new page slides in from
(() => {
  let sx = 0, sy = 0, st = 0, tracking = false;
  const scrollsSideways = el => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true;
      if (n.matches?.('input, textarea, select, .scanner, [data-noswipe]')) return true;
    }
    return false;
  };
  document.addEventListener('touchstart', e => {
    tracking = false;
    if (e.touches.length !== 1 || $('#modal').open || !SWIPE_PAGES.includes(route()) || !$('#main').contains(e.target) || scrollsSideways(e.target)) return;
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY; st = Date.now(); tracking = true;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    const to = SWIPE_PAGES[SWIPE_PAGES.indexOf(route()) + (dx < 0 ? 1 : -1)];
    if (!to) return;
    pageAnim = dx < 0 ? 'next' : 'prev';
    navigator.vibrate?.(8);
    location.hash = '#' + to;
  }, { passive: true });
})();

/* ---------- Pop-ups: swipe down on the top part to close ---------- */
(() => {
  const d = $('#modal');
  let y0 = 0, dy = 0, drag = false;
  d.addEventListener('touchstart', e => {
    const r = d.getBoundingClientRect(), t = e.touches[0];
    drag = e.touches.length === 1 && t.clientY - r.top < 72 && d.scrollTop <= 0 && !e.target.closest('input, textarea, select, video');
    y0 = t.clientY; dy = 0;
  }, { passive: true });
  d.addEventListener('touchmove', e => {
    if (!drag) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    d.style.transition = 'none';
    d.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  d.addEventListener('touchend', () => {
    if (!drag) return;
    drag = false;
    d.style.transition = 'transform .2s ease';
    if (dy > 110) { d.style.transform = 'translateY(100%)'; setTimeout(() => { d.close(); d.style.transform = ''; d.style.transition = ''; }, 180); }
    else { d.style.transform = ''; setTimeout(() => { d.style.transition = ''; }, 220); }
  });
})();

/* ---------- Toast with an Undo button ---------- */
function toastUndo(msg, onUndo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-btn no-tr">${L2('Undo', 'Vrátit')}</button>`;
  t.classList.add('show', 'has-act');
  t.querySelector('.toast-btn').onclick = () => { onUndo(); t.classList.remove('show', 'has-act'); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show', 'has-act'), 5000);
}

/* ---------- Add-food sheet: big tiles + one-tap recent foods ---------- */
// Recently eaten foods (last 30 days), newest first, one per food, with the amount used last time.
function recentFoods(limit = 6) {
  const log = nut().log, seen = new Set(), out = [];
  const days = Object.keys(log).filter(d => d >= dkey(addDays(new Date(), -30))).sort().reverse();
  for (const d of days) {
    const es = [...log[d]].filter(e => !e.waterId).sort((a, b) => (b.t || '').localeCompare(a.t || ''));
    for (const e of es) {
      const key = e.foodId || 'raw:' + e.name;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
      if (out.length >= limit) return out;
    }
  }
  return out;
}
let sheetDate = null, sheetMeal = null;
// Which meal the sheet adds to: picked by the time of day, or chosen with the meal chips at the top.
const sheetMealMode = () => (sheetMeal && sheetMeal !== defaultMeal() ? sheetMeal : 'auto');
function addSheetHtml(date) {
  const recents = recentFoods();
  const opts = [
    ['sheet-photo', 'camera', '#ff8a3d', L2('Photo of meal', 'Fotka jídla'), L2('AI guesses the kcal', 'AI odhadne kalorie')],
    canScan() ? ['sheet-scan', 'scan', '#3dd9ff', L2('Barcode', 'Čárový kód'), L2('Scan a package', 'Naskenuj obal')] : null,
    ['sheet-label', 'label', '#8b87f7', L2('Nutrition label', 'Nutriční tabulka'), L2('Read the table on the pack', 'Přečte tabulku z obalu')],
    ['sheet-mine', 'listcheck', '#a3ff5e', L2('My foods and meals', 'Moje jídla'), L2('Saved foods and meals', 'Uložené potraviny a jídla')],
    ['sheet-ai', 'sparkles', '#b18cff', L2('Describe it', 'Popiš to'), L2('Type what you ate, AI counts it', 'Napiš, co jsi jedl, AI to spočítá')],
    ['sheet-manual', 'edit', '#c4c8e0', L2('Quick kcal', 'Rychle kalorie'), L2('Type the numbers yourself', 'Zadej čísla sám')],
  ].filter(Boolean);
  return `<div class="form add-sheet no-tr">
    <div class="row" style="flex-wrap:nowrap"><h2>${L2('Add food', 'Přidat jídlo')}</h2><span class="muted small">${dayLabel(date)}</span><span class="spacer"></span>
      <button type="button" class="icon-btn" data-sheet="close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    <div class="as-meals">${MEALS.filter(([id]) => id !== 'drinks').map(([id]) => `<button type="button" class="${id === sheetMeal ? 'on' : ''}" data-sheet="meal" data-id="${id}">${tr(mealName(id))}</button>`).join('')}</div>
    <button type="button" class="as-search" data-sheet="sheet-search">${icon('search')}<span>${L2('Search food', 'Hledat jídlo')}</span></button>
    <div class="as-opts">${opts.map(([a, ic, c, l, sub]) => `<button type="button" class="as-opt" data-sheet="${a}" style="--c:${c}"><span class="as-ic">${icon(ic)}</span><span><b>${l}</b><span class="small muted">${sub}</span></span></button>`).join('')}</div>
    ${recents.length ? `<div class="fr-group">${L2('Recent · tap to add again', 'Nedávné · klepni a přidej znovu')}</div>
      <div class="recent-list">${recents.map(e => `<div class="recent-row">
        <button type="button" class="recent-main" data-sheet="recent-add" data-id="${e.id}">
          <span class="rr-name">${esc(e.name)}</span>
          <span class="small muted num">${r1(e.grams)} g · ${fmtKcal(e.kcal)} kcal</span>
          <span class="rr-plus">${icon('plus')}</span></button>
        ${e.foodId ? `<button type="button" class="icon-btn" data-sheet="recent-edit" data-id="${e.id}" aria-label="${L2('Change amount', 'Změnit množství')}">${icon('edit')}</button>` : ''}
      </div>`).join('')}</div>` : ''}
  </div>`;
}
function openAddSheet(date, meal) {
  const d = $('#modal');
  if (d.open) d.close();
  addCtx = null;
  sheetDate = date;
  sheetMeal = meal && meal !== 'drinks' ? meal : defaultMeal();
  d.innerHTML = addSheetHtml(date);
  if (!d.open) d.showModal();
  warmCamera(30000);
}
function findLogEntry(id) {
  for (const es of Object.values(nut().log)) { const e = es.find(x => x.id === id); if (e) return e; }
  return null;
}
$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-sheet]');
  if (!el || addCtx || sheetDate == null) return;
  const a = el.dataset.sheet, date = sheetDate;
  if (a === 'close') { $('#modal').close(); return; }
  if (a === 'meal') { sheetMeal = el.dataset.id; $('#modal').innerHTML = addSheetHtml(date); return; }
  if (a !== 'sheet-scan') coolCamera(); // the photo tiles need the camera free
  const mm = sheetMealMode(), open = tab => { openAddFood(date, mm); addCtx.tab = tab; renderAdd(); };
  if (a === 'sheet-search') open('search');
  else if (a === 'sheet-mine') open('mine');
  else if (a === 'sheet-ai') open('ai');
  else if (a === 'sheet-manual') open('manual');
  else if (a === 'sheet-scan') { openAddFood(date, mm); startScan(); }
  else if (a === 'sheet-photo') startPhotoAdd(date, 'meal', mm);
  else if (a === 'sheet-label') startPhotoAdd(date, 'label', mm);
  else if (a === 'recent-add' || a === 'recent-edit') {
    const src = findLogEntry(el.dataset.id);
    if (!src) return;
    const food = src.foodId ? nut().foods.find(f => f.id === src.foodId) : null;
    if (a === 'recent-edit' && food) { openAddFood(date, mm); addCtx.sel = { food, grams: src.grams }; renderAdd(); return; }
    const t = nowTime(), meal = sheetMeal || mealForTime(t);
    if (food) logFood(food, src.grams, meal, date, t);
    else logRaw({ name: src.name, grams: src.grams, kcal: src.kcal, protein: src.protein, carbs: src.carbs, fat: src.fat }, meal, date, t);
    const added = nut().log[date].at(-1);
    $('#modal').close();
    commit();
    navigator.vibrate?.(20);
    toastUndo(`${src.name} added to ${tr(mealName(meal)).toLowerCase()} ✓`, () => {
      nut().log[date] = (nut().log[date] || []).filter(x => x.id !== added.id);
      commit();
    });
  }
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) { sheetDate = null; coolCamera(); } }); // (ignore if reopened meanwhile)

/* ---------- Calories and macros (Food): one ring for calories, thin bars for the macros ---------- */

/* ---------- Loading skeletons & empty states ---------- */
const skeletonRows = (n = 4) => `<div class="skel-list" aria-label="Loading">${Array.from({ length: n }, () => '<div class="skel-row"><span class="skel skel-a"></span><span class="skel skel-b"></span></div>').join('')}</div>`;
const skeletonBlock = (lines = 3) => `<div class="skel-block" aria-label="Loading">${Array.from({ length: lines }, (_, i) => `<span class="skel" style="width:${[92, 78, 60, 85][i % 4]}%"></span>`).join('')}</div>`;
function emptyState({ emoji, title, text = '', action = '', label = '', attrs = '' }) {
  return `<div class="empty-state">
    <div class="es-art" aria-hidden="true">${emoji}</div>
    <b>${title}</b>${text ? `<p class="small muted">${text}</p>` : ''}
    ${action ? `<button class="btn primary" data-action="${action}" ${attrs}>${icon('plus')} ${label}</button>` : ''}
  </div>`;
}

/* ---------- Settings ---------- */
ICONS.settings = '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';
ICONS.search = '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>';
ICONS.bell = '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>';
ICONS.globe = '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>';
ICONS.shield = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>';
ICONS.heart = '<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.5 1.1 4.3 2.4h2c.8-1.3 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/>';
Object.assign(ICONS, {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  cart: '<circle cx="9" cy="20" r="1.3"/><circle cx="17.5" cy="20" r="1.3"/><path d="M2.5 3.5h3l2.4 11.2h10.2l2-8H6.4"/>',
  leaf: '<path d="M5 19C4 9 10 4 20 5c0 10-5 15-15 14zM5 19c2-4 5-7 9-9"/>',
  pill: '<path d="M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7"/>',
  bed: '<path d="M3 18V6M3 14.5h18V18M21 14.5V12a3 3 0 0 0-3-3h-7v5.5M7 11h.01"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5V3h6v1.5M9 13l2.2 2.2L15.5 11"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8.5 20.5h7"/>',
  run: '<circle cx="14.5" cy="4.5" r="1.8"/><path d="M7 10l3.5-2.5 3.5 2-2.5 4 3 2.5-1 5M11.5 13.5 9 17l-4 .5M14 9.5l2 2.5h3"/>',
  stretch: '<circle cx="12" cy="4.5" r="1.8"/><path d="M4 8.5l8 1.5 8-1.5M12 10v5M12 15l-5 5M12 15l5 5"/>',
  plane: '<path d="M21 3 3 10.5l7 3 3 7zM10 13.5 21 3"/>',
  sick: '<path d="M14 14.5V5a2.5 2.5 0 0 0-5 0v9.5a4.5 4.5 0 1 0 5 0zM11.5 9v8"/>',
  wind: '<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 13h15.5a2.5 2.5 0 1 1-2.5 2.5M3 17h7.5a2 2 0 1 1-2 2"/>',
});
ICONS.trash = '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>';

// A line icon in a round bubble of its own colour: the one icon style used on cards, links and menus.
const icBubble = (ic, c = '#a3ff5e', cls = '') => `<span class="ic-b ${cls}" style="--c:${c}">${icon(ic)}</span>`;
// An icon with a word under it (hubs on You, the + menu, tiles on Food).
const icTile = ({ ic, c, label, href = '', attrs = '' }) => href ? `<a class="ic-t" href="${href}">${icBubble(ic, c)}<span>${label}</span></a>` : `<button type="button" class="ic-t" ${attrs}>${icBubble(ic, c)}<span>${label}</span></button>`;
// A link card: icon, title, one line of text.
const linkCard = ({ ic, c, title, sub = '', href = '', attrs = '' }) => { const inner = `${icBubble(ic, c)}<span class="lc-t"><b>${title}</b>${sub ? `<span class="small muted">${sub}</span>` : ''}</span>${icon('right', 'chev')}`; return href ? `<a class="card link-card no-tr" href="${href}" ${attrs}>${inner}</a>` : `<button type="button" class="card link-card no-tr" ${attrs}>${inner}</button>`; };

const setRow = ({ ic, title, sub = '', action = '', href = '', attrs = '', right = '', c = '' }) => {
  const inner = `<span class="set-ic"${c ? ` style="--c:${c}"` : ''}>${icon(ic)}</span><span class="set-txt"><b>${title}</b>${sub ? `<span class="small muted">${sub}</span>` : ''}</span>${right || icon('right', 'chev')}`;
  return href ? `<a class="set-row" href="${href}" ${attrs}>${inner}</a>` : `<button type="button" class="set-row" data-action="${action}" ${attrs}>${inner}</button>`;
};
const setSection = (title, rows) => `<section class="set-sec"><h3 class="set-h">${title}</h3><div class="card set-card">${rows.join('')}</div></section>`;

views.settings = () => {
  const n = nut(), t = n.targets, ag = act().goals || {};
  const lb = state.meta?.lastBackup, ago = lb ? daysBetween(lb, dkey()) : null;
  const count = `${state.goals.length} goals · ${state.habits.length} habits · ${Object.keys(state.journal).length} journal entries`;
  const remN = state.habits.filter(h => h.reminder).length;
  return `
  <div class="page-head p2-head"><div><h1>Settings</h1><p>Everything is saved privately on this device.</p></div></div>
  <div class="set-wrap">
  ${setSection('Profile & targets', [
    setRow({ c: '#a3ff5e', ic: 'target', title: L2('Your plan', 'Tvůj plán'), sub: state.trainer ? `${trGoalName(state.trainer.goal)}, ${L2('week', 'týden')} ${trWeek()}` : L2('Not set yet', 'Zatím nenastaveno'), action: state.trainer ? 'tr-open' : 'consult-start' }),
    setRow({ c: '#a3ff5e', ic: 'scale', title: L2('Goal weight', 'Cílová váha'), sub: n.goalWeight != null ? `${String(n.goalWeight).replace('.', LANG === 'cs' ? ',' : '.')} kg` : L2('Not set yet', 'Zatím nenastavena'), action: 'you-goal' }),
    setRow({ c: '#ff8a3d', ic: 'target', title: 'Food targets', sub: t ? `${fmtKcal(t.kcal)} kcal · P ${t.protein} · C ${t.carbs} · F ${t.fat} g` : 'Not set yet', action: 'kcal-goal', attrs: t ? '' : 'data-first="1"' }),
    setRow({ c: '#ffb341', ic: 'utensils', title: 'Diet', sub: `${currentDiet().e} ${dName(currentDiet())}`, action: 'diet-view', attrs: 'data-id=""' }),
    setRow({ c: '#b18cff', ic: 'sparkles', title: 'Recalculate from my body', sub: 'Age, height, weight, activity, goal', action: 'food-targets' }),
    setRow({ c: '#3dd9ff', ic: 'droplet', title: 'Water goal', sub: fmtL(waterGoal()), action: 'water-goal' }),
    setRow({ c: '#ff5c7a', ic: 'heart', title: 'Samsung Health', sub: hcSub(), action: 'health-open' }),
    setRow({ c: '#8b87f7', ic: 'moon', title: 'Sleep, steps & cardio goals', sub: `${sleepGoal()} h sleep · ${fmtKcal(stepsGoal())} steps`, action: 'act-goals' }),
  ])}
  ${setSection('AI coach', [
    setRow({ c: '#b18cff', ic: 'sparkles', title: 'Coach settings', sub: getKey() ? 'Connected ✓ · model, key, spending' : 'Not set up — add your key', action: 'coach-settings' }),
    setRow({ c: '#8b87f7', ic: 'book', title: L2('What your coach knows', 'Co o tobě kouč ví'), sub: `${cx().facts.length} ${L2('pinned', 'připnuto')}, ${(state.coachMemory || []).length} ${L2('notes', 'poznámek')}`, href: '#memory' }),
  ])}
  ${setSection(L2('Quick logging', 'Rychlý zápis'), [
    setRow({ c: '#8b87f7', ic: 'mic', title: L2('Voice logging', 'Hlasový zápis'), sub: L2('Say what you ate or an exercise', 'Řekni, co jsi snědl, nebo cvik'), action: 'voice-log' }),
    NATIVE ? setRow({ c: '#a3ff5e', ic: 'chart', title: L2('Home screen widget', 'Widget na plochu'), sub: fmx() ? L2('Hold your home screen → Widgets → Formator', 'Podrž plochu → Widgety → Formator') : L2('Needs the app update', 'Potřebuje aktualizaci aplikace'), action: 'widget-help' }) : '',
  ])}
  ${setSection('Reminders', [
    NATIVE ? setRow({ c: '#3dd9ff', ic: 'droplet', title: L2('Water reminders', 'Připomínky vody'), sub: waterRemindOn() ? L2('On, 10:30, 14:30, 18:30 with a +250 ml button', 'Zapnuto, 10:30, 14:30, 18:30 s tlačítkem +250 ml') : L2('Off', 'Vypnuto'), action: 'water-remind' }) : '',
    setRow({ c: '#ffd23d', ic: 'bell', title: 'Habit reminders', sub: remN ? `${remN} habit${remN === 1 ? '' : 's'} with a reminder` : 'Add reminders to Google Calendar', href: '#habits' }),
    `<button type="button" class="set-row no-tr" data-action="week-remind"><span class="set-ic" style="--c:#ff8a3d">${icon('calendar')}</span><span class="set-txt"><b>${L2('Plan next week (Sunday 18:00)', 'Naplánuj příští týden (neděle 18:00)')}</b><span class="small muted" id="week-remind-status">…</span></span><span class="sw-dot ${weekRemindOn() ? 'on' : ''}"></span></button>`,
  ])}
  ${setSection('Language', [
    `<div class="set-row static"><span class="set-ic" style="--c:#3dd9ff">${icon('globe')}</span><span class="set-txt"><b>App language</b><span class="small muted">English / Čeština</span></span>${langSwitch()}</div>`,
  ])}
  ${setSection('Data & backup', [
    NATIVE ? setRow({ c: '#3dd9ff', ic: 'database', title: L2('Automatic backup', 'Automatická záloha'), sub: `${L2('Daily', 'Denně')}${state.meta?.autoBackup ? `, ${L2('last', 'naposledy')} ${fmtDate(state.meta.autoBackup)}` : ''}, Documents/Formator/auto`, action: 'auto-backup-now' }) : '',
    setRow({ ic: 'database', title: canShareFiles() ? 'Back up to Drive / email' : 'Download backup', sub: `Last backup: ${lb ? (ago === 0 ? 'today' : `${ago} day${ago === 1 ? '' : 's'} ago`) : 'never'} · ${count}`, action: canShareFiles() ? 'export-share' : 'export' }),
    canShareFiles() ? setRow({ ic: 'database', title: 'Download backup file', sub: 'Save a .json file to this device', action: 'export' }) : '',
    `<label class="set-row"><span class="set-ic">${icon('database')}</span><span class="set-txt"><b>Restore backup</b><span class="small muted">Replace data with a backup file</span></span>${icon('right', 'chev')}<input type="file" id="import-file" accept="application/json,.json" hidden></label>`,
    setRow({ c: '#3dd9ff', ic: 'person', title: 'Progress photos backup', sub: 'Photos have their own backup', href: '#photos' }),
    `<div class="set-row static"><span class="set-ic">${icon('shield')}</span><span class="set-txt"><b>Storage protection</b><span class="small muted" id="persist-status">Checking…</span></span></div>`,
  ])}
  ${setSection('Danger zone', [
    setRow({ ic: 'trash', title: 'Delete all data', sub: 'Permanently erase everything in this app', action: 'reset', attrs: 'data-danger="1"' }),
  ])}
  </div>`;
};
views.settings.after = () => { // storage protection and Restore (app.js), the Sunday reminder's state (week.js)
  settingsAfter();
  weekRemindStatus().then(s => { const el = $('#week-remind-status'); if (el) el.textContent = s; });
};

Object.assign(actions, {
  'ws-go': d => goDay(d.page, d.date > dkey() ? dkey() : d.date),
});

$$('[data-icon="settings"]').forEach(el => { el.innerHTML = icon('settings'); });

/* ---------- Lively sub-pages ---------- */
function decoratePage(r, main) {
  nativeDecorate(r, main);
  if (r !== 'coach') document.body.classList.remove('no-nav');
}

ICONS.send = '<path d="M12 19V5M5 12l7-7 7 7"/>';

/* While typing (keyboard open), hide the bottom menu; it comes back when the keyboard closes.
   The keyboard is "open" when a text box has focus and the visible screen got noticeably shorter. */
(() => {
  const vv = window.visualViewport;
  let fullH = vv ? vv.height : innerHeight, orient = screen.orientation?.type;
  const update = () => {
    if (vv) {
      if (screen.orientation?.type !== orient) { orient = screen.orientation?.type; fullH = vv.height; }
      fullH = Math.max(fullH, vv.height);
    }
    const el = document.activeElement, touch = vv && matchMedia('(pointer: coarse)').matches;
    const typing = el?.id === 'coach-input' || (touch && !!el?.matches('input, textarea'));
    document.body.classList.toggle('no-nav', touch ? typing && vv.height < fullH - 120 : typing);
    chatFollow();
  };
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', () => setTimeout(update, 250)); // short pause: a tap on Send finishes before anything moves
  vv?.addEventListener('resize', update);
})();
