'use strict';
/* You page: weight ring with the start → goal bar, the week report (a grade for the period and for every day), three
   numbers (average kcal, workouts, sleep) and icons to every other page, grouped.
   The overall day score mixes the food grade (60 %) with how the day's plan went (40 %): planned trainings and
   tasks done, and daily weekly goals (sleep 7 h+, protein). Texts in both languages (L2). */

/* ---------- Overall day score ---------- */
// How the day's plan went, 1–10 (null when nothing was planned or it's in the future).
// Done = 1, skipped training = ½, not done = 0 once the day is over (today's open items don't count yet).
function dayPlanScore(k) {
  const today = dkey();
  if (k > today) return null;
  const over = k < today, items = [], W = state.weeks?.[weekKeyOf(k)], idx = planDayIdx(k);
  // Planned training counts only for weeks you planned, or days you used the app (not before you started).
  const active = W?.planned || dayEntries(k).length > 0 || cardioOn(k).length > 0 || k === today;
  if (active) planSessions(k).forEach((s, j) => {
    if (planDone(k, j)) items.push(1);
    else if (isSkipped(k, j)) items.push(0.5);
    else if (over) items.push(0);
  });
  (W?.tasks || []).filter(t => t.day === idx).forEach(t => { if (t.done) items.push(1); else if (over) items.push(0); });
  for (const g of W?.goals || []) {
    if (g.kind === 'sleep') { const h = sleepHours(k); if (h != null) items.push(h >= 7 ? 1 : 0); }
    if (g.kind === 'protein') { const t = nut().targets, p = dayTotals(k).protein; if (t && dayEntries(k).length) { if (p >= t.protein) items.push(1); else if (over) items.push(0); } }
  }
  return items.length ? 1 + 9 * avg(items) : null;
}
function dayScore(k) {
  const f = typeof dayGrade === 'function' ? dayGrade(k)?.s : null, p = dayPlanScore(k);
  if (f != null && p != null) return f * 0.6 + p * 0.4;
  return f ?? p ?? null;
}
const periodWord = d => ({ 7: L2('week', 'týden'), 30: L2('month', 'měsíc'), 365: L2('year', 'rok') }[d]);
const scoreHead = (s, d) => {
  const g = gradeOf(s), w = periodWord(d);
  return { A: L2(`Great ${w}`, d === 7 ? 'Skvělý týden' : d === 30 ? 'Skvělý měsíc' : 'Skvělý rok'), B: L2(`Good ${w}`, d === 7 ? 'Dobrý týden' : d === 30 ? 'Dobrý měsíc' : 'Dobrý rok'),
    C: L2(`Okay ${w}`, d === 7 ? 'Průměrný týden' : d === 30 ? 'Průměrný měsíc' : 'Průměrný rok'), D: L2(`Tough ${w}`, d === 7 ? 'Slabší týden' : d === 30 ? 'Slabší měsíc' : 'Slabší rok'),
    E: L2(`Hard ${w}`, d === 7 ? 'Těžký týden' : d === 30 ? 'Těžký měsíc' : 'Těžký rok') }[g];
};

/* ---------- Weight goal ---------- */
function weightInfo() {
  const n = nut(), ks = Object.keys(n.weight).sort();
  if (!ks.length) return null;
  const now = n.weight[ks.at(-1)], start = n.startWeight ?? n.weight[ks[0]], goal = n.goalWeight ?? null;
  let p = null, weeks = null, reached = false;
  if (goal != null && start !== goal) {
    p = Math.max(0, Math.min(1, (start - now) / (start - goal)));
    reached = (goal < start && now <= goal) || (goal > start && now >= goal);
    // Weeks left: from the last 4 weeks' trend, or the plan's speed if there's no trend yet.
    const old = ks.filter(d => d >= dkey(addDays(new Date(), -28))).at(0);
    const days = old ? Math.max(1, daysBetween(old, ks.at(-1))) : 0;
    let perWeek = old && days >= 7 ? (now - n.weight[old]) / days * 7 : null;
    if (!perWeek || Math.sign(perWeek) !== Math.sign(goal - now)) perWeek = n.profile ? goalRate(n.profile) : null;
    if (!reached && perWeek && Math.sign(perWeek) === Math.sign(goal - now)) weeks = Math.ceil(Math.abs((goal - now) / perWeek));
  }
  return { now, start, goal, p, weeks, reached };
}
function goalWeightForm() {
  const n = nut(), w = weightInfo();
  openForm({
    title: L2('Goal weight', 'Cílová váha'),
    fields: [
      { name: 'goal', label: L2('Goal weight (kg)', 'Cílová váha (kg)'), type: 'number', value: n.goalWeight ?? '' },
      { name: 'start', label: L2('Start weight (kg) — where you began', 'Počáteční váha (kg) — odkud jsi začal'), type: 'number', value: w?.start ?? '' },
    ],
    submit: L2('Save', 'Uložit'),
    onSubmit: v => {
      const g = num(v.goal), s = num(v.start);
      if (!g || g < 30 || g > 300) return L2('Enter your goal weight in kg, e.g. 78', 'Zadej cílovou váhu v kg, např. 78');
      n.goalWeight = r1(g);
      if (s && s >= 30 && s <= 300) n.startWeight = r1(s);
      commit(); toast(L2('Goal weight saved ✓', 'Cílová váha uložena ✓'));
    },
    onDelete: n.goalWeight != null ? () => { delete n.goalWeight; delete n.startWeight; commit(); } : null,
  });
}

