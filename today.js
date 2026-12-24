'use strict';
/* Today (rings, quick buttons, one coach card, today's training, meals, one to-do list, sleep / weight / mood) and the
   ＋ menu in the middle of the bottom bar (add anything from any page). Texts in both languages (L2). */

ICONS.barbell = '<path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"/>';

/* ---------- Training planned for a day (from "Calories from my week" or the training program) ---------- */
// The plan stores Monday..Sunday; JS getDay() is Sunday = 0.
const planDayIdx = k => (parseKey(k).getDay() + 6) % 7;
const PLAN_TO_CARDIO = { run: 'run', walk: 'walk', bike: 'bike', swim: 'swim', mma: 'sport', football: 'sport', team: 'sport', gym: 'other', yoga: 'other', other: 'other' };
function planSessions(k) {
  const days = weekTraining(weekStart(parseKey(k)));
  return Array.isArray(days) ? (days[planDayIdx(k)] || []).filter(s => WK_ACTS[s.a]) : [];
}
const planName = s => (s.a === 'other' && s.name ? s.name : L2(WK_ACTS[s.a][2], WK_ACTS[s.a][3]));
const planKcal = s => Math.round(Math.min(s.min * 20, (WK_ACTS[s.a][4][s.lv ?? 1] - 1) * (latestWeight() || 75) * s.min / 60));
const planDone = (k, i) => cardioOn(k).some(c => c.plan === `${planDayIdx(k)}:${i}`);
const PLAN_ICON = { gym: 'barbell', run: 'run', yoga: 'stretch' };

// One row per planned training: icon, name, one line, and one button (Start, Continue or Done).
function trainingItems(k) {
  const T = state.training, P = T?.prog, today = k === dkey(), mode = modeNow(k), items = [];
  planSessions(k).forEach((s, j) => {
    if (isSkipped(k, j)) return;
    const done = planDone(k, j), it = { ic: PLAN_ICON[s.a] || 'activity', c: WK_ACTS[s.a][1], title: esc(planName(s)), done, sub: `${s.min} min, ${L2('about', 'asi')} ${fmtKcal(planKcal(s))} kcal`, btn: L2('Done', 'Hotovo'), soft: true, attrs: `data-action="plan-done" data-date="${k}" data-i="${j}"` };
    const guided = today && ((s.a === 'gym' && P) || (s.a === 'run' && T?.run?.on));
    if (done) it.sub = guided && s.a === 'gym' ? L2('Workout done, well done', 'Trénink hotový, dobrá práce') : L2('Done, well done', 'Hotovo, dobrá práce');
    else if (mode === 'sick' && (s.a === 'gym' || s.a === 'run')) Object.assign(it, { ic: 'bed', c: '#8b87f7', title: L2('Rest today', 'Dnes odpočinek'), sub: L2('Get well first, training can wait', 'Nejdřív se uzdrav, trénink počká'), btn: '' });
    else if (guided && s.a === 'gym') {
      const ns = nextSession(), n = mode === 'busy' ? Math.min(4, ns.slots.length) : ns.slots.length;
      Object.assign(it, { title: L2(...ns.name), sub: `${n} ${L2(n === 1 ? 'exercise' : 'exercises', plCs(n, 'cvik', 'cviky', 'cviků'))}, ${mode === 'busy' ? 30 : s.min} min`, btn: T.active ? L2('Continue', 'Pokračovat') : L2('Start', 'Začít'), attrs: 'data-action="wo-start"' });
    } else if (guided) Object.assign(it, { title: `${L2('Run', 'Běh')}, ${L2('week', 'týden')} ${runWeek() + 1}`, sub: `${s.min} min`, btn: L2('Start', 'Začít'), attrs: 'data-action="run-start"' });
    if (guided) Object.assign(it, { href: '#program', soft: false }); // Start is the main button, Done is not
    items.push(it);
  });
  if (!items.length && today && (state.trainer || P)) {
    if (!weekDays(weekKeyOf(k)).some(d => planSessions(d).length)) {
      const n = state.trainer?.days;
      items.push({ ic: 'barbell', c: '#ff8a3d', title: L2('Set up your training', 'Nastav si trénink'), sub: n ? L2(`${n} workouts a week fit your plan`, `K plánu se hodí ${n} ${plCs(n, 'trénink', 'tréninky', 'tréninků')} týdně`) : '', btn: L2('Set up', 'Nastavit'), attrs: 'data-action="go" data-href="#program"' });
    } else {
      const done = !!gr().stretch[k];
      items.push({ ic: 'leaf', c: '#a3ff5e', title: L2('Rest day', 'Den volna'), sub: done ? L2('Stretching done', 'Protaženo') : L2('An easy walk or some stretching helps', 'Pomůže lehká procházka nebo protažení'), done, soft: true, btn: L2('Stretch', 'Protáhnout'), attrs: 'data-action="go" data-href="#stretch"' });
    }
  }
  return items;
}
const trainingCard = k => trainingItems(k).map(it => {
  const text = `${icBubble(it.ic, it.c)}<span class="lc-t"><b>${it.title}</b><span class="small muted">${it.sub}</span></span>`;
  return `<div class="card co-row no-tr ${it.done ? 'done' : ''}">${it.href ? `<a class="co-main" href="${it.href}">${text}</a>` : `<span class="co-main">${text}</span>`}
    ${it.done ? `<button class="tick on" ${it.attrs} aria-label="${L2('Done', 'Hotovo')}">${icon('check')}</button>` : it.btn ? `<button class="pill-btn ${it.soft ? '' : 'main'}" ${it.attrs}>${it.btn}</button>` : ''}</div>`;
}).join('');

