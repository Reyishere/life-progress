'use strict';
/* Weekly activities: the week page (swipe through day cards with training and tasks, "any day" tasks, the week's goals),
   planning a week in 3 steps (goals, tasks, training), the Today card and the Sunday 18:00 "plan next week" prompt.
   Calories follow the week: each day's target moves with that day's training (more on training days, less on rest days)
   while the week's total still matches the goal. Texts in both languages (L2). */

const WKD = [['Mon', 'Po', 'Monday', 'Pondělí'], ['Tue', 'Út', 'Tuesday', 'Úterý'], ['Wed', 'St', 'Wednesday', 'Středa'], ['Thu', 'Čt', 'Thursday', 'Čtvrtek'],
  ['Fri', 'Pá', 'Friday', 'Pátek'], ['Sat', 'So', 'Saturday', 'Sobota'], ['Sun', 'Ne', 'Sunday', 'Neděle']];
const wdShort = i => L2(WKD[i][0], WKD[i][1]), wdLong = i => L2(WKD[i][2], WKD[i][3]);
const weekKeyOf = k => weekStart(parseKey(k));
const nextWeekKey = (wk = weekStart()) => dkey(addDays(parseKey(wk), 7));
const weekRange = wk => { const a = parseKey(wk), b = addDays(a, 6); return `${a.getDate()}.${a.getMonth() + 1}. – ${b.getDate()}.${b.getMonth() + 1}.`; };
// One week's own plan: goals, tasks (day 0–6 or null = any day), training changed just for this week, skipped sessions.
function weekData(wk, create = false) {
  state.weeks ||= {};
  if (!state.weeks[wk] && create) state.weeks[wk] = { goals: [], tasks: [], training: null, skip: [], planned: false };
  return state.weeks[wk] || { goals: [], tasks: [], training: null, skip: [], planned: false };
}
const usualWeek = () => (Array.isArray(nut().profile?.week?.days) ? nut().profile.week.days : null);
const weekTraining = wk => state.weeks?.[wk]?.training || usualWeek() || [[], [], [], [], [], [], []];

/* ---------- Calories that follow the week's training ---------- */
const sessionTag = (k, i) => `${planDayIdx(k)}:${i}`;
const isSkipped = (k, i) => (state.weeks?.[weekKeyOf(k)]?.skip || []).includes(sessionTag(k, i));
// Calories burned by training on day k: planned sessions (unless skipped) plus any extra cardio that wasn't in the plan.
function dayBurn(k) {
  const planned = planSessions(k).reduce((s, x, i) => s + (isSkipped(k, i) ? 0 : planKcal(x)), 0);
  const extra = cardioOn(k).filter(c => !c.plan).reduce((s, c) => s + (c.kcal || 0), 0);
  return planned + extra;
}
// The day's targets. Without a week plan it's the fixed daily target. With one, the week's average moves with how much
// training this week has compared with the usual week, and each day gets more or less depending on its own training
// (softened to 60 %, so rest days don't drop too low). Protein and fat stay; carbs take the difference.
function dayTargets(k) {
  const t = nut().targets;
  if (!t) return t;
  const usual = usualWeek(), days = weekDays(weekKeyOf(k)), i = planDayIdx(k);
  const planned = d => planSessions(d).reduce((s, x, j) => s + (isSkipped(d, j) ? 0 : planKcal(x)), 0);
  const extra = d => cardioOn(d).filter(c => !c.plan).reduce((s, c) => s + (c.kcal || 0), 0);
  let raw;
  if (usual) {
    // The target was worked out from the usual week: more or less training this week moves the week's average.
    const U = usual.flat().filter(s => WK_ACTS[s.a]).reduce((s, x) => s + planKcal(x), 0);
    const burns = days.map(dayBurn), W = burns.reduce((a, b) => a + b, 0);
    raw = t.kcal + (W - U) / 7 + 0.6 * (burns[i] - W / 7);
  } else {
    // No usual week: the target stays the week's average; planned training shifts calories towards training days,
    // and extra logged cardio adds to its own day.
    const P = days.map(planned), Wp = P.reduce((a, b) => a + b, 0);
    if (!Wp && !extra(k)) return t;
    raw = t.kcal + 0.6 * (P[i] - Wp / 7) + 0.6 * extra(k);
  }
  const kcal = Math.max(1200, Math.round(raw / 10) * 10);
  return { ...t, kcal, carbs: Math.max(40, Math.round(t.carbs + (kcal - t.kcal) / 4)), base: t.kcal, burn: dayBurn(k) };
}

