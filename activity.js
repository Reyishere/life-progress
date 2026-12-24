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
      commit(); toast(`👟 ${fmtKcal(n)} steps`);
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
function fmtPace(c) { if (!c.km || !c.min) return ''; const s = Math.round(c.min * 60 / c.km); return `${Math.floor(s / 60)}:${pad(s % 60)} /km`; }

/* ---------- Today strip ---------- */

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
    if (a < stepsGoal() * 0.8) add('info', '👟', `You average ${fmtKcal(a)} steps on logged days (goal ${fmtKcal(stepsGoal())}).`, 2);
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
  'act-sleep': () => sleepForm(activityDate),
  'act-steps': () => stepsForm(activityDate),
  'act-cardio': () => cardioForm(activityDate),
  'act-cardio-edit': d => cardioForm(activityDate, cardioOn(activityDate).find(c => c.id === d.id)),
  'act-goals': () => activityGoalsForm(),
  'today-sleep': () => sleepForm(todayDate),
});
