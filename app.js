'use strict';

/* ---------- Helpers ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
// "Sunday 3.6." (or short: "Sun 3.6."), weekday in the app's language.
function dayLabel(k, short = false) {
  const d = parseKey(k), w = d.toLocaleDateString(undefined, { weekday: short ? 'short' : 'long' });
  return `${w.charAt(0).toUpperCase()}${w.slice(1)} ${d.getDate()}.${d.getMonth() + 1}.`;
}
// Day-changer label: "Today" with the date under it, or the weekday + date for other days.
const dayNavLabel = (k, short = true) => k === dkey()
  ? `<span class="nav-day"><b>Today</b><small class="muted no-tr">${dayLabel(k, short)}</small></span>`
  : `<span class="nav-day"><b class="no-tr">${dayLabel(k, short)}</b><small class="muted">${k === dkey(addDays(new Date(), -1)) ? 'Yesterday' : '&nbsp;'}</small></span>`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
const fmtDate = (k, opts = { month: 'short', day: 'numeric' }) => parseKey(k).toLocaleDateString(undefined, opts);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Accepts "82.5" and "82,5" (Czech decimal comma).
const num = v => { const n = parseFloat(String(v ?? '').trim().replace(',', '.')); return Number.isFinite(n) ? n : null; };
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const lastNDays = n => Array.from({ length: n }, (_, i) => dkey(addDays(new Date(), i - n + 1)));

const MOODS = [
  { v: 1, e: '😞', l: 'Awful' },
  { v: 2, e: '😕', l: 'Bad' },
  { v: 3, e: '😐', l: 'Okay' },
  { v: 4, e: '🙂', l: 'Good' },
  { v: 5, e: '😄', l: 'Great' },
];
const PALETTE = ['#22c55e', '#3b82f6', '#eab308', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#ef4444', '#06b6d4', '#84cc16'];

/* ---------- State ---------- */
const STORE = 'lifeprogress.v1';
const DEFAULT_AREAS = [
  { id: 'health', name: 'Health', color: '#22c55e' },
  { id: 'career', name: 'Career', color: '#3b82f6' },
  { id: 'finance', name: 'Finance', color: '#eab308' },
  { id: 'relationships', name: 'Relationships', color: '#ec4899' },
  { id: 'learning', name: 'Learning', color: '#8b5cf6' },
  { id: 'mind', name: 'Mind & Fun', color: '#14b8a6' },
];
const fresh = () => ({ version: 1, areas: DEFAULT_AREAS.map(a => ({ ...a })), ratings: [], goals: [], habits: [], journal: {}, reviews: {} });

function normalize(s) {
  const f = fresh();
  return {
    version: 1,
    areas: Array.isArray(s.areas) ? s.areas : f.areas,
    ratings: Array.isArray(s.ratings) ? s.ratings : [],
    goals: Array.isArray(s.goals) ? s.goals : [],
    habits: Array.isArray(s.habits) ? s.habits : [],
    journal: s.journal && typeof s.journal === 'object' ? s.journal : {},
    reviews: s.reviews && typeof s.reviews === 'object' ? s.reviews : {},
    coach: s.coach && Array.isArray(s.coach.messages) ? s.coach : { messages: [], snapshot: '', started: '' },
    photos: Array.isArray(s.photos) ? s.photos : [],
    meta: { createdAt: dkey(), lastBackup: null, lastPhotoBackup: null, ...(s.meta || {}) },
    activity: { sleep: {}, steps: {}, cardio: {}, goals: {}, ...(s.activity || {}) },
    coachMemory: Array.isArray(s.coachMemory) ? s.coachMemory : [],
    weeks: s.weeks && typeof s.weeks === 'object' && !Array.isArray(s.weeks) ? s.weeks : {}, // weekly plans by Monday: goals, tasks, training changes
    coachChats: Array.isArray(s.coachChats) ? s.coachChats : [], // saved earlier coach chats, newest first
    reports: s.reports && typeof s.reports === 'object' ? s.reports : {},
    trainer: s.trainer && typeof s.trainer === 'object' && !Array.isArray(s.trainer) ? s.trainer : null, // the trainer plan (trainer.js)
    training: s.training && typeof s.training === 'object' && !Array.isArray(s.training) ? s.training : null, // program, workouts, lifts, running plan (workout.js)
    mealplan: s.mealplan && typeof s.mealplan === 'object' && !Array.isArray(s.mealplan) ? s.mealplan : null, // meal plans, recipes, supplements, hunger notes (meals.js)
    recovery: s.recovery && typeof s.recovery === 'object' && !Array.isArray(s.recovery) ? s.recovery : null, // check-ins, life modes, sleep coach (recovery.js)
    progress: s.progress && typeof s.progress === 'object' && !Array.isArray(s.progress) ? s.progress : null, // measurements, challenges, stretch log (growth.js)
    coachx: s.coachx && typeof s.coachx === 'object' && !Array.isArray(s.coachx) ? s.coachx : null, // pinned facts, daily briefing/recap, hidden notes (coachx.js)
    nutrition: {
      profile: null, targets: null, foods: [], meals: [], log: {}, weight: {}, water: {}, waterGoal: null,
      ...(s.nutrition && typeof s.nutrition === 'object' ? s.nutrition : {}),
    },
  };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { console.warn('Load failed', e); }
  return normalize({}); // a brand-new app gets every section (meta, coach, activity…) too
}
let state = load();
let stateVersion = 0; // bumps on every save; used to reuse expensive calculations until data changes
function save() {
  stateVersion++;
  try { localStorage.setItem(STORE, JSON.stringify(state)); }
  catch (e) { toast('Could not save: ' + e.message); }
}
function commit() { save(); render(); }

const areaOf = id => state.areas.find(a => a.id === id) || { id: '', name: 'General', color: '#94a3b8' };
const areaChip = id => { const a = areaOf(id); return `<span class="chip"><i class="dot" style="background:${esc(a.color)}"></i>${esc(a.name)}</span>`; };
const areaOptions = (sel, withNone = true) => [
  ...(withNone ? [{ value: '', label: 'General' }] : []),
  ...state.areas.map(a => ({ value: a.id, label: a.name })),
].map(o => ({ ...o, selected: o.value === sel }));

/* ---------- Domain logic ---------- */
function goalPct(g) {
  const s = num(g.start) ?? 0, t = num(g.target) ?? 0, c = num(g.current) ?? s;
  if (t === s) return c === t ? 1 : 0;
  return clamp((c - s) / (t - s), 0, 1);
}
// Habit logic (schedules, streaks, rates) lives in habits.js.

// Only jump into text fields automatically on a computer; on a phone that would pop up the keyboard.
const hasMouse = () => matchMedia('(pointer: fine)').matches;
// Pop-up windows (<dialog>) normally focus their first text field when opened, which pops up the
// phone keyboard. On touch phones, focus the window itself instead; you tap a field to type.
const nativeShowModal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () {
  const touch = !hasMouse();
  if (touch) { this.autofocus = true; this.tabIndex = -1; }
  const r = nativeShowModal.call(this);
  // Some Chrome versions still focus the first field; take focus back before the keyboard appears.
  if (touch && this.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) this.focus({ preventScroll: true });
  return r;
};
function autoFocus(el, selectText = false) {
  if (!el || !hasMouse()) return;
  el.focus({ preventScroll: true });
  if (selectText && el.select && el.type !== 'date') el.select();
}

/* ---------- Drafts & backups ---------- */
const DRAFTS = 'lifeprogress.drafts';
function getDraft(key) { try { return (JSON.parse(localStorage.getItem(DRAFTS)) || {})[key] ?? null; } catch { return null; } }
function setDraft(key, val) {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFTS)) || {};
    if (val == null) delete d[key]; else d[key] = val;
    localStorage.setItem(DRAFTS, JSON.stringify(d));
  } catch { /* storage unavailable */ }
}
function backupFile() {
  const { photos: _photos, ...data } = state; // photos have their own backup (Physique page)
  const blob = new Blob([JSON.stringify({ app: 'life-progress', exported: new Date().toISOString(), ...data }, null, 2)], { type: 'application/json' });
  return { blob, name: `formator-backup-${dkey()}.json` };
}
function downloadBlob(blob, name) { // in the Android app: a promise, false when not saved
  if (NATIVE) return nativeSave(blob, name);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function canShareFiles() {
  if (NATIVE) return true;
  try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.json', { type: 'application/json' })] }); } catch { return false; }
}
function markBackedUp() { state.meta.lastBackup = dkey(); commit(); toast('Backup saved ✓'); }
// Days since the last backup (or since first use), for the reminder on Today.
function backupDue() {
  const hasData = state.habits.length || state.goals.length || Object.keys(state.journal).length || Object.keys(state.nutrition?.log || {}).length;
  if (!hasData) return null;
  const since = daysBetween(state.meta.lastBackup || state.meta.createdAt || dkey(), dkey());
  return since >= 30 ? since : null;
}
// Ask the browser to protect our storage from automatic cleanup (installed apps usually get it).
navigator.storage?.persisted?.().then(p => p || navigator.storage.persist()).catch(() => {});
const journalHas = k => { const j = state.journal[k]; return j && (j.mood || (j.text || '').trim()); };
function journalStreak() {
  let d = new Date();
  if (!journalHas(dkey(d))) d = addDays(d, -1);
  let n = 0;
  while (journalHas(dkey(d))) { n++; d = addDays(d, -1); }
  return n;
}
// Weeks start on Monday; a week is identified by its Monday's date key.
const weekStart = (d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dkey(x); };
const weekDays = wk => Array.from({ length: 7 }, (_, i) => dkey(addDays(parseKey(wk), i)));
const reviewHas = wk => { const r = state.reviews[wk]; return r && (r.rating || ['wins', 'challenges', 'lessons', 'focus'].some(f => (r[f] || '').trim())); };
const sortedRatings = () => [...state.ratings].sort((a, b) => a.date.localeCompare(b.date));
function lifeScore(r) {
  if (!r) return null;
  const vals = state.areas.map(a => r.scores[a.id]).filter(v => v != null);
  return vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null;
}

/* ---------- UI primitives ---------- */
let toastTimer;
function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg; t.classList.remove('has-act'); t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

/* ---------- Date & time fields: always day/month/year and 24-hour ----------
   Phones show the built-in date/time pickers in the phone's own format (e.g. mm/dd/yyyy, AM/PM),
   so these fields are typed text in a fixed format. The date field keeps the normal calendar
   picker behind its 📅 button, and a hidden ISO value (YYYY-MM-DD) is what forms receive. */
const DATE_SEP = LANG === 'cs' ? '.' : '/';
function isoToDmy(iso) { if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return ''; const [y, m, d] = iso.split('-'); return `${d}${DATE_SEP}${m}${DATE_SEP}${y}`; }
function dmyToIso(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})\s*[./\-\s]\s*(\d{1,2})\s*[./\-\s]\s*(\d{4})$/);
  if (!m) return '';
  const d = +m[1], mo = +m[2], y = +m[3], dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? `${y}-${pad(mo)}-${pad(d)}` : '';
}
// "7" → "07:00", "730" → "07:30", "1930" → "19:30", "7:5" → "07:05"; null if not a valid 24-hour time.
function normTime(s) {
  s = String(s || '').trim();
  if (!s) return '';
  let h, mi;
  const m = s.match(/^(\d{1,2})[:.](\d{1,2})$/);
  if (m) { h = +m[1]; mi = +m[2]; }
  else if (/^\d{1,4}$/.test(s)) { if (s.length <= 2) { h = +s; mi = 0; } else { h = +s.slice(0, s.length - 2); mi = +s.slice(-2); } }
  else return null;
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
}
function dateInputHtml({ id, name, value = '', max = '', required = false }) {
  return `<span class="dt-field">
    <input type="text" class="dt-text" id="${id}_t" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="${LANG === 'cs' ? 'DD.MM.RRRR' : 'DD/MM/YYYY'}" value="${isoToDmy(value)}" data-for="${id}">
    <button type="button" class="icon-btn dt-cal" data-pick="${id}" aria-label="Pick a date">${typeof icon === 'function' ? icon('calendar') : '📅'}</button>
    <input type="date" class="dt-native" id="${id}" ${name ? `name="${name}"` : ''} value="${esc(value)}" ${max ? `max="${max}"` : ''} ${required ? 'required' : ''} tabindex="-1" aria-hidden="true">
  </span>`;
}
function timeInputHtml({ id, name, value = '' }) {
  return `<input type="text" class="tm-text" id="${id}" name="${name}" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="HH:MM" value="${esc(value)}">`;
}
// Typing helpers (work everywhere, including inside pop-up sheets).
document.addEventListener('input', e => {
  const t = e.target;
  if (t.classList?.contains('dt-text')) {
    // keep only digits and add separators as you type: 30112026 → 30/11/2026
    const raw = t.value;
    if (!/[./\-\s]/.test(raw.slice(-1)) || raw.length > 10) {
      const dg = raw.replace(/\D/g, '').slice(0, 8);
      t.value = dg.length > 4 ? `${dg.slice(0, 2)}${DATE_SEP}${dg.slice(2, 4)}${DATE_SEP}${dg.slice(4)}` : dg.length > 2 ? `${dg.slice(0, 2)}${DATE_SEP}${dg.slice(2)}` : dg;
    }
    const nat = document.getElementById(t.dataset.for);
    let iso = dmyToIso(t.value);
    if (iso && nat.max && iso > nat.max) iso = '';
    t.classList.toggle('bad', !!t.value && t.value.length >= 8 && !iso);
    if (nat.value !== iso) { nat.value = iso; nat.dispatchEvent(new Event('change', { bubbles: true })); }
  } else if (t.classList?.contains('tm-text')) {
    const dg = t.value.replace(/\D/g, '').slice(0, 4);
    if (!t.value.includes(':') || t.value.length > 5) t.value = dg.length > 2 ? `${dg.slice(0, 2)}:${dg.slice(2)}` : dg;
    t.classList.toggle('bad', t.value.length === 5 && !normTime(t.value));
  }
}, true);
document.addEventListener('change', e => {
  const t = e.target;
  if (t.classList?.contains('dt-native')) { // picked in the calendar → show it day-first
    const txt = document.getElementById(t.id + '_t');
    if (txt && dmyToIso(txt.value) !== t.value) txt.value = isoToDmy(t.value);
  }
}, true);
document.addEventListener('focusout', e => {
  const t = e.target;
  if (t.classList?.contains('tm-text') && t.value) { const n = normTime(t.value); if (n) { t.value = n; t.classList.remove('bad'); } }
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest?.('.dt-cal');
  if (!b) return;
  e.preventDefault();
  const nat = document.getElementById(b.dataset.pick);
  try { nat.showPicker(); } catch { nat.focus(); }
}, true);

