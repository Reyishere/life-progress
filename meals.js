'use strict';
/* The trainer, stage 3: nutrition. "Fill my day" plans the rest of today to land on your calories and protein,
   a week plan follows each day's own target (training days get more), swaps keep the macros, a shopping list adds
   up the week, a recipe builder turns your recipes into foods with portions, the coach suggests what to cook from
   what you have or what to order from a menu, and you track supplements, caffeine and alcohol (against your sleep)
   and hunger. Planning works offline; the AI parts use your key. Texts in both languages (L2). */

/* ---------- Ingredients (per 100 g): name, Czech, kcal, protein, carbs, fat, shop aisle, grams per piece ---------- */
const ING = {
  chicken: ['Chicken breast', 'Kuřecí prsa', 120, 22.5, 0, 2.6, 'meat'], turkey: ['Turkey breast', 'Krůtí prsa', 110, 24, 0, 1.5, 'meat'],
  beef: ['Lean beef mince', 'Libové hovězí mleté', 170, 21, 0, 9, 'meat'], pork: ['Pork loin', 'Vepřová panenka', 143, 21, 0, 6, 'meat'],
  salmon: ['Salmon', 'Losos', 208, 20, 0, 13, 'meat'], ham: ['Ham', 'Šunka', 115, 19, 1.5, 3.5, 'meat'], tuna: ['Tuna in water', 'Tuňák ve vlastní šťávě', 116, 26, 0, 1, 'pantry'],
  eggs: ['Eggs', 'Vejce', 143, 12.6, 0.7, 9.5, 'dairy', 55], skyr: ['Skyr / Greek yogurt 0%', 'Skyr / řecký jogurt 0 %', 62, 11, 4, 0.2, 'dairy'],
  cottage: ['Cottage cheese', 'Cottage', 98, 11, 3.4, 4.3, 'dairy'], quark: ['Low-fat quark', 'Nízkotučný tvaroh', 70, 12, 4, 0.5, 'dairy'],
  milk: ['Milk 1.5%', 'Mléko 1,5 %', 46, 3.4, 4.8, 1.5, 'dairy'], cheese: ['Cheese 30%', 'Eidam 30 %', 260, 30, 0, 16, 'dairy'], mozz: ['Mozzarella light', 'Mozzarella light', 165, 20, 1, 9, 'dairy'],
  hummus: ['Hummus', 'Hummus', 250, 8, 14, 18, 'dairy'], whey: ['Whey protein', 'Syrovátkový protein', 390, 78, 7, 6, 'pantry', 30],
  oats: ['Oats', 'Ovesné vločky', 372, 13, 60, 7, 'grains'], rice: ['Rice (dry)', 'Rýže (suchá)', 360, 6.7, 79, 0.6, 'grains'], pasta: ['Pasta (dry)', 'Těstoviny (suché)', 371, 13, 75, 1.5, 'grains'],
  couscous: ['Couscous (dry)', 'Kuskus (suchý)', 376, 13, 77, 0.6, 'grains'], bread: ['Wholegrain bread', 'Celozrnný chléb', 250, 9, 43, 3.5, 'grains', 40],
  wrap: ['Tortilla wrap', 'Tortilla', 300, 8, 50, 7, 'grains', 60], ricecakes: ['Rice cakes', 'Rýžové chlebíčky', 380, 8, 80, 3, 'grains', 8],
  potato: ['Potatoes', 'Brambory', 77, 2, 17, 0.1, 'produce'], lentils: ['Red lentils (dry)', 'Červená čočka (suchá)', 340, 24, 52, 1.5, 'pantry'],
  chickpeas: ['Chickpeas (canned)', 'Cizrna (konzerva)', 120, 7, 17, 2.5, 'pantry'], tofu: ['Tofu', 'Tofu', 120, 13, 2, 7, 'produce'],
  banana: ['Banana', 'Banán', 89, 1.1, 23, 0.3, 'produce', 120], apple: ['Apple', 'Jablko', 52, 0.3, 14, 0.2, 'produce', 150],
  berries: ['Berries (frozen)', 'Lesní ovoce (mražené)', 45, 1, 10, 0.3, 'produce'], veg: ['Mixed vegetables', 'Zeleninová směs', 35, 2, 6, 0.3, 'produce'],
  salad: ['Salad leaves', 'Listový salát', 15, 1.4, 2, 0.2, 'produce'], tomato: ['Tomatoes', 'Rajčata', 18, 0.9, 3.9, 0.2, 'produce'],
  pepper: ['Bell pepper', 'Paprika', 27, 1, 6, 0.3, 'produce'], cucumber: ['Cucumber', 'Okurka', 15, 0.7, 3.6, 0.1, 'produce'],
  broccoli: ['Broccoli', 'Brokolice', 34, 2.8, 7, 0.4, 'produce'], avocado: ['Avocado', 'Avokádo', 160, 2, 9, 15, 'produce'],
  oil: ['Olive oil', 'Olivový olej', 884, 0, 0, 100, 'pantry'], pb: ['Peanut butter', 'Arašídové máslo', 588, 25, 20, 50, 'pantry'],
  nuts: ['Nuts', 'Ořechy', 600, 20, 15, 52, 'pantry'], honey: ['Honey', 'Med', 304, 0.3, 82, 0, 'pantry'], passata: ['Tomato passata', 'Rajčatové pyré', 30, 1.5, 5, 0.2, 'pantry'],
};
const ING_MEAT = ['chicken', 'turkey', 'beef', 'pork', 'salmon', 'ham', 'tuna'];
const AISLE = { meat: ['Meat and fish', 'Maso a ryby'], dairy: ['Dairy and eggs', 'Mléčné a vejce'], grains: ['Bread, rice, pasta', 'Pečivo, rýže, těstoviny'], produce: ['Fruit and vegetables', 'Ovoce a zelenina'], pantry: ['Pantry', 'Trvanlivé'] };
// Meals: id: [English, Czech, slots, ingredients [id, grams]]
const MEAL_LIB = {
  oats: ['Protein oats with berries', 'Proteinová kaše s ovocem', 'b', [['oats', 60], ['milk', 200], ['whey', 25], ['berries', 100]]],
  eggs: ['Scrambled eggs on toast', 'Míchaná vejce s chlebem', 'b', [['eggs', 165], ['bread', 80], ['tomato', 100], ['oil', 5]]],
  skyrbowl: ['Skyr bowl with banana and nuts', 'Skyr s banánem a ořechy', 'bs', [['skyr', 250], ['banana', 120], ['nuts', 15], ['honey', 10]]],
  quark: ['Quark with berries and oats', 'Tvaroh s ovocem a vločkami', 'bs', [['quark', 250], ['berries', 100], ['oats', 30]]],
  hamsand: ['Ham and cheese sandwich', 'Chléb se šunkou a sýrem', 'b', [['bread', 80], ['ham', 60], ['cheese', 30], ['cucumber', 80]]],
  omelette: ['Veggie omelette with bread', 'Zeleninová omeleta s chlebem', 'bd', [['eggs', 165], ['pepper', 80], ['tomato', 80], ['cheese', 20], ['oil', 5], ['bread', 40]]],
  cottagebr: ['Cottage cheese with bread', 'Cottage s chlebem a zeleninou', 'b', [['cottage', 200], ['bread', 80], ['pepper', 100]]],
  chrice: ['Chicken, rice and vegetables', 'Kuře s rýží a zeleninou', 'ld', [['chicken', 180], ['rice', 80], ['veg', 200], ['oil', 8]]],
  bolognese: ['Beef bolognese pasta', 'Těstoviny s hovězím ragú', 'ld', [['pasta', 90], ['beef', 150], ['passata', 150], ['veg', 100]]],
  salmonpot: ['Salmon with potatoes and broccoli', 'Losos s bramborami a brokolicí', 'ld', [['salmon', 150], ['potato', 250], ['broccoli', 150]]],
  turkwrap: ['Turkey wraps', 'Krůtí wrapy', 'ld', [['wrap', 120], ['turkey', 150], ['salad', 40], ['tomato', 80], ['skyr', 50]]],
  tunasalad: ['Tuna salad with bread', 'Tuňákový salát s chlebem', 'ld', [['tuna', 120], ['salad', 60], ['tomato', 100], ['cucumber', 100], ['eggs', 55], ['oil', 8], ['bread', 60]]],
  porkpot: ['Pork loin with potatoes', 'Vepřová panenka s bramborem', 'ld', [['pork', 170], ['potato', 250], ['salad', 60], ['oil', 8]]],
  lentil: ['Red lentil curry with rice', 'Kari z červené čočky s rýží', 'ld', [['lentils', 70], ['rice', 60], ['passata', 100], ['veg', 100], ['oil', 8]]],
  tofu: ['Tofu stir-fry with rice', 'Tofu na pánvi s rýží', 'ld', [['tofu', 180], ['rice', 70], ['veg', 200], ['oil', 8]]],
  chcous: ['Chicken couscous bowl', 'Kuřecí miska s kuskusem', 'ld', [['chicken', 160], ['couscous', 70], ['pepper', 100], ['cucumber', 100], ['hummus', 30]]],
  beefpot: ['Beef and potato bowl', 'Hovězí s bramborami a zeleninou', 'ld', [['beef', 160], ['potato', 250], ['veg', 150]]],
  chpasta: ['Chicken tomato pasta', 'Těstoviny s kuřetem a rajčaty', 'ld', [['pasta', 85], ['chicken', 150], ['passata', 150], ['mozz', 40]]],
  salmonbowl: ['Salmon rice bowl with avocado', 'Miska s lososem, rýží a avokádem', 'ld', [['salmon', 130], ['rice', 70], ['avocado', 50], ['cucumber', 100]]],
  eggpot: ['Eggs with potatoes and salad', 'Vejce s bramborem a salátem', 'd', [['eggs', 165], ['potato', 250], ['salad', 60], ['oil', 5]]],
  chickpea: ['Chickpea salad with cottage cheese', 'Cizrnový salát s cottage', 'ld', [['chickpeas', 200], ['cottage', 100], ['tomato', 100], ['cucumber', 100], ['oil', 8]]],
  shake: ['Protein shake with banana', 'Proteinový koktejl s banánem', 's', [['whey', 30], ['milk', 300], ['banana', 120]]],
  applepb: ['Apple with peanut butter', 'Jablko s arašídovým máslem', 's', [['apple', 150], ['pb', 20]]],
  skyrhoney: ['Skyr with honey', 'Skyr s medem', 's', [['skyr', 200], ['honey', 10]]],
  ricecake: ['Rice cakes with ham', 'Rýžové chlebíčky se šunkou', 's', [['ricecakes', 24], ['ham', 60], ['cucumber', 60]]],
  cottagesn: ['Cottage cheese with pepper', 'Cottage s paprikou', 's', [['cottage', 150], ['pepper', 100]]],
  nutsfruit: ['Nuts and an apple', 'Ořechy a jablko', 's', [['nuts', 25], ['apple', 150]]],
  hummusveg: ['Hummus with vegetables', 'Hummus se zeleninou', 's', [['hummus', 60], ['cucumber', 120], ['pepper', 100]]],
};
const SLOT_OF = { b: 'breakfast', l: 'lunch', d: 'dinner', s: 'snack' };
const SLOT_W = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 };
const mp = () => { state.mealplan ||= { days: {}, pref: {}, veg: false, recipes: [], shop: {}, supps: [], taken: {}, hunger: [] }; return state.mealplan; };
const ingName = id => ING[id] ? L2(ING[id][0], ING[id][1]) : id;
const mpName = m => m.recipe ? m.name : L2(MEAL_LIB[m.id][0], MEAL_LIB[m.id][1]);

