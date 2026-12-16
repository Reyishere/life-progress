'use strict';
/* Habits: flexible schedules (daily / chosen weekdays / X per week), counted habits,
   schedule-aware streaks and rates, the Habits page, and reminders via Google Calendar.

   Habit shape: { id, name, areaId, created, checks: { 'YYYY-MM-DD': true | count },
                  schedule?: { type: 'daily' } | { type: 'days', days: [0..6] (Mon=0) } | { type: 'weekly', times: n },
                  target?: n (per day, default 1), unit?: '', reminder?: 'HH:MM' } */

const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hSched = h => h.schedule || { type: 'daily' };
const hTarget = h => Math.max(1, Math.round(+h.target || 1));
const hCount = (h, k) => { const v = h.checks[k]; return v === true ? hTarget(h) : (+v || 0); };
const hDone = (h, k) => hCount(h, k) >= hTarget(h);
const habitExists = (h, k) => (h.created || '0000') <= k;
function hDue(h, k) {
  if (!habitExists(h, k)) return false;
  const s = hSched(h);
  return s.type === 'days' ? (s.days || []).includes(dowIdx(k)) : true; // weekly habits can be done any day
}
const weekCount = (h, k) => weekDays(weekStart(parseKey(k))).filter(d => hDone(h, d)).length;
function scheduleText(h) {
  const s = hSched(h);
  const per = hTarget(h) > 1 ? ` · ${hTarget(h)}${h.unit ? ' ' + esc(h.unit) : '×'} a day` : '';
  if (s.type === 'days') return (s.days.length === 5 && !s.days.includes(5) && !s.days.includes(6) ? 'Weekdays' : s.days.map(i => WEEKDAYS_SHORT[i]).join(', ')) + per;
  if (s.type === 'weekly') return `${s.times}× per week` + per;
  return 'Every day' + per;
}

/* ---------- Streaks & rates ---------- */
function streak(h) {
  const s = hSched(h);
  if (s.type === 'weekly') { // consecutive weeks that hit the target
    const met = wk => weekDays(wk).filter(d => hDone(h, d)).length >= s.times;
    let wk = weekStart(), n = 0;
    if (!met(wk)) wk = dkey(addDays(parseKey(wk), -7));
    const first = weekStart(parseKey(h.created || '2000-01-01'));
    while (wk >= first && met(wk)) { n++; wk = dkey(addDays(parseKey(wk), -7)); }
    return n;
  }
  let d = new Date(), n = 0;
  if (!hDone(h, dkey(d))) d = addDays(d, -1); // today isn't over yet
  for (let guard = 0; guard < 3660; guard++) {
    const k = dkey(d);
    if (k < (h.created || '0000')) break;
    if (hDue(h, k)) { if (hDone(h, k)) n++; else break; } // rest days don't break the streak
    d = addDays(d, -1);
  }
  return n;
}
function bestStreak(h) {
  const s = hSched(h), today = dkey();
  const start = h.created || Object.keys(h.checks).sort()[0] || today;
  let best = 0, cur = 0;
  if (s.type === 'weekly') {
    for (let wk = weekStart(parseKey(start)); wk <= weekStart(); wk = dkey(addDays(parseKey(wk), 7))) {
      if (weekDays(wk).filter(d => hDone(h, d)).length >= s.times) best = Math.max(best, ++cur);
      else if (wk < weekStart()) cur = 0;
    }
    return best;
  }
  for (let d = parseKey(start); dkey(d) <= today; d = addDays(d, 1)) {
    const k = dkey(d);
    if (!hDue(h, k)) continue;
    if (hDone(h, k)) best = Math.max(best, ++cur);
    else if (k < today) cur = 0;
  }
  return best;
}
const streakText = h => { const n = streak(h); return hSched(h).type === 'weekly' ? `${n} wk` : `${n} d`; };