/* ---------- Today: the four rings ---------- */
function ringCard(k) {
  const t = dayTargets(k), tot = dayTotals(k), water = waterTotal(k), st = stepsOn(k) || 0, of = L2('of', 'z');
  const ring = ({ v, max, center, label, sub, col, attrs, aria }) => {
    const R = 16, L = 2 * Math.PI * R, p = max ? Math.min(1, v / max) : 0;
    return `<button class="t-ring" ${attrs} aria-label="${aria}" style="--c:${col}">
      <span class="t-rw"><svg viewBox="0 0 37 37" aria-hidden="true"><circle cx="18.5" cy="18.5" r="${R}" class="ring-t"/>${p > 0 ? `<circle cx="18.5" cy="18.5" r="${R}" class="ring-f" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 18.5 18.5)"/>` : ''}</svg>
      <span class="t-rc"><b class="num">${center}</b><small>${label}</small></span></span><span class="t-rs num">${sub}</span></button>`;
  };
  return `<div class="card t-rings no-tr">
    ${ring({ v: tot.kcal, max: t?.kcal, center: fmtKcal(tot.kcal), label: 'kcal', sub: t ? `${of} ${fmtKcal(t.kcal)}` : L2('set goal', 'nastavit'), col: t && tot.kcal > t.kcal * 1.05 ? '#ff5c7a' : '#ff8a3d', attrs: t ? 'data-action="go" data-href="#food"' : 'data-action="kcal-goal"', aria: L2('Calories', 'Kalorie') })}
    ${ring({ v: tot.protein, max: t?.protein, center: `${Math.round(tot.protein)} g`, label: L2('protein', 'bílkoviny'), sub: t?.protein ? `${of} ${t.protein} g` : '', col: '#a3ff5e', attrs: 'data-action="go" data-href="#food"', aria: L2('Protein', 'Bílkoviny') })}
    ${ring({ v: water, max: waterGoal(), center: `${dwL(water)} l`, label: L2('water', 'voda'), sub: `${of} ${dwL(waterGoal())} l`, col: '#3dd9ff', attrs: 'data-action="today-water"', aria: L2('Water, tap to add 250 ml', 'Voda, klepnutím přidáš 250 ml') })}
    ${ring({ v: st, max: stepsGoal(), center: st >= 10000 ? `${trDec(st / 1000)}k` : fmtKcal(st), label: L2('steps', 'kroky'), sub: `${of} ${fmtKcal(stepsGoal())}`, col: '#8b87f7', attrs: 'data-action="go" data-href="#activity"', aria: L2('Steps', 'Kroky') })}
  </div>`;
}

/* ---------- Today: meals ---------- */
// Eaten meals show their grade and calories, planned ones a Log button, the rest an Add button.
function mealsCard(k) {
  const items = k >= dkey() ? mp().days[k]?.items || [] : [];
  const rows = MEALS.filter(([id]) => id !== 'drinks').map(([id, label]) => {
    const es = dayEntries(k).filter(x => x.meal === id), name = tr(label);
    if (es.length) {
      const g = mealGrade(k, id);
      return `<button class="ln" data-action="today-meal-open" data-id="${id}">${g ? `<span class="gr gr-${g}">${g}</span>` : '<span class="gr gr-none"></span>'}<span class="ln-t">${name}</span><span class="ln-r num">${fmtKcal(es.reduce((s, x) => s + x.kcal, 0))} kcal</span></button>`;
    }
    const plan = items.map((it, i) => ({ it, i, m: it.slot === id && !it.logged ? mealOf(it) : null })).filter(x => x.m);
    if (plan.length) return plan.map(({ it, i, m }) => `<div class="ln"><span class="gr gr-plan">${icon('sparkles')}</span>
      <button class="ln-t two" data-action="mp-open" data-id="today"><span>${name} <span class="muted num">${fmtKcal(scaled(m, it.f).kcal)} kcal</span></span><span class="small muted">${esc(mpName(m))}</span></button>
      <button class="pill-btn" data-action="mp-log" data-k="${k}" data-i="${i}">${L2('Log', 'Zapsat')}</button></div>`).join('');
    return `<button class="ln" data-action="today-meal-add" data-id="${id}"><span class="gr gr-none"></span><span class="ln-t muted">${name}</span><span class="ln-add">${L2('Add', 'Přidat')}</span></button>`;
  }).join('');
  return `<div class="card list-card no-tr"><div class="card-head"><h2>${L2('Meals', 'Jídla')}</h2><a href="#food">${L2('All food', 'Celé jídlo')}</a></div>${rows}</div>`;
}

/* ---------- Today: one list for tasks, supplements and habits ---------- */
let todoDone = false; // the "2 done" part is open
function todoItems(k) {
  const wk = weekKeyOf(k), i = planDayIdx(k), tasks = weekData(wk).tasks, out = [], any = [];
  const task = (t, right) => ({ done: t.done, name: esc(t.text), right, attrs: `data-action="wk-task-tick" data-id="${t.id}" data-wk="${wk}"` });
  tasks.filter(t => t.day === i).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).forEach(t => out.push(task(t, esc(t.time || ''))));
  if (k === dkey()) {
    const taken = mp().taken[k] || [];
    mp().supps.forEach(s => out.push({ done: taken.includes(s.id), name: esc(`${s.name}${s.dose ? ' ' + s.dose : ''}`), right: esc(s.time || ''), attrs: `data-action="sp-tick" data-id="${s.id}"` }));
  }
  state.habits.filter(h => hDue(h, k)).forEach(h => {
    const tg = hTarget(h), c = hCount(h, k), done = c >= tg, sch = hSched(h), n = sch.type === 'weekly' ? 0 : streak(h);
    const right = tg > 1 && !done ? `${c}/${tg}` : sch.type === 'weekly' ? `${weekDays(wk).filter(d => hDone(h, d)).length}/${sch.times}` : n > 1 ? `${n} ${L2('days', plCs(n, 'den', 'dny', 'dní'))}` : '';
    out.push({ done, name: esc(h.name), right, pop: justDoneHabit === h.id, attrs: `data-action="toggle-habit" data-id="${h.id}" data-date="${k}"${tg > 1 && !done ? ' data-inc="1"' : ''}` });
  });
  // Tasks for any day of this week: open ones, and those you ticked off today.
  if (wk === weekStart()) tasks.filter(t => t.day == null && (t.done ? t.at === k : k === dkey())).forEach(t => any.push(task(t, t.by != null ? `${L2('by', 'do')} ${wdShort(t.by)}` : L2('any day', 'kdykoli'))));
  return [...out, ...any];
}
function todoCard(k) {
  const all = todoItems(k), open = all.filter(x => !x.done), done = all.filter(x => x.done), MAX = 8;
  const row = x => `<button class="ln td-r ${x.done ? 'done' : ''} ${x.pop ? 'pop' : ''}" ${x.attrs}><span class="tick ${x.done ? 'on' : ''}">${x.done ? icon('check') : ''}</span><span class="ln-t">${x.name}</span><span class="ln-r num">${x.right}</span></button>`;
  return `<div class="card list-card no-tr"><div class="card-head"><h2>${L2('To do', 'Úkoly a návyky')}</h2><a href="#week">${L2('This week', 'Tento týden')}</a></div>
    ${open.slice(0, MAX).map(row).join('')}
    ${open.length > MAX ? `<a class="ln" href="#week"><span class="ln-t muted">${L2(`${open.length - MAX} more`, `Dalších ${open.length - MAX}`)}</span>${icon('right', 'chev')}</a>` : ''}
    ${!all.length ? `<div class="td-empty"><button class="pill-btn" data-action="task-new">${L2('Add a task', 'Přidat úkol')}</button><button class="pill-btn" data-action="add-habit">${L2('Add a habit', 'Přidat návyk')}</button></div>` : ''}
    ${all.length && !open.length ? `<p class="ln td-all">${L2('All done', 'Vše hotovo')}</p>` : ''}
    ${done.length ? `<button class="ln td-more" data-action="todo-done" aria-expanded="${todoDone}"><span class="ln-t muted">${done.length} ${L2('done', 'hotovo')}</span>${icon('right', `chev ${todoDone ? 'up' : 'down'}`)}</button>${todoDone ? done.map(row).join('') : ''}` : ''}
  </div>`;
}

/* ---------- Today ---------- */
views.today = () => {
  const k = todayDate, sh = sleepHours(k), w = latestWeight(), mood = state.journal[k]?.mood;
  if (state.trainer) trCheck(); // the weekly calorie check
  const quick = [
    canScan() ? ['today-scan', 'scan', '#a3ff5e', L2('Scan', 'Sken')] : ['today-label', 'label', '#a3ff5e', L2('Label', 'Etiketa')],
    ['today-foodphoto', 'camera', '#ff8a3d', L2('Photo', 'Fotka')],
    ['today-water', 'droplet', '#3dd9ff', '+250 ml'],
    ['voice-log', 'mic', '#8b87f7', L2('Say it', 'Řekni')],
  ].map(([a, ic, c, label]) => icTile({ ic, c, label, attrs: `data-action="${a}"` })).join('');
  const tile = (label, v, attrs) => `<button class="card num-t" ${attrs}><span class="small muted">${label}</span><b class="num ${v ? '' : 'add'}">${v || L2('Add', 'Přidat')}</b></button>`;
  return `
  ${weekStrip('today')}
  ${ringCard(k)}
  <div class="ic-row no-tr">${quick}</div>
  ${coachCard(k)}
  ${trainingCard(k)}
  ${mealsCard(k)}
  ${todoCard(k)}
  <div class="num-row no-tr">
    ${tile(L2('Sleep', 'Spánek'), sh != null ? fmtHM(sh) : '', 'data-action="today-sleep"')}
    ${tile(L2('Weight', 'Váha'), w != null ? `${trDec(w)} kg` : '', 'data-action="today-weight"')}
    ${tile(`${L2('Mood', 'Nálada')}${mood ? ` ${MOODS[mood - 1].e}` : ''}`, mood ? tr(MOODS[mood - 1].l) : '', `data-action="today-mood" data-date="${k}"`)}
  </div>`;
};

/* ---------- Mood pop-up (Today and the ＋ menu) ---------- */
const sheetHead = (title, sub = '') => `<div class="row" style="flex-wrap:nowrap"><h2>${title}</h2><span class="muted small">${sub}</span><span class="spacer"></span>
      <button type="button" class="icon-btn" data-qa="close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>`;
function openMoodSheet(k) {
  const d = $('#modal');
  if (d.open) d.close();
  const cur = state.journal[k]?.mood || 0;
  d.dataset.qa = '1';
  d.innerHTML = `<div class="form qa-sheet no-tr">
    ${sheetHead(L2('How do you feel?', 'Jak se cítíš?'), dayLabel(k))}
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
  const rows = [
    [['voice', 'mic', '#8b87f7', L2('Say it', 'Řekni')], canScan() ? ['scan', 'scan', '#a3ff5e', L2('Scan', 'Sken')] : ['label', 'label', '#a3ff5e', L2('Label', 'Etiketa')], ['photo', 'camera', '#ff8a3d', L2('Photo', 'Fotka')], ['food', 'search', '#ffb341', L2('Search', 'Hledat')]],
    [['water', 'droplet', '#3dd9ff', '+250 ml'], ['weight', 'scale', '#a3ff5e', L2('Weight', 'Váha')], ['sleep', 'moon', '#8b87f7', L2('Sleep', 'Spánek')], ['mood-open', 'smile', '#ffb341', L2('Mood', 'Nálada')]],
    [['training', 'barbell', '#ff8a3d', L2('Training', 'Trénink')], ['task', 'listcheck', '#a3ff5e', L2('Task', 'Úkol')], ['journal', 'book', '#8b87f7', L2('Journal', 'Deník')], ['coach', 'sparkles', '#3dd9ff', L2('Ask coach', 'Kouč')]],
  ];
  d.innerHTML = `<div class="form qa-sheet no-tr">
    ${sheetHead(L2('Add', 'Přidat'), dayLabel(plusDate()))}
    ${rows.map(r => `<div class="ic-row">${r.map(([a, ic, c, label]) => icTile({ ic, c, label, attrs: `data-qa="${a}"` })).join('')}</div>`).join('')}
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
  if (a !== 'scan') coolCamera(); // the camera was started early for a quick scan
  if (a === 'food') { foodDate = k; openAddSheet(k); return; }
  if (a === 'mood-open') { openMoodSheet(k); return; }
  d.close();
  if (a === 'voice') voiceLog();
  else if (a === 'scan') { foodDate = k; openAddFood(k); startScan(); }
  else if (a === 'label') { foodDate = k; startPhotoAdd(k, 'label'); }
  else if (a === 'photo') { foodDate = k; startPhotoAdd(k); }
  else if (a === 'water') addWaterGlass(k);
  else if (a === 'task') taskForm(weekKeyOf(k), null);
  else if (a === 'weight') weightForm(k);
  else if (a === 'training') cardioForm(k);
  else if (a === 'sleep') sleepForm(k);
  else if (a === 'journal') { journalDate = el.dataset.date || k; location.hash = '#journal'; }
  else if (a === 'coach') { location.hash = '#coach'; setTimeout(() => $('#coach-input')?.focus(), 250); }
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) delete $('#modal').dataset.qa; });