// The built-in meals with their totals (they never change, so they are worked out once).
const LIB_MEALS = Object.entries(MEAL_LIB).map(([id, m]) => {
  const t = m[3].reduce((s, [i, g]) => { const x = ING[i]; return { kcal: s.kcal + x[2] * g / 100, protein: s.protein + x[3] * g / 100, carbs: s.carbs + x[4] * g / 100, fat: s.fat + x[5] * g / 100 }; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return { id, slots: [...m[2]].map(c => SLOT_OF[c]), ing: m[3], ...t };
});
const LIB_BY_ID = Object.fromEntries(LIB_MEALS.map(m => [m.id, m]));
const recipeMeal = r => ({ id: 'r:' + r.id, recipe: true, name: r.name, slots: r.slots || [], ing: null, ...r.portion });
// All meals the planner can use: the library plus your recipes (one portion each), without the ones you don't want.
function mealPool() {
  const P = mp(), pool = LIB_MEALS.filter(m => !(P.veg && m.ing.some(([i]) => ING_MEAT.includes(i))));
  P.recipes.forEach(r => { if (r.slots?.length && r.portion) pool.push(recipeMeal(r)); });
  return pool.filter(m => (P.pref[m.id] || 0) >= 0);
}
const scaled = (m, f) => ({ kcal: Math.round(m.kcal * f), protein: r1(m.protein * f), carbs: r1(m.carbs * f), fat: r1(m.fat * f) });
// Pick the meal for one slot: closest to the slot's calories (after scaling the portion) with the protein it needs.
function pickMeal(slot, kcal, protNeed, avoid, seed) {
  const all = mealPool(), mains = new Set(avoid.map(id => all.find(m => m.id === id)?.ing?.[0]?.[0]).filter(Boolean)); // same main ingredient twice a day is boring
  const pool = all.filter(m => m.slots.includes(slot) && !avoid.includes(m.id));
  let best = null;
  pool.forEach((m, i) => {
    const f = Math.max(0.6, Math.min(1.6, kcal / m.kcal)), s = scaled(m, f);
    const jitter = ((seed * 9301 + i * 49297) % 233) / 233 * 3;
    const score = Math.abs(s.kcal - kcal) / Math.max(kcal, 1) * 40 + Math.max(0, protNeed - s.protein) / 4 + Math.max(0, s.protein - protNeed * 1.6) / 10 - (mp().pref[m.id] > 0 ? 3 : 0) + (m.ing && mains.has(m.ing[0][0]) ? 6 : 0) + jitter;
    if (!best || score < best.score) best = { m, f, score };
  });
  return best ? { id: best.m.id, f: Math.round(best.f * 100) / 100, slot } : null;
}
const seedOf = (k, n = 0) => +k.replace(/-/g, '').slice(2) + n * 7;
// Plan the given slots of a day with kcal and protein to spend.
function planDay(k, slots, kcal, protein, keep = []) {
  const w = slots.reduce((s, x) => s + SLOT_W[x], 0) || 1, out = [], used = keep.map(x => x.id);
  const prevDays = [1, 2].map(n => mp().days[dkey(addDays(parseKey(k), -n))]?.items || []).flat().map(x => x.id);
  let kLeft = kcal, pLeft = protein;
  slots.forEach((slot, i) => {
    const share = SLOT_W[slot] / slots.slice(i).reduce((s, x) => s + SLOT_W[x], 0), kc = Math.max(120, kLeft * share), pn = pLeft * share;
    const pick = pickMeal(slot, kc, pn, [...used, ...prevDays.filter(id => !used.includes(id))], seedOf(k, i)) || pickMeal(slot, kc, pn, used, seedOf(k, i));
    if (!pick) return;
    used.push(pick.id); out.push(pick);
    const s = scaled(mealOf(pick), pick.f);
    kLeft -= s.kcal; pLeft -= s.protein;
  });
  return out;
}
// The meal behind a planned item; null when its recipe was deleted.
function mealOf(it) {
  if (LIB_BY_ID[it.id]) return LIB_BY_ID[it.id];
  const r = it.id.startsWith('r:') && mp().recipes.find(x => 'r:' + x.id === it.id);
  return r?.portion ? recipeMeal(r) : null;
}
// The next planned meal of today that is still ahead (not logged, its part of the day not over or eaten): { it, i, m, s = its numbers }.
function nextPlanned(k) {
  const order = ['breakfast', 'lunch', 'snack', 'dinner'], from = order.indexOf(nextMeal(k)), items = mp().days[k]?.items || [];
  if (from < 0) return null;
  const eaten = new Set(dayEntries(k).map(e => e.meal));
  const i = items.findIndex(it => !it.logged && !eaten.has(it.slot) && order.indexOf(it.slot) >= from && mealOf(it)), m = i >= 0 && mealOf(items[i]);
  return m ? { it: items[i], i, m, s: scaled(m, items[i].f) } : null;
}
const hourNow = () => new Date().getHours() + new Date().getMinutes() / 60;
// "Fill my day": the meals not eaten yet today, sized to what's left.
function fillDay(k) {
  const t = dayTargets(k);
  if (!t) return null;
  const tot = dayTotals(k), logged = new Set(dayEntries(k).map(e => e.meal)), h = k === dkey() ? hourNow() : 0;
  const slots = ['breakfast', 'lunch', 'snack', 'dinner'].filter(s => !logged.has(s) && !(s === 'breakfast' && h >= 11) && !(s === 'lunch' && h >= 16) && !(s === 'dinner' && h >= 22));
  const kcal = t.kcal - tot.kcal, prot = Math.max(0, t.protein - tot.protein);
  const day = mp().days[k] || (mp().days[k] = { items: [] });
  const keep = day.items.filter(x => x.logged);
  if (kcal < 150 || !slots.length) { day.items = keep; return { slots: [], kcal, prot }; }
  const use = kcal < 450 ? slots.filter(s => s === 'snack').concat(slots.includes('snack') ? [] : slots.slice(-1)).slice(0, 1) : slots;
  day.items = [...keep, ...planDay(k, use, kcal, prot, keep)];
  return { slots: use, kcal, prot };
}

/* ---------- The meal plan page ---------- */
let mpTab = 'today', mpDay = null, mpAi = null;
function mealRow(k, it, i) {
  const m = mealOf(it);
  if (!m) return '';
  const s = scaled(m, it.f), past = k < dkey();
  const ings = m.ing ? m.ing.map(([id, g]) => { const gg = Math.round(g * it.f / 5) * 5, pc = ING[id][7]; return pc && pc > 25 ? `${Math.max(1, Math.round(gg / pc))}× ${ingName(id).toLowerCase()}` : `${gg} g ${ingName(id).toLowerCase()}`; }).join(' · ') : L2(`${String(it.f).replace(".", LANG === "cs" ? "," : ".")} portion`, `${String(it.f).replace(".", ",")} porce`);
  return `<div class="mp-meal ${it.logged ? 'logged' : ''}">
    <div class="row mp-mh"><span class="mp-slot">${MEALS.find(x => x[0] === it.slot)?.[2] || ''} ${tr(MEALS.find(x => x[0] === it.slot)?.[1] || '')}</span><span class="spacer"></span><span class="small muted num">${fmtKcal(s.kcal)} kcal · ${Math.round(s.protein)} g P</span></div>
    <b class="mp-mn">${esc(mpName(m))}</b>
    <p class="small muted mp-ing">${ings}</p>
    <div class="row mp-act">${it.logged ? `<span class="small" style="color:var(--accent)">✓ ${L2('Logged', 'Zapsáno')}</span>` : past ? '' : `<button class="pill-btn" data-action="mp-log" data-k="${k}" data-i="${i}">${L2('Log', 'Zapsat')}</button>`}
      ${it.logged ? '' : `<button class="chip-btn" data-action="mp-swap" data-k="${k}" data-i="${i}">${icon('swap')} ${L2('Swap', 'Vyměnit')}</button>`}
      <span class="spacer"></span>
      ${m.recipe ? '' : `<button class="icon-btn mp-like ${mp().pref[m.id] > 0 ? 'on' : ''}" data-action="mp-like" data-id="${m.id}" aria-label="${L2('I like this', 'Chutná mi')}">♥</button><button class="icon-btn" data-action="mp-nope" data-id="${m.id}" aria-label="${L2('Not for me', 'Tohle ne')}">✕</button>`}</div>
  </div>`;
}
function mpToday() {
  const k = dkey(), t = dayTargets(k);
  if (!t) return `<div class="card">${emptyState({ emoji: '🍽', title: L2('Set your calories first', 'Nejdřív si nastav kalorie'), action: 'kcal-goal', label: L2('Set calories', 'Nastavit kalorie') })}</div>`;
  const tot = dayTotals(k), day = mp().days[k], items = day?.items || [];
  const planned = items.filter(x => !x.logged).map(x => { const m = mealOf(x); return m ? scaled(m, x.f) : null; }).filter(Boolean);
  const pk = planned.reduce((s, x) => s + x.kcal, 0), pp = planned.reduce((s, x) => s + x.protein, 0);
  return `<div class="card mp-sum">
      <div class="row" style="flex-wrap:nowrap"><span class="small muted" style="flex:1">${L2('Left today', 'Dnes zbývá')}</span><span class="small muted">${L2('Planned', 'Naplánováno')}</span></div>
      <div class="row" style="flex-wrap:nowrap"><b class="num mp-big">${fmtKcal(Math.max(0, t.kcal - tot.kcal))} kcal</b><span class="spacer"></span><b class="num">${fmtKcal(pk)} kcal</b></div>
      <div class="row small muted" style="flex-wrap:nowrap"><span class="num" style="flex:1">${Math.max(0, Math.round(t.protein - tot.protein))} g ${L2('protein', 'bílkovin')}</span><span class="num">${Math.round(pp)} g</span></div>
      <button class="btn primary" style="width:100%;margin-top:10px" data-action="mp-fill">✦ ${items.some(x => !x.logged) ? L2('Re-plan the rest of today', 'Přeplánovat zbytek dne') : L2('Fill my day', 'Naplánuj mi den')}</button>
    </div>
    ${items.length ? items.map((it, i) => mealRow(k, it, i)).join('') : `<p class="small muted p2-note">${L2('Plans what you still eat today so you land on your calories and protein. Eat something else? Log it and tap re-plan.', 'Naplánuje, co ještě dnes sníst, abys trefil kalorie i bílkoviny. Snědl jsi něco jiného? Zapiš to a dej přeplánovat.')}</p>`}
    <div class="mp-ai">
      <button class="card mp-aib" data-action="mp-ai" data-id="cook">${icBubble('utensils', '#a3ff5e')}<b>${L2('What can I cook?', 'Co si můžu uvařit?')}</b><small class="muted">${L2('From what you have', 'Z toho, co máš doma')}</small></button>
      <button class="card mp-aib" data-action="mp-ai" data-id="menu">${icBubble('camera', '#ff8a3d')}<b>${L2('Eating out', 'Jídlo venku')}</b><small class="muted">${L2('Best picks from a menu', 'Nejlepší volba z menu')}</small></button>
    </div>`;
}
function mpWeek() {
  const days = Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i)));
  mpDay = days.includes(mpDay) ? mpDay : days[0];
  const k = mpDay, t = dayTargets(k), items = mp().days[k]?.items || [];
  return `<div class="mp-days">${days.map(d => `<button class="${d === k ? 'on' : ''} ${mp().days[d]?.items?.length ? 'has' : ''}" data-action="mp-day" data-k="${d}"><span>${wdShort(planDayIdx(d))}</span><small class="num">${parseKey(d).getDate()}</small></button>`).join('')}</div>
    ${t ? `<div class="row small muted mp-dt"><span>${L2('Target', 'Cíl')} <b class="num" style="color:var(--text)">${fmtKcal(t.kcal)} kcal</b> · ${t.protein} g P${t.burn ? ` · ${L2('training day', 'tréninkový den')}` : ''}</span></div>` : ''}
    ${items.length ? items.map((it, i) => mealRow(k, it, i)).join('') : `<p class="small muted p2-note">${L2('No plan for this day yet.', 'Na tento den zatím není plán.')}</p>`}
    <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn primary" style="flex:1" data-action="mp-plan-week">✦ ${L2('Plan the whole week', 'Naplánovat celý týden')}</button><button class="btn ghost" data-action="mp-plan-day" data-k="${k}">${L2('This day', 'Jen tento den')}</button></div>
    <label class="wo-check" style="margin-top:12px"><input type="checkbox" data-mp="veg" ${mp().veg ? 'checked' : ''}> ${L2('Vegetarian meals only', 'Jen vegetariánská jídla')}</label>`;
}
function shopList() {
  const days = Array.from({ length: 7 }, (_, i) => dkey(addDays(new Date(), i))), sum = {};
  const add = (id, g) => { sum[id] = (sum[id] || 0) + g; };
  days.forEach(d => (mp().days[d]?.items || []).filter(x => !x.logged).forEach(it => {
    const m = mealOf(it);
    if (m?.ing) m.ing.forEach(([id, g]) => add(id, g * it.f));
    else if (m) { // a recipe: its own ingredients, one portion's share (known ones join the built-in list)
      const r = mp().recipes.find(x => 'r:' + x.id === m.id);
      r.items.forEach(x => add(Object.keys(ING).find(id => x.name === ING[id][0] || x.name === ING[id][1]) || 'n:' + x.name, x.grams / r.portions * it.f));
    }
  }));
  return sum;
}
function mpShop() {
  const sum = shopList(), ids = Object.keys(sum), S = mp().shop;
  if (!ids.length) return `<div class="card">${emptyState({ emoji: '🛒', title: L2('Plan your week first', 'Nejdřív naplánuj týden'), text: L2('The list adds up everything in your plan for the next 7 days.', 'Seznam sečte vše z plánu na dalších 7 dní.'), action: 'mp-tab', attrs: 'data-id="week"', label: L2('Plan the week', 'Naplánovat týden') })}</div>`;
  const qty = (id, g) => { const pc = ING[id]?.[7]; return pc && pc > 25 ? `${Math.ceil(g / pc)} ${L2('pcs', 'ks')}` : g >= 1000 ? `${String(Math.round(g / 100) / 10).replace('.', LANG === 'cs' ? ',' : '.')} kg` : `${Math.ceil(g / 50) * 50} g`; };
  const aisles = [...Object.keys(AISLE).map(a => [L2(...AISLE[a]), ids.filter(id => ING[id]?.[6] === a)]), [L2('For your recipes', 'Na tvoje recepty'), ids.filter(id => !ING[id])]];
  return aisles.map(([title, list]) => { return list.length ? `<div class="set-h p2-sec">${title}</div><div class="card mp-shop">${list.map(id => `<label class="mp-si ${S[id] ? 'got' : ''}"><input type="checkbox" data-shop="${esc(id)}" ${S[id] ? 'checked' : ''}><span>${esc(id.startsWith('n:') ? id.slice(2) : ingName(id))}</span><b class="num">${qty(id, sum[id])}</b></label>`).join('')}</div>` : ''; }).join('')
    + `<button class="btn ghost" style="width:100%;margin-top:6px" data-action="mp-shop-clear">${L2('Clear ticks', 'Zrušit odškrtnutí')}</button>`;
}
function mpRecipes() {
  const R = mp().recipes;
  return `${R.length ? R.map(r => `<button class="card mp-rec" data-action="recipe-open" data-id="${r.id}"><b>${esc(r.name)}</b><span class="small muted num">${r.portions} ${L2('portions', 'porcí')} · ${fmtKcal(r.portion.kcal)} kcal · ${Math.round(r.portion.protein)} g P ${L2('per portion', 'na porci')}</span></button>`).join('')
    : `<p class="small muted p2-note">${L2('Add your own recipes: the app works out calories per portion, saves it as a food you can log in one tap and uses it in your meal plans.', 'Přidej vlastní recepty: aplikace spočítá kalorie na porci, uloží je jako jídlo na jedno ťuknutí a použije je v plánech.')}</p>`}
    <button class="btn primary" style="width:100%" data-action="recipe-open">${icon('plus')} ${L2('New recipe', 'Nový recept')}</button>`;
}
views.meals = () => {
  const tabs = [['today', L2('Today', 'Dnes')], ['week', L2('Week', 'Týden')], ['shop', L2('Shopping', 'Nákup')], ['recipes', L2('Recipes', 'Recepty')], ['more', L2('More', 'Další')]];
  const body = mpTab === 'week' ? mpWeek() : mpTab === 'shop' ? mpShop() : mpTab === 'recipes' ? mpRecipes() : mpTab === 'more' ? mpMore() : mpToday();
  return `<div class="no-tr">${p2Head(L2('Meal plan', 'Jídelníček'))}
    <div class="mp-tabs">${tabs.map(([k, l]) => `<button class="${mpTab === k ? 'on' : ''}" data-action="mp-tab" data-id="${k}">${l}</button>`).join('')}</div>
    ${body}</div>`;
};
views.meals.after = () => {
  $$('[data-shop]').forEach(c => c.addEventListener('change', () => { mp().shop[c.dataset.shop] = c.checked; c.closest('.mp-si').classList.toggle('got', c.checked); save(); }));
  $$('[data-mp=veg]').forEach(c => c.addEventListener('change', () => { mp().veg = c.checked; commit(); }));
};
function mpLog(k, it) {
  const m = mealOf(it);
  if (!m) return;
  const s = scaled(m, it.f);
  const grams = m.ing ? Math.round(m.ing.reduce((t, [, g]) => t + g, 0) * it.f) : Math.round((m.grams || 100) * it.f);
  logRaw({ name: mpName(m), grams, ...s }, it.slot, k);
  it.logged = true;
}
Object.assign(actions, {
  'mp-open': d => { mpTab = d?.id || 'today'; location.hash = '#meals'; },
  'mp-tab': d => { mpTab = d.id; render(); },
  'mp-fill': () => { const r = fillDay(dkey()); commit(); if (r && !r.slots.length) toast(L2('Nothing left to plan today', 'Dnes už není co plánovat')); },
  'mp-day': d => { mpDay = d.k; render(); },
  'mp-plan-day': d => { const t = dayTargets(d.k); if (!t) return; mp().days[d.k] = { items: planDay(d.k, ['breakfast', 'lunch', 'snack', 'dinner'], t.kcal, t.protein) }; commit(); },
  'mp-plan-week': () => {
    for (let i = 0; i < 7; i++) { const k = dkey(addDays(new Date(), i)), t = dayTargets(k); if (!t) continue; if (i === 0) { fillDay(k); continue; } mp().days[k] = { items: planDay(k, ['breakfast', 'lunch', 'snack', 'dinner'], t.kcal, t.protein) }; }
    mp().shop = {}; commit(); toast(L2('Week planned ✓ Shopping list is ready', 'Týden naplánovaný ✓ Nákupní seznam je připravený'));
  },
  'mp-log': d => {
    const it = mp().days[d.k]?.items[+d.i], m = it && mealOf(it);
    if (!m || it.logged) return;
    mpLog(d.k, it); const eid = nut().log[d.k].at(-1).id;
    navigator.vibrate?.(20); commit();
    toastUndo(L2(`${mpName(m)} logged ✓`, `${mpName(m)} zapsáno ✓`), () => { nut().log[d.k] = nut().log[d.k].filter(e => e.id !== eid); it.logged = false; commit(); });
  },
  'mp-swap': d => {
    const day = mp().days[d.k], it = day.items[+d.i], m = mealOf(it), s = scaled(m, it.f);
    it.tried = [...(it.tried || [it.id])];
    const others = day.items.filter((x, j) => j !== +d.i).map(x => x.id);
    let pick = pickMeal(it.slot, s.kcal, s.protein, [...it.tried, ...others], seedOf(d.k, it.tried.length + 3));
    if (!pick) { it.tried = [it.id]; pick = pickMeal(it.slot, s.kcal, s.protein, [it.id, ...others], seedOf(d.k, 9)); }
    if (pick) day.items[+d.i] = { ...pick, tried: [...it.tried, pick.id] };
    commit();
  },
  'mp-like': d => { const P = mp().pref; P[d.id] = P[d.id] > 0 ? 0 : 1; commit(); },
  'mp-nope': d => { mp().pref[d.id] = -1; Object.values(mp().days).forEach(day => { day.items = (day.items || []).filter(x => x.logged || x.id !== d.id); }); commit(); toast(L2('Won’t suggest it again', 'Už to nenavrhnu')); },
  'mp-shop-clear': () => { mp().shop = {}; commit(); },
});