// Share of scheduled occasions completed within a list of days.
function habitRateIn(h, days) {
  const ds = days.filter(k => habitExists(h, k) && k <= dkey());
  if (!ds.length) return null;
  const s = hSched(h);
  if (s.type === 'weekly') {
    let got = 0, need = 0;
    for (const wk of new Set(ds.map(k => weekStart(parseKey(k))))) {
      const inWeek = ds.filter(k => weekStart(parseKey(k)) === wk);
      const goal = s.times * inWeek.length / 7;
      need += goal;
      got += Math.min(inWeek.filter(k => hDone(h, k)).length, goal);
    }
    return need ? got / need : null;
  }
  const due = ds.filter(k => hDue(h, k));
  return due.length ? due.filter(k => hDone(h, k)).length / due.length : null;
}
const rate30 = h => habitRateIn(h, lastNDays(30)) ?? 0;
// Share of the habits scheduled on day k that were done (weekly habits only count when done).
function habitRateOn(k) {
  const hs = state.habits.filter(h => hDue(h, k) && (hSched(h).type !== 'weekly' || hDone(h, k)));
  return hs.length ? hs.filter(h => hDone(h, k)).length / hs.length : null;
}

// All habits that count for day k are done (weekly ones count only on days they're done).
function allHabitsDone(k) {
  const counted = state.habits.filter(h => hDue(h, k) && (hSched(h).type !== 'weekly' || hDone(h, k)));
  return counted.length > 0 && counted.every(h => hDone(h, k));
}
let justDoneHabit = null; // the row that was just completed gets a little "pop"

/* ---------- Today row ---------- */
function habitTodayRow(h, k) {
  const t = hTarget(h), c = hCount(h, k), done = c >= t, s = streak(h), sc = hSched(h);
  const pop = done && justDoneHabit === h.id ? ' pop' : '';
  const sub = [
    t > 1 ? `${c}/${t}${h.unit ? ' ' + esc(h.unit) : ''}` : '',
    sc.type === 'weekly' ? `${weekCount(h, k)}/${sc.times} this week` : '',
  ].filter(Boolean).join(' · ');
  const streakHtml = s ? `<span class="hc-streak">${icon('flame')}${s}${sc.type === 'weekly' ? '<small>wk</small>' : ''}</span>` : '';
  if (t > 1) {
    const p = Math.min(1, c / t), r = 13, circ = 2 * Math.PI * r;
    return `<div class="habit-check counted ${done ? 'on' : ''}${pop}">
      <button class="hc-main" data-action="toggle-habit" data-id="${h.id}" data-date="${k}" data-inc="1" aria-label="Add one">
        <span class="hc-box hc-ring">${done ? icon('check') : `<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="${r}" class="ring-bg" style="stroke-width:3"/><circle cx="15" cy="15" r="${r}" class="ring-fg" style="stroke:var(--c-habit);stroke-width:3" stroke-dasharray="${(circ * p).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 15 15)"/></svg><b>${c}</b>`}</span>
        <span class="hc-name"><span class="no-tr">${esc(h.name)}</span>${sub ? `<small>${sub}</small>` : ''}</span>
      </button>
      ${c > 0 ? `<button class="icon-btn hc-minus" data-action="toggle-habit" data-id="${h.id}" data-date="${k}" data-dec="1" aria-label="Remove one">−</button>` : ''}
      ${streakHtml}
    </div>`;
  }
  return `<button class="habit-check ${done ? 'on' : ''}${pop}" data-action="toggle-habit" data-id="${h.id}" data-date="${k}" aria-pressed="${done}">
    <span class="hc-box">${done ? icon('check') : ''}</span>
    <span class="hc-name"><span class="no-tr">${esc(h.name)}</span>${sub ? `<small>${sub}</small>` : ''}</span>
    ${streakHtml}
  </button>`;
}