/* ---------- Goals that track themselves ---------- */
function goalIdeas() {
  const rate = nut().profile ? goalRate(nut().profile) : 0, n = (usualWeek() || []).flat().length;
  return [
    rate < 0 ? { text: L2(`Lose ${String(-rate).replace('.', LANG === 'cs' ? ',' : '.')} kg`, `Zhubnout ${String(-rate).replace('.', ',')} kg`), kind: 'weight', target: rate } : null,
    { text: L2('Sleep 7 h+ every night', 'Spát 7 h+ každou noc'), kind: 'sleep', target: 7 },
    n ? { text: L2(`Train ${n}×`, `Trénovat ${n}×`), kind: 'train', target: n } : null,
    nut().targets ? { text: L2('Hit protein every day', 'Splnit bílkoviny každý den'), kind: 'protein', target: 7 } : null,
    { text: L2('No sugar', 'Bez cukru'), kind: '' },
    { text: L2('Read 3 times', 'Číst 3×'), kind: '' },
  ].filter(Boolean);
}
// How far an automatic goal is: { done, txt, p } (p = 0..1 for a bar).
function goalProgress(g, wk) {
  const days = weekDays(wk).filter(d => d <= dkey());
  if (g.kind === 'sleep') { const c = days.filter(d => (sleepHours(d) || 0) >= 7).length; return { done: c >= g.target, txt: `${c}/${g.target}`, p: c / g.target }; }
  if (g.kind === 'train') { const c = days.reduce((s, d) => s + cardioOn(d).length, 0); return { done: c >= g.target, txt: `${c}/${g.target}`, p: c / g.target }; }
  if (g.kind === 'protein') { const t = nut().targets, c = days.filter(d => t && dayTotals(d).protein >= t.protein).length; return { done: c >= g.target, txt: `${c}/${g.target}`, p: c / g.target }; }
  if (g.kind === 'weight') {
    const w = nut().weight, ks = Object.keys(w).sort(), before = ks.filter(d => d < wk).at(-1), inW = ks.filter(d => d >= wk && d <= weekDays(wk)[6]).at(-1);
    if (!before || !inW) return { done: false, txt: L2('weigh in', 'zvaž se'), p: 0 };
    const d = r1(w[inW] - w[before]);
    return { done: d <= g.target, txt: `${d > 0 ? '+' : ''}${String(d).replace('.', LANG === 'cs' ? ',' : '.')} kg`, p: Math.max(0, Math.min(1, d / g.target)) };
  }
  return { done: !!g.done, txt: '', p: g.done ? 1 : 0 };
}

