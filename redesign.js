'use strict';
/* The redesigned main pages: Today (rings, quick buttons, today's training, meals, habits, sleep/weight/mood),
   You (weight trend, the week/month/year in numbers, habit squares, links to every other page) and the ＋ menu
   in the middle of the bottom bar (add anything from any page). Texts in both languages (L2). */

ICONS.barbell = '<path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"/>';

/* ---------- Today's training from the week plan ("Calories from my week") ---------- */
// The plan stores Monday..Sunday; JS getDay() is Sunday = 0.
const planDayIdx = k => (parseKey(k).getDay() + 6) % 7;
const PLAN_TO_CARDIO = { run: 'run', walk: 'walk', bike: 'bike', swim: 'swim', mma: 'sport', football: 'sport', team: 'sport', gym: 'other', yoga: 'other', other: 'other' };
function planSessions(k) {
  const days = typeof weekTraining === 'function' ? weekTraining(weekStart(parseKey(k))) : nut().profile?.week?.days;
  return Array.isArray(days) ? (days[planDayIdx(k)] || []).filter(s => WK_ACTS[s.a]) : [];
}
const planName = s => (s.a === 'other' && s.name ? s.name : L2(WK_ACTS[s.a][2], WK_ACTS[s.a][3]));
const planKcal = s => Math.round(Math.min(s.min * 20, (WK_ACTS[s.a][4][s.lv ?? 1] - 1) * (latestWeight() || 75) * s.min / 60));
const planDone = (k, i) => cardioOn(k).some(c => c.plan === `${planDayIdx(k)}:${i}`);
function trainingCard(k) {
  const ss = planSessions(k);
  if (!ss.some((_, i) => !isSkipped(k, i))) return '';
  return `<div class="card tr-card no-tr">${ss.map((s, i) => {
    if (isSkipped(k, i)) return '';
    const done = planDone(k, i), A = WK_ACTS[s.a];
    return `<div class="tr-row ${done ? 'done' : ''}">
      <span class="tr-ic" style="--c:${A[1]}">${A[0]}</span>
      <span class="tr-txt"><b>${esc(planName(s))} · ${s.min} min</b><span class="small muted">${done ? L2('Done, well done', 'Hotovo, dobrá práce') : `~${planKcal(s)} kcal ${L2('burned', 'spálíš')}`}</span></span>
      <button class="btn sm ${done ? 'ghost' : 'primary'}" data-action="plan-done" data-date="${k}" data-i="${i}">${done ? '✓' : L2('Done', 'Hotovo')}</button>
    </div>`;
  }).join('')}</div>`;
}

