'use strict';
/* Food page (new design) and food ratings.
   - Ratings: every food gets a grade A–E (and /10) worked out from its numbers and your goal: protein for its calories,
     how calorie-dense it is, how fatty, and how much of the day it uses. Instant, free, works offline.
   - Food page: the calorie ring (eaten / goal) with protein, carbs and fat, a tip for the next meal, and open meal
     cards where every food shows its grade, macros (coloured dots) and kcal.
   - Tip: written by the cheapest AI model when an API key is set (cached until you log something), otherwise a
     built-in suggestion picked from what still fits. Texts in both languages (L2). */

/* ---------- Ratings ---------- */
const GRADES = [[9, 'A'], [7, 'B'], [5, 'C'], [3, 'D'], [0, 'E']];
const gradeOf = s => GRADES.find(([min]) => s >= min)[1];
const goalLine = () => {
  const r = nut().profile ? goalRate(nut().profile) : 0, n = String(Math.abs(r)).replace('.', LANG === 'cs' ? ',' : '.');
  return r < 0 ? L2(`You're losing ${n} kg a week`, `Hubneš ${n} kg týdně`) : r > 0 ? L2(`You're gaining ${n} kg a week`, `Nabíráš ${n} kg týdně`) : L2('You want to keep your weight', 'Chceš si udržet váhu');
};
// it: { kcal, protein, carbs, fat, grams }. before: day totals before this food (only when adding), or null.
function rateFood(it, k = foodDate, before = null) {
  const kcal = it.kcal || 0;
  if (kcal < 25) return null; // water, black coffee, spices: nothing to rate
  const t = dayTargets(k), rate = nut().profile ? goalRate(nut().profile) : 0;
  const p = it.protein || 0, pShare = p * 4 / kcal, fShare = (it.fat || 0) * 9 / kcal;
  const dens = it.grams > 0 ? kcal / it.grams * 100 : 0, dayShare = t?.kcal ? kcal / t.kcal : 0;
  let s = 6;
  const plus = [], minus = [];
  if (pShare >= 0.3) { s += 2; plus.push(L2('Lots of protein for its calories', 'Hodně bílkovin na své kalorie')); }
  else if (pShare >= 0.2) s += 1;
  else if (pShare < 0.08 && kcal > 120) s -= 1; // (said in the protein line)
  const lose = rate < 0, gain = rate > 0;
  if (pShare >= 0.12 && fShare <= 0.35) s += 1; // balanced: some protein, not fatty
  if (pShare >= 0.25) { /* protein foods aren't marked down for being dense (whey, chicken, cheese) */ }
  else if (dens > 450) { s -= lose ? 2 : 1; minus.push(L2(`Calorie-dense: ${fmtKcal(dens)} kcal per 100 g`, `Hodně kalorické: ${fmtKcal(dens)} kcal na 100 g`)); }
  else if (dens > 300) { if (lose && pShare < 0.12) s -= 1; }
  else if (dens > 0 && dens < 150 && !gain) { s += 1; plus.push(L2('Light: few calories per 100 g', 'Lehké: málo kalorií na 100 g')); }
  if (fShare > 0.55 && kcal > 150) { s -= 1; minus.push(L2('Mostly fat', 'Hlavně tuk')); }
  if (dayShare > 0.6) { s -= lose ? 2 : 1; minus.push(L2(`A big part of your day (${Math.round(dayShare * 100)} %)`, `Velká část dne (${Math.round(dayShare * 100)} %)`)); }
  else if (dayShare > 0.45 && lose) { s -= 1; minus.push(L2(`A big part of your day (${Math.round(dayShare * 100)} %)`, `Velká část dne (${Math.round(dayShare * 100)} %)`)); }
  const tgt = dayTargets(k), overBy = tgt && before ? before.kcal + kcal - tgt.kcal : 0;
  if (overBy > 0) s -= overBy > 300 ? (lose ? 3 : 2) : 1; // adding this goes past today's goal
  s = Math.max(1, Math.min(10, s));
  const g = gradeOf(s);
  const head = { A: L2('Great fit for your goal', 'Skvěle sedí k tvému cíli'), B: L2('Good fit for today', 'Dobře sedí do dneška'), C: L2('Okay in moderation', 'V pořádku s mírou'),
    D: L2('Not great for your goal', 'K tvému cíli moc nesedí'), E: L2('Poor fit for your goal', 'K tvému cíli nesedí') }[g];
  // The points: protein, calories left (when adding), then what's good or to watch.
  const pts = [];
  const pLeft = t && before ? Math.max(0, t.protein - before.protein) : null;
  pts.push({ ok: pShare >= 0.15, text: pLeft ? L2(`${r1(p)} g protein, ${Math.min(100, Math.round(p / Math.max(1, pLeft) * 100))} % of what's still missing today`, `${r1(p)} g bílkovin, ${Math.min(100, Math.round(p / Math.max(1, pLeft) * 100))} % toho, co dnes ještě chybí`)
    : L2(`${r1(p)} g protein (${Math.round(pShare * 100)} % of its calories)`, `${r1(p)} g bílkovin (${Math.round(pShare * 100)} % jeho kalorií)`) });
  if (t && before) {
    const left = Math.round(t.kcal - before.kcal - kcal);
    pts.push(left >= 0 ? { ok: true, text: L2(`After this you still have ${fmtKcal(left)} kcal left`, `Potom ti zbyde ještě ${fmtKcal(left)} kcal`) }
      : { ok: false, text: L2(`This puts you ${fmtKcal(-left)} kcal over today's goal`, `Tímhle dnešní cíl překročíš o ${fmtKcal(-left)} kcal`) });
  }
  plus.slice(0, 1).forEach(x => pts.push({ ok: true, text: x }));
  minus.slice(0, 2).forEach(x => pts.push({ ok: false, text: x }));
  // One tip: what would make it better.
  const half = Math.round(kcal / 2);
  const tip = g === 'A' ? L2('A good choice, keep it up', 'Dobrá volba, jen tak dál')
    : dayShare > 0.45 ? L2(`Try half a portion (about ${fmtKcal(half)} kcal)`, `Zkus půl porce (asi ${fmtKcal(half)} kcal)`)
    : pShare < 0.12 && dens > 300 ? L2('Have a smaller piece and add a protein food (skyr, ham, eggs)', 'Dej si menší kousek a přidej něco s bílkovinami (skyr, šunka, vejce)')
    : fShare > 0.55 ? L2('Pick a leaner version if there is one', 'Vyber libovější verzi, pokud je')
    : pShare < 0.15 ? L2('Add something with protein to it', 'Přidej k tomu něco s bílkovinami')
    : L2('Fine as it is', 'V pohodě, jak to je');
  return { s, g, head, pts, tip };
}
const gradeChip = (r, attrs = '') => r ? `<span class="gr gr-${r.g}" ${attrs}>${r.g}</span>` : '<span class="gr gr-none"></span>';
// Day grade: the foods' scores weighted by their calories.
function dayGrade(k) {
  let w = 0, sum = 0;
  for (const e of dayEntries(k)) { const r = rateFood(e, k); if (r) { w += e.kcal; sum += r.s * e.kcal; } }
  return w ? { s: sum / w, g: gradeOf(sum / w) } : null;
}
// One meal's grade (its foods' scores weighted by calories), used on Today and Food.
function mealGrade(k, id) {
  let w = 0, sum = 0;
  for (const e of dayEntries(k)) if (e.meal === id) { const r = rateFood(e, k); if (r) { w += e.kcal; sum += r.s * e.kcal; } }
  return w ? gradeOf(sum / w) : null;
}
// The rating card: shown while adding a food (R1) and when you tap a grade in your meals (R2).
function ratingCardHtml(r) {
  if (!r) return '';
  return `<div class="rate-card gr-b-${r.g} no-tr">
    <div class="rc-top"><span class="rc-grade gr-${r.g}"><b>${r.g}</b><small>${r.s}/10</small></span><span><b>${r.head}</b><span class="small muted">${goalLine()}</span></span></div>
    ${r.pts.map(x => `<div class="rc-pt"><i class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✓' : '!'}</i><span>${x.text}</span></div>`).join('')}
    <div class="rc-pt tip"><i>✦</i><span>${r.tip}</span></div>
  </div>`;
}
function openRatingSheet(id) {
  const e = dayEntries(foodDate).find(x => x.id === id), r = e && rateFood(e, foodDate);
  if (!r) return;
  const d = $('#modal');
  if (d.open) d.close();
  d.dataset.fr = id;
  d.innerHTML = `<div class="form no-tr">
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="row" style="flex-wrap:nowrap"><h2 style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</h2><span class="spacer"></span><button type="button" class="icon-btn" data-fr="close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    <div class="small muted">${r1(e.grams)} g · ${fmtKcal(e.kcal)} kcal · P ${r1(e.protein)} · C ${r1(e.carbs)} · F ${r1(e.fat)} g</div>
    ${ratingCardHtml(r)}
    <div class="row" style="gap:8px"><button type="button" class="btn" data-fr="edit">${icon('edit')} ${L2('Change amount', 'Změnit množství')}</button>
      <button type="button" class="btn" data-fr="coach">${icon('sparkles')} ${L2('Ask the coach', 'Zeptat se kouče')}</button></div>
  </div>`;
  d.showModal();
}
$('#modal').addEventListener('click', ev => {
  const el = ev.target.closest('[data-fr]'), d = $('#modal');
  if (!el || !d.dataset.fr) return;
  const id = d.dataset.fr, a = el.dataset.fr;
  if (a === 'close') d.close();
  else if (a === 'edit') { d.close(); delete d.dataset.fr; actions['food-edit']({ id }); }
  else if (a === 'coach') {
    const e = dayEntries(foodDate).find(x => x.id === id);
    d.close();
    if (e) { coachDraft = L2(`I had ${e.name} (${r1(e.grams)} g, ${fmtKcal(e.kcal)} kcal). How does it fit my goal, and what would be a better option next time?`, `Dal jsem si ${e.name} (${r1(e.grams)} g, ${fmtKcal(e.kcal)} kcal). Jak to sedí k mému cíli a co by bylo příště lepší?`); }
    location.hash = '#coach';
  }
});
$('#modal').addEventListener('close', () => { if (!$('#modal').open) delete $('#modal').dataset.fr; });

/* ---------- Tip for the next meal ---------- */
const TIP_IDEAS = [
  { en: 'Chicken, rice and vegetables', cs: 'Kuře, rýže a zelenina', g: 400, kcal: 560, p: 45, c: 65, f: 12, main: true },
  { en: 'Salmon, potatoes and salad', cs: 'Losos, brambory a salát', g: 420, kcal: 600, p: 38, c: 50, f: 25, main: true },
  { en: 'Turkey wrap with vegetables', cs: 'Krůtí wrap se zeleninou', g: 300, kcal: 450, p: 35, c: 45, f: 14, main: true },
  { en: 'Tuna salad with egg', cs: 'Tuňákový salát s vejcem', g: 320, kcal: 330, p: 35, c: 10, f: 16, main: true },
  { en: 'Lentil soup with bread', cs: 'Čočková polévka s chlebem', g: 450, kcal: 420, p: 22, c: 60, f: 9, main: true },
  { en: '3 eggs with wholegrain bread', cs: '3 vejce s celozrnným chlebem', g: 250, kcal: 420, p: 26, c: 30, f: 21, main: true },
  { en: 'Oats with skyr and berries', cs: 'Ovesné vločky se skyrem a ovocem', g: 350, kcal: 450, p: 30, c: 60, f: 9, main: true, morning: true },
  { en: 'Skyr with berries', cs: 'Skyr s ovocem', g: 250, kcal: 190, p: 25, c: 20, f: 1 },
  { en: 'Cottage cheese with an apple', cs: 'Cottage s jablkem', g: 330, kcal: 260, p: 25, c: 25, f: 9 },
  { en: 'Protein shake and a banana', cs: 'Proteinový koktejl a banán', g: 420, kcal: 230, p: 27, c: 28, f: 2 },
  { en: 'Ham, cucumber and a slice of bread', cs: 'Šunka, okurka a krajíc chleba', g: 200, kcal: 220, p: 18, c: 22, f: 6 },
];
let tipSeed = 0, tipBusy = false, tipOpen = false; // the tip is closed until you tap it (then the AI is asked)
// Which meal comes next today (null when the day is done or it isn't today).
function nextMeal(k) {
  if (k !== dkey()) return null;
  const h = new Date().getHours() + new Date().getMinutes() / 60, has = id => dayEntries(k).some(e => e.meal === id);
  const order = ['breakfast', 'lunch', 'snack', 'dinner'];
  let i = h < 10.5 ? 0 : h < 14.5 ? 1 : h < 17 ? 2 : 3;
  while (i < 3 && has(order[i])) i++;
  if (i === 3 && has('dinner')) return h < 21 ? 'snack' : null;
  return order[i];
}
function tipContext(k) {
  const t = dayTargets(k), tot = dayTotals(k), meal = nextMeal(k);
  if (!t || !meal) return null;
  const left = Math.round(t.kcal - tot.kcal), pLeft = Math.max(0, Math.round(t.protein - tot.protein));
  const train = typeof planSessions === 'function' ? planSessions(k).filter((s, i) => !isSkipped(k, i) && !planDone(k, i)) : [];
  return { k, t, tot, meal, left, pLeft, train, key: `${k}|${meal}|${dayEntries(k).length}|${Math.round(left / 50)}` };
}
function localTip(x) {
  if (x.left < 150) return { text: L2("You're at your goal for today. Hungry? Vegetables, a pickle or tea are almost free.", 'Na dnešní cíl máš splněno. Hlad? Zelenina, okurka nebo čaj skoro nic nestojí.'), food: null };
  const snack = x.meal === 'snack', max = snack ? Math.min(x.left, 320) : x.left * 0.9, min = snack ? 0 : Math.min(x.left * 0.35, 350);
  let ok = TIP_IDEAS.filter(i => (snack ? !i.main : i.main) && i.kcal <= max && i.kcal >= min && (x.meal === 'breakfast' || !i.morning));
  if (!ok.length) ok = TIP_IDEAS.filter(i => i.kcal <= x.left).sort((a, b) => b.p / b.kcal - a.p / a.kcal);
  if (!ok.length) return { text: L2(`${fmtKcal(x.left)} kcal left: keep it light.`, `Zbývá ${fmtKcal(x.left)} kcal: dej si něco lehkého.`), food: null };
  ok.sort((a, b) => (x.pLeft > 30 ? b.p / b.kcal - a.p / a.kcal : 0) || a.kcal - b.kcal);
  const i = ok[tipSeed % ok.length], name = L2(i.en, i.cs);
  const tr = x.train[0] ? L2(` Good before ${planName(x.train[0])}.`, ` Hodí se před tréninkem (${planName(x.train[0])}).`) : '';
  return { text: L2(`You need ${x.pLeft} g protein and have ${fmtKcal(x.left)} kcal left. ${name} (~${fmtKcal(i.kcal)} kcal, ${i.p} g protein) fits well.${tr}`,
    `Potřebuješ ${x.pLeft} g bílkovin a zbývá ti ${fmtKcal(x.left)} kcal. ${name} (~${fmtKcal(i.kcal)} kcal, ${i.p} g bílkovin) se hodí.${tr}`),
    food: { name, grams: i.g, kcal: i.kcal, protein: i.p, carbs: i.c, fat: i.f } };
}
const TIP_SCHEMA = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    food: { type: 'object', properties: { name: { type: 'string' }, grams: { type: 'number' }, kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' } },
      required: ['name', 'grams', 'kcal', 'protein', 'carbs', 'fat'], additionalProperties: false },
  },
  required: ['text', 'food'], additionalProperties: false,
};
// The AI tip (Claude Haiku, a fraction of a cent), kept until you log something or the next meal changes.
async function aiTip(x, fresh = false) {
  if (tipBusy || !getKey()) return;
  tipBusy = true;
  const n = nut(), prev = n.tip?.key?.split('|').slice(0, 2).join('|') === x.key.split('|').slice(0, 2).join('|') ? n.tip.text : '';
  try {
    const eaten = dayEntries(x.k).map(e => `${e.name} ${Math.round(e.grams)} g`).join(', ') || 'nothing yet';
    const msg = await callClaude({
      modelId: 'claude-haiku-5-5', effort: 'low', onText: () => {},
      system: 'You suggest one concrete next meal for a food diary app. Reply with a short friendly tip (max 2 sentences: what to eat and why it fits) and the suggested food with realistic numbers for the portion. Prefer simple, common foods (the user is in Czechia).',
      messages: [{ role: 'user', content: `Next meal: ${x.meal}. Left today: ${x.left} kcal, ${x.pLeft} g protein. Eaten today: ${eaten}. Goal: ${goalLine()}.${x.train[0] ? ` Training today: ${planName(x.train[0])} ${x.train[0].min} min.` : ''}${fresh && prev ? ` Suggest something different from: "${prev}".` : ''}` }],
      format: { type: 'json_schema', schema: TIP_SCHEMA },
    });
    const d = JSON.parse(textOf(msg.content));
    if (d?.text && d.food?.kcal > 0) { n.tip = { key: x.key, text: d.text, food: d.food }; save(); }
  } catch (e) { console.warn('Tip failed: ' + e.message); }
  tipBusy = false;
  if (route() === 'food' && !$('#modal').open) render();
}
const MEAL_WORD = { breakfast: ['breakfast', 'snídani'], lunch: ['lunch', 'oběd'], snack: ['a snack', 'svačinu'], dinner: ['dinner', 'večeři'] };
function tipCardHtml(k) {
  const x = tipContext(k);
  if (!x) return '';
  const mw = L2(...MEAL_WORD[x.meal]);
  if (!tipOpen) return `<button type="button" class="tip-bar no-tr" data-action="tip-open"><span>✦ ${L2(`What should I eat for ${mw}?`, `Co si dát na ${mw}?`)}</span>${icon('right', 'chev')}</button>`;
  const n = nut(), useAi = getKey() && n.tip?.key === x.key;
  const tip = useAi ? n.tip : localTip(x);
  if (getKey() && !useAi && !tipBusy) setTimeout(() => aiTip(x), 0);
  const waiting = getKey() && !useAi; // the AI tip is on its way: show the quick one meanwhile
  return `<div class="card tip-card no-tr">
    <div class="row" style="flex-wrap:nowrap"><span class="tip-h">✦ ${L2('For', 'Na')} ${mw}</span><span class="spacer"></span>
      <button type="button" class="tip-new" data-action="tip-new" ${tipBusy ? 'disabled' : ''}>${tipBusy ? '…' : '↻ ' + L2('new idea', 'jiný nápad')}</button>
      <button type="button" class="tip-x" data-action="tip-close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    <p class="${waiting ? 'tip-wait' : ''}">${esc(tip.text)}</p>
    ${tip.food ? `<button type="button" class="tip-add" data-action="tip-add" data-meal="${x.meal}">${icon('plus')} ${L2('Add to', 'Přidat na')} ${mw}</button>` : ''}
  </div>`;
}

/* ---------- Food page ---------- */
const MEAL_COL = { A: '#a3ff5e', B: '#d6ff5e', C: '#ffb341', D: '#ff8a3d', E: '#ff5c7a' };
function foodRing(k) {
  const t = dayTargets(k), tot = dayTotals(k), R = 34, L = 2 * Math.PI * R;
  const p = t ? Math.min(1, tot.kcal / t.kcal) : 0, over = t && tot.kcal > t.kcal;
  const macro = (id, l, col) => {
    const e = tot[id], g = t?.[id];
    return `<div class="fr-m"><span style="color:${col}">${l}</span><b class="num">${Math.round(e)}<small> / ${g ?? '–'} g</small></b><span class="fr-mb"><i style="width:${g ? Math.min(100, e / g * 100).toFixed(1) : 0}%;background:${col}"></i></span></div>`;
  };
  return `<div class="card food-ring no-tr">
    <button type="button" class="fr-tap" data-action="kcal-goal" aria-label="${L2('Change goal', 'Změnit cíl')}">
      <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${R}" class="fr-track"/>
        ${p > 0 ? `<circle cx="42" cy="42" r="${R}" class="fr-fill ${over ? 'over' : ''}" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 42 42)"/>` : ''}</svg>
      <span class="fr-c"><b class="num">${fmtKcal(tot.kcal)}</b><small class="num">${t ? `/ ${fmtKcal(t.kcal)} kcal` : L2('kcal · set a goal ›', 'kcal · nastav cíl ›')}</small>
        ${over ? `<em class="num">${fmtKcal(tot.kcal - t.kcal)} ${L2('over', 'navíc')}</em>` : ''}</span>
    </button>
    <div class="fr-ms">${macro('protein', L2('Protein', 'Bílkoviny'), '#a3ff5e')}${macro('carbs', L2('Carbs', 'Sacharidy'), '#3dd9ff')}${macro('fat', L2('Fat', 'Tuky'), '#ffb341')}</div>
    ${t ? `<div class="fr-tools">${t.burn != null && usualWeek?.() ? `<span class="small muted">${t.burn ? L2('Training day', 'Tréninkový den') : L2('Rest day', 'Den volna')}</span>` : ''}<span class="spacer"></span>${dietBar(k, false).replace('class="diet-bar no-tr"', 'class="diet-bar no-tr fr-diet"')}</div>` : ''}
  </div>`;
}
function mealCardHtml(k, id, label, icn, es, total) {
  const mt = es.reduce((s, e) => s + e.kcal, 0), share = total ? Math.round(mt / total * 100) : 0;
  const mr = (() => { let w = 0, s = 0; es.forEach(e => { const r = rateFood(e, k); if (r) { w += e.kcal; s += r.s * e.kcal; } }); return w ? gradeOf(s / w) : null; })();
  const first = es.find(e => e.t)?.t;
  return `<div class="card meal-card no-tr">
    <div class="mc-head"><span class="mc-name">${icn} <b>${tr(label)}</b>${first ? ` <span class="small muted num">${esc(first)}</span>` : ''}</span><span class="spacer"></span>
      <button class="icon-btn mc-icon" title="${L2('Save as a meal for quick re-use', 'Uložit jako jídlo na příště')}" data-action="food-save-meal" data-id="${id}">☆</button>
      ${id !== 'drinks' ? `<button class="icon-btn mc-icon mc-plus" aria-label="${L2('Add', 'Přidat')}" data-action="food-add-meal" data-id="${id}">${icon('plus')}</button>` : ''}</div>
    <div class="mc-sum"><span class="mc-bar"><i style="width:${share}%;background:${MEAL_COL[mr] || '#a3ff5e'}"></i></span><span class="small muted num">${fmtKcal(mt)} kcal · ${share} %</span></div>
    ${es.map(e => {
      const r = rateFood(e, k);
      return `<div class="fd-row">
        ${r ? `<button type="button" class="gr gr-${r.g}" data-action="food-rate" data-id="${e.id}" aria-label="${L2('Rating', 'Hodnocení')} ${r.g}">${r.g}</button>` : '<span class="gr gr-none"></span>'}
        <button type="button" class="fd-main" data-action="food-edit" data-id="${e.id}">
          <span class="fd-name">${esc(e.name)}${e.grams ? ` <span class="muted num">${r1(e.grams)} ${e.waterId ? 'ml' : 'g'}</span>` : ''}</span>
          <span class="fd-mac num"><i class="dp"></i>${r1(e.protein)} g<i class="dc"></i>${r1(e.carbs)} g<i class="df"></i>${r1(e.fat)} g</span>
        </button>
        <span class="fd-kcal num">${fmtKcal(e.kcal)} kcal</span>
      </div>`;
    }).join('')}
  </div>`;
}
const foodAfter = views.food.after;
views.food = () => {
  const k = foodDate, entries = dayEntries(k), tot = dayTotals(k), dg = dayGrade(k);
  const yest = dkey(addDays(parseKey(k), -1));
  return `
  <div class="page-head food-head no-tr"><div><h1>${L2('Food', 'Jídlo')}</h1></div>
    ${dg ? `<span class="gr gr-${dg.g} gr-day" title="${L2('Day grade', 'Známka dne')}">${dg.g}</span>` : ''}</div>
  ${weekStrip('food')}
  ${foodRing(k)}
  ${tipCardHtml(k)}
  <div class="food-meals">
    ${MEALS.map(([id, label, icn]) => {
      const es = entries.filter(e => e.meal === id).sort((a, b) => (a.t || '').localeCompare(b.t || ''));
      if (es.length) return mealCardHtml(k, id, label, icn, es, tot.kcal);
      return id === 'drinks' ? '' : `<button class="meal-empty no-tr" data-action="food-add-meal" data-id="${id}"><span>${icn} ${tr(label)}</span><span class="me-add">${icon('plus')} ${L2('Add', 'Přidat')}</span></button>`;
    }).join('')}
    ${!entries.length && dayEntries(yest).length ? `<button class="btn" data-action="food-copy" data-date="${yest}">⧉ ${L2('Copy everything from', 'Zkopírovat vše z')} ${fmtDate(yest, { weekday: 'long' })}</button>` : ''}
  </div>
  <div style="margin-top:4px">${waterCard(k)}</div>
  <div class="stack" style="margin-top:12px">${foodExtras(k)}</div>`;
};
views.food.after = foodAfter;

Object.assign(actions, {
  'food-rate': d => openRatingSheet(d.id),
  'tip-open': () => { tipOpen = true; render(); },
  'tip-close': () => { tipOpen = false; render(); },
  'tip-new': () => {
    const x = tipContext(foodDate);
    if (!x) return;
    if (getKey()) aiTip(x, true); else { tipSeed++; render(); }
    if (getKey()) render();
  },
  'tip-add': d => {
    const x = tipContext(foodDate);
    if (!x) return;
    const tip = getKey() && nut().tip?.key === x.key ? nut().tip : localTip(x);
    if (!tip.food) return;
    logRaw(tip.food, d.meal, foodDate);
    navigator.vibrate?.(20);
    commit();
    toast(L2(`${tip.food.name} added ✓`, `${tip.food.name} přidáno ✓`));
  },
});