/* ---------- Week page ---------- */
let weekView = null; // Monday of the week shown; null = this week
let weekScrollTo = null;
function weekCounts(wk) {
  const W = weekData(wk);
  let all = W.tasks.length, done = W.tasks.filter(t => t.done).length;
  weekDays(wk).forEach(d => planSessions(d).forEach((s, i) => { if (!isSkipped(d, i)) { all++; if (planDone(d, i)) done++; } }));
  return { all, done };
}
function taskRow(t, wk) {
  const due = t.day != null ? null : t.by != null ? `${L2('by', 'do')} ${wdShort(t.by)}` : null;
  return `<div class="wt-row ${t.done ? 'done' : ''}">
    <button class="wt-chk" data-action="wk-task-tick" data-id="${t.id}" data-wk="${wk}" aria-label="${L2('Done', 'Hotovo')}">${t.done ? icon('check') : ''}</button>
    <button class="wt-txt" data-action="wk-task-edit" data-id="${t.id}" data-wk="${wk}"><span>${esc(t.text)}</span>${t.time ? `<small class="num">${esc(t.time)}</small>` : ''}${due ? `<small class="wt-due">${due}</small>` : ''}</button>
  </div>`;
}
function dayCard(wk, i) {
  const d = weekDays(wk)[i], W = weekData(wk), today = dkey();
  const ss = planSessions(d), tasks = W.tasks.filter(t => t.day === i).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const tot = ss.filter((_, j) => !isSkipped(d, j)).length + tasks.length;
  const dn = ss.filter((_, j) => planDone(d, j)).length + tasks.filter(t => t.done).length;
  const tg = dayTargets(d);
  return `<div class="wd-card ${d === today ? 'is-today' : ''}" data-i="${i}">
    <div class="row" style="flex-wrap:nowrap"><b class="wd-name">${wdLong(i)}</b><span class="small muted num">${parseKey(d).getDate()}.${parseKey(d).getMonth() + 1}.</span><span class="spacer"></span>${tot ? `<span class="small muted num">${dn}/${tot}</span>` : ''}</div>
    ${tg ? `<div class="wd-kcal num">🔥 ${fmtKcal(tg.kcal)} kcal${tg.burn ? ` <small>· ${L2('training day', 'tréninkový den')}</small>` : ` <small>· ${L2('rest day', 'volno')}</small>`}</div>` : ''}
    ${ss.map((s, j) => {
      const sk = isSkipped(d, j), done = planDone(d, j);
      return `<div class="wd-tr ${sk ? 'skip' : ''} ${done ? 'done' : ''}">
        <span>${WK_ACTS[s.a][0]} ${esc(s.a === 'other' && s.name ? s.name : L2(WK_ACTS[s.a][6], WK_ACTS[s.a][7]))} · ${s.min} min</span><span class="spacer"></span>
        ${sk ? `<button class="chip-btn" data-action="wk-skip" data-date="${d}" data-i="${j}">${L2('Undo', 'Vrátit')}</button>`
          : `${!done ? `<button class="wd-skip" data-action="wk-skip" data-date="${d}" data-i="${j}">${L2('Skip', 'Vynechat')}</button>` : ''}<button class="wt-chk tr" data-action="plan-done" data-date="${d}" data-i="${j}" aria-label="${L2('Done', 'Hotovo')}">${done ? icon('check') : ''}</button>`}
      </div>`;
    }).join('')}
    ${tasks.map(t => taskRow(t, wk)).join('')}
    ${!ss.length && !tasks.length ? `<p class="small muted" style="margin:6px 0">${L2('Nothing planned', 'Nic naplánováno')}</p>` : ''}
    <button class="wd-add" data-action="wk-task-add" data-wk="${wk}" data-day="${i}">${icon('plus')} ${L2('Add to ' + WKD[i][2], 'Přidat na ' + WKD[i][3].toLowerCase())}</button>
  </div>`;
}
views.week = () => {
  const wk = weekView || weekStart(), W = weekData(wk), cur = weekStart(), today = dkey();
  const c = weekCounts(wk), any = W.tasks.filter(t => t.day == null);
  const label = wk === cur ? L2('This week', 'Tento týden') : wk === nextWeekKey(cur) ? L2('Next week', 'Příští týden') : wk < cur ? L2('Past week', 'Minulý týden') : L2('Later', 'Později');
  const strip = weekDays(wk).map((d, i) => {
    const tr = planSessions(d).filter((_, j) => !isSkipped(d, j)).length, tk = W.tasks.filter(t => t.day === i).length;
    return `<button class="wds-d ${d === today ? 'on' : ''}" data-action="wk-goto" data-i="${i}"><span>${wdShort(i)}</span><span class="wds-dots">${'<i class="o"></i>'.repeat(Math.min(tr, 3))}${'<i></i>'.repeat(Math.min(tk, 3))}</span></button>`;
  }).join('');
  return `<div class="no-tr">
  <div class="page-head"><div><h1>${label}</h1></div>
    <div class="row" style="flex-wrap:nowrap;gap:4px"><button class="icon-btn" data-action="wk-week" data-dir="-1" aria-label="${L2('Previous week', 'Předchozí týden')}">${icon('left')}</button>
    <span class="small muted num">${weekRange(wk)}</span>
    <button class="icon-btn" data-action="wk-week" data-dir="1" aria-label="${L2('Next week', 'Další týden')}">${icon('right')}</button></div></div>
  ${c.all ? `<div class="wk-prog"><span class="mc-bar"><i style="width:${(c.done / c.all * 100).toFixed(0)}%"></i></span><span class="small muted num">${c.done} ${L2('of', 'z')} ${c.all} ${L2('done', 'hotovo')}</span></div>` : ''}
  <div class="wds">${strip}</div>
  <div class="wd-track" id="wd-track">${weekDays(wk).map((_, i) => dayCard(wk, i)).join('')}</div>

  <div class="card wk-any">
    <div class="card-head"><h2>${L2('Any day', 'Kdykoli v týdnu')}</h2><button class="chip-btn" data-action="wk-task-add" data-wk="${wk}" data-day="">${icon('plus')} ${L2('Add', 'Přidat')}</button></div>
    ${any.length ? any.map(t => taskRow(t, wk)).join('') : `<p class="small muted" style="margin:0">${L2('Things to do this week without a set day.', 'Věci na tento týden bez pevného dne.')}</p>`}
  </div>

  <div class="card wk-goals">
    <div class="card-head"><h2>${L2('Goals', 'Cíle')}</h2><button class="chip-btn" data-action="wk-plan" data-wk="${wk}" data-step="0">${icon('edit')} ${L2('Edit', 'Upravit')}</button></div>
    ${W.goals.length ? W.goals.map((g, i) => {
      const p = goalProgress(g, wk);
      return `<div class="wg-row ${p.done ? 'done' : ''}">
        ${g.kind ? `<span class="wg-n">${p.done ? icon('check') : i + 1}</span>` : `<button class="wg-n" data-action="wk-goal-tick" data-wk="${wk}" data-i="${i}" aria-label="${L2('Done', 'Hotovo')}">${p.done ? icon('check') : i + 1}</button>`}
        <span class="wg-t">${esc(g.text)}</span>
        ${g.kind ? `<span class="wg-p">${p.txt ? `<small class="num">${p.txt}</small>` : ''}<span class="mc-bar"><i style="width:${(p.p * 100).toFixed(0)}%"></i></span></span>` : ''}
      </div>`;
    }).join('') : `<p class="small muted" style="margin:0 0 8px">${L2('Up to 3 goals for the week.', 'Až 3 cíle na týden.')}</p><button class="btn sm" data-action="wk-plan" data-wk="${wk}" data-step="0">${icon('plus')} ${L2('Add goals', 'Přidat cíle')}</button>`}
  </div>

  ${!W.planned && wk >= cur ? `<button class="btn wk-next" data-action="wk-plan" data-wk="${wk}" data-step="0">📋 ${L2('Plan this week', 'Naplánovat tento týden')}</button>` : ''}
  ${wk <= cur ? `<button class="btn wk-next" data-action="wk-plan" data-wk="${nextWeekKey(cur)}" data-step="0">📋 ${weekData(nextWeekKey(cur)).planned ? L2('Change next week', 'Upravit příští týden') : L2('Plan next week', 'Naplánovat příští týden')}</button>` : ''}
  </div>`;
};
views.week.after = () => {
  const tr = $('#wd-track');
  if (!tr) return;
  const wk = weekView || weekStart();
  const i = weekScrollTo ?? (wk === weekStart() ? planDayIdx(dkey()) : 0);
  weekScrollTo = null;
  const card = tr.children[i];
  if (card) tr.scrollLeft = card.offsetLeft - tr.offsetLeft - 4;
};
// Keep the day card you were looking at when the page redraws after a tap.
const wdCurrent = () => { const tr = $('#wd-track'); if (!tr) return null; return Math.round(tr.scrollLeft / Math.max(1, tr.children[0]?.offsetWidth + 10 || 1)); };