/* ---------- Habits page ---------- */
views.habits = () => {
  const today = dkey(), days = lastNDays(14);
  const head = `<div class="days">${days.map(k => `<span class="day-head">${parseKey(k).toLocaleDateString(undefined, { weekday: 'narrow' })}<br>${parseKey(k).getDate()}</span>`).join('')}</div>`;
  return `
  <div class="page-head">
    <div><h1>Habits</h1><p>Small actions compound. Tap a square to check off a day; tap a name to edit.</p></div>
    <button class="btn primary" data-action="add-habit">${icon('plus')} New habit</button>
  </div>
  ${state.habits.length ? `<div class="card">
    <div class="habit-row" style="padding-top:0"><span class="muted small">Habit</span>${head}<span class="muted small streak">Streak</span></div>
    ${state.habits.map(h => {
      const a = areaOf(h.areaId), t = hTarget(h);
      return `<div class="habit-row">
        <button class="habit-name" data-action="edit-habit" data-id="${h.id}">
          <b>${h.icon ? `<span class="hn-ic">${esc(h.icon)}</span>` : ''}${esc(h.name)}</b>
          <span class="small muted">${scheduleText(h)} · ${Math.round(rate30(h) * 100)}% · best ${bestStreak(h)}${h.reminder ? ` · ⏰ ${esc(h.reminder)}` : ''}</span>
        </button>
        <div class="days">${days.map(k => {
          const c = hCount(h, k), done = c >= t, due = hDue(h, k) || done;
          const cls = done ? 'on' : c > 0 ? 'part' : !due ? 'rest' : '';
          return `<button class="day ${cls} ${k === today ? 'today' : ''}" style="${done ? `background:${!h.areaId || a.id === 'general' ? 'var(--accent)' : esc(a.color)}` : ''}" title="${fmtDate(k, { weekday: 'short', month: 'short', day: 'numeric' })}${t > 1 ? `: ${c}/${t}` : ''}${!due ? ' (rest day)' : ''}" data-action="toggle-habit" data-id="${h.id}" data-date="${k}">${done ? '✓' : c > 0 ? c : !due ? '·' : ''}</button>`;
        }).join('')}</div>
        <div class="streak">🔥 <b>${streak(h)}</b> ${hSched(h).type === 'weekly' ? 'wk' : streak(h) === 1 ? 'day' : 'days'}</div>
      </div>`;
    }).join('')}
  </div>` : `<div class="card">${emptyState({ emoji: '🌱', title: 'No habits yet', text: 'No habits yet. Ideas: “Drink water” (8 glasses), “Read 20 pages”, “Gym” (3× per week), “No phone after 22:00”.', action: 'add-habit', label: 'Add your first habit' })}</div>`}

  ${remindersCard()}`;
};

