'use strict';
/* Sleep, steps and cardio.
   state.activity = { sleep: { 'YYYY-MM-DD' (the morning you woke up): { bed:'23:10', wake:'06:50', q:1-5 } },
                      steps: { date: n }, cardio: { date: [{ id, type, min, km, kcal }] },
                      goals: { sleepH: 8, steps: 8000 } } */

const CARDIO = [
  ['run', 'Running', '🏃', 9.8], ['walk', 'Walking', '🚶', 3.5], ['bike', 'Cycling', '🚴', 7.5], ['swim', 'Swimming', '🏊', 7],
  ['hike', 'Hiking', '🥾', 6], ['gym', 'Cardio machine', '⚙', 5.5], ['sport', 'Sport / game', '⚽', 7], ['other', 'Other', '💪', 5],
].map(([id, name, icon, met]) => ({ id, name, icon, met }));
const SLEEP_Q = ['😫', '😕', '😐', '🙂', '😴'];

function act() {
  if (!state.activity) state.activity = {};
  const a = state.activity;
  a.sleep ||= {}; a.steps ||= {}; a.cardio ||= {}; a.goals ||= {};
  return a;
}
const sleepGoal = () => act().goals.sleepH || 8;
const stepsGoal = () => act().goals.steps || 8000;
function sleepHours(k) {
  const s = act().sleep[k];
  if (!s?.bed || !s?.wake) return null;
  return hoursBetween(s.bed, s.wake);
}
function hoursBetween(bed, wake) {
  const m = t => { const [h, mm] = t.split(':').map(Number); return h * 60 + mm; };
  let d = m(wake) - m(bed);
  if (d <= 0) d += 1440;
  return d / 60;
}
// Round to whole minutes first, so 7.999 h shows "8h 00m", not "7h 60m".
const fmtHM = h => { if (h == null) return '–'; const m = Math.round(h * 60); return `${Math.floor(m / 60)}h ${pad(m % 60)}m`; };
const cardioOn = k => act().cardio[k] || [];
const cardioMin = k => cardioOn(k).reduce((s, c) => s + (c.min || 0), 0);
const stepsOn = k => act().steps[k] || 0;