/* ---------- You page ---------- */
let youDays = 7;
actions['you-per'] = d => { youDays = +d.id; render(); };
views.you = () => {
  const D = youDays, days = lastNDays(D), today = dkey(), w = weightInfo(), T = state.trainer;

  // Week report: the period's grade and one grade per day (per month for a year)
  let cells = [], scores = [];
  if (D === 7) {
    cells = weekDays(weekStart()).map((d, i) => { const s = d <= today ? dayScore(d) : null; if (s != null) scores.push(s); return { d, l: wdShort(i), s, future: d > today }; });
  } else if (D === 30) {
    cells = days.map(d => { const s = dayScore(d); if (s != null) scores.push(s); return { d, l: String(parseKey(d).getDate()), s }; });
  } else {
    cells = Array.from({ length: 12 }, (_, i) => {
      const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - 11 + i);
      const ym = `${m.getFullYear()}-${pad(m.getMonth() + 1)}`, ss = days.filter(d => d.startsWith(ym)).map(dayScore).filter(v => v != null);
      ss.forEach(v => scores.push(v));
      return { l: m.toLocaleDateString(LANG === 'cs' ? 'cs-CZ' : 'en-GB', { month: 'narrow' }), s: ss.length ? avg(ss) : null };
    });
  }
  const total = scores.length ? avg(scores) : null;
  const cell = c => c.s != null ? `<button class="gr gr-${gradeOf(c.s)}" ${c.d ? `data-action="you-day" data-date="${c.d}"` : ''}>${gradeOf(c.s)}</button>` : '<span class="gr gr-empty"></span>';

  // Three numbers
  const logged = days.filter(d => dayTotals(d).kcal > 0), avgK = logged.length ? avg(logged.map(d => dayTotals(d).kcal)) : null;
  const done = days.reduce((s, d) => s + cardioOn(d).length, 0);
  const planned = D === 7 ? weekDays(weekStart()).reduce((s, d) => s + planSessions(d).filter((_, j) => !isSkipped(d, j)).length, 0) : 0;
  const sl = avg(days.map(sleepHours).filter(v => v != null));

  const down = w ? r1(w.now - w.start) : 0, toGo = w?.goal != null ? r1(Math.abs(w.goal - w.now)) : null;
  const head = !w ? L2('Log your weight', 'Zapiš svou váhu') : !down ? L2('Just started', 'Na začátku') : down < 0 ? L2(`${trDec(-down)} kg down`, `${trDec(-down)} kg dole`) : L2(`${trDec(down)} kg up`, `${trDec(down)} kg nahoře`);
  const line = !w ? L2('Tap the ring to add it', 'Klepni na kruh') : w.goal == null ? L2('Set a goal weight to see your progress', 'Nastav cílovou váhu a uvidíš pokrok') : w.reached ? L2('Goal reached', 'Cíl splněn')
    : L2(`${trDec(toGo)} kg to your goal of ${trDec(w.goal)}${w.weeks ? `, in about ${w.weeks} week${w.weeks === 1 ? '' : 's'}` : ''}`, `${trDec(toGo)} kg do cíle ${trDec(w.goal)}${w.weeks ? `, zhruba za ${w.weeks} ${plCs(w.weeks, 'týden', 'týdny', 'týdnů')}` : ''}`);
  const R = 35, L = 2 * Math.PI * R;
  const num3 = (v, label, attrs) => `<button class="card num-t" ${attrs}><b class="num">${v}</b><span class="small muted">${label}</span></button>`;
  const hub = (title, items) => `<div class="card hub"><div class="card-head"><h2>${title}</h2></div><div class="ic-row">${items.map(([href, ic, c, label]) => icTile({ ic, c, label, href })).join('')}</div></div>`;
  return `<div class="page-head p2-head no-tr"><div><h1>${L2('You', 'Ty')}</h1></div><a href="#settings" class="icon-btn" aria-label="${L2('Settings', 'Nastavení')}">${icon('settings')}</a></div>
  <div class="seg no-tr">${[[7, L2('Week', 'Týden')], [30, L2('Month', 'Měsíc')], [365, L2('Year', 'Rok')]].map(([v, l]) => `<button class="${D === v ? 'on' : ''}" data-action="you-per" data-id="${v}">${l}</button>`).join('')}</div>

  <div class="card y-weight no-tr">
    <div class="co-row"><button type="button" class="big-r md" data-action="today-weight" aria-label="${L2('Log weight', 'Zapsat váhu')}" style="--c:#a3ff5e">
        <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${R}" class="ring-t"/>${w?.p > 0 ? `<circle cx="40" cy="40" r="${R}" class="ring-f" stroke-dasharray="${(L * w.p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 40 40)"/>` : ''}</svg>
        <span class="big-c"><b class="num">${w ? trDec(w.now) : '–'}</b><small>kg</small></span></button>
      <button class="co-main" data-action="you-goal"><span class="lc-t"><b class="y-hl">${head}</b><span class="small muted num">${line}</span></span></button></div>
    ${w?.goal != null ? `<i class="bar-t y-bar" style="--c:#a3ff5e"><i style="width:${(w.p * 100).toFixed(1)}%"></i></i><div class="row small muted num y-se"><span>${L2('Start', 'Start')} ${trDec(w.start)} kg</span><span class="spacer"></span><span>${L2('Goal', 'Cíl')} ${trDec(w.goal)} kg</span></div>` : ''}
    <button class="ln y-plan" data-action="${T ? 'tr-open' : 'consult-start'}"><span class="ln-t">${T ? `${L2('Your plan', 'Tvůj plán')} <span class="muted">${trGoalName(T.goal)}, ${L2('week', 'týden')} ${trWeek()}</span>` : L2('Get your personal plan', 'Získej svůj plán')}</span>${icon('right', 'chev')}</button>
  </div>

  <div class="card no-tr">
    <div class="card-head"><h2>${total != null ? scoreHead(total, D) : L2('No grades yet', 'Zatím bez známek')}</h2>${total != null ? `<span class="gr gr-day gr-${gradeOf(total)}">${gradeOf(total)}</span>` : ''}</div>
    <div class="y-cells y-c${D}">${cells.map(c => `<div class="y-cell">${cell(c)}<span>${c.l}</span></div>`).join('')}</div>
    <p class="small muted y-how">${L2('Food counts 60 %, your plan and goals 40 %.', 'Jídlo tvoří 60 %, plán a cíle 40 %.')}${D === 365 ? ` <a class="tx-btn" href="#year">${L2('Year in review', 'Rok v přehledu')}</a>` : ''}</p>
  </div>

  <div class="num-row no-tr">
    ${num3(avgK ? fmtKcal(avgK) : '–', L2('kcal a day', 'kcal denně'), 'data-action="go" data-href="#food"')}
    ${num3(planned ? L2(`${done} of ${planned}`, `${done} z ${planned}`) : String(done), L2('workouts', 'tréninky'), 'data-action="go" data-href="#program"')}
    ${num3(sl ? fmtHM(sl) : '–', L2('sleep', 'spánek'), 'data-action="go" data-href="#activity"')}
  </div>

  <div class="no-tr">
  ${hub(L2('Your body', 'Tvoje tělo'), [['#program', 'barbell', '#ff8a3d', L2('Training', 'Trénink')], ['#recovery', 'heart', '#8b87f7', L2('Recovery', 'Regenerace')], ['#activity', 'moon', '#3dd9ff', L2('Sleep', 'Spánek')], ['#growth', 'trend', '#a3ff5e', L2('Progress', 'Pokrok')]])}
  ${hub(L2('Your days', 'Tvoje dny'), [['#habits', 'listcheck', '#a3ff5e', L2('Habits', 'Návyky')], ['#goals', 'target', '#a3ff5e', L2('Goals', 'Cíle')], ['#journal', 'book', '#8b87f7', L2('Journal', 'Deník')], ['#week', 'calendar', '#ff8a3d', L2('This week', 'Tento týden')]])}
  ${hub(L2('Looking back', 'Ohlédnutí'), [['#review', 'clipboard', '#a3ff5e', L2('Review', 'Hodnocení')], ['#report', 'sparkles', '#ffb341', L2('Month', 'Měsíc')], ['#insights', 'chart', '#ffb341', L2('Insights', 'Postřehy')], ['#areas', 'compass', '#3dd9ff', L2('Life areas', 'Oblasti')]])}
  </div>`;
};
views.progress = views.you;
views.more = views.you;

Object.assign(actions, {
  'you-goal': () => goalWeightForm(),
  'you-day': d => { foodDate = d.date; location.hash = '#food'; },
});