/* ---------- Habit form ---------- */
function habitForm(h) {
  const isNew = !h, s = h ? hSched(h) : { type: 'daily' };
  openForm({
    title: isNew ? 'New habit' : 'Edit habit',
    submit: isNew ? 'Create habit' : 'Save',
    onDelete: isNew ? null : () => {
      if (!confirm(`Delete habit “${h.name}” and its history?`)) return false;
      state.habits = state.habits.filter(x => x !== h); commit(); toast('Habit deleted');
    },
    fields: [
      [{ name: 'icon', label: 'Icon', value: h?.icon || '', placeholder: '💧' },
       { name: 'name', label: 'Habit', value: h?.name, placeholder: 'e.g. Meditate 10 minutes', required: true }],
      { name: 'areaId', label: 'Life area', type: 'select', options: areaOptions(h?.areaId ?? '') },
      { name: 'schedule', label: 'How often', type: 'select', options: [
        { value: 'daily', label: 'Every day', selected: s.type === 'daily' },
        { value: 'days', label: 'Some days', selected: s.type === 'days' },
        { value: 'weekly', label: 'Times a week', selected: s.type === 'weekly' },
      ] },
      { name: 'days', label: 'Days', type: 'days', value: s.days || [0, 1, 2, 3, 4], hidden: s.type !== 'days' },
      { name: 'times', label: 'Times per week', type: 'number', value: s.times || 3, hidden: s.type !== 'weekly' },
      [{ name: 'target', label: 'Amount per day', type: 'number', value: hTarget(h || {}), hint: '1 = simple check-off' },
       { name: 'unit', label: 'Unit (optional)', value: h?.unit || '', placeholder: 'glasses, pages…' }],
      { name: 'reminder', label: 'Reminder time (optional)', type: 'time', value: h?.reminder || '', hint: 'Adds a repeating reminder to your Google Calendar' },
    ],
    onSubmit: v => {
      if (!v.name) return 'Give your habit a name';
      const sched = v.schedule === 'days' ? { type: 'days', days: [].concat(v.days || []).map(Number).sort() }
        : v.schedule === 'weekly' ? { type: 'weekly', times: Math.round(num(v.times) || 0) } : { type: 'daily' };
      if (sched.type === 'days' && !sched.days.length) return 'Pick at least one day';
      if (sched.type === 'weekly' && !(sched.times >= 1 && sched.times <= 7)) return 'Times per week must be 1–7';
      const target = Math.round(num(v.target) || 1);
      if (target < 1 || target > 100) return 'Amount per day must be 1–100';
      const reminder = normTime(v.reminder);
      if (reminder === null) return 'Enter the reminder time as HH:MM (24-hour), e.g. 21:00';
      const data = { icon: Array.from(v.icon || '').slice(0, 2).join(''), name: v.name, areaId: v.areaId, schedule: sched, target, unit: v.unit, reminder: reminder || '' };
      const reminderChanged = data.reminder && data.reminder !== (h?.reminder || '');
      let hab = h;
      if (isNew) { hab = { id: uid(), created: dkey(), checks: {}, ...data }; state.habits.push(hab); }
      else Object.assign(h, data);
      commit(); toast(isNew ? 'Habit added ✓' : 'Habit updated');
      if (reminderChanged) setTimeout(() => habitReminderSheet(hab), 250);
    },
  });
  const form = $('#modal form');
  const sync = () => {
    const t = form.querySelector('[name=schedule]').value;
    $('#f_days', form).hidden = t !== 'days';
    form.querySelector('[data-field=times]').hidden = t !== 'weekly';
  };
  form.querySelector('[name=schedule]').addEventListener('change', sync);
}