/* ---------- Recipe builder ---------- */
let rc = null;
const RECIPE_PROMPT = ESTIMATE_PROMPT + `

The user sends a RECIPE (a list of ingredients, a whole recipe text, or a link to one). Return every ingredient with the TOTAL amount used in the whole recipe (not per portion), as eaten or as bought raw — be consistent: dry pasta/rice as dry weight, raw meat as raw weight. Include the oil and butter used for cooking.`;
const rcSum = () => rc.items.reduce((s, x) => ({ kcal: s.kcal + x.kcal, protein: s.protein + x.protein, carbs: s.carbs + x.carbs, fat: s.fat + x.fat, grams: s.grams + x.grams }), { kcal: 0, protein: 0, carbs: 0, fat: 0, grams: 0 });
function rcTotHtml() {
  const t = rcSum(), n = Math.max(1, Math.round(+rc.portions || 1));
  return `<span class="small muted">${L2('Per portion', 'Na porci')}</span><b class="num">${fmtKcal(t.kcal / n)} kcal</b><span class="small num">P ${Math.round(t.protein / n)} · C ${Math.round(t.carbs / n)} · F ${Math.round(t.fat / n)} g · ${Math.round(t.grams / n)} g</span>`;
}
function rcView() {
  return `<div class="form rc-sheet no-tr">
    <h2>${rc.id ? L2('Edit recipe', 'Upravit recept') : L2('New recipe', 'Nový recept')}</h2>
    <div class="field-row"><label class="field"><span>${L2('Name', 'Název')}</span><input id="rc-name" value="${esc(rc.name)}" placeholder="${L2('Chicken curry', 'Kuřecí kari')}"></label>
      <label class="field" style="max-width:110px"><span>${L2('Portions', 'Porcí')}</span><input id="rc-por" inputmode="numeric" value="${rc.portions}"></label></div>
    ${getKey() ? `<label class="field"><span>${L2('Paste the recipe, the ingredients or a link', 'Vlož recept, suroviny nebo odkaz')}</span><textarea id="rc-text" rows="3" placeholder="${L2('500 g chicken breast, 200 g rice, 1 tbsp oil…', '500 g kuřecích prsou, 200 g rýže, 1 lžíce oleje…')}">${esc(rc.text || '')}</textarea></label>
      <button type="button" class="btn" data-rc="ai" ${rc.busy ? 'disabled' : ''}>${rc.busy ? L2('Working it out…', 'Počítám…') : '✦ ' + L2('Work out the ingredients', 'Spočítat suroviny')}</button>` : ''}
    <div class="fr-group">${L2('Or add ingredients', 'Nebo přidej suroviny')}</div>
    <div class="rc-ing">${Object.keys(ING).map(id => `<button type="button" class="chip-btn" data-rc="add" data-id="${id}">${ingName(id)}</button>`).join('')}</div>
    ${rc.items.length ? `<div class="rc-items">${rc.items.map((x, i) => `<div class="rc-it"><span>${esc(x.name)}</span><input inputmode="decimal" data-rcg="${i}" value="${x.grams}"><small class="muted">g</small><button type="button" class="icon-btn" data-rc="del" data-i="${i}" aria-label="${L2('Remove', 'Odebrat')}">✕</button></div>`).join('')}</div>
      <div class="card rc-tot">${rcTotHtml()}</div>` : ''}
    <div class="fr-group">${L2('Use in meal plans for', 'Použít v plánech na')}</div>
    <div class="rc-slots">${['breakfast', 'lunch', 'dinner', 'snack'].map(s => `<button type="button" class="chip-btn ${rc.slots.includes(s) ? 'on' : ''}" data-rc="slot" data-id="${s}">${tr(MEALS.find(m => m[0] === s)[1])}</button>`).join('')}</div>
    <div class="form-actions">${rc.id ? `<button type="button" class="btn ghost danger" data-rc="remove" style="margin-right:auto">${L2('Delete', 'Smazat')}</button>` : ''}<button type="button" class="btn ghost" data-rc="close">${L2('Cancel', 'Zrušit')}</button><button type="button" class="btn primary" data-rc="save">${L2('Save', 'Uložit')}</button></div>
  </div>`;
}
function rcRender() {
  const d = $('#modal'), y = d.open ? [d.scrollTop, $('.form', d)?.scrollTop] : null, chips = $('.rc-ing', d)?.scrollTop;
  d.dataset.rc = '1'; d.innerHTML = rcView();
  if (!d.open) d.showModal();
  else if (y) { d.scrollTop = y[0]; $('.form', d).scrollTop = y[1]; $('.rc-ing', d).scrollTop = chips || 0; } // stay where you were
  const tot = () => { const el = $('.rc-tot', d); if (el) el.innerHTML = rcTotHtml(); };
  $$('[data-rcg]', d).forEach(inp => inp.addEventListener('input', () => {
    const x = rc.items[+inp.dataset.rcg], g = num(inp.value);
    if (!g || g < 0) return;
    const b = x.base ||= { ...x }, k = g / b.grams; // always from the first amount, so typing "1", "15", "150" stays exact
    Object.assign(x, { grams: g, kcal: b.kcal * k, protein: b.protein * k, carbs: b.carbs * k, fat: b.fat * k }); tot();
  }));
  ['rc-name', 'rc-por', 'rc-text'].forEach(id => $('#' + id, d)?.addEventListener('input', e => { rc[{ 'rc-name': 'name', 'rc-por': 'portions', 'rc-text': 'text' }[id]] = e.target.value; if (id === 'rc-por') tot(); }));
}
$('#modal').addEventListener('click', async e => {
  const el = e.target.closest('[data-rc]'), d = $('#modal');
  if (!el || !d.dataset.rc) return;
  const a = el.dataset.rc;
  if (a === 'close') { d.close(); return; }
  if (a === 'add') { const x = ING[el.dataset.id], g = x[7] && x[7] > 25 ? x[7] : 100; rc.items.push({ name: ingName(el.dataset.id), grams: g, kcal: x[2] * g / 100, protein: x[3] * g / 100, carbs: x[4] * g / 100, fat: x[5] * g / 100 }); }
  else if (a === 'del') rc.items.splice(+el.dataset.i, 1);
  else if (a === 'slot') { const s = el.dataset.id; rc.slots = rc.slots.includes(s) ? rc.slots.filter(x => x !== s) : [...rc.slots, s]; }
  else if (a === 'remove') { if (!confirm(L2('Delete this recipe?', 'Smazat tento recept?'))) return; mp().recipes = mp().recipes.filter(r => r.id !== rc.id); Object.values(mp().days).forEach(day => { day.items = (day.items || []).filter(x => x.logged || x.id !== 'r:' + rc.id); }); d.close(); commit(); return; }
  else if (a === 'ai') {
    if (!(rc.text || '').trim()) { toast(L2('Paste the recipe first', 'Nejdřív vlož recept')); return; }
    rc.busy = true; rcRender();
    try {
      const link = /https?:\/\//.test(rc.text);
      const r = await askMeal({ system: RECIPE_PROMPT, text: rc.text + (link ? '\n\nRead the recipe at the link.' : ''), web: link });
      rc.items.push(...r.items.map(x => ({ name: x.name, grams: x.grams, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat })));
      if (!r.items.length) toast(r.note || L2('No ingredients found', 'Nenašel jsem žádné suroviny'));
      else if (!rc.name && !link) rc.name = rc.text.split('\n')[0].slice(0, 40);
    } catch (err) { toast(err.message); }
    rc.busy = false;
  } else if (a === 'save') {
    const n = Math.max(1, Math.round(+rc.portions || 1)), name = (rc.name || '').trim();
    if (!name) { toast(L2('Give the recipe a name', 'Pojmenuj recept')); return; }
    if (!rc.items.length) { toast(L2('Add some ingredients', 'Přidej suroviny')); return; }
    const t = rcSum();
    const portion = { kcal: Math.round(t.kcal / n), protein: r1(t.protein / n), carbs: r1(t.carbs / n), fat: r1(t.fat / n), grams: Math.round(t.grams / n) };
    const per = { kcal: Math.round(t.kcal / t.grams * 100), protein: r1(t.protein / t.grams * 100), carbs: r1(t.carbs / t.grams * 100), fat: r1(t.fat / t.grams * 100) };
    const f = upsertFood({ name, per, serving: { label: L2('1 portion', '1 porce'), grams: portion.grams }, source: 'recipe' });
    const R = { id: rc.id || uid(), name, portions: n, items: rc.items.map(x => ({ name: x.name, grams: x.grams, kcal: Math.round(x.kcal), protein: r1(x.protein), carbs: r1(x.carbs), fat: r1(x.fat) })), slots: rc.slots, portion, foodId: f.id };
    mp().recipes = [...mp().recipes.filter(r => r.id !== R.id), R];
    d.close(); commit(); toast(L2(`Saved: ${fmtKcal(portion.kcal)} kcal per portion`, `Uloženo: ${fmtKcal(portion.kcal)} kcal na porci`)); return;
  }
  rcRender();
});
$('#modal').addEventListener('close', () => { delete $('#modal').dataset.rc; });
actions['recipe-open'] = d => { const r = d?.id && mp().recipes.find(x => x.id === d.id); rc = r ? { ...r, items: r.items.map(x => ({ ...x })), slots: [...(r.slots || [])], text: '' } : { id: null, name: '', portions: 4, items: [], slots: ['lunch', 'dinner'], text: '' }; rcRender(); };