/* ---------- Forms ---------- */
function sleepForm(date) {
  const s = act().sleep[date] || {};
  const prevNight = Object.keys(act().sleep).sort().filter(d => d < date).map(d => act().sleep[d]).at(-1);
  openForm({
    title: '😴 Log sleep',
    onDelete: act().sleep[date] ? () => { delete act().sleep[date]; commit(); toast('Removed'); } : null,
    fields: [
      { name: 'date', label: 'Morning you woke up', type: 'date', value: date },
      [{ name: 'bed', label: 'Went to bed', type: 'time', value: s.bed || prevNight?.bed || '23:00' },
       { name: 'wake', label: 'Woke up', type: 'time', value: s.wake || prevNight?.wake || '07:00' }],
      { name: 'q', label: 'How well did you sleep?', type: 'select', options: SLEEP_Q.map((e, i) => ({ value: String(i + 1), label: `${e} ${['Terrible', 'Poor', 'Okay', 'Good', 'Great'][i]}`, selected: (s.q || 3) === i + 1 })) },
    ],
    onSubmit: v => {
      if (!v.date) return 'Pick a day';
      const bed = normTime(v.bed), wake = normTime(v.wake);
      if (!bed || !wake) return 'Enter both times as HH:MM (24-hour), e.g. 23:30';
      v.bed = bed; v.wake = wake;
      const h = hoursBetween(v.bed, v.wake); // validate before changing anything
      if (h > 16) return 'That’s more than 16 hours. Check the times';
      if (v.date !== date) delete act().sleep[date];
      act().sleep[v.date] = { bed: v.bed, wake: v.wake, q: +v.q };
      commit(); toast(`😴 ${fmtHM(h)} saved`);
    },
  });
}
function stepsForm(date) {
  openForm({
    title: '👟 Steps',
    onDelete: act().steps[date] ? () => { delete act().steps[date]; commit(); } : null,
    fields: [
      { name: 'date', label: 'Day', type: 'date', value: date },
      { name: 'steps', label: 'Steps', type: 'number', value: act().steps[date] || '', hint: NATIVE ? 'Or connect Samsung Health in Settings to fill this in automatically.' : 'Copy the number from your phone’s health app (Samsung Health / Google Fit).' },
    ],
    onSubmit: v => {
      const n = Math.round(num(v.steps) || 0);
      if (!v.date) return 'Pick a day';
      if (n < 0 || n > 150000) return 'Enter a number of steps';
      if (v.date !== date) delete act().steps[date]; // moved to another day
      if (n) act().steps[v.date] = n; else delete act().steps[v.date];
      commit(); toast(`👟 ${n.toLocaleString()} steps`);
    },
  });
}
// Add (or with a negative km, remove) distance on a goal, keeping its log in date order.
function adjustGoalKm(goalId, km, date, note) {
  const g = state.goals.find(x => x.id === goalId);
  if (!g || !km) return null;
  g.current = r1((num(g.current) ?? 0) + km);
  (g.log ||= []).push({ date, value: g.current, note });
  g.log.sort((a, b) => a.date.localeCompare(b.date));
  return g;
}
function cardioForm(date, c) {
  const kmGoals = state.goals.filter(g => !g.done && /\bkm\b|kilomet/i.test(g.unit || ''));
  const undoGoal = () => { if (c?.goalId && c.km) adjustGoalKm(c.goalId, -c.km, dkey(), `${tr('Removed')}: ${c.km} km`); };
  openForm({
    title: c ? 'Edit cardio' : '🏃 Add cardio',
    onDelete: c ? () => { undoGoal(); act().cardio[date] = cardioOn(date).filter(x => x.id !== c.id); commit(); } : null,
    fields: [
      { name: 'type', label: 'Activity', type: 'select', options: CARDIO.map(t => ({ value: t.id, label: `${t.icon} ${t.name}`, selected: (c?.type || 'run') === t.id })) },
      [{ name: 'min', label: 'Minutes', type: 'number', value: c?.min || 30 },
       { name: 'km', label: 'Distance (km, optional)', type: 'number', value: c?.km || '' }],
      { name: 'date', label: 'Day', type: 'date', value: date },
      ...(!c && kmGoals.length ? [{ name: 'goal', label: 'Add the distance to a goal', type: 'select', options: [{ value: '', label: '— No —' }, ...kmGoals.map(g => ({ value: g.id, label: g.title, selected: kmGoals.length === 1 }))] }] : []),
    ],
    onSubmit: v => {
      const min = Math.round(num(v.min) || 0), km = num(v.km);
      if (!v.date) return 'Pick a day';
      if (min <= 0 || min > 1440) return 'Enter the minutes';
      const t = CARDIO.find(x => x.id === v.type) || CARDIO[0];
      const kcal = Math.round(t.met * (latestWeight() || 75) * min / 60);
      const entry = { id: c?.id || uid(), type: t.id, min, km: km > 0 ? r1(km) : null, kcal };
      let msg = `${t.icon} ${min} min${entry.km ? ` · ${entry.km} km` : ''} · ~${kcal} kcal`;
      // Keep a linked goal in sync: new run adds its km; an edit adds only the difference.
      const goalId = c ? c.goalId : v.goal;
      if (goalId) {
        const diff = r1((entry.km || 0) - (c?.km || 0));
        const g = diff ? adjustGoalKm(goalId, diff, v.date, `${t.name} ${entry.km || 0} km`) : state.goals.find(x => x.id === goalId);
        if (g) { entry.goalId = goalId; if (!c && entry.km) msg += ` · added to “${g.title}”`; }
      }
      if (c) act().cardio[date] = cardioOn(date).filter(x => x.id !== c.id);
      (act().cardio[v.date] ||= []).push(entry);
      commit(); toast(msg);
    },
  });
}
function activityGoalsForm() {
  openForm({
    title: 'Sleep & step goals',
    fields: [
      { name: 'sleepH', label: 'Sleep goal (hours per night)', type: 'number', value: sleepGoal() },
      { name: 'steps', label: 'Step goal (per day)', type: 'number', value: stepsGoal() },
    ],
    onSubmit: v => {
      const sh = num(v.sleepH), st = Math.round(num(v.steps) || 0);
      if (!(sh >= 4 && sh <= 12)) return 'Sleep goal should be 4–12 hours';
      if (!(st >= 1000 && st <= 50000)) return 'Step goal should be 1 000–50 000';
      act().goals = { sleepH: sh, steps: st }; commit();
    },
  });
}