/* ---------- Reminders (Google Calendar) ---------- */
// A web app can't reliably wake your phone at a set time without a push server,
// so reminders are created as repeating Google Calendar events, which notify reliably.
function gcalLink({ title, details, time, days }) {
  const [hh, mm] = time.split(':').map(Number);
  const start = new Date(); start.setHours(hh, mm, 0, 0);
  if (start < new Date()) start.setDate(start.getDate() + 1);
  if (days?.length) while (!days.includes((start.getDay() + 6) % 7)) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + 10 * 60000);
  const f = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const BY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  const recur = days?.length && days.length < 7 ? `RRULE:FREQ=WEEKLY;BYDAY=${days.map(i => BY[i]).join(',')}` : 'RRULE:FREQ=DAILY';
  const appUrl = NATIVE ? PAGES_URL : location.origin + location.pathname;
  const p = new URLSearchParams({
    action: 'TEMPLATE', text: title, dates: `${f(start)}/${f(end)}`, recur,
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    details: `${details}\n\nOpen Formator: ${appUrl}#today`,
  });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function reminderSheet({ title, time, days, details }) {
  const d = $('#modal');
  d.innerHTML = `<div class="form">
    <h2>⏰ ${esc(title)}</h2>
    <p class="small" style="margin:0">${time}${days?.length && days.length < 7 ? ' on ' + days.map(i => WEEKDAYS_SHORT[i]).join(', ') : ' every day'}. This opens Google Calendar with a repeating event ready. Tap <b>Save</b> there.</p>
    <p class="small muted" style="margin:0">Tip: in Google Calendar set the notification to “At time of event”. Delete the event there anytime to stop the reminder.</p>
    <div class="form-actions">
      <button type="button" class="btn ghost" data-close>Not now</button>
      <a class="btn primary" href="${esc(gcalLink({ title, time, days, details }))}" target="_blank" rel="noopener" data-close>📅 Add to Google Calendar</a>
    </div>
  </div>`;
  d.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => setTimeout(() => d.close(), 50)));
  d.showModal();
}
function habitReminderSheet(h) {
  const s = hSched(h);
  reminderSheet({ title: h.name, time: h.reminder, days: s.type === 'days' ? s.days : null, details: `Habit reminder: ${h.name}${hTarget(h) > 1 ? ` (${hTarget(h)} ${h.unit || ''})` : ''}` });
}
const REMINDER_PRESETS = [
  { title: 'Evening check-in', time: '21:00', details: 'Tick off your habits, log food and mood in Formator.' },
  { title: 'Morning weigh-in', time: '07:00', details: 'Weigh yourself before breakfast and log it.' },
  { title: 'Weekly review', time: '19:00', days: [6], details: 'Take 10 minutes for your weekly review.' },
  { title: 'Log your sleep', time: '08:00', details: 'Log last night’s sleep and how you feel.' },
];
function remindersCard() {
  const withRem = state.habits.filter(h => h.reminder);
  return `<div class="card stack" style="margin-top:16px">
    <div class="card-head" style="margin:0"><h2>⏰ Reminders</h2><button class="btn sm" data-action="rem-custom">${icon('plus')} Custom</button></div>
    <p class="small muted" style="margin:0">Reminders are added to your <b>Google Calendar</b> as repeating events, so your phone notifies you reliably even when the app is closed.</p>
    <div class="rem-list">
      ${REMINDER_PRESETS.map((r, i) => `<button class="rem-item" data-action="rem-preset" data-id="${i}"><span><b>${r.title}</b><br><span class="small muted">${r.time}${r.days ? ' · Sundays' : ' · daily'}</span></span>${icon('plus')}</button>`).join('')}
      ${withRem.map(h => `<button class="rem-item" data-action="rem-habit" data-id="${h.id}"><span><b>${esc(h.name)}</b><br><span class="small muted">${esc(h.reminder)} · ${scheduleText(h)}</span></span>${icon('calendar')}</button>`).join('')}
    </div>
  </div>`;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'add-habit': () => habitForm(),
  'edit-habit': d => habitForm(findHabit(d.id)),
  'toggle-habit': d => {
    const h = findHabit(d.id), k = d.date, t = hTarget(h), c = hCount(h, k), wasDone = c >= t;
    const allBefore = allHabitsDone(k);
    let n;
    if (d.inc) n = Math.min(c + 1, t * 3);
    else if (d.dec) n = Math.max(0, c - 1);
    else n = wasDone ? 0 : t;
    if (n <= 0) delete h.checks[k]; else h.checks[k] = t === 1 ? true : n;
    if (n > 0 && h.created && k < h.created) h.created = k; // ticking an earlier day: the habit existed then
    if (!wasDone && n >= t) { navigator.vibrate?.(25); justDoneHabit = h.id; }
    commit();
    justDoneHabit = null;
    if (!allBefore && allHabitsDone(k)) celebrate(); // every habit for the day done 🎉
  },
  'rem-preset': d => reminderSheet(REMINDER_PRESETS[+d.id]),
  'rem-habit': d => habitReminderSheet(findHabit(d.id)),
  'rem-custom': () => {
    openForm({
      title: 'Custom reminder',
      submit: 'Next',
      fields: [
        { name: 'title', label: 'What to remind you', placeholder: 'e.g. Stretch for 5 minutes', required: true },
        { name: 'time', label: 'Time', type: 'time', value: '20:00' },
        { name: 'days', label: 'Days (none = every day)', type: 'days', value: [] },
      ],
      onSubmit: v => {
        if (!v.title) return 'Write what to remind you';
        const time = normTime(v.time);
        if (!time) return 'Enter the time as HH:MM (24-hour), e.g. 20:00';
        v.time = time;
        const days = [].concat(v.days || []).map(Number);
        setTimeout(() => reminderSheet({ title: v.title, time: v.time, days, details: v.title }), 200);
      },
    });
  },
});
