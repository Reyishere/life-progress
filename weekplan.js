'use strict';
/* "Calories from my week": fill in a usual week Monday to Sunday (tap a day, tap a sport, pick how long),
   answer a few quick questions (how hard each sport is, your day outside training, your goal), and the app
   calculates the daily target with the same formula, goal speeds and safe minimum as the normal calculator.
   Works offline, no AI key needed. Texts in both languages (L2). */

// Daily life without the training: multiplier of the resting burn (BMR)
const WEEK_LIFE = {
  desk: [1.2, 'Mostly sitting', 'Většinou sedím', 'Desk job, under ~5 000 steps', 'Kancelář, do ~5 000 kroků'],
  light: [1.3, 'Some walking', 'Trochu chůze', '~5–8 000 steps a day', '~5–8 000 kroků denně'],
  feet: [1.4, 'On my feet a lot', 'Hodně na nohou', 'Shop, waiter, ~8–12 000 steps', 'Obchod, číšník, ~8–12 000 kroků'],
  physical: [1.55, 'Physical work', 'Fyzická práce', 'Building site, warehouse…', 'Stavba, sklad…'],
};
// Sports: icon, colour, name, METs for easy / medium / hard, and what easy / medium / hard means for it
const WK_LV = [['Easy', 'Lehce'], ['Medium', 'Středně'], ['Hard', 'Naplno']];
const WK_ACTS = {
  mma: ['🥊', '#ff7a59', 'MMA / boxing', 'MMA / box', [7, 9.5, 12], [['Mostly technique', 'Hlavně technika'], ['Mixed', 'Mix'], ['Hard sparring', 'Tvrdý sparing']], 'MMA', 'MMA'],
  football: ['⚽', '#a3ff5e', 'Football', 'Fotbal', [6, 8, 10], [['Casual kickabout', 'Jen tak s kámoši'], ['Training', 'Trénink'], ['Full match', 'Celý zápas']], 'Football', 'Fotbal'],
  gym: ['🏋️', '#8b87f7', 'Gym', 'Posilovna', [3.5, 5, 6.5], [['Light', 'Lehce'], ['Normal', 'Normálně'], ['Heavy, short rests', 'Naplno, krátké pauzy']], 'Gym', 'Posilka'],
  run: ['🏃', '#3dd9ff', 'Running', 'Běh', [7, 9, 11.5], [['Easy jog', 'Pomalu'], ['Steady', 'Středně'], ['Fast', 'Rychle']], 'Run', 'Běh'],
  bike: ['🚴', '#3dd9ff', 'Cycling', 'Kolo', [5, 7, 9.5], [['Easy', 'V klidu'], ['Steady', 'Středně'], ['Fast or hills', 'Rychle nebo kopce']], 'Bike', 'Kolo'],
  swim: ['🏊', '#3dd9ff', 'Swimming', 'Plavání', [5, 7, 9.5], [['Easy', 'V klidu'], ['Steady laps', 'Plynule bazény'], ['Fast', 'Rychle']], 'Swim', 'Plavání'],
  walk: ['🚶', '#ffb341', 'Walk / hike', 'Chůze / túra', [3, 4, 6], [['Slow', 'Pomalu'], ['Brisk', 'Svižně'], ['Hike, hills', 'Túra, kopce']], 'Walk', 'Chůze'],
  team: ['🏀', '#ffb341', 'Other team sport', 'Jiný týmový sport', [5, 7, 9], WK_LV, 'Team', 'Tým'],
  yoga: ['🧘', '#8b87f7', 'Yoga / stretching', 'Jóga / protažení', [2.3, 3, 4], WK_LV, 'Yoga', 'Jóga'],
  other: ['✦', '#8a8fb0', 'Other', 'Jiné', [4, 6, 8.5], WK_LV, 'Other', 'Jiné'],
};
const WK_DAYS = [['Mon', 'Po', 'Monday', 'pondělí'], ['Tue', 'Út', 'Tuesday', 'úterý'], ['Wed', 'St', 'Wednesday', 'středa'], ['Thu', 'Čt', 'Thursday', 'čtvrtek'],
  ['Fri', 'Pá', 'Friday', 'pátek'], ['Sat', 'So', 'Saturday', 'sobota'], ['Sun', 'Ne', 'Sunday', 'neděle']];