/* ---------- The coach: what to cook from what you have, what to order from a menu ---------- */
const COOK_SCHEMA = { type: 'object', properties: { options: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, why: { type: 'string' }, steps: { type: 'string' }, items: MEAL_SCHEMA.properties.items }, required: ['title', 'why', 'steps', 'items'], additionalProperties: false } }, note: { type: 'string' } }, required: ['options', 'note'], additionalProperties: false };
function aiNeedText() {
  const k = dkey(), t = dayTargets(k), tot = dayTotals(k);
  if (!t) return '';
  return `What I still need today: ${Math.max(0, Math.round(t.kcal - tot.kcal))} kcal, ${Math.max(0, Math.round(t.protein - tot.protein))} g protein, ${Math.max(0, Math.round(t.carbs - tot.carbs))} g carbs, ${Math.max(0, Math.round(t.fat - tot.fat))} g fat. It is ${pad(new Date().getHours())}:${pad(new Date().getMinutes())}.`;
}
function mpAiView() {
  const A = mpAi, cook = A.kind === 'cook';
  return `<div class="form no-tr mpai-sheet">
    <h2>${cook ? L2('What can I cook?', 'Co si můžu uvařit?') : L2('Eating out', 'Jídlo venku')}</h2>
    <p class="small muted" style="margin:0">${cook ? L2('Write or photograph what you have. The coach suggests meals that fit what you still need today.', 'Napiš nebo vyfoť, co máš doma. Kouč navrhne jídla, která sedí na to, co ti dnes zbývá.') : L2('Photograph the menu or write the dishes. The coach picks what fits your day best.', 'Vyfoť menu nebo napiš jídla. Kouč vybere, co se ti dnes nejvíc hodí.')}</p>
    <textarea id="mpai-text" rows="3" placeholder="${cook ? L2('eggs, rice, frozen vegetables, chicken…', 'vejce, rýže, mražená zelenina, kuře…') : L2('Restaurant name or dishes from the menu', 'Název restaurace nebo jídla z menu')}">${esc(A.text || '')}</textarea>
    <div class="row" style="gap:8px;flex-wrap:nowrap"><label class="btn ghost" style="flex:1">${icon('camera')} ${A.photo ? L2('Photo added ✓', 'Fotka přidána ✓') : L2('Add photo', 'Přidat fotku')}<input type="file" accept="image/*" capture="environment" id="mpai-photo" hidden></label>
      <button type="button" class="btn primary" style="flex:1" data-mpai="go" ${A.busy ? 'disabled' : ''}>${A.busy ? L2('Thinking…', 'Přemýšlím…') : '✦ ' + L2('Suggest', 'Navrhnout')}</button></div>
    ${A.res ? `${A.res.options.map((o, i) => { const t = o.items.reduce((s, x) => ({ kcal: s.kcal + x.kcal, protein: s.protein + x.protein }), { kcal: 0, protein: 0 }); return `<div class="card mpai-opt"><div class="row" style="flex-wrap:nowrap;gap:8px"><b style="flex:1">${esc(o.title)}</b><span class="small muted num">${fmtKcal(t.kcal)} kcal · ${Math.round(t.protein)} g P</span></div>
      <p class="small" style="margin:6px 0">${esc(o.why)}</p>${o.steps ? `<p class="small muted" style="margin:0 0 8px">${esc(o.steps)}</p>` : ''}
      <button type="button" class="btn sm primary" data-mpai="log" data-i="${i}">+ ${L2('Log it', 'Zapsat')}</button></div>`; }).join('')}<p class="small muted">${esc(A.res.note || '')}</p>` : ''}
    <div class="form-actions"><button type="button" class="btn ghost" data-mpai="close">${L2('Close', 'Zavřít')}</button></div>
  </div>`;
}
function mpAiRender() {
  const d = $('#modal'); d.dataset.mpai = '1'; d.innerHTML = mpAiView(); if (!d.open) d.showModal();
  $('#mpai-text', d).addEventListener('input', e => { mpAi.text = e.target.value; });
  $('#mpai-photo', d).addEventListener('change', e => { mpAi.photo = e.target.files[0] || null; mpAiRender(); });
}
$('#modal').addEventListener('click', async e => {
  const el = e.target.closest('[data-mpai]'), d = $('#modal');
  if (!el || !d.dataset.mpai) return;
  const a = el.dataset.mpai;
  if (a === 'close') { d.close(); return; }
  if (a === 'log') {
    const o = mpAi.res.options[+el.dataset.i], slot = defaultMeal(); // o.items already hold real amounts (see 'go')
    o.items.forEach(x => logRaw(x, slot, dkey())); d.close(); commit(); toast(L2(`${o.title} logged ✓`, `${o.title} zapsáno ✓`)); return;
  }
  if (a === 'go') {
    if (!getKey()) { d.close(); location.hash = '#coach'; return; }
    if (!(mpAi.text || '').trim() && !mpAi.photo) { toast(L2('Write something or add a photo', 'Napiš něco nebo přidej fotku')); return; }
    mpAi.busy = true; mpAiRender();
    const cook = mpAi.kind === 'cook';
    const ask = (cook ? `Suggest 2–3 meals I can make now from what I have (I have basic spices, salt and oil). Each option: a title, why it fits my day in one sentence, short cooking steps, and the items with amounts.\nWhat I have: ${mpAi.text || '(see photo)'}`
      : `Pick the 2–3 best dishes for me from this menu or restaurant. Each option: the dish as the title, why it fits my day in one sentence, how to order it lighter (steps), and the items with realistic restaurant amounts.\nMenu: ${mpAi.text || '(see photo)'}`) + `\n${aiNeedText()}${mp().veg ? '\nI eat vegetarian.' : ''}`;
    try {
      const content = mpAi.photo ? await photoContent(mpAi.photo, ask) : ask;
      const msg = await callClaude({ system: ESTIMATE_PROMPT + '\n\nYou now act as a practical nutrition coach. Give options as JSON in the given format; items follow the same per-100 g rules.', messages: [{ role: 'user', content }], onText: () => {}, effort: 'medium', format: { type: 'json_schema', schema: COOK_SCHEMA } });
      mpAi.res = JSON.parse(textOf(msg.content));
      mpAi.res.options.forEach(o => { o.items = mealFromAi({ items: o.items, note: '' }).items; });
    } catch (err) { toast(err.message); }
    mpAi.busy = false; mpAiRender();
  }
});
$('#modal').addEventListener('close', () => { delete $('#modal').dataset.mpai; });
actions['mp-ai'] = d => { mpAi = { kind: d.id, text: '', photo: null, res: null, busy: false }; mpAiRender(); };