/* ---------- Adding / changing a task ---------- */
function taskForm(wk, day, t) {
  const W = weekData(wk, true);
  const dayOpts = [{ value: '', label: L2('Any day', 'Kdykoli v týdnu') }, ...WKD.map((_, i) => ({ value: String(i), label: wdLong(i) }))];
  openForm({
    title: t ? L2('Edit task', 'Upravit úkol') : L2('New task', 'Nový úkol'),
    fields: [
      { name: 'text', label: L2('What', 'Co'), value: t?.text || '', placeholder: L2('e.g. Pay rent', 'např. Zaplatit nájem') },
      [{ name: 'day', label: L2('Day', 'Den'), type: 'select', options: dayOpts, value: t ? (t.day == null ? '' : String(t.day)) : (day == null ? '' : String(day)) },
       { name: 'time', label: L2('Time (optional)', 'Čas (nepovinné)'), type: 'time', value: t?.time || '' }],
      { name: 'by', label: L2('If any day: finish by (optional)', 'Když kdykoli: hotovo do (nepovinné)'), type: 'select', options: [{ value: '', label: '—' }, ...WKD.map((_, i) => ({ value: String(i), label: wdLong(i) }))], value: t?.by != null ? String(t.by) : '' },
    ],
    submit: L2('Save', 'Uložit'),
    onSubmit: v => {
      const text = (v.text || '').trim();
      if (!text) return L2('Write what you need to do', 'Napiš, co máš udělat');
      const d = v.day === '' ? null : +v.day;
      const x = t || { id: uid(), done: false };
      Object.assign(x, { text, day: d, time: d == null ? '' : (v.time || ''), by: d == null && v.by !== '' ? +v.by : null });
      if (!t) W.tasks.push(x);
      weekScrollTo = d ?? wdCurrent();
      commit(); toast(t ? L2('Saved', 'Uloženo') : L2('Task added ✓', 'Úkol přidán ✓'));
    },
    onDelete: t ? () => { W.tasks = W.tasks.filter(y => y.id !== t.id); weekScrollTo = wdCurrent(); commit(); } : null,
  });
  setTimeout(() => $('#f_text')?.focus(), 50);
}