/* ---------- Page ---------- */
let activityDate = dkey();
views.activity = () => {
  const k = activityDate, today = dkey();
  const s = act().sleep[k], h = sleepHours(k), steps = stepsOn(k), cs = cardioOn(k);
  const days14 = lastNDays(14);
  const sleepVals = days14.map(sleepHours), stepVals = days14.map(d => stepsOn(d) || null);
  const last7 = lastNDays(7);
  const avgSleep = avg(last7.map(sleepHours).filter(v => v != null));
  const avgSteps = avg(last7.map(stepsOn).filter(Boolean));
  const weekMin = last7.reduce((t, d) => t + cardioMin(d), 0), weekKm = last7.reduce((t, d) => t + cardioOn(d).reduce((x, c) => x + (c.km || 0), 0), 0);
  const label = d => parseKey(d).toLocaleDateString(undefined, { weekday: 'narrow' });

  return `
  <div class="page-head">
    <div><h1>Sleep & activity</h1><p>Sleep, steps and cardio, and how they affect the rest of your life.</p></div>
    <div class="row">${dayNavLabel(k)}</div>
  </div>
  ${weekStrip('activity')}

  <div class="grid cols-2" style="align-items:start">
    <div class="card stack">
      <div class="card-head" style="margin:0"><h2>😴 Sleep</h2><button class="btn sm ${s ? '' : 'primary'}" data-action="act-sleep">${s ? 'Edit' : 'Log sleep'}</button></div>
      ${s ? `<div class="big-stat"><b>${fmtHM(h)}</b> <span class="muted small">${s.bed} → ${s.wake} · ${SLEEP_Q[(s.q || 3) - 1]}</span></div>
        <div class="bar"><i style="width:${Math.min(100, h / sleepGoal() * 100)}%;${h < sleepGoal() - 1 ? 'background:var(--warn)' : ''}"></i></div>`
        : '<p class="muted small" style="margin:0">No sleep logged for this night.</p>'}
      ${sleepVals.some(v => v != null) ? columnChart(days14.map((d, i) => ({ name: label(d), value: sleepVals[i] != null ? r1(sleepVals[i]) : null, label: true, title: `${fmtDate(d)}: ${fmtHM(sleepVals[i])}` })), { max: Math.max(10, ...sleepVals.filter(Boolean)), fmt: v => r1(v) }) : ''}
      <p class="small muted" style="margin:0">7-day average: <b>${fmtHM(avgSleep)}</b> · goal ${sleepGoal()} h</p>
    </div>

    <div class="card stack">
      <div class="card-head" style="margin:0"><h2>👟 Steps</h2><button class="btn sm ${steps ? '' : 'primary'}" data-action="act-steps">${steps ? 'Edit' : 'Log steps'}</button></div>
      <div class="big-stat"><b>${steps ? steps.toLocaleString() : '–'}</b> <span class="muted small">/ ${stepsGoal().toLocaleString()}</span></div>
      <div class="bar"><i style="width:${Math.min(100, steps / stepsGoal() * 100)}%"></i></div>
      ${NATIVE && !hcState().on ? `<button type="button" class="chip-btn no-tr" data-action="health-open" style="align-self:flex-start">❤ ${L2('Fill in automatically from Samsung Health', 'Doplňovat automaticky ze Samsung Health')}</button>`
        : NATIVE && hcState().last ? `<p class="small muted no-tr hc-line" style="margin:0">❤ Samsung Health · ${L2('synced', 'načteno')} ${hcTime(new Date(hcState().last))} <button type="button" class="chip-btn" data-action="health-sync">↻ ${L2('Sync', 'Načíst')}</button> <button type="button" class="chip-btn" data-action="health-open">${L2('Details', 'Podrobnosti')}</button></p>` : ''}
      ${stepVals.some(Boolean) ? columnChart(days14.map((d, i) => ({ name: label(d), value: stepVals[i], label: false, title: `${fmtDate(d)}: ${(stepVals[i] || 0).toLocaleString()} steps` })), { max: Math.max(stepsGoal() * 1.25, ...stepVals.filter(Boolean)), fmt: v => Math.round(v / 1000) + 'k' }) : ''}
      <p class="small muted" style="margin:0">7-day average: <b>${avgSteps ? Math.round(avgSteps).toLocaleString() : '–'}</b></p>
    </div>

    <div class="card stack">
      <div class="card-head" style="margin:0"><h2>🏃 Cardio</h2><button class="btn sm primary" data-action="act-cardio">${icon('plus')} Add</button></div>
      ${cs.length ? cs.map(c => { const t = CARDIO.find(x => x.id === c.type) || CARDIO.at(-1); return `<button class="entry-row" data-action="act-cardio-edit" data-id="${c.id}">
          <span class="er-main"><span>${t.icon} ${t.name}</span><span class="small muted">${c.min} min${c.km ? ` · ${c.km} km · ${fmtPace(c)}` : ''}</span></span><span class="num er-kcal">~${c.kcal} kcal</span></button>`; }).join('')
        : '<p class="muted small" style="margin:0">No cardio logged for this day.</p>'}
      <p class="small muted" style="margin:0">Last 7 days: <b>${weekMin} min</b>${weekKm ? ` · ${r1(weekKm)} km` : ''} · recommended ≥ 150 min/week</p>
      <div class="bar"><i style="width:${Math.min(100, weekMin / 150 * 100)}%"></i></div>
    </div>

    <div class="card stack">
      <h2>Goals</h2>
      <p class="small" style="margin:0">Sleep <b>${sleepGoal()} h</b> per night · <b>${stepsGoal().toLocaleString()}</b> steps per day</p>
      <div><button class="btn sm" data-action="act-goals">Change goals</button></div>
      <p class="small muted" style="margin:0">Burned calories are estimates and aren’t added to your food budget.</p>
    </div>
  </div>`;
};
function fmtPace(c) { if (!c.km || !c.min) return ''; const s = Math.round(c.min * 60 / c.km); return `${Math.floor(s / 60)}:${pad(s % 60)} /km`; }