function fieldHtml(f) {
  const id = 'f_' + f.name;
  const req = f.required ? 'required' : '';
  let input;
  if (f.type === 'date') {
    return `<label class="field" for="${id}_t" ${f.hidden ? 'hidden' : ''} data-field="${f.name}"><span>${esc(f.label)}</span>${dateInputHtml({ id, name: f.name, value: f.value, max: f.max, required: f.required })}${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</label>`;
  } else if (f.type === 'time') {
    input = timeInputHtml({ id, name: f.name, value: f.value });
  } else if (f.type === 'select') {
    input = `<select id="${id}" name="${f.name}">${f.options.map(o => `<option value="${esc(o.value)}" ${o.selected || o.value === f.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea id="${id}" name="${f.name}" rows="3" placeholder="${esc(f.placeholder || '')}">${esc(f.value)}</textarea>`;
  } else if (f.type === 'days') {
    // weekday picker chips (Mon = 0 … Sun = 6), several can be selected
    const sel = f.value || [];
    return `<div class="field" id="${id}" ${f.hidden ? 'hidden' : ''}><span>${esc(f.label)}</span><div class="day-pick">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d, i) =>
      `<label><input type="checkbox" name="${f.name}" value="${i}" ${sel.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>`;
  } else {
    input = `<input id="${id}" name="${f.name}" type="${f.type === 'number' ? 'text' : f.type || 'text'}" value="${esc(f.value ?? '')}" ${f.type === 'number' ? 'inputmode="decimal" autocomplete="off"' : ''} placeholder="${esc(f.placeholder || '')}" ${req}>`;
  }
  return `<label class="field" for="${id}" ${f.hidden ? 'hidden' : ''} data-field="${f.name}"><span>${esc(f.label)}</span>${input}${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</label>`;
}

function openForm({ title, fields, submit = 'Save', onSubmit, onDelete = null, deleteLabel = 'Delete' }) {
  const dlg = $('#modal');
  const body = fields.map(f => Array.isArray(f) ? `<div class="field-row">${f.map(fieldHtml).join('')}</div>` : fieldHtml(f)).join('');
  dlg.innerHTML = `<form class="form" novalidate>
    <h2>${esc(title)}</h2>
    ${body}
    <div class="form-actions">
      ${onDelete ? `<button type="button" class="btn ghost danger" data-del style="margin-right:auto">${esc(deleteLabel)}</button>` : ''}
      <button type="button" class="btn ghost" data-close>Cancel</button>
      <button type="submit" class="btn primary">${esc(submit)}</button>
    </div>
  </form>`;
  const form = $('form', dlg);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form);
    const values = {};
    for (const [k, v] of fd.entries()) {
      const val = typeof v === 'string' ? v.trim() : v;
      // repeated names (e.g. weekday checkboxes) become arrays
      if (k in values) values[k] = [].concat(values[k], val); else values[k] = val;
    }
    const err = onSubmit(values);
    if (err) { toast(err); return; }
    dlg.close();
  });
  $('[data-close]', dlg).addEventListener('click', () => dlg.close());
  if (onDelete) $('[data-del]', dlg).addEventListener('click', () => { if (onDelete() !== false) dlg.close(); });
  dlg.showModal();
  // On phones, don't pop the keyboard up immediately for edit sheets.
  const first = $('input:not([type=hidden]),select,textarea', dlg);
  autoFocus(first, true);
}

/* ---------- Charts (inline SVG) ---------- */
function radarChart(areas, series) {
  const n = areas.length;
  if (n < 3) return '<p class="muted small">Add at least 3 life areas to see the wheel.</p>';
  const size = 300, c = size / 2, r = 100;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * r * v / 10, c + Math.sin(a) * r * v / 10];
  };
  const poly = vals => areas.map((a, i) => pt(i, vals(a)).map(x => x.toFixed(1)).join(',')).join(' ');
  let g = '';
  for (let lv = 2; lv <= 10; lv += 2) g += `<polygon class="grid" points="${poly(() => lv)}"/>`;
  areas.forEach((a, i) => {
    const [x, y] = pt(i, 10);
    g += `<line class="grid" x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    const [lx, ly] = pt(i, 12.6);
    g += `<text class="lbl" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(a.name)}</text>`;
  });
  series.forEach(s => {
    g += `<polygon points="${poly(a => s.scores[a.id] || 0)}" fill="${s.color}" fill-opacity="${s.fill}" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="4 4"' : ''}/>`;
  });
  return `<svg class="chart radar" viewBox="-20 0 ${size + 40} ${size}" role="img" aria-label="Wheel of life">${g}</svg>`;
}

function lineChart(series, labels, { min, max, ticks = 4, h = 170, w = 460 }) {
  const n = labels.length;
  const pl = 30, pr = 12, pt = 10, pb = 24;
  const X = i => pl + ((w - pl - pr) * i) / Math.max(1, n - 1);
  const Y = v => pt + (h - pt - pb) * (1 - (v - min) / (max - min));
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const v = min + ((max - min) * i) / ticks;
    g += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${Y(v)}" y2="${Y(v)}"/>`;
    g += `<text class="axis" x="${pl - 8}" y="${Y(v)}" text-anchor="end" dominant-baseline="middle">${round(v)}</text>`;
  }
  if (n) {
    g += `<text class="axis" x="${X(0)}" y="${h - 4}">${esc(labels[0])}</text>`;
    if (n > 1) g += `<text class="axis" x="${X(n - 1)}" y="${h - 4}" text-anchor="end">${esc(labels[n - 1])}</text>`;
  }
  for (const s of series) {
    let d = '', pen = false;
    s.values.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)} `;
      pen = true;
    });
    if (d) g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    s.values.forEach((v, i) => {
      if (v != null) g += `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.5" fill="${s.color}"><title>${esc(s.name)} · ${esc(labels[i])}: ${v}</title></circle>`;
    });
  }
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
}

/* ---------- Views ---------- */
const views = {};

function deadlineText(g) {
  if (!g.deadline) return '';
  const d = daysBetween(dkey(), g.deadline);
  if (g.done) return `due ${fmtDate(g.deadline)}`;
  if (d < 0) return `<span class="overdue">${-d}d overdue</span>`;
  if (d === 0) return '<span class="overdue">due today</span>';
  return `${d}d left`;
}
function goalNumbers(g) {
  const u = g.unit ? ' ' + esc(g.unit) : '';
  return `${round(num(g.current) ?? 0, 2)} / ${round(num(g.target) ?? 0, 2)}${u}`;
}
function goalMini(g) {
  const p = goalPct(g), a = areaOf(g.areaId);
  return `<div>
    <div class="row"><span class="goal-title">${esc(g.title)}</span><span class="spacer"></span><span class="small muted">${Math.round(p * 100)}%</span></div>
    <div class="bar" style="margin-top:6px"><i style="width:${p * 100}%;background:${esc(a.color)}"></i></div>
    <div class="goal-meta"><span>${goalNumbers(g)}</span><span>${deadlineText(g)}</span></div>
  </div>`;
}