/* ---------- Planning a week: goals → tasks → training → ready ---------- */
let plan = { wk: null, step: 0, addDay: null, day: null };
views.plan = () => {
  const wk = plan.wk || nextWeekKey(), W = weekData(wk, true), step = plan.step;
  const prevWk = dkey(addDays(parseKey(wk), -7)), P = state.weeks?.[prevWk];
  const head = `<div class="pl-top"><button class="icon-btn" data-action="${step ? 'pl-step' : 'pl-close'}" data-step="${step - 1}" aria-label="${L2('Back', 'Zpět')}">${icon('left')}</button>
    <span class="small muted">${L2('Plan', 'Plán')} ${weekRange(wk)}</span><span class="spacer"></span>
    <button class="icon-btn" data-action="pl-close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    ${step < 3 ? `<div class="pl-prog">${[0, 1, 2].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  let body = '';
  if (step === 0) {
    const ideas = goalIdeas().filter(g => !W.goals.some(x => x.text === g.text));
    const pg = P?.goals?.length ? P.goals.map(g => goalProgress(g, prevWk)) : null;
    body = `<h1 class="pl-q">${L2('What do you want to achieve next week?', 'Čeho chceš příští týden dosáhnout?')}</h1>
      <p class="small muted">${L2('Up to 3 goals. Keep them small.', 'Až 3 cíle. Ať jsou malé.')}</p>
      <div class="card pl-list">${W.goals.map((g, i) => `<div class="pl-item"><span class="wg-n">${i + 1}</span><span>${esc(g.text)}</span><span class="spacer"></span>${g.kind ? `<small class="pl-auto">${L2('auto', 'auto')}</small>` : ''}<button class="icon-btn" data-action="pl-goal-del" data-i="${i}" aria-label="${L2('Remove', 'Odebrat')}">✕</button></div>`).join('')}
        ${W.goals.length < 3 ? `<div class="pl-in"><input id="pl-in" type="text" placeholder="${L2('Write a goal…', 'Napiš cíl…')}" autocomplete="off" enterkeyhint="done"><button class="btn sm primary" data-action="pl-goal-add">${L2('Add', 'Přidat')}</button></div>` : ''}</div>
      ${W.goals.length < 3 && ideas.length ? `<div class="small muted" style="margin:4px 0 6px">${L2('Ideas', 'Nápady')}</div><div class="pl-chips">${ideas.map((g, i) => `<button class="chip-btn" data-action="pl-goal-idea" data-i="${goalIdeas().findIndex(x => x.text === g.text)}">${esc(g.text)}</button>`).join('')}</div>` : ''}
      ${pg ? `<p class="small muted pl-last">${L2('Last week', 'Minulý týden')}: ${pg.filter(p => p.done).length} ${L2('of', 'z')} ${pg.length} ${L2('goals done', 'cílů splněno')}</p>` : ''}`;
  } else if (step === 1) {
    const left = (P?.tasks || []).filter(t => !t.done && !W.tasks.some(x => x.from === t.id));
    body = `<h1 class="pl-q">${L2('What do you have to get done?', 'Co musíš stihnout?')}</h1>
      <p class="small muted">${L2('Pick a day, or leave it for any day.', 'Vyber den, nebo nech na kdykoli.')}</p>
      <div class="pl-in"><input id="pl-in" type="text" placeholder="${L2('Write a task…', 'Napiš úkol…')}" autocomplete="off" enterkeyhint="done"><button class="btn sm primary" data-action="pl-task-add">${L2('Add', 'Přidat')}</button></div>
      <div class="pl-days"><button class="${plan.day == null ? 'on' : ''}" data-action="pl-day" data-i="">${L2('Any day', 'Kdykoli')}</button>${WKD.map((_, i) => `<button class="${plan.day === i ? 'on' : ''}" data-action="pl-day" data-i="${i}">${wdShort(i)}</button>`).join('')}</div>
      ${W.tasks.length ? `<div class="card pl-list">${W.tasks.map(t => `<div class="pl-item"><span>${esc(t.text)}</span><span class="spacer"></span><small class="pl-when">${t.day == null ? L2('any day', 'kdykoli') : wdShort(t.day) + (t.time ? ' ' + t.time : '')}</small><button class="icon-btn" data-action="pl-task-del" data-id="${t.id}" aria-label="${L2('Remove', 'Odebrat')}">✕</button></div>`).join('')}</div>` : ''}
      ${left.length ? `<div class="small muted" style="margin:10px 0 6px">${L2('Not finished last week', 'Minulý týden nedokončeno')}</div><div class="card pl-list">${left.map(t => `<div class="pl-item"><span>↻ ${esc(t.text)}</span><span class="spacer"></span><button class="chip-btn" data-action="pl-carry" data-id="${t.id}">${icon('plus')} ${L2('Add', 'Přidat')}</button></div>`).join('')}</div>` : ''}`;
  } else if (step === 2) {
    const tr = weekTraining(wk);
    body = `<h1 class="pl-q">${L2('Training next week', 'Trénink příští týden')}</h1>
      <p class="small muted">${usualWeek() ? L2('From your usual week. Change it just for this week; your usual week stays the same.', 'Z tvého běžného týdne. Změň ho jen pro tento týden; běžný týden zůstane stejný.') : L2('Add your trainings. Tip: fill in your usual week in Calories from my week, then it fills itself.', 'Přidej tréninky. Tip: vyplň běžný týden v Kalorie z mého týdne a pak se vyplní samo.')}</p>
      <div class="card pl-list">${WKD.map((_, i) => `<div class="pl-tday"><span class="pl-dn">${wdShort(i)}</span><div class="pl-tr">
        ${(tr[i] || []).map((s, j) => `<button class="pl-sess" data-action="pl-sess-del" data-i="${i}" data-j="${j}">${WK_ACTS[s.a]?.[0] || ''} ${esc(planName(s))} · ${s.min}′ · ${L2(...WK_LV[s.lv ?? 1]).toLowerCase()} <span class="muted">✕</span></button>`).join('')}
        <button class="pl-sadd" data-action="pl-sess-pick" data-i="${i}">${icon('plus')}</button></div></div>
        ${plan.addDay === i ? (() => {
          const P = plan.pick || {};
          return `<div class="pl-pick">
            <div class="pl-ph">${L2('Which sport?', 'Jaký sport?')}</div>
            <div class="pl-sports">${Object.keys(WK_ACTS).map(a => `<button class="${P.a === a ? 'on' : ''}" data-action="pl-sess-sport" data-a="${a}">${WK_ACTS[a][0]}<small>${L2(WK_ACTS[a][6], WK_ACTS[a][7])}</small></button>`).join('')}</div>
            ${P.a ? `<div class="pl-ph">${L2('How long?', 'Jak dlouho?')}</div><div class="pl-mins">${WK_MINS.map(m => `<button class="${P.min === m ? 'on' : ''}" data-action="pl-sess-min" data-min="${m}">${m}′</button>`).join('')}</div>` : ''}
            ${P.a && P.min ? `<div class="pl-ph">${L2('How hard?', 'Jak náročně?')}</div><div class="pl-lv">${WK_ACTS[P.a][5].map((l, lv) => `<button data-action="pl-sess-add" data-i="${i}" data-lv="${lv}"><b>${L2(...WK_LV[lv])}</b><small>${L2(l[0], l[1])}</small></button>`).join('')}</div>` : ''}
          </div>`;
        })() : ''}`).join('')}</div>`;
  } else {
    const days = weekDays(wk), tg = days.map(dayTargets), c = weekCounts(wk);
    const trainN = days.reduce((s, d) => s + planSessions(d).length, 0);
    const trK = tg.filter((t, i) => t && t.burn), reK = tg.filter((t, i) => t && !t.burn);
    const avgOf = a => a.length ? fmtKcal(Math.round(avg(a.map(t => t.kcal)) / 10) * 10) : null;
    body = `<div class="pl-done">✓</div><h1 class="pl-q" style="text-align:center">${L2('Your week is planned', 'Týden je naplánovaný')}</h1>
      <p class="small muted" style="text-align:center">${weekRange(wk)}</p>
      <div class="you-stats"><div class="card"><b class="num" style="color:var(--accent)">${W.goals.length}</b><span class="small muted">${L2('goals', 'cílů')}</span></div>
        <div class="card"><b class="num">${W.tasks.length}</b><span class="small muted">${L2('tasks', 'úkolů')}</span></div>
        <div class="card"><b class="num" style="color:#ff8a3d">${trainN}</b><span class="small muted">${L2('trainings', 'tréninků')}</span></div></div>
      ${tg[0] ? `<div class="card pl-kcal"><b>🔥 ${L2('Calories this week', 'Kalorie na týden')}</b>
        ${trK.length ? `<div class="row"><span>${L2('Training days', 'Tréninkové dny')}</span><span class="spacer"></span><b class="num">~${avgOf(trK)} kcal</b></div>` : ''}
        ${reK.length ? `<div class="row"><span>${L2('Rest days', 'Dny volna')}</span><span class="spacer"></span><b class="num">~${avgOf(reK)} kcal</b></div>` : ''}
        <span class="small muted">${L2('Each day shows its own target on Today and Food.', 'Každý den uvidíš svůj cíl na Dnes a v Jídle.')}</span></div>` : ''}
      <p class="small muted" style="text-align:center">${L2('Next reminder: Sunday 18:00', 'Další připomínka: neděle 18:00')}</p>`;
  }
  const next = step === 0 ? L2('Next: tasks', 'Dál: úkoly') : step === 1 ? L2('Next: training', 'Dál: trénink') : step === 2 ? L2('Finish', 'Hotovo') : L2('See my week', 'Ukázat týden');
  return `<div class="pl no-tr">${head}${body}<button class="btn primary pl-next" data-action="${step === 3 ? 'pl-see' : 'pl-step'}" data-step="${step + 1}">${next}</button></div>`;
};
// Enter in the plan's text box adds it.
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.id !== 'pl-in') return;
  e.preventDefault();
  actions[plan.step === 0 ? 'pl-goal-add' : 'pl-task-add']?.({});
});