/* ---------- More: supplements, caffeine and alcohol vs sleep, hunger ---------- */
const CAFF = { coffee: 0.32, latte: 0.3, tea: 0.12, cola: 0.1, zero: 0.1 }; // mg per ml
const ABV = { beer: 0.05, wine: 0.12 };
const caffeineOn = k => Math.round(waterEntries(k).reduce((s, e) => s + (CAFF[e.kind] || 0) * e.ml, 0));
const lateCaffeine = k => waterEntries(k).some(e => CAFF[e.kind] && e.t && e.t >= '14:00');
const alcoholOn = k => Math.round(waterEntries(k).reduce((s, e) => s + (ABV[e.kind] || 0) * e.ml * 0.789, 0)); // grams of alcohol
function sleepEffect(test) {
  const yes = [], no = [];
  for (let i = 1; i <= 45; i++) { const d = dkey(addDays(new Date(), -i)), nx = dkey(addDays(parseKey(d), 1)), h = sleepHours(nx); if (h == null) continue; (test(d) ? yes : no).push(h); }
  return yes.length >= 4 && no.length >= 4 ? { diff: avg(yes) - avg(no), n: yes.length } : null;
}
const suppStreak = id => { let n = 0; for (let i = 0; ; i++) { const d = dkey(addDays(new Date(), -i)); if ((mp().taken[d] || []).includes(id)) n++; else if (i > 0) break; if (i > 400) break; } return n; };
function hungerTip() {
  const H = mp().hunger.filter(h => h.d >= dkey(addDays(new Date(), -14)));
  if (H.length < 4) return null;
  const byH = {}; H.forEach(h => { const b = Math.floor(+h.t.slice(0, 2) / 2) * 2; byH[b] = (byH[b] || 0) + 1; });
  const peak = +Object.entries(byH).sort((a, b) => b[1] - a[1])[0][0], kinds = {};
  H.forEach(h => { if (h.kind) kinds[h.kind] = (kinds[h.kind] || 0) + 1; });
  const top = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0]?.[0];
  const when = L2(`Hunger peaks around ${peak}:00–${peak + 2}:00. Plan a protein snack just before, or move more food to the meal before it.`, `Hlad vrcholí kolem ${peak}:00–${peak + 2}:00. Naplánuj si těsně předtím svačinu s bílkovinou, nebo dej víc jídla do jídla před tím.`);
  const what = top === 'sweet' ? L2(' Sweet cravings: skyr with honey or fruit helps.', ' Chuť na sladké: pomůže skyr s medem nebo ovoce.') : top === 'salty' ? L2(' Salty cravings: try rice cakes with ham or popcorn.', ' Chuť na slané: zkus rýžové chlebíčky se šunkou nebo popcorn.') : top === 'fatty' ? L2(' Cravings for fatty food often follow short sleep.', ' Chuť na tučné často přichází po krátkém spánku.') : '';
  return when + what;
}
function mpMore() {
  const P = mp(), k = dkey(), taken = P.taken[k] || [], caf = caffeineOn(k), alc = alcoholOn(k), ec = sleepEffect(lateCaffeine), ea = sleepEffect(d => alcoholOn(d) > 0), ht = hungerTip();
  const hm = h => h < 1 ? `${Math.round(h * 60)} min` : fmtHM(h);
  const eff = (e, what) => e ? (Math.abs(e.diff) < 0.15 ? L2(`${what}: no clear effect on your sleep so far.`, `${what}: zatím bez jasného vlivu na spánek.`) : L2(`${what}: you sleep ${hm(Math.abs(e.diff))} ${e.diff < 0 ? 'less' : 'more'} on those nights.`, `${what}: ty noci spíš o ${hm(Math.abs(e.diff))} ${e.diff < 0 ? 'méně' : 'více'}.`)) : null;
  return `<div class="set-h p2-sec">${L2('Supplements', 'Doplňky')}</div>
    <div class="card mp-supps">${P.supps.length ? P.supps.map(s => `<div class="mp-sp"><button class="wo-ck ${taken.includes(s.id) ? 'on' : ''}" data-action="sp-tick" data-id="${s.id}" aria-label="${L2('Taken', 'Vzato')}">${taken.includes(s.id) ? icon('check') : ''}</button>
      <button class="mp-spn" data-action="sp-edit" data-id="${s.id}"><b>${esc(s.name)}</b><small class="muted">${[s.dose, s.time].filter(Boolean).map(esc).join(' · ')}${suppStreak(s.id) > 1 ? ` · 🔥 ${suppStreak(s.id)}` : ''}</small></button></div>`).join('') : `<p class="small muted" style="margin:0">${L2('Creatine, vitamin D, omega-3… tick them daily, with an optional reminder.', 'Kreatin, vitamín D, omega-3… odškrtávej je denně, s připomínkou.')}</p>`}
      <button class="wd-add" data-action="sp-edit">${icon('plus')} ${L2('Add supplement', 'Přidat doplněk')}</button></div>
    <div class="set-h p2-sec">${L2('Caffeine and alcohol', 'Kofein a alkohol')}</div>
    <div class="card mp-caf">
      <div class="row"><span style="flex:1">${L2('Caffeine today', 'Kofein dnes')}</span><b class="num" style="color:${caf > 400 ? 'var(--warn)' : 'var(--text)'}">${caf} mg</b></div>${p2Bar(caf / 400, caf > 400 ? '#ffb341' : '#c9a27a')}
      <p class="small muted" style="margin:6px 0 10px">${L2('Up to 400 mg a day is fine for most adults. Last coffee before 14:00 protects your sleep.', 'Do 400 mg denně je pro většinu dospělých v pořádku. Poslední kávu do 14:00 kvůli spánku.')}${lateCaffeine(k) ? ' <b style="color:var(--warn)">' + L2('You had caffeine after 14:00 today.', 'Dnes jsi měl kofein po 14:00.') + '</b>' : ''}</p>
      <div class="row"><span style="flex:1">${L2('Alcohol today', 'Alkohol dnes')}</span><b class="num">${alc} g</b></div>
      <div class="mp-eff">${[eff(ec, L2('Caffeine after 14:00', 'Kofein po 14:00')), eff(ea, L2('Alcohol', 'Alkohol'))].filter(Boolean).map(t => `<p class="small">${t}</p>`).join('') || `<p class="small muted">${L2('Log coffee and drinks in Drinks and your sleep: after a few weeks you see what they do to your sleep.', 'Zapisuj kávu a pití v Pití a svůj spánek: za pár týdnů uvidíš, co dělají se spánkem.')}</p>`}</div>
    </div>
    <div class="set-h p2-sec">${L2('Hunger and cravings', 'Hlad a chutě')}</div>
    <div class="card mp-hun">
      <div class="row" style="gap:6px;flex-wrap:wrap">${[['', L2('Hungry', 'Hlad')], ['sweet', L2('Sweet', 'Sladké')], ['salty', L2('Salty', 'Slané')], ['fatty', L2('Fatty', 'Tučné')]].map(([v, l]) => `<button class="chip-btn" data-action="hg-add" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="small muted" style="margin:8px 0 0">${ht || L2('Tap when you feel hungry or crave something. After a few days the app shows when it happens and what helps.', 'Ťukni, když máš hlad nebo na něco chuť. Za pár dní aplikace ukáže, kdy to přichází a co pomáhá.')}</p>
      ${P.hunger.filter(h => h.d === k).length ? `<p class="small" style="margin:6px 0 0">${L2('Today', 'Dnes')}: ${P.hunger.filter(h => h.d === k).map(h => `${h.t}${h.kind ? ' ' + ({ sweet: '🍫', salty: '🥨', fatty: '🍟' }[h.kind]) : ''}`).join(' · ')}</p>` : ''}
    </div>`;
}
function suppForm(s) {
  openForm({
    title: s ? L2('Edit supplement', 'Upravit doplněk') : L2('New supplement', 'Nový doplněk'),
    fields: [{ name: 'name', label: L2('Name', 'Název'), value: s?.name || '', placeholder: L2('Creatine', 'Kreatin') }, [{ name: 'dose', label: L2('Dose (optional)', 'Dávka (nepovinné)'), value: s?.dose || '', placeholder: '5 g' }, { name: 'time', label: L2('Reminder (optional)', 'Připomínka (nepovinné)'), type: 'time', value: s?.time || '' }]],
    submit: L2('Save', 'Uložit'),
    onSubmit: v => {
      if (!v.name) return L2('Give it a name', 'Pojmenuj ho');
      const time = normTime(v.time);
      if (time === null) return L2('Enter the time as HH:MM', 'Zadej čas jako HH:MM');
      const x = s || { id: uid() };
      Object.assign(x, { name: v.name, dose: v.dose, time: time || '' });
      if (!s) mp().supps.push(x);
      commit(); suppReminders();
    },
    onDelete: s ? () => { mp().supps = mp().supps.filter(y => y.id !== s.id); commit(); suppReminders(); } : null,
  });
}
// One daily notification per supplement with a time, with a "Taken" button.
async function suppReminders() {
  const ln = LN();
  if (!ln) return;
  try {
    await ln.cancel({ notifications: Array.from({ length: 10 }, (_, i) => ({ id: 6100 + i })) });
    const list = mp().supps.filter(s => s.time).slice(0, 10).map((s, i) => { const [h, m] = s.time.split(':').map(Number); return { id: 6100 + i, title: `💊 ${s.name}`, body: s.dose || L2('Time for your supplement', 'Čas na doplněk'), schedule: { on: { hour: h, minute: m }, allowWhileIdle: true }, actionTypeId: 'supp', smallIcon: 'ic_stat_logo', iconColor: '#A3FF5E', extra: { quick: 'supp', supp: s.id } }; });
    if (!list.length) return;
    const p = await ln.checkPermissions();
    if (p.display !== 'granted' && (await ln.requestPermissions()).display !== 'granted') return;
    await quickActionTypes();
    await ln.schedule({ notifications: list });
  } catch (e) { console.warn('Supplement reminders failed: ' + e.message); }
}
Object.assign(actions, {
  'sp-edit': d => suppForm(d?.id ? mp().supps.find(s => s.id === d.id) : null),
  'sp-tick': d => { const P = mp(), k = dkey(), t = P.taken[k] || []; P.taken[k] = t.includes(d.id) ? t.filter(x => x !== d.id) : [...t, d.id]; navigator.vibrate?.(20); commit(); },
  'hg-add': d => { const n = new Date(); mp().hunger.push({ d: dkey(), t: `${pad(n.getHours())}:${pad(n.getMinutes())}`, kind: d.v || '' }); mp().hunger = mp().hunger.slice(-200); commit(); toast(L2('Noted ✓', 'Zaznamenáno ✓')); },
});

/* ---------- Planning from the Food page, and what the coach knows ---------- */
actions['mp-fill-go'] = () => { if (foodDate === dkey()) fillDay(dkey()); else { const t = dayTargets(foodDate); if (t) mp().days[foodDate] = { items: planDay(foodDate, ['breakfast', 'lunch', 'snack', 'dinner'], t.kcal, t.protein) }; } mpTab = foodDate === dkey() ? 'today' : 'week'; mpDay = foodDate; save(); location.hash = '#meals'; };
SNAPSHOT_PARTS.push(() => {
  const P = state.mealplan;
  if (!P) return null;
  const L = [], k = dkey(), today = (P.days?.[k]?.items || []).filter(x => !x.logged).map(x => { const m = mealOf(x); return m && `${x.slot}: ${mpName(m)} (${scaled(m, x.f).kcal} kcal)`; }).filter(Boolean);
  if (today.length) L.push(`Planned meals left today: ${today.join('; ')}.`);
  if (P.supps?.length) L.push(`Supplements: ${P.supps.map(x => `${x.name}${x.dose ? ' ' + x.dose : ''}`).join(', ')}; taken today: ${(P.taken[k] || []).length}/${P.supps.length}.`);
  const caf = caffeineOn(k); if (caf) L.push(`Caffeine today: ${caf} mg${lateCaffeine(k) ? ' (some after 14:00)' : ''}.`);
  const h = (P.hunger || []).filter(x => x.d >= dkey(addDays(new Date(), -7)));
  if (h.length) L.push(`Hunger/cravings last 7 days: ${h.map(x => `${x.d.slice(5)} ${x.t}${x.kind ? ' ' + x.kind : ''}`).join(', ')}.`);
  if (P.recipes?.length) L.push(`My recipes: ${P.recipes.map(r => `${r.name} (${r.portion.kcal} kcal per portion)`).join('; ')}.`);
  return L.length ? ['## Meal plan and habits', ...L] : null;
});