let goalFilter = 'all';
views.goals = () => {
  const match = g => goalFilter === 'all' || g.areaId === goalFilter;
  const active = state.goals.filter(g => !g.done && match(g));
  const done = state.goals.filter(g => g.done && match(g));
  const card = g => {
    const p = goalPct(g), a = areaOf(g.areaId);
    const log = [...(g.log || [])].reverse();
    return `<div class="card goal lively ${g.done ? 'done' : ''}" style="--area:${esc(a.color)}">
      <div class="row">
        ${areaChip(g.areaId)}<span class="spacer"></span>
        <button class="icon-btn" title="Edit" data-action="edit-goal" data-id="${g.id}">✎</button>
        <button class="icon-btn" title="Delete" data-action="del-goal" data-id="${g.id}">🗑</button>
      </div>
      <div class="goal-title" style="margin:10px 0 2px;font-size:1.05rem">${esc(g.title)}</div>
      ${g.why ? `<div class="small muted">${esc(g.why)}</div>` : ''}
      <div class="row" style="margin-top:12px"><div class="bar" style="flex:1"><i style="width:${p * 100}%;background:${esc(a.color)}"></i></div><b class="small">${Math.round(p * 100)}%</b></div>
      <div class="goal-meta"><span>${goalNumbers(g)}</span><span>${deadlineText(g)}</span></div>
      <div class="row" style="margin-top:12px">
        ${g.done ? `<button class="btn sm" data-action="toggle-goal" data-id="${g.id}">↺ Reopen</button>`
          : `<button class="btn sm primary" data-action="log-goal" data-id="${g.id}">+ Update progress</button>
             <button class="btn sm" data-action="toggle-goal" data-id="${g.id}">✓ Mark achieved</button>`}
      </div>
      ${log.length ? `<details><summary>History (${log.length})</summary><ul class="log">${log.slice(0, 20).map(l => `<li><span class="muted">${fmtDate(l.date)}</span><b>${round(l.value, 2)}</b><span>${esc(l.note || '')}</span></li>`).join('')}</ul></details>` : ''}
    </div>`;
  };
  return `
  <div class="page-head">
    <div><h1>Goals</h1><p>Set measurable targets and log your progress toward them.</p></div>
    <button class="btn primary" data-action="add-goal">+ New goal</button>
  </div>
  <div class="tabs">
    <button class="tab ${goalFilter === 'all' ? 'active' : ''}" data-action="goal-filter" data-id="all">All</button>
    ${state.areas.map(a => `<button class="tab ${goalFilter === a.id ? 'active' : ''}" data-action="goal-filter" data-id="${a.id}">${esc(a.name)}</button>`).join('')}
    <button class="tab ${goalFilter === '' ? 'active' : ''}" data-action="goal-filter" data-id="">General</button>
  </div>
  ${active.length ? `<div class="grid cols-2">${active.map(card).join('')}</div>` : `<div class="card">${emptyState({ emoji: '🎯', title: 'No goals yet', text: 'No active goals here yet. Try something like “Run 100 km this month” or “Save €5,000”.', action: 'add-goal', label: 'New goal' })}</div>`}
  ${done.length ? `<div class="section-title">Achieved 🎉 (${done.length})</div><div class="grid cols-2">${done.map(card).join('')}</div>` : ''}`;
};


let journalDate = dkey();
let journalQuery = '';
views.journal = () => {
  const saved = state.journal[journalDate] || {};
  const draft = getDraft('j:' + journalDate), moodDraft = getDraft('jm:' + journalDate);
  const e = { ...saved, ...(draft != null ? { text: draft } : {}), ...(moodDraft ? { mood: moodDraft } : {}) };
  const hasDraft = draft != null && draft !== (saved.text || '');
  const entries = Object.keys(state.journal).filter(journalHas).sort().reverse()
    .filter(k => !journalQuery || (state.journal[k].text || '').toLowerCase().includes(journalQuery.toLowerCase()));
  return `
  <div class="page-head">
    <div><h1>Journal</h1><p>A few lines a day. Track your mood and reflect on what moved you forward.</p></div>
  </div>
  <div class="grid cols-2" style="align-items:start">
    <form class="card stack" id="journal-form">
      <div class="row">
        <h2>${journalDate === dkey() ? `Today <span class="muted no-tr" style="font-weight:500">· ${dayLabel(journalDate)}</span>` : `<span class="no-tr">${dayLabel(journalDate)}</span>`}</h2><span class="spacer"></span>
        <span style="width:170px">${dateInputHtml({ id: 'j-date', value: journalDate, max: dkey() })}</span>
      </div>
      <div class="moods">${MOODS.map(m => `<label><input type="radio" name="mood" value="${m.v}" ${e.mood === m.v ? 'checked' : ''}><span class="mood ${e.mood === m.v ? 'on' : ''}" title="${m.l}" style="display:grid;place-items:center">${m.e}</span></label>`).join('')}</div>
      <label class="field"><span>What happened? What are you grateful for? What did you learn?</span>
        <textarea name="text" rows="8" placeholder="Write freely…">${esc(e.text || '')}</textarea></label>
      ${hasDraft ? '<p class="small draft-note" style="margin:0">✎ Draft restored. Tap <b>Save entry</b> to keep it.</p>' : ''}
      <div class="row"><button class="btn primary" type="submit">Save entry</button>
        ${journalHas(journalDate) ? `<button type="button" class="btn ghost danger" data-action="del-entry">Delete</button>` : ''}</div>
    </form>
    ${fold('Past entries', `<input type="search" id="j-search" placeholder="Search entries…" value="${esc(journalQuery)}" style="margin-bottom:8px">
      ${entries.length ? entries.slice(0, 60).map(k => {
        const j = state.journal[k], m = MOODS.find(x => x.v === j.mood);
        return `<a href="#journal" class="entry entry-link" data-action="open-entry" data-date="${k}"><div class="row"><b>${fmtDate(k, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</b><span class="spacer"></span>${m ? `<span title="${m.l}">${m.e}</span>` : ''}</div>${j.text ? `<p class="small">${esc(j.text.length > 200 ? j.text.slice(0, 200) + '…' : j.text)}</p>` : ''}</a>`;
      }).join('') : '<p class="muted small">No entries yet.</p>'}`, { sub: `${entries.length}`, open: !!journalQuery })}
  </div>`;
};
views.journal.after = () => {
  const form = $('#journal-form');
  form.addEventListener('change', e => {
    if (e.target.name === 'mood') {
      $$('.mood', form).forEach(el => el.classList.toggle('on', el.previousElementSibling.checked));
      setDraft('jm:' + journalDate, +e.target.value); // keep the picked mood if the page re-renders
    }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form);
    const mood = num(fd.get('mood'));
    const text = String(fd.get('text') || '').trim();
    if (!mood && !text) { toast('Pick a mood or write something first'); return; }
    state.journal[journalDate] = { mood, text, updated: Date.now() };
    setDraft('j:' + journalDate, null); setDraft('jm:' + journalDate, null);
    commit(); toast('Entry saved ✓');
  });
  // Auto-save the text as a draft while typing, so it survives closing the app.
  form.querySelector('textarea[name=text]').addEventListener('input', e => setDraft('j:' + journalDate, e.target.value));
  $('#j-date').addEventListener('change', e => { if (e.target.value) { journalDate = e.target.value; render(); } });
  $('#j-search').addEventListener('input', e => {
    journalQuery = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const s = $('#j-search'); s.focus(); s.setSelectionRange(pos, pos);
  });
};

views.areas = () => {
  const ratings = sortedRatings();
  const latest = ratings.at(-1);
  const base = state.ratings.find(r => r.date === dkey()) || latest;
  const hist = ratings.slice(-24);
  return `
  <div class="page-head">
    <div><h1>Life Areas</h1><p>Rate each area of your life from 1 (struggling) to 10 (thriving). Check in weekly or monthly to see how your life is changing.</p></div>
    <button class="btn" data-action="add-area">+ Add area</button>
  </div>
  <div class="grid cols-2" style="align-items:start">
    <div class="card stack">
      <div class="card-head" style="margin:0"><h2>${state.ratings.some(r => r.date === dkey()) ? 'Today’s check-in' : 'New check-in'}</h2>${latest ? `<span class="small muted">last: ${fmtDate(latest.date)}</span>` : ''}</div>
      ${state.areas.map(a => {
        const v = base?.scores[a.id] ?? 5;
        return `<div class="slider-row">
          <span class="row" style="flex-wrap:nowrap"><i class="dot" style="background:${esc(a.color)}"></i><span>${esc(a.name)}</span>
          <button class="icon-btn small" title="Edit area" data-action="edit-area" data-id="${a.id}">✎</button></span>
          <input type="range" min="1" max="10" step="1" value="${v}" data-area="${a.id}" aria-label="${esc(a.name)}">
          <output>${v}</output>
        </div>`;
      }).join('')}
      <label class="field"><span>Note (optional)</span><input id="rating-note" placeholder="What’s driving these scores?" value="${esc(state.ratings.find(r => r.date === dkey())?.note || '')}"></label>
      <div><button class="btn primary" data-action="save-rating">Save check-in</button></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>Balance</h2>${latest ? `<span class="small muted">Score ${round(lifeScore(latest))}/10</span>` : ''}</div>
      ${latest ? radarChart(state.areas, [
        ...(ratings.at(-2) ? [{ scores: ratings.at(-2).scores, color: 'var(--muted)', fill: 0, dash: true }] : []),
        { scores: latest.scores, color: 'var(--accent)', fill: 0.18 },
      ]) + (ratings.at(-2) ? `<div class="legend" style="justify-content:center;margin-top:8px"><span><i class="dot" style="background:var(--accent)"></i>${fmtDate(latest.date)}</span><span><i class="dot" style="background:var(--muted)"></i>${fmtDate(ratings.at(-2).date)}</span></div>` : '')
        : '<p class="muted small">Save your first check-in to see your wheel of life.</p>'}
    </div>
  </div>
  <div class="card" style="margin-top:16px">
    <div class="card-head"><h2>Trend over time</h2></div>
    ${hist.length >= 2 ? lineChart(
      state.areas.map(a => ({ name: a.name, color: a.color, values: hist.map(r => r.scores[a.id] ?? null) })),
      hist.map(r => fmtDate(r.date)), { min: 0, max: 10, ticks: 5, h: 260, w: 820 })
      + `<div class="legend" style="margin-top:8px">${state.areas.map(a => `<span><i class="dot" style="background:${esc(a.color)}"></i>${esc(a.name)}</span>`).join('')}</div>`
      : '<p class="muted small">After two or more check-ins you’ll see how each area changes over time.</p>'}
    ${ratings.some(r => r.note) ? `<div class="section-title">Check-in notes</div>${[...ratings].reverse().filter(r => r.note).slice(0, 10).map(r => `<div class="small" style="padding:4px 0"><span class="muted">${fmtDate(r.date)}</span> — ${esc(r.note)}</div>`).join('')}` : ''}
  </div>`;
};
views.areas.after = () => {
  $$('input[type=range][data-area]').forEach(inp => inp.addEventListener('input', () => { inp.nextElementSibling.textContent = inp.value; }));
};

/* ---------- Insights (analysis) ---------- */
let insightsPeriod = 90;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const dowIdx = k => (parseKey(k).getDay() + 6) % 7; // Monday = 0
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DOW_LONG = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const fmtNum = v => Math.abs(v) >= 100 ? String(Math.round(v)) : String(round(v, 1));
const trunc = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const pct = v => v == null ? '–' : Math.round(v * 100) + '%';