/* ---------- Today: this week's card / Sunday prompt ---------- */
function weekTodayCard(k) {
  const wk = weekKeyOf(k), W = weekData(wk), now = new Date(), nw = nextWeekKey();
  const sundayPrompt = k === dkey() && now.getDay() === 0 && now.getHours() >= 18 && !weekData(nw).planned;
  const mondayPrompt = k === dkey() && now.getDay() === 1 && !W.planned && !W.goals.length && !W.tasks.length;
  if (sundayPrompt || mondayPrompt) return `<div class="card wk-prompt no-tr"><span class="wkp-ic">📋</span><span class="wkp-t"><b>${sundayPrompt ? L2('Plan next week', 'Naplánuj příští týden') : L2('Plan this week', 'Naplánuj tento týden')}</b><span class="small muted">${L2('Goals, tasks and training · 2 minutes', 'Cíle, úkoly a trénink · 2 minuty')}</span></span>
    <button class="btn sm primary" data-action="wk-plan" data-wk="${sundayPrompt ? nw : wk}" data-step="0">${L2('Start', 'Začít')}</button></div>`;
  const i = planDayIdx(k), tasks = W.tasks.filter(t => t.day === i), any = W.tasks.filter(t => t.day == null && !t.done);
  const gp = W.goals.map(g => goalProgress(g, wk)), gd = gp.filter(p => p.done).length;
  return `<div class="card wk-today no-tr">
    <div class="card-head"><h2>${L2('This week', 'Tento týden')}</h2><a href="#week" class="small">${L2('Open', 'Otevřít')}</a></div>
    ${tasks.map(t => taskRow(t, wk)).join('')}
    <a href="#week" class="wkt-sum">${W.goals.length ? `<span>🎯 ${gd}/${W.goals.length} ${L2('goals', 'cílů')}</span>` : `<span>🎯 ${L2('Add goals', 'Přidat cíle')}</span>`}<span>📝 ${any.length} ${L2('any day', 'kdykoli')}</span>${icon('right', 'chev')}</a>
  </div>`;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'wk-week': d => { weekView = dkey(addDays(parseKey(weekView || weekStart()), 7 * +d.dir)); if (weekView === weekStart()) weekView = null; render(); },
  'wk-goto': d => { const tr = $('#wd-track'), c = tr?.children[+d.i]; if (c) tr.scrollTo({ left: c.offsetLeft - tr.offsetLeft - 4, behavior: 'smooth' }); },
  'wk-task-add': d => taskForm(d.wk, d.day === '' ? null : +d.day),
  'wk-task-edit': d => taskForm(d.wk, null, weekData(d.wk).tasks.find(t => t.id === d.id)),
  'wk-task-tick': d => {
    const t = weekData(d.wk).tasks.find(x => x.id === d.id);
    if (!t) return;
    t.done = !t.done;
    if (t.done) navigator.vibrate?.(20);
    weekScrollTo = route() === 'week' ? wdCurrent() : null;
    commit();
  },
  'wk-skip': d => {
    const W = weekData(weekKeyOf(d.date), true), tag = sessionTag(d.date, +d.i);
    W.skip = W.skip.includes(tag) ? W.skip.filter(x => x !== tag) : [...W.skip, tag];
    weekScrollTo = wdCurrent(); commit();
  },
  'wk-goal-tick': d => { const g = weekData(d.wk).goals[+d.i]; if (g) { g.done = !g.done; if (g.done) navigator.vibrate?.(20); commit(); } },
  'wk-plan': d => { plan = { wk: d.wk, step: +d.step || 0, addDay: null, day: null }; weekData(d.wk, true); location.hash = '#plan'; },
  'pl-close': () => { location.hash = '#week'; },
  'pl-step': d => {
    plan.step = Math.max(0, +d.step); plan.addDay = null;
    if (plan.step === 3) { weekData(plan.wk, true).planned = true; commit(); scheduleWeekReminders(true); }
    if (plan.step < 0) { location.hash = '#week'; return; }
    render(); window.scrollTo(0, 0);
  },
  'pl-see': () => { weekView = plan.wk === weekStart() ? null : plan.wk; location.hash = '#week'; },
  'pl-goal-add': () => {
    const v = ($('#pl-in')?.value || '').trim(), W = weekData(plan.wk, true);
    if (!v || W.goals.length >= 3) return;
    W.goals.push({ text: v, kind: '', done: false }); commit(); $('#pl-in')?.focus();
  },
  'pl-goal-idea': d => { const g = goalIdeas()[+d.i], W = weekData(plan.wk, true); if (g && W.goals.length < 3) { W.goals.push({ ...g, done: false }); commit(); } },
  'pl-goal-del': d => { weekData(plan.wk, true).goals.splice(+d.i, 1); commit(); },
  'pl-day': d => { const v = $('#pl-in')?.value || ''; plan.day = d.i === '' ? null : +d.i; render(); if ($('#pl-in')) $('#pl-in').value = v; }, // keep the typed text, no keyboard
  'pl-task-add': () => {
    const v = ($('#pl-in')?.value || '').trim();
    if (!v) return;
    weekData(plan.wk, true).tasks.push({ id: uid(), text: v, day: plan.day, time: '', by: null, done: false });
    commit(); $('#pl-in')?.focus();
  },
  'pl-task-del': d => { const W = weekData(plan.wk, true); W.tasks = W.tasks.filter(t => t.id !== d.id); commit(); },
  'pl-carry': d => {
    const P = state.weeks?.[dkey(addDays(parseKey(plan.wk), -7))], t = P?.tasks.find(x => x.id === d.id);
    if (t) { weekData(plan.wk, true).tasks.push({ id: uid(), text: t.text, day: null, time: '', by: null, done: false, from: t.id }); commit(); }
  },
  'pl-sess-pick': d => { plan.addDay = plan.addDay === +d.i ? null : +d.i; plan.pick = {}; render(); },
  'pl-sess-sport': d => { plan.pick = { a: d.a }; render(); },
  'pl-sess-min': d => { plan.pick = { ...(plan.pick || {}), min: +d.min }; render(); },
  'pl-sess-add': d => {
    const W = weekData(plan.wk, true);
    W.training ||= weekTraining(plan.wk).map(x => x.map(s => ({ ...s })));
    const P = plan.pick || {};
    if (!P.a || !P.min) return;
    (W.training[+d.i] ||= []).push({ a: P.a, min: P.min, lv: +d.lv });
    plan.addDay = null; plan.pick = {}; commit();
  },
  'pl-sess-del': d => {
    const W = weekData(plan.wk, true);
    W.training ||= weekTraining(plan.wk).map(x => x.map(s => ({ ...s })));
    W.training[+d.i].splice(+d.j, 1); commit();
  },
});