// One glass of water with Undo (Today, Food, the + menu and the widget).
function addWaterGlass(k = dkey()) {
  navigator.vibrate?.(15);
  waterWithCelebration('water', 250, k);
  const id = waterEntries(k).at(-1)?.id;
  toastUndo(`+250 ml, ${L2('now', 'teď')} ${dwL(waterTotal(k))} l`, () => { removeDrink(k, id); commit(); });
}

Object.assign(actions, {
  go: d => { location.hash = d.href; }, // a button that opens a page
  'today-water': () => addWaterGlass(todayDate),
  'today-mood': d => openMoodSheet(d.date || todayDate),
  'today-meal-add': d => { foodDate = todayDate; openAddSheet(todayDate, d.id); },
  'today-meal-open': d => { foodDate = todayDate; mealOpen = d.id; location.hash = '#food'; },
  'todo-done': () => { todoDone = !todoDone; render(); },
  'task-new': () => taskForm(weekKeyOf(todayDate), planDayIdx(todayDate)),
  'plan-done': d => {
    const k = d.date, i = +d.i, s = planSessions(k)[i], tag = `${planDayIdx(k)}:${i}`;
    if (!s) return;
    if (planDone(k, i)) { act().cardio[k] = cardioOn(k).filter(c => c.plan !== tag); commit(); return; }
    (act().cardio[k] ||= []).push({ id: uid(), type: PLAN_TO_CARDIO[s.a] || 'other', min: s.min, km: null, kcal: planKcal(s), plan: tag, note: planName(s) });
    navigator.vibrate?.(25);
    commit(); toast(`${planName(s)}, ${s.min} min ✓`);
  },
});