function goalForecast(g) {
  const today = dkey();
  const start = num(g.start) ?? 0, target = num(g.target) ?? 0, cur = num(g.current) ?? start;
  const log = g.log || [];
  const lastUpdate = log.length ? log.at(-1).date : g.created;
  const sinceUpdate = lastUpdate ? daysBetween(lastUpdate, today) : null;
  // Pace is measured from the value the goal had when it was created to now.
  const baseDate = g.created || log[0]?.date || today;
  const baseVal = num(g.initial) ?? (log.length ? start : cur);
  const elapsed = daysBetween(baseDate, today);
  const pace = elapsed > 0 ? (cur - baseVal) / elapsed : 0; // per day
  const remaining = target - cur;
  const daysLeft = g.deadline ? daysBetween(today, g.deadline) : null;
  const need = daysLeft != null && daysLeft > 0 ? remaining / daysLeft : null; // per day
  let status, eta = null;
  if (goalPct(g) >= 1) status = 'reached';
  else if (daysLeft != null && daysLeft < 0) status = 'overdue';
  else if (elapsed < 3 || !log.length) status = 'early';
  else if (pace === 0 || Math.sign(pace) !== Math.sign(remaining) || sinceUpdate >= 21) status = 'stalled';
  else {
    const dn = Math.ceil(remaining / pace);
    if (dn > 3650) status = 'stalled';
    else { eta = dkey(addDays(new Date(), dn)); status = !g.deadline ? 'pace' : eta <= g.deadline ? 'ontrack' : 'behind'; }
  }
  return { pace, need, eta, status, daysLeft, remaining, sinceUpdate };
}
const GOAL_STATUS = {
  reached: { icon: '✓', label: 'Target reached', tone: 'good' },
  ontrack: { icon: '✓', label: 'On track', tone: 'good' },
  pace: { icon: '→', label: 'Progressing', tone: 'info' },
  behind: { icon: '!', label: 'Behind', tone: 'warn' },
  stalled: { icon: '■', label: 'Stalled', tone: 'warn' },
  overdue: { icon: '!', label: 'Overdue', tone: 'bad' },
  early: { icon: '…', label: 'Too early', tone: 'info' },
};

// analyze() is used by Today, Progress, Insights and the coach; reuse the result while nothing changed.
const analyzeCache = { results: new Map(), state: null, version: -1, day: '' };
function analyze(N) {
  const c = analyzeCache;
  if (c.state !== state || c.version !== stateVersion || c.day !== dkey()) {
    c.results.clear(); c.state = state; c.version = stateVersion; c.day = dkey();
  }
  if (!c.results.has(N)) c.results.set(N, analyzeFresh(N));
  return c.results.get(N);
}
function analyzeFresh(N) {
  const today = dkey();
  const days = lastNDays(N);
  const moodDays = days.filter(k => state.journal[k]?.mood);
  const mood = k => state.journal[k]?.mood;

  // 1. Habit ↔ mood: average mood on days a habit was done vs skipped
  const moodHabit = state.habits.map(h => {
    const ds = moodDays.filter(k => hDue(h, k));
    const on = ds.filter(k => hDone(h, k)).map(mood), off = ds.filter(k => !hDone(h, k)).map(mood);
    if (on.length < 3 || off.length < 3) return null;
    return { h, on: avg(on), off: avg(off), diff: avg(on) - avg(off), nOn: on.length, nOff: off.length };
  }).filter(Boolean).sort((a, b) => b.diff - a.diff);

  // 2. Weekday patterns
  const weekday = DOW.map((_, i) => {
    const ds = days.filter(k => dowIdx(k) === i);
    const m = ds.map(mood).filter(Boolean);
    const r = ds.map(habitRateOn).filter(v => v != null);
    return { i, mood: m.length >= 2 ? avg(m) : null, nMood: m.length, habit: r.length ? avg(r) : null, nHabit: r.length };
  });

  // 3. Weekly habit completion trend
  const weeks = [];
  for (const k of days) {
    const wk = weekStart(parseKey(k));
    if (!weeks.length || weeks.at(-1).wk !== wk) weeks.push({ wk, rates: [], moods: [] });
    const r = habitRateOn(k); if (r != null) weeks.at(-1).rates.push(r);
    if (mood(k)) weeks.at(-1).moods.push(mood(k));
  }
  weeks.forEach(w => { w.rate = avg(w.rates); w.mood = avg(w.moods); });

  // 4. Habits table
  const last14 = lastNDays(14), prev14 = lastNDays(28).slice(0, 14);
  const habits = state.habits.map(h => ({
    h, rate: habitRateIn(h, days), recent: habitRateIn(h, last14), before: habitRateIn(h, prev14),
    streak: streak(h), best: bestStreak(h),
  }));

  // 5. Goals
  const goals = state.goals.filter(g => !g.done).map(g => ({ g, f: goalForecast(g) }));

  // 6. Life areas: change between first and latest check-in in the period
  const rs = sortedRatings().filter(r => r.date >= days[0]);
  const areas = rs.length >= 2 ? state.areas.map(a => {
    const first = rs.find(r => r.scores[a.id] != null)?.scores[a.id];
    const last = [...rs].reverse().find(r => r.scores[a.id] != null)?.scores[a.id];
    return first != null && last != null ? { a, first, last, diff: last - first } : null;
  }).filter(Boolean) : [];
  const latestRating = sortedRatings().at(-1);

  // ---- Written findings ----
  const F = [];
  const add = (tone, icon, text, weight = 1) => F.push({ tone, icon, text, weight });

  if (moodHabit.length) {
    const best = moodHabit[0], worst = moodHabit.at(-1);
    if (best.diff >= 0.3) add('good', '😊', `On days you do <b class="no-tr">${esc(best.h.name)}</b>, your mood averages <b>${round(best.on)}</b> vs <b>${round(best.off)}</b> when you skip it. That's your strongest mood booster.`, 5);
    if (worst !== best && worst.diff <= -0.3) add('info', '🔍', `Your mood is lower on days you do <b class="no-tr">${esc(worst.h.name)}</b> (${round(worst.on)} vs ${round(worst.off)}). It may be worth asking why.`, 3);
  } else if (state.habits.length && moodDays.length < 10) {
    add('info', '📈', `Rate your mood on a few more days (${moodDays.length} so far in this period) to see which habits lift it.`, 1);
  }

  if (moodDays.length >= 10) {
    const half = Math.floor(days.length / 2);
    const a1 = avg(days.slice(0, half).map(mood).filter(Boolean)), a2 = avg(days.slice(half).map(mood).filter(Boolean));
    if (a1 != null && a2 != null && Math.abs(a2 - a1) >= 0.3)
      add(a2 > a1 ? 'good' : 'warn', a2 > a1 ? '↗' : '↘', `Your mood is trending <b>${a2 > a1 ? 'up' : 'down'}</b>: ${round(a1)} in the first half of this period vs ${round(a2)} recently.`, 4);
    const wm = weekday.filter(w => w.mood != null);
    if (wm.length >= 4) {
      const hi = wm.reduce((a, b) => b.mood > a.mood ? b : a), lo = wm.reduce((a, b) => b.mood < a.mood ? b : a);
      if (hi.mood - lo.mood >= 0.5) add('info', '📅', `<b>${DOW_LONG[hi.i]}</b> are your best days (mood ${round(hi.mood)}); <b>${DOW_LONG[lo.i]}</b> are the toughest (${round(lo.mood)}).`, 3);
    }
  }

  const wh = weekday.filter(w => w.habit != null && w.nHabit >= 2);
  if (wh.length >= 5) {
    const hi = wh.reduce((a, b) => b.habit > a.habit ? b : a), lo = wh.reduce((a, b) => b.habit < a.habit ? b : a);
    if (hi.habit - lo.habit >= 0.2) add('warn', '🗓', `You complete the fewest habits on <b>${DOW_LONG[lo.i]}</b> (${pct(lo.habit)} vs ${pct(hi.habit)} on ${DOW_LONG[hi.i]}). Plan ahead for that day.`, 3);
  }

  const hs = habits.filter(x => x.rate != null);
  if (hs.length) {
    const top = hs.reduce((a, b) => b.rate > a.rate ? b : a);
    if (top.rate >= 0.6) add('good', '🔥', `<b class="no-tr">${esc(top.h.name)}</b> is your most consistent habit at ${pct(top.rate)} of days.`, 2);
    hs.filter(x => x.rate < 0.35 && x !== top).slice(0, 2).forEach(x =>
      add('warn', '⚠', `<b class="no-tr">${esc(x.h.name)}</b> is only done on ${pct(x.rate)} of days. Try making it smaller or tying it to an existing routine.`, 3));
    hs.forEach(x => {
      if (x.recent != null && x.before != null && Math.abs(x.recent - x.before) >= 0.25)
        add(x.recent > x.before ? 'good' : 'warn', x.recent > x.before ? '⬆' : '⬇', `<b class="no-tr">${esc(x.h.name)}</b> ${x.recent > x.before ? 'picked up' : 'slipped'}: ${pct(x.recent)} in the last 2 weeks vs ${pct(x.before)} the 2 weeks before.`, 3);
    });
  }

  goals.forEach(({ g, f }) => {
    const u = g.unit ? ' ' + esc(g.unit) : '';
    if (f.status === 'behind') add('warn', '🎯', `<b class="no-tr">${esc(g.title)}</b> is behind. At your current pace you'd finish around ${fmtDate(f.eta, { month: 'short', day: 'numeric', year: 'numeric' })}, after the ${fmtDate(g.deadline)} deadline.${f.need != null ? ` You need about <b>${fmtNum(f.need * 7)}${u}/week</b>.` : ''}`, 5);
    else if (f.status === 'ontrack') add('good', '🎯', `<b class="no-tr">${esc(g.title)}</b> is on track. You should reach it around ${fmtDate(f.eta)}, before the ${fmtDate(g.deadline)} deadline.`, 2);
    else if (f.status === 'overdue') add('bad', '⏰', `<b class="no-tr">${esc(g.title)}</b> passed its deadline ${-f.daysLeft} days ago at ${Math.round(goalPct(g) * 100)}%. Set a new date or mark it achieved.`, 4);
    else if (f.sinceUpdate != null && f.sinceUpdate >= 14 && f.status !== 'reached') add('warn', '💤', `No progress logged on <b class="no-tr">${esc(g.title)}</b> for ${f.sinceUpdate} days.`, 3);
    else if (f.status === 'reached') add('good', '🏁', `<b class="no-tr">${esc(g.title)}</b> hit its target. Mark it achieved!`, 2);
  });

  if (areas.length) {
    const up = areas.reduce((a, b) => b.diff > a.diff ? b : a), down = areas.reduce((a, b) => b.diff < a.diff ? b : a);
    if (up.diff >= 1) add('good', '🌱', `<b>${esc(up.a.name)}</b> improved the most: ${up.first} → ${up.last}.`, 3);
    if (down.diff <= -1) add('warn', '🍂', `<b>${esc(down.a.name)}</b> dropped from ${down.first} to ${down.last}.`, 4);
  }
  if (latestRating) {
    const scored = state.areas.filter(a => latestRating.scores[a.id] != null);
    if (scored.length) {
      const low = scored.reduce((a, b) => latestRating.scores[b.id] < latestRating.scores[a.id] ? b : a);
      const hasGoal = state.goals.some(g => !g.done && g.areaId === low.id);
      if (latestRating.scores[low.id] <= 5 && !hasGoal) add('info', '🧭', `<b>${esc(low.name)}</b> is your lowest-rated area (${latestRating.scores[low.id]}/10) and has no active goal. One small goal there could make a big difference.`, 4);
    }
    const age = daysBetween(latestRating.date, today);
    if (age >= 30) add('info', '🔄', `Your last life-area check-in was ${age} days ago. <a href="#areas">Check in</a> to see how things changed.`, 2);
  }

  const j30 = lastNDays(30).filter(journalHas).length;
  if (Object.keys(state.journal).length) {
    if (j30 >= 20) add('good', '✍', `You journaled on ${j30} of the last 30 days. Great consistency!`, 1);
    else if (j30 < 10) add('info', '✍', `You journaled on ${j30} of the last 30 days. More entries make these insights more accurate.`, 1);
  }

  if (typeof nutritionFindings === 'function') nutritionFindings(days, add);
  if (typeof photoFindings === 'function') photoFindings(days, add);
  if (typeof activityFindings === 'function') activityFindings(days, add);

  F.sort((a, b) => b.weight - a.weight);
  return { days, moodDays, moodHabit, weekday, weeks, habits, goals, areas, findings: F };
}