/* ---------- Sunday 18:00 phone reminder (Android app 3+) ---------- */
// One reminder per coming Sunday 18:00 (next 4 weeks), skipping weeks that are already planned.
// Set again whenever the app opens or a week gets planned, so it only reminds you when there's something to plan.
const LN = () => (typeof NATIVE !== 'undefined' && NATIVE ? window.Capacitor?.Plugins?.LocalNotifications : null);
const REMIND_IDS = [5801, 5802, 5803, 5804];
const weekRemindOn = () => state.meta?.weekRemind !== false;
async function scheduleWeekReminders(ask = false) {
  const ln = LN();
  if (!ln) return;
  try {
    await ln.cancel({ notifications: REMIND_IDS.map(id => ({ id })) });
    if (!weekRemindOn()) return;
    let p = await ln.checkPermissions();
    if (p.display !== 'granted') {
      if (!ask || p.display === 'denied') return;
      p = await ln.requestPermissions();
      if (p.display !== 'granted') return;
    }
    const now = new Date(), list = [];
    REMIND_IDS.forEach((id, i) => {
      const at = addDays(parseKey(weekStart()), 6 + 7 * i);
      at.setHours(18, 0, 0, 0);
      const wk = dkey(addDays(at, 1));
      if (at <= now || weekData(wk).planned) return;
      list.push({ id, title: L2('Plan your next week 📋', 'Naplánuj si příští týden 📋'), body: L2('2 minutes: your goals, tasks and training', '2 minuty: cíle, úkoly a trénink'),
        schedule: { at, allowWhileIdle: true }, smallIcon: 'ic_stat_logo', largeIcon: 'ic_notify_logo', iconColor: '#A3FF5E', extra: { wk } });
    });
    if (list.length) await ln.schedule({ notifications: list });
  } catch (e) { console.warn('Week reminder setup failed: ' + e.message); }
}
async function weekRemindStatus() {
  const ln = LN();
  if (!ln) return typeof NATIVE !== 'undefined' && NATIVE ? L2('Needs the app update (tap Update available)', 'Potřebuje aktualizaci aplikace (klepni na Aktualizace)') : L2('Only in the Android app', 'Jen v aplikaci pro Android');
  if (!weekRemindOn()) return L2('Off', 'Vypnuto');
  const p = await ln.checkPermissions().catch(() => ({}));
  return p.display === 'granted' ? L2('On · Sundays 18:00', 'Zapnuto · neděle 18:00') : L2('Allow notifications to turn it on', 'Povol oznámení a zapne se');
}
actions['week-remind'] = async () => {
  if (!LN()) { toast(await weekRemindStatus()); return; }
  const ln = LN(), p = await ln.checkPermissions().catch(() => ({}));
  state.meta.weekRemind = !(weekRemindOn() && p.display === 'granted');
  commit();
  await scheduleWeekReminders(true);
  const st = await weekRemindStatus();
  toast(st);
  const el = $('#week-remind-status'); if (el) el.textContent = st;
};
if (LN()) {
  // Tapping the reminder opens planning for that week.
  LN().addListener('localNotificationActionPerformed', a => {
    const wk = a?.notification?.extra?.wk;
    if (wk) actions['wk-plan']({ wk, step: '0' });
  });
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => scheduleWeekReminders(false), 2500));
}
// Opening the week page or planning asks for the notification permission once.
window.addEventListener('hashchange', () => { if (['week', 'plan'].includes(route()) && !state.meta?.askedRemind && LN()) { state.meta.askedRemind = true; commit(); scheduleWeekReminders(true); } });
// Settings: show whether the Sunday reminder is on.
{
  const prevAfter = views.settings.after;
  views.settings.after = () => { prevAfter?.(); weekRemindStatus().then(s => { const el = $('#week-remind-status'); if (el) el.textContent = s; }); };
}
