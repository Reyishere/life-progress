'use strict';
/* You page (Food's style): weight ring with the start → goal progress bar, the week report (a grade for the period
   and for every day), three small rings (average kcal, trainings, sleep), habit squares and links to every page.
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
const smallRing = (p, col, center, sub) => {
  const R = 15, L = 2 * Math.PI * R;
  return `<div class="y-mini"><span class="y-mr"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${R}" class="tr-track"/>${p > 0 ? `<circle cx="18" cy="18" r="${R}" class="tr-fill" style="stroke:${col}" stroke-dasharray="${(L * Math.min(1, p)).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 18 18)"/>` : ''}</svg><b class="num">${center}</b></span><span class="small muted">${sub}</span></div>`;
};
views.you = () => {
  const n = nut(), D = youDays, days = lastNDays(D), today = dkey();
  const fmtW = v => String(v).replace('.', LANG === 'cs' ? ',' : '.');
  const w = weightInfo();
  // Change over the chosen period
  const ks = Object.keys(n.weight).sort(), bef = ks.filter(d => d < days[0]).at(-1) || ks.find(d => d >= days[0]);
  const delta = w && bef && bef !== ks.at(-1) ? r1(w.now - n.weight[bef]) : null;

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
  const cell = c => c.s != null ? `<button class="gr gr-${gradeOf(c.s)}" ${c.d ? `data-action="you-day" data-date="${c.d}"` : ''}>${gradeOf(c.s)}</button>` : `<span class="gr gr-empty${c.future ? ' fut' : ''}">–</span>`;

  // Three small rings
  const t = n.targets, logged = days.filter(d => dayTotals(d).kcal > 0), avgK = logged.length ? avg(logged.map(d => dayTotals(d).kcal)) : null;
  const done = days.reduce((s, d) => s + cardioOn(d).length, 0);
  const planned = D === 7 ? weekDays(weekStart()).reduce((s, d) => s + planSessions(d).filter((_, j) => !isSkipped(d, j)).length, 0) : 0;
  const sl = avg(days.map(sleepHours).filter(v => v != null));

  const sq = lastNDays(Math.min(D, 35)).map(d => {
    const c = state.habits.filter(h => hDue(h, d) && (hSched(h).type !== 'weekly' || hDone(h, d)));
    if (!c.length) return '<i class="hq none"></i>';
    const p = c.filter(h => hDone(h, d)).length / c.length;
    return `<i class="hq" style="--p:${p.toFixed(2)}" title="${fmtDate(d)}: ${Math.round(p * 100)}%"></i>`;
  }).join('');
  const rate = avg(state.habits.map(h => habitRateIn(h, days)).filter(v => v != null));
  const R = 34, L = 2 * Math.PI * R;
  const link = (href, ic, c, label, sub = '') => `<a href="${href}"><span class="yl-ic" style="--c:${c}">${icon(ic)}</span><span>${label}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</span>${icon('right', 'chev')}</a>`;
  return `<div class="no-tr">
  <div class="page-head"><div><h1>${L2('You', 'Ty')}</h1></div><a href="#settings" class="icon-btn" aria-label="${L2('Settings', 'Nastavení')}">${icon('settings')}</a></div>
  <div class="you-per">${[[7, L2('Week', 'Týden')], [30, L2('Month', 'Měsíc')], [365, L2('Year', 'Rok')]].map(([v, l]) => `<button class="${D === v ? 'on' : ''}" data-action="you-per" data-id="${v}">${l}</button>`).join('')}</div>

  <div class="card food-ring y-weight">
    <button type="button" class="fr-tap" data-action="today-weight" aria-label="${L2('Log weight', 'Zapsat váhu')}">
      <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${R}" class="fr-track"/>
        ${w?.p > 0 ? `<circle cx="42" cy="42" r="${R}" class="fr-fill y-fill" stroke-dasharray="${(L * w.p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 42 42)"/>` : ''}</svg>
      <span class="fr-c"><b class="num">${w ? fmtW(w.now) : '–'}</b><small class="num">${w?.goal != null ? `kg · ${L2('goal', 'cíl')} ${fmtW(w.goal)}` : 'kg'}</small></span>
    </button>
    ${w?.goal != null ? `
      <div class="row y-se num"><span class="small muted">${L2('Start', 'Start')} ${fmtW(w.start)}</span><span class="small" style="color:var(--accent)">${w.now - w.start > 0 ? '+' : ''}${fmtW(r1(w.now - w.start))} kg · ${Math.round(w.p * 100)} %</span><span class="small muted">${L2('Goal', 'Cíl')} ${fmtW(w.goal)}</span></div>
      <div class="mc-bar"><i style="width:${(w.p * 100).toFixed(1)}%;background:var(--accent)"></i></div>
      <p class="small muted y-note num">${delta != null ? `${delta > 0 ? '+' : ''}${fmtW(delta)} kg ${D === 7 ? L2('this week', 'tento týden') : D === 30 ? L2('this month', 'tento měsíc') : L2('this year', 'letos')} · ` : ''}${w.reached ? L2('Goal reached 🎉', 'Cíl splněn 🎉') : w.weeks ? L2(`about ${w.weeks} weeks to go`, `zhruba ${w.weeks} týdnů`) : ''}
        <button type="button" class="linkbtn" data-action="you-goal">${L2('change', 'změnit')}</button></p>`
      : `<button type="button" class="btn sm" data-action="you-goal" style="margin:10px auto 0;display:flex">${icon('target')} ${L2('Set your goal weight', 'Nastav cílovou váhu')}</button>`}
  </div>

  <div class="card y-report">
    <div class="row" style="flex-wrap:nowrap"><div><span class="small muted">${D === 7 ? L2('This week', 'Tento týden') : D === 30 ? L2('Last 30 days', 'Posledních 30 dní') : L2('Last 12 months', 'Posledních 12 měsíců')}</span>
      <b class="y-head">${total != null ? scoreHead(total, D) : L2('No grades yet', 'Zatím bez známek')}</b></div><span class="spacer"></span>
      ${total != null ? `<span class="gr gr-${gradeOf(total)} y-big">${gradeOf(total)}</span>` : ''}</div>
    <div class="y-cells y-c${D}">${cells.map(c => `<div class="y-cell"><span>${c.l}</span>${cell(c)}</div>`).join('')}</div>
    <p class="small muted" style="margin:8px 0 0">${L2('Day grade = food (60 %) + your weekly plan and goals (40 %).', 'Známka dne = jídlo (60 %) + týdenní plán a cíle (40 %).')}</p>
  </div>

  <div class="card y-rings">
    ${smallRing(avgK && t ? avgK / t.kcal : 0, '#ff8a3d', avgK ? fmtKcal(avgK) : '–', `${L2('avg kcal', 'prům. kcal')}${t ? ` / ${fmtKcal(t.kcal)}` : ''}`)}
    ${smallRing(planned ? done / planned : done ? 1 : 0, '#ff5c7a', planned ? `${done}/${planned}` : String(done), L2('trainings', 'tréninky'))}
    ${smallRing(sl ? sl / sleepGoal() : 0, '#8b87f7', sl ? fmtHM(sl).replace(/m$/, '').replace(' ', '') : '–', `${L2('avg sleep', 'prům. spánek')} / ${sleepGoal()} h`)}
  </div>

  ${state.habits.length ? `<a class="card you-h" href="#habits"><div class="card-head"><h2>${L2('Habits', 'Návyky')}</h2><span class="small muted num">${rate != null ? Math.round(rate * 100) + ' %' : ''}</span></div>
    <div class="hq-grid ${D === 7 ? 'w' : ''}">${sq}</div></a>` : ''}

  <div class="card link-list you-links">
    ${link('#week', 'calendar', '#ff8a3d', L2('This week', 'Tento týden'), (() => { const c = weekCounts(weekStart()); return c.all ? `${c.done} ${L2('of', 'z')} ${c.all} ${L2('done', 'hotovo')}` : L2('Tasks, training and goals', 'Úkoly, trénink a cíle'); })())}
    ${link('#goals', 'target', '#a3ff5e', L2('Goals', 'Cíle'), `${state.goals.filter(g => !g.done).length} ${L2('active', 'aktivních')}`)}
    ${link('#photos', 'person', '#3dd9ff', L2('Physique', 'Postava'))}
    ${link('#activity', 'moon', '#8b87f7', L2('Sleep and activity', 'Spánek a aktivita'))}
    ${link('#journal', 'book', '#b18cff', L2('Journal', 'Deník'))}
    ${link('#habits', 'listcheck', '#a3ff5e', L2('Habits', 'Návyky'))}
  </div>
  <div class="card link-list you-links">
    ${link('#review', 'calendar', '#5effc4', L2('Weekly review', 'Týdenní hodnocení'))}
    ${link('#report', 'sparkles', '#ffb341', L2('Monthly report', 'Měsíční zpráva'))}
    ${link('#insights', 'chart', '#ffd23d', L2('Insights and charts', 'Postřehy a grafy'))}
    ${link('#areas', 'compass', '#5effc4', L2('Life areas', 'Oblasti života'))}
    ${link('#settings', 'settings', '#c4c8e0', L2('Settings', 'Nastavení'))}
  </div></div>`;
};
views.progress = views.you;
views.more = views.you;

Object.assign(actions, {
  'you-goal': () => goalWeightForm(),
  'you-day': d => { foodDate = d.date; location.hash = '#food'; },
});