const WK_MINS = [30, 45, 60, 75, 90, 120];
const wkDay = (i, long) => L2(WK_DAYS[i][long ? 2 : 0], WK_DAYS[i][long ? 3 : 1]);
const wkName = s => s.a === 'other' && s.name ? s.name : L2(WK_ACTS[s.a][6], WK_ACTS[s.a][7]);

let wk = null; // { days: [[{ a, min, lv, name }]], sel, cur, step: week|ask|done, q, qs, life, rate, prof }
function wkFresh() {
  const p = nut().profile || {}, w = latestWeight() ?? p.weight;
  const days = Array.from({ length: 7 }, (_, i) => (p.week?.days?.[i] || []).filter(s => WK_ACTS[s.a]).map(s => ({ ...s })));
  return { days, sel: null, cur: -1, step: 'week', q: 0, qs: [], life: WEEK_LIFE[p.week?.life] ? p.week.life : 'light',
    rate: p.goal || p.rate != null ? goalRate(p) : -0.5, prof: { sex: p.sex || '', age: p.age || '', height: p.height || '', weight: w || '' } };
}
const wkKg = () => +wk.prof.weight || 75;
// Calories burned above resting during a session: (MET − 1) × kg × hours, at most 20 kcal a minute
const wkKcal = s => Math.round(Math.min(s.min * 20, (WK_ACTS[s.a][4][s.lv ?? 1] - 1) * wkKg() * s.min / 60));
const wkDayKcal = i => wk.days[i].reduce((t, s) => t + wkKcal(s), 0);
const wkBodyOk = () => { const p = wk.prof; return (p.sex === 'm' || p.sex === 'f') && p.age >= 14 && p.age <= 100 && p.height >= 120 && p.height <= 230 && p.weight >= 30 && p.weight <= 300; };

// The result: the same calculation as "Calculate daily targets", with the week's training added.
function wkResult() {
  const P = wk.prof, sex = P.sex, age = Math.round(+P.age), height = +P.height, weight = +P.weight;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161);
  const base = bmr * WEEK_LIFE[wk.life][0], weekKcal = wk.days.reduce((t, _, i) => t + wkDayKcal(i), 0), tdee = base + weekKcal / 7;
  const sessions = wk.days.flatMap((d, i) => d.map(s => ({ day: WK_DAYS[i][2], activity: `${WK_ACTS[s.a][2]}${s.a === 'other' && s.name ? ` (${s.name})` : ''}, ${WK_ACTS[s.a][5][s.lv ?? 1][0].toLowerCase()}`, minutes: s.min, kcal: wkKcal(s) })));
  const prof = { ...(nut().profile || {}), sex, age, height, weight, activity: Math.round(tdee / bmr * 1000) / 1000, rate: wk.rate,
    goal: wk.rate < 0 ? 'lose' : wk.rate > 0 ? 'gain' : 'keep', week: { days: wk.days, life: wk.life, sessions } };
  return { prof, targets: calcTargets(prof), bmr: Math.round(bmr), base: Math.round(base), weekKcal, perDay: Math.round(weekKcal / 7), tdee: Math.round(tdee) };
}

// The quick questions after the week is filled in: body (only if unknown), how hard each sport is, daily life, goal.
function wkQuestions() {
  const qs = [], seen = {};
  if (!wkBodyOk()) qs.push({ k: 'body' });
  wk.days.forEach((d, i) => d.forEach(s => { const key = s.a === 'other' ? 'other:' + (s.name || '') : s.a; (seen[key] ||= { k: 'lv', a: s.a, name: s.name, days: [] }).days.includes(i) || seen[key].days.push(i); }));
  qs.push(...Object.values(seen), { k: 'life' }, { k: 'rate' });
  return qs;
}
const wkSame = (s, q) => s.a === q.a && (s.a !== 'other' || (s.name || '') === (q.name || ''));