/* ---------- Today ---------- */
views.today = () => {
  const k = todayDate, today = dkey(), isToday = k === today;
  const hour = new Date().getHours();
  const greet = isToday ? (hour < 12 ? L2('Good morning', 'Dobré ráno') : hour < 18 ? L2('Good afternoon', 'Dobré odpoledne') : L2('Good evening', 'Dobrý večer')) : dayLabel(k);
  const t = dayTargets(k), tot = dayTotals(k), water = waterTotal(k), wGoal = waterGoal(), st = stepsOn(k);
  const habits = state.habits.filter(h => hDue(h, k));
  const counted = habits.filter(h => hSched(h).type !== 'weekly' || hDone(h, k));
  const doneN = counted.filter(h => hDone(h, k)).length;
  const mood = state.journal[k]?.mood, sh = sleepHours(k), wNow = latestWeight();

  const left = t ? t.kcal - tot.kcal : null;
  // Four thin rings (Food's style): the value inside, eaten / goal under it.
  const tRing = ({ v, max, center, sub, col, label, href, action = '' }) => {
    const R = 15, L = 2 * Math.PI * R, p = max ? Math.min(1, v / max) : 0, over = max && v > max && col === '#ff8a3d';
    return `<a class="t-ring" href="${href}" ${action ? `data-action="${action}"` : ''} aria-label="${label}">
      <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="${R}" class="tr-track"/>${p > 0 ? `<circle cx="18" cy="18" r="${R}" class="tr-fill" style="stroke:${over ? '#ff5c7a' : col}" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 18 18)"/>` : ''}</svg>
      <span class="tr-c num">${center}</span><span class="tr-sub num">${sub}</span><span class="tr-l">${label}</span></a>`;
  };
  const rings = [
    tRing({ v: tot.kcal, max: t?.kcal, center: fmtKcal(tot.kcal), sub: t ? `/ ${fmtKcal(t.kcal)}` : L2('set goal ›', 'nastavit ›'), col: '#ff8a3d', label: 'kcal', href: '#food', action: t ? '' : 'kcal-goal' }),
    tRing({ v: tot.protein, max: t?.protein, center: `${Math.round(tot.protein)}<small>g</small>`, sub: t?.protein ? `/ ${t.protein} g` : '', col: '#a3ff5e', label: L2('protein', 'bílkoviny'), href: '#food' }),
    tRing({ v: water, max: wGoal, center: fmtL(water).replace(' l', '<small>l</small>'), sub: `/ ${fmtL(wGoal)}`, col: '#3dd9ff', label: L2('water', 'voda'), href: '#food' }),
    tRing({ v: st, max: stepsGoal(), center: st >= 10000 ? `${r1(st / 1000)}<small>k</small>` : fmtKcal(st), sub: `/ ${fmtKcal(stepsGoal())}`, col: '#8b87f7', label: L2('steps', 'kroky'), href: '#activity' }),
  ].join('');

  const quick = [
    canScan() ? ['today-scan', 'scan', L2('Scan', 'Sken')] : ['today-label', 'label', L2('Label', 'Etiketa')],
    ['today-foodphoto', 'camera', L2('Photo', 'Fotka')],
    ['today-water', 'droplet', '+250 ml'],
    ['today-cardio', 'activity', L2('Training', 'Trénink')],
  ].map(([a, ic, l]) => `<button class="quick" data-action="${a}"><span class="quick-ic">${icon(ic)}</span><span>${l}</span></button>`).join('');

  // Meal rows (Food's style): grade, meal, kcal; empty meals offer + Add.
  const meals = MEALS.filter(([id]) => id !== 'drinks').map(([id, label, e]) => {
    const kc = dayEntries(k).filter(x => x.meal === id).reduce((s, x) => s + x.kcal, 0), g = kc && typeof mealGrade === 'function' ? mealGrade(k, id) : null;
    return `<button class="tm-row2" data-action="${kc ? 'today-meal-open' : 'today-meal-add'}" data-id="${id}">
      ${g ? `<span class="gr gr-${g}">${g}</span>` : '<span class="gr gr-none"></span>'}<span class="tm-n">${e} ${tr(label)}</span>
      ${kc ? `<span class="tm-k num">${fmtKcal(kc)} kcal</span>` : `<span class="tm-plus">${icon('plus')} ${L2('Add', 'Přidat')}</span>`}</button>`;
  }).join('');

  const chips = habits.map(h => {
    const tg = hTarget(h), c = hCount(h, k), done = c >= tg;
    return `<button class="hb-chip ${done ? 'on' : ''}" data-action="toggle-habit" data-id="${h.id}" data-date="${k}" ${tg > 1 && !done ? 'data-inc="1"' : ''}>
      ${done ? icon('check') : ''}<span>${esc(h.name)}</span>${tg > 1 && !done ? `<small class="num">${c}/${tg}</small>` : ''}</button>`;
  }).join('');

  // "For you": backup, monthly report, weekly review, top insight — swiped through in one card.
  const fy = [];
  const bd = isToday ? backupDue() : null;
  if (bd != null) fy.push(`<div class="fy-card">${icon('database')}<span><b>Time for a backup</b><br><span class="small muted">${state.meta.lastBackup ? `Last one was ${bd} days ago` : 'You haven’t backed up yet'}. Takes 5 seconds.</span></span>
      <button class="btn sm primary" data-action="${canShareFiles() ? 'export-share' : 'export'}">Back up</button></div>`);
  const ym = isToday ? reportDue() : null;
  if (ym) fy.push(`<button class="fy-card" data-action="report-open" data-id="${ym}">${icon('sparkles')}<span><b>Your ${monthLabel(ym).split(' ')[0]} report</b><br><span class="small muted">Let your coach review last month</span></span>${icon('right', 'chev')}</button>`);
  const dow = new Date().getDay(), thisWk = weekStart(), lastWk = dkey(addDays(parseKey(thisWk), -7));
  const nudgeWk = !isToday ? null : [5, 6, 0].includes(dow) && !reviewHas(thisWk) ? thisWk : dow === 1 && !reviewHas(lastWk) ? lastWk : null;
  if (nudgeWk) fy.push(`<button class="fy-card" data-action="review-week" data-date="${nudgeWk}">${icon('calendar')}<span><b>Weekly review</b><br><span class="small muted">Take 10 minutes to look back at ${nudgeWk === thisWk ? 'this' : 'last'} week</span></span>${icon('right', 'chev')}</button>`);
  const insight = analyze(90).findings[0];
  if (insight) fy.push(`<a class="fy-card tone-${insight.tone}" href="#insights"><span class="f-icon">${insight.icon}</span><span>${insight.text.replace(/<a [^>]*>|<\/a>/g, '')}</span>${icon('right', 'chev')}</a>`);

  return `
  <div class="today-head no-tr">
    <div><div class="small muted">${isToday ? `${L2('Today', 'Dnes')} · ${dayLabel(k)}` : k === dkey(addDays(new Date(), -1)) ? L2('Yesterday', 'Včera') : L2('Looking back', 'Zpětně')}</div>
      <h1>${greet}</h1></div>
    ${(() => { const dg = typeof dayGrade === 'function' ? dayGrade(k) : null; return dg ? `<span class="gr gr-${dg.g} gr-day" title="${L2('Day grade', 'Známka dne')}">${dg.g}</span>` : ''; })()}
  </div>
  ${weekStrip('today')}

  <div class="card t-rings no-tr">${rings}</div>
  <div class="quick-row q4 no-tr">${quick}</div>

  ${trainingCard(k)}
  ${weekTodayCard(k)}

  <div class="card tm-card no-tr">
    <div class="card-head"><h2>${L2('Meals', 'Jídla')}</h2><a href="#food" class="small">${L2('Food', 'Jídlo')} ›</a></div>
    ${meals}
  </div>

  <div class="card no-tr">
    <div class="card-head"><h2>${L2('Habits', 'Návyky')}${counted.length ? ` <span class="small muted num">${doneN}/${counted.length}</span>` : ''}</h2><a href="#habits" class="small">${L2('Manage', 'Upravit')}</a></div>
    ${habits.length ? `<div class="hb-chips">${chips}</div>`
      : state.habits.length ? `<p class="muted small" style="margin:0">${L2('No habits for this day. Enjoy the rest!', 'Na dnešek žádné návyky. Užij si volno!')}</p>`
      : `<button class="btn sm" data-action="add-habit">${icon('plus')} ${L2('Add your first habit', 'Přidej první návyk')}</button>`}
  </div>

  <div class="tl-row no-tr">
    <button class="tl" data-action="today-sleep"><span class="small muted">😴 ${L2('Sleep', 'Spánek')}</span><b class="num">${sh != null ? fmtHM(sh) : '–'}</b></button>
    <button class="tl" data-action="today-weight"><span class="small muted">⚖️ ${L2('Weight', 'Váha')}</span><b class="num">${wNow != null ? String(wNow).replace('.', LANG === 'cs' ? ',' : '.') + ' kg' : '–'}</b></button>
    <button class="tl" data-action="today-mood" data-date="${k}"><span class="small muted">${L2('Mood', 'Nálada')}</span><b>${mood ? MOODS[mood - 1].e : '–'}</b></button>
  </div>

  ${forYouCard(fy)}`;
};

/* ---------- Mood pop-up (Today and the ＋ menu) ---------- */
function openMoodSheet(k) {
  const d = $('#modal');
  if (d.open) d.close();
  const cur = state.journal[k]?.mood || 0;
  d.dataset.qa = '1';
  d.innerHTML = `<div class="form qa-sheet no-tr">
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="row" style="flex-wrap:nowrap"><h2>${L2('How do you feel?', 'Jak se cítíš?')}</h2><span class="muted small">${dayLabel(k)}</span><span class="spacer"></span>
      <button type="button" class="icon-btn" data-qa="close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    <div class="qa-moods">${MOODS.map(m => `<button type="button" class="${cur === m.v ? 'on' : ''}" data-qa="mood" data-v="${m.v}" data-date="${k}"><span>${m.e}</span><small>${tr(m.l)}</small></button>`).join('')}</div>
    <button type="button" class="btn ghost" data-qa="journal" data-date="${k}">${icon('book')} ${L2('Write a note in the journal', 'Napsat poznámku do deníku')}</button>
  </div>`;
  d.showModal();
}

/* ---------- ＋ menu: add anything ---------- */
const plusDate = () => (route() === 'food' ? foodDate : route() === 'activity' ? activityDate : todayDate);
function openPlusSheet() {
  const d = $('#modal');
  if (d.open) { d.close(); return; }
  d.dataset.qa = '1';
  const tiles = [
    ['food', 'utensils', '#ff8a3d', L2('Food', 'Jídlo')],
    ['task', 'listcheck', '#c4c8e0', L2('Task', 'Úkol')],
    ['water', 'droplet', '#3dd9ff', L2('Water', 'Voda')],
    ['weight', 'scale', '#a3ff5e', L2('Weight', 'Váha')],
    ['training', 'barbell', '#a3ff5e', L2('Training', 'Trénink')],
    ['sleep', 'moon', '#8b87f7', L2('Sleep', 'Spánek')],
    ['mood-open', 'smile', '#8b87f7', L2('Mood', 'Nálada')],
    ['journal', 'book', '#c4c8e0', L2('Journal', 'Deník')],
  ];
  d.innerHTML = `<div class="form qa-sheet no-tr">
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="row" style="flex-wrap:nowrap"><h2>${L2('Add', 'Přidat')}</h2><span class="muted small">${dayLabel(plusDate())}</span><span class="spacer"></span>
      <button type="button" class="icon-btn" data-qa="close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    <div class="qa-tiles">${tiles.map(([a, ic, c, l]) => `<button type="button" class="qa-tile" data-qa="${a}" style="--c:${c}">${icon(ic)}<span>${l}</span></button>`).join('')}</div>
    <button type="button" class="qa-coach" data-qa="coach">${icon('sparkles')}<span><b>${L2('Tell the coach what you did', 'Řekni koučovi, co jsi dělal')}</b><span class="small muted">${L2('e.g. “2 eggs and a 5 km run”', 'např. „2 vejce a 5 km běh“')}</span></span>${icon('right', 'chev')}</button>
  </div>`;
  d.showModal();
  warmCamera(30000);
}
$('#plus-btn').addEventListener('click', () => { navigator.vibrate?.(10); openPlusSheet(); });

$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-qa]'), d = $('#modal');
  if (!el || !d.dataset.qa) return;
  const a = el.dataset.qa, k = plusDate();
  if (a === 'close') { d.close(); return; }
  if (a === 'mood') {
    const v = +el.dataset.v, kk = el.dataset.date;
    state.journal[kk] = { ...(state.journal[kk] || { text: '' }), mood: v, updated: Date.now() };
    navigator.vibrate?.(15);
    d.close(); commit(); toast(L2('Mood logged ', 'Nálada uložena ') + MOODS[v - 1].e);
    return;
  }
  delete d.dataset.qa;
  if (a === 'food') { foodDate = k; openAddSheet(k); }
  else if (a === 'scan') { d.close(); foodDate = k; openAddFood(k); startScan(); }
  else if (a === 'photo') { d.close(); foodDate = k; startPhotoAdd(k); }
  else if (a === 'water') { d.close(); navigator.vibrate?.(15); waterWithCelebration('water', 250, k); toast(`💧 +250 ml · ${fmtL(waterTotal(k))}`); }
  else if (a === 'task') { d.close(); taskForm(weekKeyOf(k), null); }
  else if (a === 'weight') { d.close(); weightForm(k); }
  else if (a === 'training') { d.close(); cardioForm(k); }
  else if (a === 'sleep') { d.close(); sleepForm(k); }
  else if (a === 'journal') { d.close(); journalDate = el.dataset.date || k; location.hash = '#journal'; }
  else if (a === 'coach') { d.close(); location.hash = '#coach'; setTimeout(() => $('#coach-input')?.focus(), 250); }
  else if (a === 'mood-open') openMoodSheet(k);
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) delete $('#modal').dataset.qa; });

/* ---------- You: progress and every other page ---------- */
let youDays = 7;
views.you = () => {
  const n = nut(), days = lastNDays(youDays);
  const wk = Object.keys(n.weight).sort(), inP = wk.filter(d => d >= days[0]);
  const wNow = wk.length ? n.weight[wk.at(-1)] : null;
  const before = wk.filter(d => d < days[0]).at(-1) || inP[0];
  const wDelta = wNow != null && before && before !== wk.at(-1) ? r1(wNow - n.weight[before]) : null;
  const logged = days.filter(d => dayTotals(d).kcal > 0);
  const avgK = logged.length ? avg(logged.map(d => dayTotals(d).kcal)) : null;
  const trainings = days.reduce((s, d) => s + cardioOn(d).length, 0);
  const planned = (n.profile?.week?.days || []).reduce((s, d) => s + (d?.length || 0), 0);
  const sl = avg(days.map(sleepHours).filter(v => v != null));
  const fmtW = v => String(v).replace('.', LANG === 'cs' ? ',' : '.');
  const per = { 7: L2('this week', 'za týden'), 30: L2('this month', 'za měsíc'), 365: L2('this year', 'za rok') }[youDays];

  // One square per day: how many of the day's habits were done.
  const sq = lastNDays(Math.min(youDays, 35)).map(d => {
    const c = state.habits.filter(h => hDue(h, d) && (hSched(h).type !== 'weekly' || hDone(h, d)));
    if (!c.length) return '<i class="hq none"></i>';
    const p = c.filter(h => hDone(h, d)).length / c.length;
    return `<i class="hq" style="--p:${p.toFixed(2)}" title="${fmtDate(d)}: ${Math.round(p * 100)}%"></i>`;
  }).join('');
  const rate = avg(state.habits.map(h => habitRateIn(h, days)).filter(v => v != null));

  const link = (href, ic, c, label, sub = '') => `<a href="${href}"><span class="yl-ic" style="--c:${c}">${icon(ic)}</span><span>${label}${sub ? `<br><span class="small muted">${sub}</span>` : ''}</span>${icon('right', 'chev')}</a>`;
  return `
  <div class="page-head no-tr"><div><h1>${L2('You', 'Ty')}</h1></div><a href="#settings" class="icon-btn" aria-label="${L2('Settings', 'Nastavení')}">${icon('settings')}</a></div>
  <div class="you-per no-tr">${[[7, L2('Week', 'Týden')], [30, L2('Month', 'Měsíc')], [365, L2('Year', 'Rok')]].map(([v, l]) => `<button class="${youDays === v ? 'on' : ''}" data-action="you-per" data-id="${v}">${l}</button>`).join('')}</div>

  <button class="card you-w no-tr" data-action="today-weight">
    <div class="row" style="flex-wrap:nowrap"><div><span class="small muted">${L2('Weight', 'Váha')}</span><div class="yw-v num">${wNow != null ? fmtW(wNow) + ' kg' : '–'}</div></div><span class="spacer"></span>
      ${wDelta != null ? `<span class="yw-d ${wDelta <= 0 ? 'down' : ''} num">${wDelta > 0 ? '+' : ''}${fmtW(wDelta)} kg</span>` : `<span class="small muted">${L2('Tap to log', 'Klepni a zapiš')}</span>`}</div>
    ${inP.length >= 2 ? (() => { const vals = inP.map(d => n.weight[d]); return lineChart([{ name: 'Weight', color: 'var(--accent)', values: vals }], inP.map(d => fmtDate(d)), { min: Math.floor(Math.min(...vals) - 1), max: Math.ceil(Math.max(...vals) + 1), ticks: 3, h: 120 }); })()
      : `<p class="small muted" style="margin:6px 0 0">${L2('Weigh in a few times a week to see your trend.', 'Važ se párkrát týdně a uvidíš svůj trend.')}</p>`}
  </button>

  <div class="you-stats no-tr">
    <div class="card"><b class="num" style="color:#ff8a3d">${avgK != null ? fmtKcal(avgK) : '–'}</b><span class="small muted">${L2('avg kcal', 'prům. kcal')}</span></div>
    <div class="card"><b class="num" style="color:var(--accent)">${trainings}${youDays === 7 && planned ? `<small>/${planned}</small>` : ''}</b><span class="small muted">${L2('trainings', 'tréninků')}</span></div>
    <div class="card"><b class="num" style="color:#8b87f7">${sl ? fmtHM(sl).replace(/m$/, '') : '–'}</b><span class="small muted">${L2('avg sleep', 'prům. spánek')}</span></div>
  </div>

  ${state.habits.length ? `<a class="card you-h no-tr" href="#habits"><div class="card-head"><h2>${L2('Habits', 'Návyky')}</h2><span class="small muted num">${rate != null ? Math.round(rate * 100) + '% ' + per : ''}</span></div>
    <div class="hq-grid ${youDays === 7 ? 'w' : ''}">${sq}</div></a>` : ''}

  <div class="card link-list you-links no-tr">
    ${link('#week', 'calendar', '#ff8a3d', L2('This week', 'Tento týden'), (() => { const c = weekCounts(weekStart()); return c.all ? `${c.done} ${L2('of', 'z')} ${c.all} ${L2('done', 'hotovo')}` : L2('Tasks, training and goals', 'Úkoly, trénink a cíle'); })())}
    ${link('#goals', 'target', '#a3ff5e', L2('Goals', 'Cíle'), `${state.goals.filter(g => !g.done).length} ${L2('active', 'aktivních')}`)}
    ${link('#photos', 'person', '#3dd9ff', L2('Physique', 'Postava'))}
    ${link('#activity', 'moon', '#8b87f7', L2('Sleep and activity', 'Spánek a aktivita'))}
    ${link('#journal', 'book', '#b18cff', L2('Journal', 'Deník'))}
    ${link('#habits', 'listcheck', '#a3ff5e', L2('Habits', 'Návyky'))}
  </div>
  <div class="card link-list you-links no-tr">
    ${link('#review', 'calendar', '#5effc4', L2('Weekly review', 'Týdenní hodnocení'))}
    ${link('#report', 'sparkles', '#ffb341', L2('Monthly report', 'Měsíční zpráva'))}
    ${link('#insights', 'chart', '#ffd23d', L2('Insights and charts', 'Postřehy a grafy'))}
    ${link('#areas', 'compass', '#5effc4', L2('Life areas', 'Oblasti života'))}
    ${link('#settings', 'settings', '#c4c8e0', L2('Settings', 'Nastavení'))}
  </div>`;
};
// The old Progress and More pages now live inside You.
views.progress = views.you;
views.more = views.you;

Object.assign(actions, {
  'you-per': d => { youDays = +d.id; render(); },
  'today-mood': d => openMoodSheet(d.date || todayDate),
  'today-meal-add': d => { foodDate = todayDate; openAddSheet(todayDate, d.id); },
  'today-meal-open': () => { foodDate = todayDate; location.hash = '#food'; },
  'plan-done': d => {
    const k = d.date, i = +d.i, s = planSessions(k)[i], tag = `${planDayIdx(k)}:${i}`;
    if (!s) return;
    if (planDone(k, i)) { act().cardio[k] = cardioOn(k).filter(c => c.plan !== tag); commit(); return; }
    (act().cardio[k] ||= []).push({ id: uid(), type: PLAN_TO_CARDIO[s.a] || 'other', min: s.min, km: null, kcal: planKcal(s), plan: tag, note: planName(s) });
    navigator.vibrate?.(25);
    commit(); toast(`${WK_ACTS[s.a][0]} ${planName(s)} · ${s.min} min ✓`);
  },
});