/* ---------- Today strip ---------- */
function activityStrip(k) {
  const h = sleepHours(k), st = stepsOn(k), cm = cardioMin(k);
  return `<a class="card act-strip" href="#activity" data-action="act-open" data-date="${k}">
    <span>😴 <b>${h != null ? fmtHM(h) : '–'}</b><small>sleep</small></span>
    <span>👟 <b class="act-steps${st >= stepsGoal() ? ' done' : ''}"><span class="num">${fmtKcal(st || 0)}</span><i class="num">/${fmtKcal(stepsGoal())}</i></b><small>steps</small></span>
    <span>🏃 <b>${cm ? cm + ' min' : '–'}</b><small>cardio</small></span>
  </a>`;
}

/* ---------- Insights & coach hooks ---------- */
function activityFindings(days, add) {
  const sl = days.filter(d => sleepHours(d) != null);
  if (sl.length >= 5) {
    const a = avg(sl.map(sleepHours));
    if (a < sleepGoal() - 0.5) add('warn', '😴', `You sleep <b>${fmtHM(a)}</b> on average, below your ${sleepGoal()} h goal.`, 4);
    const good = sl.filter(d => sleepHours(d) >= 7).map(d => state.journal[d]?.mood).filter(Boolean);
    const bad = sl.filter(d => sleepHours(d) < 7).map(d => state.journal[d]?.mood).filter(Boolean);
    if (good.length >= 3 && bad.length >= 3 && avg(good) - avg(bad) >= 0.3)
      add('good', '😴', `After 7+ hours of sleep your mood averages ${round(avg(good))} vs ${round(avg(bad))} after shorter nights.`, 4);
  }
  const sd = days.filter(d => stepsOn(d));
  if (sd.length >= 5) {
    const a = avg(sd.map(stepsOn));
    if (a < stepsGoal() * 0.8) add('info', '👟', `You average ${Math.round(a).toLocaleString()} steps on logged days (goal ${stepsGoal().toLocaleString()}).`, 2);
    const hi = sd.filter(d => stepsOn(d) >= stepsGoal()).map(d => state.journal[d]?.mood).filter(Boolean);
    const lo = sd.filter(d => stepsOn(d) < stepsGoal()).map(d => state.journal[d]?.mood).filter(Boolean);
    if (hi.length >= 3 && lo.length >= 3 && avg(hi) - avg(lo) >= 0.3) add('good', '👟', `On days you reach your step goal your mood averages ${round(avg(hi))} vs ${round(avg(lo))}.`, 3);
  }
  const wMin = lastNDays(7).reduce((t, d) => t + cardioMin(d), 0);
  if (Object.keys(act().cardio).length && wMin < 150) add('info', '🏃', `${wMin} minutes of cardio in the last 7 days. 150 minutes a week is the common health recommendation.`, 2);
}
function activitySnapshot() {
  const L = ['', '## Sleep & activity'], d14 = lastNDays(14);
  L.push(`Goals: sleep ${sleepGoal()} h/night, ${stepsGoal()} steps/day.`);
  const sl = d14.filter(d => act().sleep[d]);
  L.push(sl.length ? 'Sleep (morning date: hours, quality 1-5): ' + sl.map(d => `${d.slice(5)}: ${r1(sleepHours(d))}h q${act().sleep[d].q}`).join('; ') : 'No sleep logged in the last 14 days.');
  const st = d14.filter(stepsOn);
  L.push(st.length ? 'Steps: ' + st.map(d => `${d.slice(5)}: ${stepsOn(d)}`).join('; ') : 'No steps logged in the last 14 days.');
  const cd = d14.filter(d => cardioOn(d).length);
  L.push(cd.length ? 'Cardio: ' + cd.map(d => `${d.slice(5)}: ` + cardioOn(d).map(c => `${c.type} ${c.min}min${c.km ? ' ' + c.km + 'km' : ''}`).join(', ')).join('; ') : 'No cardio logged in the last 14 days.');
  return L;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'act-day': d => { activityDate = d.date > dkey() ? dkey() : d.date; render(); },
  'act-open': (d, el, e) => { e.preventDefault(); activityDate = d.date; location.hash = '#activity'; },
  'act-sleep': () => sleepForm(activityDate),
  'act-steps': () => stepsForm(activityDate),
  'act-cardio': () => cardioForm(activityDate),
  'act-cardio-edit': d => cardioForm(activityDate, cardioOn(activityDate).find(c => c.id === d.id)),
  'act-goals': () => activityGoalsForm(),
  'today-sleep': () => sleepForm(todayDate),
  'today-steps': () => stepsForm(todayDate),
  'today-cardio': () => cardioForm(todayDate),
});