function wkRow(i, edit) {
  const d = wk.days[i], kc = wkDayKcal(i), max = Math.max(400, ...wk.days.map((_, j) => wkDayKcal(j)));
  const q = wk.step === 'ask' && wk.qs[wk.q]?.k === 'lv' ? wk.qs[wk.q] : null, mark = q?.days.includes(i);
  const icons = d.length ? d.map(s => `<span class="wk-ic" style="--c:${WK_ACTS[s.a][1]}">${WK_ACTS[s.a][0]}</span>`).join('') : '<span class="wk-ic wk-rest">💤</span>';
  const txt = d.length ? d.map(s => `${esc(wkName(s))} <span class="num">${s.min}</span>`).join(' · ') : `<span class="muted">${L2('Rest', 'Volno')}</span>`;
  return `<${edit ? 'button type="button" data-wk="day"' : 'div'} data-d="${i}" class="wk-row${wk.sel === i ? ' on' : ''}${mark ? ' ask' : ''}">
    <span class="wk-dn">${wkDay(i)}</span><span class="wk-ics">${icons}</span><span class="wk-txt">${txt}</span>
    ${kc ? `<span class="wk-bar"><i style="width:${Math.round(kc / max * 100)}%;background:${WK_ACTS[d[0].a][1]}"></i></span><span class="wk-kc num">+${fmtKcal(kc)}</span>` : '<span class="wk-bar"></span><span class="wk-kc"></span>'}
    ${mark ? '<span class="wk-qm">?</span>' : ''}</${edit ? 'button' : 'div'}>`;
}
function wkEditor(i) {
  const d = wk.days[i], s = d[wk.cur];
  const tray = Object.entries(WK_ACTS).map(([k, a]) => `<button type="button" class="wk-pick" data-wk="add" data-a="${k}" style="--c:${a[1]}"><span>${a[0]}</span><small>${L2(a[6], a[7])}</small></button>`).join('');
  return `<div class="wk-ed">
    ${d.length ? `<div class="wk-sess">${d.map((x, j) => `<span class="chip-btn${j === wk.cur ? ' on' : ''}" data-wk="cur" data-j="${j}">${WK_ACTS[x.a][0]} ${esc(wkName(x))} · <span class="num">${x.min}</span> min <button type="button" class="wk-x" data-wk="del" data-j="${j}" aria-label="${L2('Remove', 'Odebrat')}">×</button></span>`).join('')}</div>` : ''}
    ${s ? `${s.a === 'other' ? `<input id="wk-name" maxlength="30" placeholder="${L2('What is it? e.g. climbing', 'Co to je? např. lezení')}" value="${esc(s.name || '')}">` : ''}
      <div class="wk-mins"><span class="small muted">min</span>${WK_MINS.map(m => `<button type="button" class="chip-btn${s.min === m ? ' on' : ''}" data-wk="min" data-m="${m}"><span class="num">${m}</span></button>`).join('')}</div>` : ''}
    <div class="fr-group">${d.length ? L2('Add another', 'Přidat další') : L2('What do you do?', 'Co děláš?')}</div>
    <div class="wk-tray">${tray}</div>
    ${d.length ? `<div class="wk-copy"><span class="small muted">${L2('Same on', 'Stejně i v')}</span>${WK_DAYS.map((_, j) => j === i ? '' : `<button type="button" class="chip-btn" data-wk="copy" data-to="${j}">${wkDay(j)}</button>`).join('')}</div>` : ''}
  </div>`;
}
function wkQuestion() {
  const q = wk.qs[wk.q], n = wk.qs.length, P = wk.prof;
  const opts = (list, cur) => `<div class="wk-opts">${list.map(([v, t, sub]) => `<button type="button" class="wk-opt${cur === v ? ' on' : ''}" data-wk="ans" data-v="${v}"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`;
  let body;
  if (q.k === 'body') body = `<b>${L2('First, a bit about you', 'Nejdřív něco o tobě')}</b>
    <div class="wk-chips"><button type="button" class="chip-btn${P.sex === 'm' ? ' on' : ''}" data-wk="sex" data-v="m">${L2('Male', 'Muž')}</button><button type="button" class="chip-btn${P.sex === 'f' ? ' on' : ''}" data-wk="sex" data-v="f">${L2('Female', 'Žena')}</button></div>
    <div class="wk-body">${[['age', L2('Age', 'Věk'), ''], ['height', L2('Height', 'Výška'), 'cm'], ['weight', L2('Weight', 'Váha'), 'kg']].map(([k, l, u]) => `<label class="field"><span>${l}${u ? ` (${u})` : ''}</span><input type="number" inputmode="decimal" data-wkp="${k}" value="${esc(String(P[k] ?? ''))}"></label>`).join('')}</div>
    <button type="button" class="btn primary" data-wk="body">${L2('Next', 'Dál')}</button>`;
  else if (q.k === 'lv') {
    const a = WK_ACTS[q.a], s = wk.days.flat().find(x => wkSame(x, q)), nm = q.a === 'other' && q.name ? esc(q.name) : L2(a[2], a[3]);
    body = `<b>${a[0]} ${nm}: ${L2('how hard is it usually?', 'jak je to obvykle náročné?')}</b><span class="small muted">${q.days.map(i => wkDay(i, true)).join(', ')}</span>
      ${opts(a[5].map(([e, c], v) => [v, L2(e, c), `<span class="num">≈ ${fmtKcal(Math.round(Math.min(20, (a[4][v] - 1) * wkKg() / 60) * 60))}</span> kcal/h`]), s?.lv ?? 1)}`;
  } else if (q.k === 'life') body = `<b>${L2('Outside training, what is a usual day like?', 'Jak vypadá běžný den mimo trénink?')}</b>
    ${opts(Object.entries(WEEK_LIFE).map(([k, v]) => [k, L2(v[1], v[2]), L2(v[3], v[4])]), wk.life)}`;
  else body = `<b>${L2('What is your goal?', 'Jaký máš cíl?')}</b>
    ${opts(GOAL_RATES.map(([r, e, c]) => [r, r ? `${r < 0 ? '−' : '+'}${kgNum(r)} ${L2('kg a week', 'kg týdně')}` : L2('Keep my weight', 'Udržet váhu'), r ? L2(e, c) : '']), wk.rate)}`;
  return `<div class="wk-q"><div class="wk-qh"><span>✦ ${L2('Question', 'Otázka')} <span class="num">${wk.q + 1}/${n}</span></span>
    <span><button type="button" class="btn sm ghost" data-wk="qback">‹ ${L2('Back', 'Zpět')}</button>${q.k !== 'body' ? `<button type="button" class="btn sm ghost" data-wk="qskip">${L2('Skip', 'Přeskočit')}</button>` : ''}</span></div>${body}</div>`;
}
function wkResultHtml() {
  const r = wkResult(), t = r.targets, rate = wk.rate;
  const row = (l, v, cls = '') => `<div class="wp-r ${cls}"><span>${l}</span><b class="num">${v}</b></div>`;
  const chips = GOAL_RATES.map(([g]) => `<button type="button" class="ks-chip${g === rate ? ' on' : ''}" data-wk="rate" data-r="${g}"><b>${g ? `${g < 0 ? '−' : '+'}${kgNum(g)}` : L2('Keep', 'Udržet')}</b><small>${g ? L2('kg/wk', 'kg/týd') : '±0'}</small></button>`).join('');
  return `<div class="wk-res">
    <span class="small muted">${L2('Eat about', 'Jez asi')}</span>
    <div class="wk-big"><b class="num">${fmtKcal(t.kcal)}</b><span>${L2('kcal a day', 'kcal denně')}</span></div>
    <span class="small muted">${L2('You burn', 'Spálíš')} ≈ <b class="num">${fmtKcal(r.tdee)}</b> · ${rate ? `${rate < 0 ? '−' : '+'}${kgNum(rate)} ${L2('kg a week', 'kg týdně')}` : L2('keep your weight', 'udržet váhu')}</span>
    <div class="wp-macros small">${L2('Protein', 'Bílkoviny')} <b class="num">${t.protein} g</b> · ${L2('Carbs', 'Sacharidy')} <b class="num">${t.carbs} g</b> · ${L2('Fat', 'Tuky')} <b class="num">${t.fat} g</b></div>
    ${t.realRate > rate + 0.05 ? `<p class="small hc-msg" style="margin:0">${L2(`That is the safe minimum, so expect about −${kgNum(Math.round(t.realRate * 10) / 10)} kg per week.`, `To je bezpečné minimum, počítej asi s −${kgNum(Math.round(t.realRate * 10) / 10)} kg týdně.`)}</p>` : ''}
    <div class="ks-chips">${chips}</div>
    <details class="wk-how"><summary class="small">${L2('How it is calculated', 'Jak se to počítá')}</summary><div class="wp-rows small">
      ${row(L2('Resting burn', 'Klidový výdej'), `${fmtKcal(r.bmr)} kcal`)}
      ${row(L2(`Daily life: ${WEEK_LIFE[wk.life][1].toLowerCase()}`, `Běžný den: ${WEEK_LIFE[wk.life][2].toLowerCase()}`), `+${fmtKcal(r.base - r.bmr)} kcal`)}
      ${r.weekKcal ? row(L2(`Training: ${fmtKcal(r.weekKcal)} kcal a week ÷ 7`, `Trénink: ${fmtKcal(r.weekKcal)} kcal týdně ÷ 7`), `+${fmtKcal(r.perDay)} kcal`) : ''}
      ${row(L2('You burn about', 'Spálíš asi'), `${fmtKcal(r.tdee)} kcal`, 'wp-sum')}
      ${rate ? row(L2(`Goal ${rate < 0 ? '−' : '+'}${kgNum(rate)} kg per week`, `Cíl ${rate < 0 ? '−' : '+'}${kgNum(rate)} kg týdně`), `${t.kcal - r.tdee > 0 ? '+' : '−'}${fmtKcal(Math.abs(t.kcal - r.tdee))} kcal`) : ''}
    </div><p class="small muted" style="margin:6px 0 0">${L2('An estimate: weigh yourself for 2–3 weeks and adjust if the scale moves faster or slower.', 'Je to odhad: 2–3 týdny se važ a uprav, když váha jde rychleji nebo pomaleji.')}</p></details>
  </div>`;
}
function wkRender() {
  const d = $('#modal'), st = wk.step, perDay = Math.round(wk.days.reduce((t, _, i) => t + wkDayKcal(i), 0) / 7);
  delete d.dataset.ks; d.dataset.wk = '1';
  d.innerHTML = `<div class="form no-tr wk-sheet">
    <h2>✦ ${L2('Calories from my week', 'Kalorie podle mého týdne')}</h2>
    ${st === 'week' ? `<p class="small muted" style="margin:0">${L2('Tap a day and pick what you do. Leave rest days empty.', 'Klepni na den a vyber, co děláš. Dny volna nech prázdné.')}</p>` : ''}
    ${st === 'ask' ? wkQuestion() : ''}
    ${st === 'done' ? wkResultHtml() : ''}
    <div class="wk-list">${WK_DAYS.map((_, i) => wkRow(i, st === 'week') + (st === 'week' && wk.sel === i ? wkEditor(i) : '')).join('')}</div>
    ${st === 'week' ? `<p class="small muted wk-sum">${perDay ? L2(`Training adds about <b class="num">+${fmtKcal(perDay)}</b> kcal a day`, `Trénink přidá asi <b class="num">+${fmtKcal(perDay)}</b> kcal denně`) : L2('No training yet: that is fine too.', 'Zatím žádný trénink: i to je v pořádku.')}</p>` : ''}
    <div class="form-actions">
      ${st === 'done' ? `<button type="button" class="btn ghost" data-wk="edit" style="margin-right:auto">${L2('Edit week', 'Upravit týden')}</button>` : ''}
      <button type="button" class="btn ghost" data-wk="close">${L2('Close', 'Zavřít')}</button>
      ${st === 'week' ? `<button type="button" class="btn primary" data-wk="next">${L2('Next', 'Dál')} ›</button>` : ''}
      ${st === 'done' ? `<button type="button" class="btn primary" data-wk="use">${L2('Use', 'Použít')}</button>` : ''}
    </div></div>`;
  if (!d.open) d.showModal();
  const nm = $('#wk-name', d);
  if (nm) { nm.addEventListener('input', () => { const s = wk.days[wk.sel]?.[wk.cur]; if (s) s.name = nm.value.trim(); }); if (!nm.value) autoFocus?.(nm); }
  d.querySelectorAll('[data-wkp]').forEach(inp => inp.addEventListener('input', () => { wk.prof[inp.dataset.wkp] = inp.value === '' ? '' : +inp.value.replace(',', '.'); }));
}
function wkNext() { wk.q++; if (wk.q >= wk.qs.length) wk.step = 'done'; wkRender(); }
function weekPlanOpen() { wk ||= wkFresh(); if (wk.step !== 'week' && wk.step !== 'done') wk.step = 'week'; wkRender(); }
$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-wk]'), d = $('#modal');
  if (!el || !d.dataset.wk) return;
  const a = el.dataset.wk, day = wk.days[wk.sel];
  if (a === 'day') { const i = +el.dataset.d; wk.sel = wk.sel === i ? null : i; wk.cur = wk.sel == null ? -1 : wk.days[i].length - 1; }
  else if (a === 'add') { day.push({ a: el.dataset.a, min: day.at(-1)?.min || 60, lv: 1 }); wk.cur = day.length - 1; }
  else if (a === 'cur') { if (e.target.closest('.wk-x')) return; wk.cur = +el.dataset.j; }
  else if (a === 'del') { day.splice(+el.dataset.j, 1); wk.cur = day.length - 1; }
  else if (a === 'min') { if (day[wk.cur]) day[wk.cur].min = +el.dataset.m; }
  else if (a === 'copy') { const to = +el.dataset.to; wk.days[to] = day.map(s => ({ ...s })); toast(L2(`Copied to ${wkDay(to, true)}`, `Zkopírováno: ${wkDay(to, true)}`), 1400); }
  else if (a === 'next') { wk.sel = null; wk.qs = wkQuestions(); wk.q = 0; wk.step = 'ask'; }
  else if (a === 'qback') { if (wk.q > 0) wk.q--; else wk.step = 'week'; }
  else if (a === 'qskip') { wkNext(); return; }
  else if (a === 'sex') wk.prof.sex = el.dataset.v;
  else if (a === 'body') { if (!wkBodyOk()) { toast(L2('Fill in all four: sex, age, height and weight.', 'Vyplň všechny čtyři: pohlaví, věk, výšku a váhu.')); return; } wkNext(); return; }
  else if (a === 'ans') {
    const q = wk.qs[wk.q], v = el.dataset.v;
    if (q.k === 'lv') wk.days.forEach(dd => dd.forEach(s => { if (wkSame(s, q)) s.lv = +v; }));
    else if (q.k === 'life') wk.life = v;
    else wk.rate = +v;
    wkNext(); return;
  }
  else if (a === 'rate') wk.rate = +el.dataset.r;
  else if (a === 'edit') { wk.step = 'week'; }
  else if (a === 'close') { d.close(); return; }
  else if (a === 'use') {
    const r = wkResult(), n = nut();
    n.profile = r.prof; n.targets = r.targets;
    if (!n.weight[dkey()]) n.weight[dkey()] = r.prof.weight;
    d.close(); commit();
    toast(L2(`Targets set: ${fmtKcal(r.targets.kcal)} kcal per day`, `Cíle nastaveny: ${fmtKcal(r.targets.kcal)} kcal denně`));
    wk = null; return;
  }
  wkRender();
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) delete $('#modal').dataset.wk; }); // (ignore if reopened meanwhile)
actions['week-plan'] = () => weekPlanOpen();

/* ---------- Daily calories: change the goal quickly ---------- */
// − / + and a slider for the number, goal-speed chips when your burn is known, and the bigger tools.
let ks = null; // { kcal, rate }
const ksBurn = () => { const n = nut(), p = n.profile; return n.targets?.tdee || (p?.weight && p.height && p.age ? calcTargets(p).tdee : null); };
const ksFloor = () => nut().profile?.sex === 'f' ? 1200 : 1500;
function ksMacros(kcal) {
  const n = nut(), w = latestWeight() ?? n.profile?.weight, burn = ksBurn();
  const goal = burn ? (kcal < burn - 100 ? 'lose' : kcal > burn + 100 ? 'gain' : 'keep') : n.profile?.goal;
  return dietMacros(currentDiet(), kcal, w, goal);
}
function ksInfo(kcal) {
  const burn = ksBurn();
  if (!burn) return L2('Tip: recalculate from your body or week once, then this shows how fast you lose or gain.', 'Tip: jednou si to spočítej podle těla nebo týdne a tady uvidíš, jak rychle hubneš nebo přibíráš.');
  const wk = Math.round((kcal - burn) * 7 / KCAL_PER_KG * 100) / 100;
  const speed = Math.abs(wk) < 0.1 ? L2('about keeps your weight', 'zhruba udrží váhu') : `${wk < 0 ? '−' : '+'}${kgNum(Math.round(Math.abs(wk) * 10) / 10)} ${L2('kg per week', 'kg týdně')}`;
  return L2(`You burn about ${fmtKcal(burn)} kcal a day, so this is ${speed}.`, `Spálíš asi ${fmtKcal(burn)} kcal denně, takže je to ${speed}.`);
}
function kcalSheet() {
  const n = nut(), t = n.targets, burn = ksBurn();
  ks = { kcal: t?.kcal || 2000, rate: null };
  const d = $('#modal');
  const chips = burn ? GOAL_RATES.map(([r]) => {
    const k = Math.round(Math.max(r < 0 ? ksFloor() : 0, burn + r * KCAL_PER_KG / 7) / 10) * 10;
    return `<button type="button" class="ks-chip" data-ks="rate" data-r="${r}" data-k="${k}"><b>${r ? `${r < 0 ? '−' : '+'}${kgNum(r)}` : L2('Keep', 'Udržet')}</b><small class="num">${fmtKcal(k)}</small></button>`;
  }).join('') : '';
  delete d.dataset.wk; d.dataset.ks = '1';
  d.innerHTML = `<div class="form no-tr ks-sheet">
    <h2>🎯 ${L2('Daily calories', 'Denní kalorie')}</h2>
    <div class="ks-num"><button type="button" class="ks-pm" data-ks="minus" aria-label="−50">−</button>
      <div><b class="num" id="ks-k">${fmtKcal(ks.kcal)}</b><span>${L2('kcal per day', 'kcal denně')}</span></div>
      <button type="button" class="ks-pm" data-ks="plus" aria-label="+50">+</button></div>
    <input type="range" id="ks-range" min="1000" max="5000" step="10" value="${ks.kcal}" aria-label="${L2('Calories', 'Kalorie')}">
    <p class="small muted ks-mac" id="ks-mac"></p>
    <p class="small ks-info" id="ks-info"></p>
    ${chips ? `<div><div class="fr-group">${L2('Or pick a speed (kg per week)', 'Nebo vyber tempo (kg týdně)')}</div><div class="ks-chips">${chips}</div></div>` : ''}
    <div class="ks-tools">
      <button type="button" class="wp-entry" data-ks="week"><b>✦ ${L2('Calories from my week', 'Kalorie podle mého týdne')}</b><span class="small muted">${L2('Fill in your training week, it works it out', 'Vyplň svůj tréninkový týden a spočítá to')}</span></button>
      <div class="row" style="gap:8px"><button type="button" class="btn sm" data-ks="body">${L2('Recalculate from my body', 'Přepočítat podle těla')}</button><button type="button" class="btn sm ghost" data-ks="manual">${L2('Exact grams', 'Přesné gramy')}</button></div>
    </div>
    <div class="form-actions"><button type="button" class="btn ghost" data-ks="close">${L2('Cancel', 'Zrušit')}</button><button type="button" class="btn primary" data-ks="save">${L2('Save', 'Uložit')}</button></div>
  </div>`;
  if (!d.open) d.showModal();
  $('#ks-range', d).addEventListener('input', e => ksSet(+e.target.value));
  ksSet(ks.kcal);
}
function ksSet(kcal, rate = null) {
  ks.kcal = Math.max(1000, Math.min(5000, Math.round(kcal / 10) * 10)); ks.rate = rate;
  const m = ksMacros(ks.kcal), d = $('#modal');
  $('#ks-k', d).textContent = fmtKcal(ks.kcal);
  if (+$('#ks-range', d).value !== ks.kcal) $('#ks-range', d).value = ks.kcal;
  $('#ks-mac', d).innerHTML = `${L2('Protein', 'Bílkoviny')} <b class="num">${m.protein} g</b> · ${L2('Carbs', 'Sacharidy')} <b class="num">${m.carbs} g</b> · ${L2('Fat', 'Tuky')} <b class="num">${m.fat} g</b>`;
  $('#ks-info', d).textContent = ksInfo(ks.kcal);
  $('#ks-info', d).classList.toggle('warn', ks.kcal < ksFloor());
  if (ks.kcal < ksFloor()) $('#ks-info', d).textContent += ' ' + L2(`Below ${fmtKcal(ksFloor())} kcal is hard to keep up healthily.`, `Pod ${fmtKcal(ksFloor())} kcal se to zdravě vydržet nedá.`);
  d.querySelectorAll('.ks-chip').forEach(c => c.classList.toggle('on', +c.dataset.k === ks.kcal && (rate == null || +c.dataset.r === rate)));
}
$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-ks]'), d = $('#modal');
  if (!el || !d.dataset.ks) return;
  const a = el.dataset.ks;
  if (a === 'minus') ksSet(ks.kcal - 50);
  else if (a === 'plus') ksSet(ks.kcal + 50);
  else if (a === 'rate') ksSet(+el.dataset.k, +el.dataset.r);
  else if (a === 'close') d.close();
  else if (a === 'week') { d.close(); weekPlanOpen(); }
  else if (a === 'body') { d.close(); targetsForm(); }
  else if (a === 'manual') { d.close(); targetsManual(); }
  else if (a === 'save') {
    const n = nut(), m = ksMacros(ks.kcal);
    n.targets = { ...(n.targets || {}), kcal: ks.kcal, ...m, tdee: ksBurn() || n.targets?.tdee };
    if (ks.rate != null && n.profile) { n.profile.rate = ks.rate; n.profile.goal = ks.rate < 0 ? 'lose' : ks.rate > 0 ? 'gain' : 'keep'; }
    d.close(); commit();
    toast(L2(`Goal: ${fmtKcal(ks.kcal)} kcal per day`, `Cíl: ${fmtKcal(ks.kcal)} kcal denně`));
  }
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) delete $('#modal').dataset.ks; });
actions['kcal-goal'] = () => kcalSheet();