/* Insight charts */
function divergingBars(items, { fmt, extent }) {
  const w = 440, rowH = 30, labelW = 140, valW = 44;
  const h = items.length * rowH;
  const ext = extent || Math.max(0.5, ...items.map(i => Math.abs(i.value)));
  const plotW = w - labelW - valW, zero = labelW + plotW / 2;
  const X = v => zero + (v / ext) * (plotW / 2 - 4);
  let g = '';
  items.forEach((it, i) => {
    const y = i * rowH, x = X(it.value), x0 = Math.min(zero, x), bw = Math.max(2, Math.abs(x - zero));
    g += `<g class="hit" tabindex="0"><title>${esc(it.title || '')}</title>
      <rect x="0" y="${y}" width="${w}" height="${rowH}" fill="transparent"/>
      <text class="lbl" x="${labelW - 10}" y="${y + rowH / 2}" text-anchor="end" dominant-baseline="middle">${esc(trunc(it.label, 19))}</text>
      <rect x="${x0.toFixed(1)}" y="${y + 9}" width="${bw.toFixed(1)}" height="${rowH - 18}" rx="4" fill="${it.value >= 0 ? 'var(--pos)' : 'var(--neg)'}"/>
      <text class="axis num" x="${w}" y="${y + rowH / 2}" text-anchor="end" dominant-baseline="middle">${fmt(it.value)}</text></g>`;
  });
  g += `<line class="axis-line" x1="${zero}" x2="${zero}" y1="0" y2="${h}"/>`;
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" style="max-width:${w * 1.25}px" role="img">${g}</svg>`;
}

function columnChart(items, { max, fmt, color = 'var(--accent)' }) {
  const w = 440, h = 170, pt = 18, pb = 22, gap = 12;
  const bw = (w - gap * (items.length - 1)) / items.length;
  const Y = v => pt + (h - pt - pb) * (1 - v / max);
  let g = `<line class="axis-line" x1="0" x2="${w}" y1="${h - pb}" y2="${h - pb}"/>`;
  items.forEach((it, i) => {
    const x = i * (bw + gap);
    g += `<g class="hit" tabindex="0"><title>${esc(it.title)}</title><rect x="${x}" y="0" width="${bw}" height="${h}" fill="transparent"/>`;
    if (it.value != null) {
      const y = Math.min(Y(it.value), h - pb - 4);
      g += `<path d="M${x} ${h - pb} V${y + 4} q0 -4 4 -4 H${x + bw - 4} q4 0 4 4 V${h - pb} Z" fill="${color}"/>`;
      if (it.label) g += `<text class="axis num" x="${x + bw / 2}" y="${y - 5}" text-anchor="middle">${fmt(it.value)}</text>`;
    } else {
      g += `<text class="axis" x="${x + bw / 2}" y="${h - pb - 6}" text-anchor="middle">–</text>`;
    }
    g += `<text class="axis" x="${x + bw / 2}" y="${h - 6}" text-anchor="middle">${esc(it.name)}</text></g>`;
  });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" style="max-width:${w * 1.25}px" role="img">${g}</svg>`;
}

function heatmap(days) {
  const cell = 13, gapPx = 3, top = 16, left = 26;
  const offset = dowIdx(days[0]);
  const cols = Math.ceil((days.length + offset) / 7);
  const w = left + cols * (cell + gapPx), h = top + 7 * (cell + gapPx);
  let g = '';
  [0, 2, 4, 6].forEach(i => { g += `<text class="axis" x="0" y="${top + i * (cell + gapPx) + cell - 2}" font-size="10">${DOW[i]}</text>`; });
  let lastMonth = -1;
  days.forEach((k, idx) => {
    const pos = idx + offset, c = Math.floor(pos / 7), r = pos % 7;
    const x = left + c * (cell + gapPx), y = top + r * (cell + gapPx);
    const d = parseKey(k);
    if (r === 0 || idx === 0) {
      if (d.getMonth() !== lastMonth && c * (cell + gapPx) < w - 30) {
        g += `<text class="axis" x="${x}" y="10" font-size="10">${d.toLocaleDateString(undefined, { month: 'short' })}</text>`;
        lastMonth = d.getMonth();
      }
    }
    const v = habitRateOn(k);
    const level = v == null ? -1 : v === 0 ? 0 : Math.min(4, Math.ceil(v * 4));
    const op = [0, 0.3, 0.5, 0.75, 1][level] ?? 0;
    const fill = level <= 0 ? 'var(--panel-2)' : 'var(--accent)';
    g += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}" fill-opacity="${level <= 0 ? 1 : op}"><title>${fmtDate(k, { weekday: 'short', month: 'short', day: 'numeric' })}: ${v == null ? 'no habits yet' : pct(v) + ' of habits done'}</title></rect>`;
  });
  return `<div style="overflow-x:auto"><svg class="chart heat" viewBox="0 0 ${w} ${h}" style="width:${w}px;max-width:none" role="img" aria-label="Habit completion calendar">${g}</svg></div>
    <div class="legend" style="justify-content:flex-end;margin-top:6px">Less ${[0, 1, 2, 3, 4].map(l => `<i class="sq" style="background:${l ? 'var(--accent)' : 'var(--panel-2)'};opacity:${l ? [0, 0.3, 0.5, 0.75, 1][l] : 1}"></i>`).join('')} More</div>`;
}

const statusChip = s => { const m = GOAL_STATUS[s]; return `<span class="chip tone-${m.tone}">${m.icon} ${m.label}</span>`; };

views.insights = () => {
  const A = analyze(insightsPeriod);
  const hasAny = state.habits.length || state.goals.length || Object.keys(state.journal).length || state.ratings.length;
  const periodTabs = [[30, '30 days'], [90, '90 days'], [365, '1 year']].map(([n, l]) =>
    `<button class="tab ${insightsPeriod === n ? 'active' : ''}" data-action="insights-period" data-id="${n}">${l}</button>`).join('');

  if (!hasAny) return `<div class="page-head"><div><h1>Insights</h1><p>Patterns and forecasts from your data.</p></div></div>
    <div class="card">${emptyState({ emoji: '📊', title: 'Nothing to analyze yet', text: 'Nothing to analyze yet. Add some habits and goals, and log your mood for a week or two. Insights will appear here automatically.' })}</div>`;

  const moodHabitCard = A.moodHabit.length
    ? divergingBars(A.moodHabit.map(x => ({ label: x.h.name, value: x.diff, title: `${x.h.name}: mood ${round(x.on)} on ${x.nOn} days done vs ${round(x.off)} on ${x.nOff} days skipped` })),
        { fmt: v => (v >= 0 ? '+' : '') + round(v), extent: 2 })
      + `<div class="legend" style="margin-top:8px"><span><i class="sq" style="background:var(--pos)"></i>Better mood when done</span><span><i class="sq" style="background:var(--neg)"></i>Lower mood when done</span></div>`
    : `<p class="muted small">Needs at least 3 days with and 3 days without each habit on which you also rated your mood. You have ${A.moodDays.length} mood ratings in this period.</p>`;

  const moodByDay = A.weekday.some(w => w.mood != null)
    ? columnChart(A.weekday.map(w => ({ name: DOW[w.i], value: w.mood, label: true, title: w.mood != null ? `${DOW_LONG[w.i]}: average mood ${round(w.mood)} (${w.nMood} days)` : `${DOW_LONG[w.i]}: not enough data` })), { max: 5, fmt: v => round(v) })
    : '<p class="muted small">Rate your mood on a few more days to see patterns.</p>';
  const habitByDay = A.weekday.some(w => w.habit != null)
    ? columnChart(A.weekday.map(w => ({ name: DOW[w.i], value: w.habit, label: true, title: w.habit != null ? `${DOW_LONG[w.i]}: ${pct(w.habit)} of habits done` : `${DOW_LONG[w.i]}: no data` })), { max: 1, fmt: v => Math.round(v * 100) })
    : '<p class="muted small">Track some habits to see patterns.</p>';

  const wk = A.weeks.filter(w => w.rate != null || w.mood != null);
  const trend = wk.length >= 2
    ? lineChart([{ name: 'Habits done', color: 'var(--accent)', values: wk.map(w => w.rate != null ? Math.round(w.rate * 100) : null) }], wk.map(w => 'wk of ' + fmtDate(w.wk)), { min: 0, max: 100, ticks: 4 })
    : '<p class="muted small">Needs at least two weeks of data.</p>';
  const moodTrend = wk.filter(w => w.mood != null).length >= 2
    ? lineChart([{ name: 'Avg mood', color: 'var(--accent)', values: wk.map(w => w.mood != null ? round(w.mood) : null) }], wk.map(w => 'wk of ' + fmtDate(w.wk)), { min: 1, max: 5, ticks: 4 })
    : '<p class="muted small">Needs at least two weeks of mood ratings.</p>';

  // Headline numbers for the period, each compared with the two weeks before.
  const rateIn = ks => avg(ks.map(habitRateOn).filter(v => v != null));
  const moodIn = ks => avg(ks.map(k => state.journal[k]?.mood).filter(Boolean));
  const l14 = lastNDays(14), p14 = lastNDays(28).slice(0, 14);
  const hr = rateIn(lastNDays(insightsPeriod)), hrNow = rateIn(l14), hrPrev = rateIn(p14);
  const md = moodIn(lastNDays(insightsPeriod)), mdNow = moodIn(l14), mdPrev = moodIn(p14);
  const topStreak = [...A.habits].sort((a, b) => b.streak - a.streak)[0];
  const onTrack = A.goals.filter(x => ['ontrack', 'pace', 'reached'].includes(x.f.status)).length;
  const trendTag = (now, prev, unit = '', k = 1) => now == null || prev == null || Math.abs(now - prev) * k < 1 ? ''
    : `<span class="st-trend ${now > prev ? 'up' : 'down'}">${now > prev ? '▲' : '▼'} ${Math.round(Math.abs(now - prev) * k * 10) / 10}${unit}</span>`;
  const tiles = [
    statTile({ ic: 'listcheck', c: '#a3ff5e', label: 'Habits done', value: hr != null ? Math.round(hr * 100) + '%' : '–', sub: trendTag(hrNow, hrPrev, ' pts', 100) || `last ${insightsPeriod} days` }),
    statTile({ ic: 'smile', c: '#ffb341', label: 'Average mood', value: md != null ? `${MOODS[Math.round(md) - 1].e} ${round(md)}` : '–', sub: trendTag(mdNow, mdPrev) || `${A.moodDays.length} days rated` }),
    statTile({ ic: 'flame', c: '#ff6b3d', label: 'Best streak now', value: topStreak ? `${topStreak.streak}` : '–', sub: topStreak ? esc(topStreak.h.name) : 'no habits yet' }),
    statTile({ ic: 'target', c: '#3dd9ff', label: 'Goals on track', value: A.goals.length ? `${onTrack}<small>/${A.goals.length}</small>` : '–', sub: A.goals.length ? 'at your current pace' : 'no active goals' }),
  ].join('');

  const [hl, ...rest] = A.findings;
  const fRow = f => `<li class="tone-${f.tone}"><span class="f-icon">${f.icon}</span><span>${f.text}</span></li>`;
  const ringSvg = (p, tone) => { const r = 20, c = 2 * Math.PI * r; return `<svg viewBox="0 0 48 48" class="fc-ring tone-${tone}" aria-hidden="true"><circle cx="24" cy="24" r="${r}" class="ring-bg"/><circle cx="24" cy="24" r="${r}" class="ring-fg" stroke-dasharray="${c.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - Math.min(1, p))).toFixed(1)}" transform="rotate(-90 24 24)"/></svg>`; };

  return `
  <div class="page-head">
    <div><h1>Insights</h1><p>Patterns, trends and forecasts calculated from your habits, moods, goals and check-ins.</p></div>
    <div class="tabs" style="margin:0">${periodTabs}</div>
  </div>

  <div class="stat-tiles">${tiles}</div>

  ${hl ? `<div class="hl-finding tone-${hl.tone}"><span class="hl-ic">${hl.icon}</span><div><div class="hl-k">${{ good: 'Biggest win', bad: 'Needs attention', warn: 'Heads up', info: 'Did you know?' }[hl.tone] || 'Top finding'}</div><div class="hl-t">${hl.text}</div></div></div>` : ''}

  <div class="card">
    <div class="card-head"><h2>💡 Key findings</h2><span class="small muted">last ${insightsPeriod} days</span></div>
    ${rest.length ? `<ul class="findings lively">${rest.slice(0, 4).map(fRow).join('')}</ul>
      ${rest.length > 4 ? `<details class="more-findings"><summary>Show ${rest.length - 4} more</summary><ul class="findings lively">${rest.slice(4).map(fRow).join('')}</ul></details>` : ''}`
      : hl ? '<p class="muted small" style="margin:0">That’s the main pattern so far. More will appear as your data grows.</p>'
      : '<p class="muted small">No strong patterns yet. Keep logging habits, mood and goal progress, and findings will appear as your data grows.</p>'}
  </div>

  <div class="card" style="margin-top:16px">
    <div class="card-head"><h2>🎯 Goal forecasts</h2><span class="small muted">at your average pace</span></div>
    ${A.goals.length ? `<div class="forecasts lively">${A.goals.map(({ g, f }) => {
      const u = g.unit ? ' ' + esc(g.unit) : '', p = goalPct(g), tone = GOAL_STATUS[f.status]?.tone || 'info';
      const parts = [
        f.status !== 'early' ? `pace ${fmtNum(f.pace * 7)}${u}/wk` : 'log progress for a few days',
        f.need != null && f.status !== 'reached' ? `needed ${fmtNum(f.need * 7)}${u}/wk` : '',
        f.eta ? `finish ≈ ${fmtDate(f.eta, { month: 'short', day: 'numeric', year: 'numeric' })}` : '',
        g.deadline ? `deadline ${fmtDate(g.deadline)}` : '',
      ].filter(Boolean);
      return `<div class="forecast fc-${tone}">
        <div class="fc-ringwrap">${ringSvg(p, tone)}<span class="num">${Math.round(p * 100)}%</span></div>
        <div class="fc-body"><div class="row" style="flex-wrap:nowrap"><b class="ellipsis">${esc(g.title)}</b><span class="spacer"></span>${statusChip(f.status)}</div>
          <div class="small muted">${parts.join(' · ')}</div></div>
      </div>`;
    }).join('')}</div>` : '<p class="muted small">No active goals.</p>'}
  </div>

  <div class="grid cols-2" style="margin-top:16px;align-items:start">
    ${fold('😊 What lifts your mood', `<p class="small muted" style="margin:0 0 10px">How your average mood (1–5) changes on days you do each habit vs days you skip it.</p>${moodHabitCard}`)}
    ${fold('🗓️ Habit calendar', heatmap(A.days), { sub: 'share of habits done' })}
    ${fold('📅 Mood by weekday', moodByDay, { sub: 'average, 1–5' })}
    ${fold('✅ Habits by weekday', habitByDay, { sub: '% completed' })}
    ${fold('📈 Habit completion by week', trend, { sub: '%' })}
    ${fold('💭 Mood by week', moodTrend, { sub: 'average, 1–5' })}
    ${fold('🏆 Habit scorecard', A.habits.length ? `<div class="table-wrap"><table class="table">
        <thead><tr><th>Habit</th><th class="r">${insightsPeriod}d rate</th><th class="r">Last 2 wks</th><th class="r">Streak</th><th class="r">Best</th></tr></thead>
        <tbody>${A.habits.map(x => {
          const ch = x.recent != null && x.before != null ? x.recent - x.before : null;
          return `<tr><td>${esc(x.h.name)}</td><td class="r num">${pct(x.rate)}</td>
            <td class="r num">${pct(x.recent)}${ch != null && Math.abs(ch) >= 0.05 ? ` <span class="${ch > 0 ? 'up' : 'down'}">${ch > 0 ? '▲' : '▼'}${Math.round(Math.abs(ch) * 100)}</span>` : ''}</td>
            <td class="r num">${x.streak}</td><td class="r num">${x.best}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<p class="muted small">No habits yet.</p>')}
    ${fold('🧭 Life area changes', A.areas.length ? divergingBars(A.areas.map(x => ({ label: x.a.name, value: x.diff, title: `${x.a.name}: ${x.first} → ${x.last}` })), { fmt: v => (v > 0 ? '+' : '') + v, extent: Math.max(3, ...A.areas.map(x => Math.abs(x.diff))) })
        + `<div class="legend" style="margin-top:8px"><span><i class="sq" style="background:var(--pos)"></i>Improved</span><span><i class="sq" style="background:var(--neg)"></i>Declined</span></div>`
        : '<p class="muted small">Needs two or more life-area check-ins within this period.</p>', { sub: 'first vs latest' })}
  </div>`;
};

let reviewWeek = weekStart();
const REVIEW_PROMPTS = [
  { name: 'wins', label: '🏆 Wins — what went well this week?', ph: 'Big or small, write them down.' },
  { name: 'challenges', label: '🧗 Challenges — what was hard or didn’t go to plan?', ph: 'What got in the way?' },
  { name: 'lessons', label: '💡 Lessons — what did you learn?', ph: 'About yourself, your work, other people…' },
  { name: 'focus', label: '🎯 Focus — your top priorities for next week', ph: '1.\n2.\n3.' },
];
function weekSummary(wk) {
  const days = weekDays(wk), first = days[0], last = days[6];
  const today = dkey();
  const elapsed = days.filter(k => k <= today);
  // Habits: count only days that have passed and on which the habit existed
  const habits = state.habits.map(h => {
    const s = hSched(h);
    // count only scheduled days (a Mon/Wed/Fri habit also ticked on Tuesday can't exceed 100%)
    const done = days.filter(k => hDone(h, k) && (s.type === 'weekly' || hDue(h, k))).length;
    const possible = s.type === 'weekly'
      ? (days.some(k => habitExists(h, k)) ? s.times : 0)
      : elapsed.filter(k => hDue(h, k)).length;
    return { h, done: s.type === 'weekly' ? Math.min(done, s.times) : done, possible };
  });
  const doneSum = habits.reduce((s, x) => s + x.done, 0), hPossible = habits.reduce((s, x) => s + x.possible, 0);
  // Goals: progress logged during the week
  const goals = state.goals.map(g => {
    const log = (g.log || []).filter(l => l.date <= last);
    const before = log.filter(l => l.date < first).at(-1);
    const inWeek = log.filter(l => l.date >= first);
    if (!inWeek.length) return null;
    const from = before ? before.value : (num(g.start) ?? 0), to = inWeek.at(-1).value;
    const pctFrom = goalPct({ ...g, current: from }), pctTo = goalPct({ ...g, current: to });
    return { g, from, to, pctFrom, pctTo, updates: inWeek.length };
  }).filter(Boolean);
  const achieved = state.goals.filter(g => g.done && g.doneDate >= first && g.doneDate <= last);
  // Mood & journal
  const moods = days.map(k => state.journal[k]?.mood ?? null);
  const moodVals = moods.filter(v => v != null);
  const moodAvg = moodVals.length ? moodVals.reduce((a, b) => a + b, 0) / moodVals.length : null;
  const entries = days.filter(journalHas).length;
  const checkins = state.ratings.filter(r => r.date >= first && r.date <= last);
  return { days, habits, hDone: doneSum, hPossible, goals, achieved, moods, moodAvg, entries, checkins, elapsed: elapsed.length };
}

views.review = () => {
  const wk = reviewWeek, thisWeek = weekStart();
  const days = weekDays(wk);
  const s = weekSummary(wk);
  const rDraft = getDraft('r:' + wk);
  const r = { ...(state.reviews[wk] || {}), ...(rDraft || {}) };
  const hasRDraft = !!rDraft && REVIEW_PROMPTS.some(p => (rDraft[p.name] || '') !== (state.reviews[wk]?.[p.name] || ''));
  const isCurrent = wk === thisWeek, isFuture = wk > thisWeek;
  const range = `${fmtDate(days[0])} – ${fmtDate(days[6], { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const prevWk = dkey(addDays(parseKey(wk), -7)), nextWk = dkey(addDays(parseKey(wk), 7));
  const prevS = weekSummary(prevWk);
  const pct = (a, b) => b ? Math.round(a / b * 100) : null;
  const hRate = pct(s.hDone, s.hPossible), hRatePrev = pct(prevS.hDone, prevS.hPossible);
  const cmp = (cur, prev, unit = '') => cur == null || prev == null ? '' :
    `<span class="${cur >= prev ? 'up' : 'down'}">${cur >= prev ? '▲' : '▼'} ${Math.abs(round(cur - prev))}${unit}</span> vs last week`;
  const past = Object.keys(state.reviews).filter(reviewHas).sort().reverse();

  return `
  <div class="page-head">
    <div><h1>Weekly review</h1><p>Look back at the week, celebrate progress and set your focus for the next one.</p></div>
    <div class="row">
      <button class="btn sm" data-action="review-week" data-date="${prevWk}">‹ Prev</button>
      <b style="min-width:170px;text-align:center">${range}</b>
      <button class="btn sm" data-action="review-week" data-date="${nextWk}" ${nextWk > thisWeek ? 'disabled' : ''}>Next ›</button>
      ${!isCurrent ? `<button class="btn sm ghost" data-action="review-week" data-date="${thisWeek}">This week</button>` : ''}
    </div>
  </div>

  <div class="grid stats">
    <div class="card stat lively" style="--c:#a3ff5e"><div class="label">🔥 Habit completion</div><div class="value">${hRate != null ? hRate + '%' : '–'}</div><div class="sub">${s.hDone} of ${s.hPossible} check-offs ${cmp(hRate, hRatePrev, '%') ? '· ' + cmp(hRate, hRatePrev, '%') : ''}</div></div>
    <div class="card stat lively" style="--c:#ffb341"><div class="label">😊 Average mood</div><div class="value">${s.moodAvg != null ? MOODS[Math.round(s.moodAvg) - 1].e + ' ' + round(s.moodAvg) : '–'}</div><div class="sub">${cmp(s.moodAvg, prevS.moodAvg) || `${s.moods.filter(v => v != null).length} days rated`}</div></div>
    <div class="card stat lively" style="--c:#3dd9ff"><div class="label">🎯 Goals moved</div><div class="value">${s.goals.length}</div><div class="sub">${s.achieved.length ? `${s.achieved.length} achieved 🎉` : `${s.goals.reduce((a, x) => a + x.updates, 0)} progress updates`}</div></div>
    <div class="card stat lively" style="--c:#b18cff"><div class="label">📔 Journal</div><div class="value">${s.entries}<span class="muted small"> / ${isCurrent ? s.elapsed : 7}</span></div><div class="sub">days with an entry</div></div>
  </div>

  <div class="grid cols-2" style="align-items:start">
    <div class="stack">
      <div class="card">
        <div class="card-head"><h2>Habits this week</h2></div>
        ${s.habits.length ? `
          <div class="week-row"><span></span>${days.map(k => `<span class="day-head">${parseKey(k).toLocaleDateString(undefined, { weekday: 'narrow' })}</span>`).join('')}<span></span></div>
          ${s.habits.map(({ h, done, possible }) => {
            const a = areaOf(h.areaId);
            return `<div class="week-row">
              <span class="ellipsis">${esc(h.name)}</span>
              ${days.map(k => { const on = hDone(h, k); return `<span class="wday ${on ? 'on' : ''} ${k > dkey() ? 'future' : ''} ${!on && !hDue(h, k) ? 'rest' : ''}" style="${on ? `background:${!h.areaId || a.id === 'general' ? 'var(--accent);color:var(--on-accent)' : esc(a.color)}` : ''}">${on ? '✓' : ''}</span>`; }).join('')}
              <span class="small muted" style="text-align:right">${done}/${possible}</span>
            </div>`;
          }).join('')}` : '<p class="muted small">No habits tracked yet.</p>'}
      </div>

      <div class="card">
        <div class="card-head"><h2>Goal progress</h2></div>
        ${s.goals.length || s.achieved.length ? `<div class="stack">
          ${s.goals.map(x => {
            const a = areaOf(x.g.areaId), gain = Math.round((x.pctTo - x.pctFrom) * 100);
            return `<div>
              <div class="row"><span class="goal-title">${esc(x.g.title)}</span><span class="spacer"></span><span class="small ${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '+' : ''}${gain}%</span></div>
              <div class="bar" style="margin-top:6px;position:relative"><i style="width:${x.pctTo * 100}%;background:${esc(a.color)}"></i></div>
              <div class="goal-meta"><span>${round(x.from, 2)} → ${round(x.to, 2)}${x.g.unit ? ' ' + esc(x.g.unit) : ''}</span><span>${Math.round(x.pctTo * 100)}% of target</span></div>
            </div>`;
          }).join('')}
          ${s.achieved.map(g => `<div class="row"><span>🎉</span><b class="no-tr">${esc(g.title)}</b><span class="muted small">achieved ${fmtDate(g.doneDate)}</span></div>`).join('')}
        </div>` : '<p class="muted small">No goal progress logged this week.</p>'}
      </div>

      <div class="card">
        <div class="card-head"><h2>Mood & journal</h2></div>
        <div class="week-row mood-week">
          ${days.map((k, i) => {
            const m = MOODS.find(x => x.v === s.moods[i]);
            return `<a href="#journal" class="mood-day" data-action="open-entry" data-date="${k}" title="${fmtDate(k, { weekday: 'long', month: 'short', day: 'numeric' })}">
              <span class="small muted">${parseKey(k).toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <span style="font-size:1.5rem">${m ? m.e : '·'}</span>
              ${journalHas(k) && (state.journal[k].text || '').trim() ? '<span class="small muted">✎</span>' : '<span class="small">&nbsp;</span>'}
            </a>`;
          }).join('')}
        </div>
        ${s.checkins.length ? `<p class="small muted" style="margin:12px 0 0">Life-area check-in on ${s.checkins.map(c => fmtDate(c.date)).join(', ')} — score ${round(lifeScore(s.checkins.at(-1)))}/10</p>` : ''}
      </div>
    </div>

    <form class="card stack" id="review-form">
      <div class="card-head" style="margin:0"><h2>Reflection</h2>${r.updated ? `<span class="small muted">saved ${new Date(r.updated).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>` : ''}</div>
      ${isFuture ? '<p class="muted">This week hasn’t happened yet.</p>' : `
      <div class="field"><span>How would you rate this week overall?</span>
        <div class="rating">${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<label><input type="radio" name="rating" value="${v}" ${r.rating === v ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div>
      </div>
      ${REVIEW_PROMPTS.map(p => `<label class="field"><span>${esc(p.label)}</span><textarea name="${p.name}" rows="4" placeholder="${esc(p.ph)}">${esc(r[p.name] || '')}</textarea></label>`).join('')}
      ${hasRDraft ? '<p class="small draft-note" style="margin:0">✎ Draft restored. Tap <b>Save review</b> to keep it.</p>' : ''}
      ${(() => { const pf = state.reviews[prevWk]?.focus; return pf ? `<div class="callout small"><b>Last week you planned to focus on:</b><p style="margin:4px 0 0;white-space:pre-wrap">${esc(pf)}</p></div>` : ''; })()}
      <div class="row"><button class="btn primary" type="submit">Save review</button>
        ${reviewHas(wk) ? '<button type="button" class="btn ghost danger" data-action="del-review">Delete</button>' : ''}</div>`}
    </form>
  </div>

  <div style="margin-top:16px">${reviewAiCard(wk)}</div>

  ${past.length ? `<div class="section-title">Past reviews</div>
  <div class="card">${past.slice(0, 26).map(k => {
    const pr = state.reviews[k];
    return `<div class="entry"><div class="row">
      <a href="#review" data-action="review-week" data-date="${k}"><b>Week of ${fmtDate(k, { month: 'short', day: 'numeric', year: 'numeric' })}</b></a>
      <span class="spacer"></span>${pr.rating ? `<span class="chip">${pr.rating}/10</span>` : ''}</div>
      ${pr.wins ? `<p class="small"><span class="muted">Wins:</span> ${esc(pr.wins.length > 200 ? pr.wins.slice(0, 200) + '…' : pr.wins)}</p>` : ''}
    </div>`;
  }).join('')}</div>` : ''}`;
};
views.review.after = () => {
  const form = $('#review-form');
  if (!form || !$('textarea', form)) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = { rating: num(fd.get('rating')) };
    REVIEW_PROMPTS.forEach(p => { data[p.name] = String(fd.get(p.name) || '').trim(); });
    if (!data.rating && !REVIEW_PROMPTS.some(p => data[p.name])) { toast('Rate the week or answer a prompt first'); return; }
    state.reviews[reviewWeek] = { ...(state.reviews[reviewWeek] || {}), ...data, updated: Date.now() }; // keeps coach feedback
    setDraft('r:' + reviewWeek, null);
    commit(); toast('Weekly review saved ✓');
  });
  // Auto-save answers as a draft while typing.
  form.addEventListener('input', e => {
    if (e.target.tagName !== 'TEXTAREA') return;
    const fd = new FormData(form), d = {};
    REVIEW_PROMPTS.forEach(p => { d[p.name] = String(fd.get(p.name) || ''); });
    setDraft('r:' + reviewWeek, d);
  });
};

views.settings = () => {
  const count = `${state.goals.length} goals · ${state.habits.length} habits · ${Object.keys(state.journal).length} journal entries · ${state.ratings.length} check-ins · ${Object.keys(state.reviews).length} weekly reviews`;
  const lb = state.meta?.lastBackup, ago = lb ? daysBetween(lb, dkey()) : null;
  return `
  <div class="page-head"><div><h1>Your data</h1><p>Everything is saved automatically, privately on this device. Nothing is uploaded.</p></div></div>
  <div class="grid cols-2" style="align-items:start">
    <div class="card stack">
      <h2>Backup</h2>
      <p class="muted small" style="margin:0">${count}</p>
      <p class="small" style="margin:0">Last backup: <b>${lb ? (ago === 0 ? 'today' : `${ago} day${ago === 1 ? '' : 's'} ago`) : 'never'}</b>. Back up about once a month and keep the file somewhere safe (e.g. Google Drive). Uninstalling the app or clearing site data would erase your progress.</p>
      <div class="row">
        ${canShareFiles() ? '<button class="btn primary" data-action="export-share">📤 Back up to Drive / email…</button>' : ''}
        <button class="btn ${canShareFiles() ? '' : 'primary'}" data-action="export">⬇ Download backup</button>
        <label class="btn" style="cursor:pointer">⬆ Restore backup<input type="file" id="import-file" accept="application/json,.json" hidden></label>
      </div>
      <p class="small muted" style="margin:0">Progress photos have their own backup on the Physique page.</p>
    </div>
    <div class="card stack">
      <h2>Storage protection</h2>
      <p class="small" style="margin:0" id="persist-status">Checking…</p>
    </div>
    <div class="card stack">
      <h2>Start over</h2>
      <p class="small" style="margin:0">Permanently delete all goals, habits, journal entries and check-ins from this browser.</p>
      <div><button class="btn danger" data-action="reset">Delete all data</button></div>
    </div>
  </div>`;
};
views.settings.after = () => {
  const ps = $('#persist-status');
  if (NATIVE) ps.textContent = L2('Saved inside the app. It stays there until you uninstall the app or clear its data.', 'Uloženo v aplikaci. Zůstane tam, dokud aplikaci neodinstaluješ nebo nesmažeš její data.');
  else if (navigator.storage?.persisted) {
    navigator.storage.persisted().then(p => {
      ps.innerHTML = p ? '✅ <b>Protected.</b> Android won’t delete this app’s data to free up space.'
        : '⚠ Not protected yet. Install the app to your home screen (Chrome usually protects installed apps automatically).';
    }).catch(() => { ps.textContent = 'Unknown in this browser.'; });
  } else ps.textContent = 'Not supported in this browser.';
  $('#import-file').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = ''; // so picking the same file again (e.g. after Cancel) still works
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || !Array.isArray(data.goals)) throw new Error('Not a Formator backup');
      if (!confirm('Replace all current data with this backup?')) return;
      // Photos live on this device and have their own backup, so keep the current ones.
      state = { ...normalize(data), photos: state.photos || [] };
      commit(); toast('Backup imported ✓');
    } catch (err) { toast('Import failed: ' + err.message); }
  });
};

/* ---------- Actions ---------- */
function goalForm(g) {
  const isNew = !g;
  g = g || { title: '', areaId: '', start: 0, current: 0, target: 100, unit: '%', deadline: '', why: '' };
  openForm({
    title: isNew ? 'New goal' : 'Edit goal',
    submit: isNew ? 'Create goal' : 'Save',
    fields: [
      { name: 'title', label: 'Goal', value: g.title, placeholder: 'e.g. Run a half marathon', required: true },
      [{ name: 'areaId', label: 'Life area', type: 'select', options: areaOptions(g.areaId) },
       { name: 'deadline', label: 'Deadline (optional)', type: 'date', value: g.deadline }],
      [{ name: 'start', label: 'Starting value', type: 'number', value: g.start },
       { name: 'target', label: 'Target value', type: 'number', value: g.target }],
      [{ name: 'current', label: 'Current value', type: 'number', value: g.current },
       { name: 'unit', label: 'Unit', value: g.unit, placeholder: 'km, €, books, kg…' }],
      { name: 'why', label: 'Why does this matter? (optional)', type: 'textarea', value: g.why },
    ],
    onSubmit: v => {
      if (!v.title) return 'Give your goal a name';
      const start = num(v.start) ?? 0, target = num(v.target), current = num(v.current) ?? start;
      if (target == null) return 'Enter a target value';
      const data = { title: v.title, areaId: v.areaId, deadline: v.deadline, start, target, current, unit: v.unit, why: v.why };
      if (isNew) state.goals.push({ id: uid(), created: dkey(), initial: current, done: false, log: [], ...data });
      else Object.assign(g, data);
      commit(); toast(isNew ? 'Goal created 🎯' : 'Goal updated');
    },
  });
}


function areaForm(a) {
  const isNew = !a;
  openForm({
    title: isNew ? 'New life area' : 'Edit life area',
    fields: [
      { name: 'name', label: 'Name', value: a?.name, placeholder: 'e.g. Spirituality', required: true },
      { name: 'color', label: 'Color', type: 'color', value: a?.color || PALETTE[state.areas.length % PALETTE.length] },
      ...(isNew ? [] : [{ name: 'remove', label: 'Delete this area?', type: 'select', options: [{ value: '', label: 'Keep' }, { value: 'yes', label: 'Delete (goals & habits move to General)' }] }]),
    ],
    onSubmit: v => {
      if (v.remove === 'yes') {
        state.areas = state.areas.filter(x => x !== a);
        if (goalFilter === a.id) goalFilter = 'all';
        state.goals.forEach(g => { if (g.areaId === a.id) g.areaId = ''; });
        state.habits.forEach(h => { if (h.areaId === a.id) h.areaId = ''; });
        commit(); toast('Area deleted'); return;
      }
      if (!v.name) return 'Give the area a name';
      if (isNew) state.areas.push({ id: uid(), name: v.name, color: v.color });
      else Object.assign(a, { name: v.name, color: v.color });
      commit();
    },
  });
}

const findGoal = id => state.goals.find(g => g.id === id);
const findHabit = id => state.habits.find(h => h.id === id);

const actions = {
  'add-goal': () => goalForm(),
  'edit-goal': d => goalForm(findGoal(d.id)),
  'del-goal': d => { const g = findGoal(d.id); if (g && confirm(`Delete goal “${g.title}”?`)) { state.goals = state.goals.filter(x => x !== g); commit(); } },
  'toggle-goal': d => {
    const g = findGoal(d.id); g.done = !g.done; g.doneDate = g.done ? dkey() : null;
    commit(); if (g.done) { toast('Goal achieved! 🎉'); celebrate(); }
  },
  'goal-filter': d => { goalFilter = d.id; render(); },
  'log-goal': d => {
    const g = findGoal(d.id);
    openForm({
      title: `Update: ${g.title}`,
      submit: 'Log progress',
      fields: [
        { name: 'value', label: `New current value${g.unit ? ` (${g.unit})` : ''} — target ${g.target}`, type: 'number', value: g.current, required: true },
        { name: 'note', label: 'Note (optional)', placeholder: 'What did you do?' },
      ],
      onSubmit: v => {
        const value = num(v.value);
        if (value == null) return 'Enter a number';
        const before = goalPct(g);
        g.current = value;
        (g.log = g.log || []).push({ date: dkey(), value, note: v.note });
        commit();
        const reached = goalPct(g) >= 1 && before < 1;
        toast(reached ? 'Target reached! 🎉 Mark it achieved when ready.' : 'Progress logged ✓');
        if (reached) celebrate();
      },
    });
  },
  // Tapping an emoji only selects it (tap it again to unselect); Save logs it, Cancel goes back.
  'quick-mood': d => {
    const k = d.date || dkey(), saved = state.journal[k]?.mood || 0;
    const cur = moodPick?.date === k ? moodPick.v : saved;
    const v = cur === +d.mood ? 0 : +d.mood;
    navigator.vibrate?.(8);
    moodPick = v === saved ? null : { date: k, v };
    render();
  },
  'mood-cancel': () => { moodPick = null; render(); },
  'mood-save': d => {
    const k = d.date || dkey(), v = moodPick?.date === k ? moodPick.v : null;
    moodPick = null;
    if (v == null) { render(); return; }
    navigator.vibrate?.(15);
    if (v) {
      state.journal[k] = { ...(state.journal[k] || { text: '' }), mood: v, updated: Date.now() };
      justMood = v; commit(); justMood = null;
      toast('Mood logged ' + MOODS.find(m => m.v === v).e);
    } else {
      const j = state.journal[k];
      if (j) { delete j.mood; if (!(j.text || '').trim()) delete state.journal[k]; }
      commit(); toast('Mood removed');
    }
  },
  'open-entry': (d, el, e) => {
    e.preventDefault(); journalDate = d.date;
    if (location.hash !== '#journal') location.hash = '#journal';
    else { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  },
  'del-entry': () => { if (confirm('Delete this journal entry?')) { delete state.journal[journalDate]; setDraft('j:' + journalDate, null); commit(); } },
  'save-rating': () => {
    const scores = {};
    $$('input[type=range][data-area]').forEach(i => { scores[i.dataset.area] = +i.value; });
    const note = $('#rating-note').value.trim();
    const today = dkey();
    state.ratings = state.ratings.filter(r => r.date !== today);
    state.ratings.push({ date: today, scores, note });
    commit(); toast('Check-in saved ✓');
  },
  'insights-period': d => { insightsPeriod = +d.id; render(); },
  'review-week': (d, el, e) => { e.preventDefault(); reviewWeek = d.date; if (location.hash !== '#review') location.hash = '#review'; else render(); },
  'del-review': () => { if (confirm('Delete this weekly review?')) { delete state.reviews[reviewWeek]; commit(); } },
  'add-area': () => areaForm(),
  'edit-area': d => areaForm(state.areas.find(a => a.id === d.id)),
  'export': async () => {
    const { blob, name } = backupFile();
    if (await downloadBlob(blob, name) === false) return;
    if (NATIVE) { state.meta.lastBackup = dkey(); commit(); } else markBackedUp(); // the app's own message says where it went
  },
  'export-share': async () => {
    const { blob, name } = backupFile();
    try {
      if (NATIVE) await nativeShare(blob, name);
      else await navigator.share({ files: [new File([blob], name, { type: 'application/json' })], title: 'Formator backup' });
      markBackedUp();
    } catch (e) { if (e.name !== 'AbortError' && !/cancel/i.test(e.message) && await downloadBlob(blob, name) !== false) markBackedUp(); }
  },
  'reset': () => {
    if (confirm('Delete ALL your data? This cannot be undone. Consider exporting a backup first.')) {
      if (typeof clearAllPhotos === 'function') clearAllPhotos().catch(() => {});
      state = normalize({}); commit(); toast('All data deleted');
    }
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || $('#modal').contains(el)) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el.dataset, el, e);
});

/* ---------- Router ---------- */
function route() { const r = location.hash.slice(1); return views[r] ? r : 'today'; }
let lastRendered = null, enterTimer = 0;
let justMood = null; // the mood just picked gets a little "pop"
let moodPick = null; // a mood tapped on Today but not saved yet: { date, v } (v = 0 means "remove")
function moodPickerHtml(k, saved) {
  const pending = moodPick?.date === k, sel = pending ? moodPick.v : (saved || 0);
  return `<div class="moods mood-row ${pending ? 'picking' : ''}">${MOODS.map(m => `<button class="mood ${sel === m.v ? 'on' : ''}${!pending && saved === m.v && justMood === m.v ? ' pop' : ''}" title="${m.l}" aria-label="${m.l}" data-action="quick-mood" data-mood="${m.v}" data-date="${k}">${m.e}</button>`).join('')}</div>
    ${pending ? `<div class="mood-confirm"><span class="small">${sel ? `${MOODS[sel - 1].e} <b>${MOODS[sel - 1].l}</b>` : 'Remove this day’s mood?'}</span><span class="spacer"></span>
      <button class="btn sm ghost" data-action="mood-cancel">Cancel</button>
      <button class="btn sm primary" data-action="mood-save" data-date="${k}">${sel ? 'Save' : 'Remove'}</button></div>`
      : saved ? '<p class="small muted mood-hint">Saved ✓ · tap another emoji to change it</p>' : '<p class="small muted mood-hint">Tap an emoji, then Save</p>'}`;
}
function render() {
  const r = route();
  const y = window.scrollY;
  const main = $('#main');
  main.innerHTML = views[r]();
  // Entering a page (not re-rendering after a tap): cards glide in and rings sweep up.
  if (r !== lastRendered) {
    lastRendered = r;
    const cls = typeof pageAnim !== 'undefined' && pageAnim ? 'page-' + pageAnim : 'page-enter'; // swiped: slide in from that side
    if (cls !== 'page-enter') pageAnim = '';
    main.classList.remove('page-enter', 'page-next', 'page-prev'); void main.offsetWidth; main.classList.add(cls);
    clearTimeout(enterTimer); enterTimer = setTimeout(() => main.classList.remove(cls), cls === 'page-enter' ? 1400 : 400);
  }
  if (typeof dayAnim !== 'undefined' && dayAnim) { // swiped to another day: slide the page in from that side
    main.classList.remove('day-next', 'day-prev'); void main.offsetWidth; main.classList.add('day-' + dayAnim);
    setTimeout(() => main.classList.remove('day-next', 'day-prev'), 400);
    dayAnim = '';
  }
  if (typeof decoratePage === 'function') decoratePage(r, main);
  views[r].after?.();
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.route === r));
  $('.nav-you')?.classList.toggle('active', ['you', 'more', 'progress', 'week', 'plan'].includes(r) || !!$(`#nav-more [data-route="${r}"]`));
  window.scrollTo(0, y);
}

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
// Another tab saved: reload, but not while a form is open here (its edit would be lost).
window.addEventListener('storage', e => { if (e.key === STORE && !$('#modal').open) { state = load(); render(); } });
// Render after all scripts (including coach.js) have registered their views.
document.addEventListener('DOMContentLoaded', render);

// Offline support / installable app (only works when served over http(s), not from a file).
if (!NATIVE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW registration failed', e)));
}
