'use strict';
/* Food & nutrition: diary, targets, my foods, Open Food Facts search, AI meal estimates, weight. */

// Typical values per 100 g: [name, kcal, protein, carbs, fat, serving label, serving grams]
const BASIC_FOODS = [
  ['Chicken breast, raw', 120, 22.5, 0, 2.6],
  ['Chicken breast, cooked', 165, 31, 0, 3.6],
  ['Egg', 143, 12.6, 0.7, 9.5, '1 egg', 55],
  ['Rice, white, cooked', 130, 2.7, 28, 0.3],
  ['Rice, white, dry', 360, 6.7, 79, 0.6],
  ['Pasta, dry', 371, 13, 75, 1.5],
  ['Pasta, cooked', 158, 5.8, 31, 0.9],
  ['Oats (ovesné vločky)', 379, 13, 68, 6.5, '1 portion', 50],
  ['Potatoes, boiled', 87, 1.9, 20, 0.1],
  ['Bread (chléb)', 240, 8, 48, 1.2, '1 slice', 50],
  ['Rohlík', 292, 9, 57, 3, '1 piece', 43],
  ['Houskový knedlík', 210, 6.5, 42, 1.5, '1 slice', 40],
  ['Banana', 89, 1.1, 23, 0.3, '1 medium', 120],
  ['Apple', 52, 0.3, 14, 0.2, '1 medium', 180],
  ['Orange', 47, 0.9, 12, 0.1, '1 medium', 150],
  ['Milk 1.5%', 46, 3.4, 4.8, 1.5, '1 glass', 250],
  ['Milk 3.5%', 64, 3.3, 4.7, 3.5, '1 glass', 250],
  ['Greek yogurt 0%', 59, 10, 3.6, 0.4],
  ['White yogurt 3%', 63, 4, 5, 3],
  ['Tvaroh polotučný', 120, 13, 3.5, 5],
  ['Tvaroh odtučněný', 70, 12.5, 4, 0.3],
  ['Eidam 30%', 260, 29, 1, 16, '1 slice', 20],
  ['Šunka (ham)', 110, 18, 1.5, 3.5, '1 slice', 20],
  ['Butter', 717, 0.9, 0.1, 81, '1 tsp', 5],
  ['Olive oil', 884, 0, 0, 100, '1 tbsp', 10],
  ['Peanut butter', 588, 25, 20, 50, '1 tbsp', 15],
  ['Almonds', 579, 21, 22, 50, 'handful', 30],
  ['Salmon, raw', 208, 20, 0, 13],
  ['Tuna, canned in water', 116, 26, 0, 1],
  ['Beef mince 15% fat, raw', 215, 18.6, 0, 15],
  ['Pork loin, raw', 143, 21, 0, 6],
  ['Lentils, cooked', 116, 9, 20, 0.4],
  ['Broccoli', 34, 2.8, 7, 0.4],
  ['Tomato', 18, 0.9, 3.9, 0.2, '1 medium', 120],
  ['Cucumber', 15, 0.7, 3.6, 0.1],
  ['Avocado', 160, 2, 9, 15, '½ avocado', 70],
  ['Whey protein', 400, 80, 8, 6, '1 scoop', 30],
  ['Beer 12° (pivo)', 43, 0.5, 3.6, 0, '0.5 l', 500],
  ['Coca-Cola', 42, 0, 10.6, 0, '0.33 l', 330],
  ['Pepsi Max / Coke Zero', 0.3, 0, 0, 0, '0.5 l', 500],
  ['Sugar', 400, 0, 100, 0, '1 tsp', 5],
  ['Honey', 304, 0.3, 82, 0, '1 tsp', 7],
  ['Dark chocolate 70%', 598, 7.8, 46, 43, '1 row', 20],
  ['Pizza margherita', 266, 11, 33, 10, '1 pizza', 350],
  ['French fries', 312, 3.4, 41, 15, '1 portion', 150],
].map((r, i) => ({ id: 'b' + i, name: r[0], per: { kcal: r[1], protein: r[2], carbs: r[3], fat: r[4] }, serving: r[5] ? { label: r[5], grams: r[6] } : null, source: 'basic' }));

const MEALS = [['breakfast', 'Breakfast', '🌅'], ['lunch', 'Lunch', '🍲'], ['dinner', 'Dinner', '🌙'], ['snack', 'Snacks', '🍎'], ['drinks', 'Drinks', '🥤']];

// Drinks: values per 100 ml. "hydrates" = counts toward the water goal (alcohol doesn't).
const DRINKS = [
  ['water', 'Water', '💧', 0, 0, 0, 0, true],
  ['sparkling', 'Sparkling', '🫧', 0, 0, 0, 0, true],
  ['tea', 'Tea', '🍵', 0, 0, 0, 0, true],        // unsweetened: ~1 kcal, treated as 0
  ['coffee', 'Coffee', '☕', 0, 0, 0, 0, true],   // black: ~2 kcal, treated as 0
  ['latte', 'Coffee + milk', '☕', 20, 1.1, 1.6, 1.0, true],
  ['juice', 'Juice', '🧃', 45, 0.5, 10.5, 0.1, true],
  ['cola', 'Cola / soda', '🥤', 42, 0, 10.6, 0, true],
  ['zero', 'Pepsi Max / Coke Zero', '🥤', 0, 0, 0, 0, true], // ~0.3 kcal per 100 ml, treated as 0
  ['milk', 'Milk', '🥛', 46, 3.4, 4.8, 1.5, true],
  ['beer', 'Beer', '🍺', 43, 0.5, 3.6, 0, false],
  ['wine', 'Wine', '🍷', 83, 0.1, 2.6, 0, false],
].map(([id, name, icon, kcal, protein, carbs, fat, hydrates]) => ({ id, name, icon, per: { kcal, protein, carbs, fat }, hydrates }));
let drinkKind = 'water';
const MACROS = [['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']];
const OFF_FIELDS = 'code,product_name,product_name_cs,product_name_en,brands,nutriments,serving_quantity,serving_size';

function nut() {
  if (!state.nutrition) state.nutrition = { profile: null, targets: null, foods: [], meals: [], log: {}, weight: {} };
  const n = state.nutrition;
  if (!n.water) n.water = {};
  return n;
}
const r1 = v => Math.round(v * 10) / 10;
const fmtKcal = v => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');
function macrosFor(per, grams) {
  const f = grams / 100;
  return { kcal: Math.round(per.kcal * f), protein: r1(per.protein * f), carbs: r1(per.carbs * f), fat: r1(per.fat * f) };
}
function dayEntries(k) { return nut().log[k] || []; }
function dayTotals(k) {
  return dayEntries(k).reduce((t, e) => ({ kcal: t.kcal + e.kcal, protein: t.protein + e.protein, carbs: t.carbs + e.carbs, fat: t.fat + e.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}
const mealName = id => MEALS.find(m => m[0] === id)?.[1] || 'Snacks';
const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// Which meal a time belongs to: 05–10:59 breakfast · 11–14:59 lunch · 15–16:59 snacks · 17–21:29 dinner · otherwise snacks.
function mealForTime(t) {
  const m = /^\d\d:\d\d$/.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3) : null;
  if (m == null) return 'snack';
  return m >= 300 && m < 660 ? 'breakfast' : m >= 660 && m < 900 ? 'lunch' : m >= 1020 && m < 1290 ? 'dinner' : 'snack';
}
function defaultMeal() { return mealForTime(nowTime()); }
const latestWeight = () => { const w = nut().weight, ks = Object.keys(w).sort(); return ks.length ? w[ks.at(-1)] : null; };

/* ---------- Water & drinks ---------- */
function defaultWaterGoal() {
  const w = latestWeight();
  return w ? Math.min(4000, Math.max(1500, Math.round(w * 35 / 250) * 250)) : 2500;
}
const waterGoal = () => nut().waterGoal || defaultWaterGoal();
const waterEntries = k => nut().water[k] || [];
const waterTotal = k => waterEntries(k).filter(e => e.hydrates !== false).reduce((s, e) => s + e.ml, 0);
const fmtL = ml => String(Math.round(ml / 10) / 100) + ' l'; // 1250 → "1.25 l", 2000 → "2 l"
function addDrink(kindId, ml, date) {
  const d = DRINKS.find(x => x.id === kindId) || DRINKS[0], n = nut();
  const now = new Date();
  const we = { id: uid(), kind: d.id, ml, t: date === dkey() ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : '', hydrates: d.hydrates };
  if (d.per.kcal > 0) { // drinks with calories also go into the food diary
    const fe = { id: uid(), meal: 'drinks', t: we.t, name: `${tr(d.name)} ${ml} ml`, grams: ml, ...macrosFor(d.per, ml), waterId: we.id };
    (n.log[date] ||= []).push(fe);
    we.foodId = fe.id;
  }
  (n.water[date] ||= []).push(we);
  return d;
}
function removeDrink(date, id) {
  const n = nut(), we = waterEntries(date).find(e => e.id === id);
  if (!we) return;
  n.water[date] = waterEntries(date).filter(e => e.id !== id);
  if (we.foodId) n.log[date] = (n.log[date] || []).filter(e => e.id !== we.foodId);
}
function waterCard(k) {
  const total = waterTotal(k), goal = waterGoal(), entries = waterEntries(k);
  const glasses = Math.min(16, Math.round(goal / 250)), full = Math.floor(total / 250);
  const sel = DRINKS.find(d => d.id === drinkKind) || DRINKS[0];
  return `<div class="card water-card">
    <div class="card-head"><h2>💧 Drinks & water</h2>
      <div class="row"><span class="num"><b>${fmtL(total)}</b> <span class="muted">/ ${fmtL(goal)}</span></span>
        <button class="icon-btn" title="Change daily water goal" data-action="water-goal">✎</button></div></div>
    <div class="bar water-bar"><i style="width:${Math.min(100, total / goal * 100)}%"></i></div>
    <div class="glasses" aria-hidden="true">${Array.from({ length: glasses }, (_, i) => `<span class="${i < full ? 'on' : ''}">💧</span>`).join('')}</div>
    <div class="drink-chips">${DRINKS.map(d => `<button class="chip-btn ${d.id === drinkKind ? 'on' : ''}" data-action="drink-kind" data-id="${d.id}">${d.icon} ${d.name}</button>`).join('')}</div>
    <div class="row">
      ${[[250, 'glass'], [330, 'can'], [500, 'bottle']].map(([ml, l]) => `<button class="btn ${ml === 250 ? 'primary' : ''}" data-action="drink-add" data-id="${ml}">+ ${ml} ml <span class="small" style="opacity:.75">${l}</span></button>`).join('')}
      <button class="btn ghost" data-action="drink-custom">Other…</button>
    </div>
    ${sel.per.kcal > 0 ? `<p class="small muted" style="margin:0">${sel.icon} ${esc(sel.name)}: ${sel.per.kcal} kcal per 100 ml${sel.hydrates ? '' : '. Alcohol doesn’t count toward your water goal'}. Calories are added to your food diary under Drinks.</p>` : ''}
    ${entries.length ? `<div class="drink-log">${[...entries].reverse().map(e => {
      const d = DRINKS.find(x => x.id === e.kind) || DRINKS[0];
      return `<span class="drink-pill ${e.hydrates === false ? 'muted' : ''}">${d.icon} ${d.id === 'water' ? '' : esc(d.name) + ' '}${e.ml} ml${e.t ? ` <span class="muted">${e.t}</span>` : ''}<button class="icon-btn" title="Remove" data-action="drink-del" data-id="${e.id}">✕</button></span>`;
    }).join('')}</div>` : ''}
  </div>`;
}

/* ---------- Targets ---------- */
const ACTIVITY = [
  [1.2, 'Sedentary (desk job, little exercise)'],
  [1.375, 'Light (exercise 1–3× per week)'],
  [1.55, 'Moderate (exercise 3–5× per week)'],
  [1.725, 'Active (hard exercise 6–7× per week)'],
  [1.9, 'Very active (physical job + training)'],
];
function calcTargets(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const tdee = bmr * p.activity;
  const rate = goalRate(p), floor = p.sex === 'm' ? 1500 : 1200;
  let kcal = tdee + rate * KCAL_PER_KG / 7; // 1 kg of body weight ≈ 7 700 kcal
  if (rate < 0) kcal = Math.max(floor, kcal);
  kcal = Math.round(kcal / 10) * 10;
  const protein = Math.round(p.weight * (rate <= -0.75 ? 2.2 : rate < 0 ? 2.0 : 1.8)); // more protein keeps muscle in a big deficit
  const fat = Math.round(kcal * 0.27 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, tdee: Math.round(tdee), rate, realRate: Math.round((kcal - tdee) * 7 / KCAL_PER_KG * 100) / 100 };
}
const KCAL_PER_KG = 7700;
// kg per week: below 0 = lose, above 0 = gain. Older profiles only have goal: lose / keep / gain.
const goalRate = p => p.rate != null ? +p.rate : p.goal === 'lose' ? -0.5 : p.goal === 'gain' ? 0.25 : 0;
const kgNum = v => (LANG === 'cs' ? String(Math.abs(v)).replace('.', ',') : String(Math.abs(v)));
const GOAL_RATES = [
  [-1.5, 'Lose fast', 'Hubnout rychle'], [-1, 'Lose', 'Hubnout'], [-0.75, 'Lose', 'Hubnout'], [-0.5, 'Lose (recommended)', 'Hubnout (doporučeno)'], [-0.25, 'Lose slowly', 'Hubnout pomalu'],
  [0, 'Keep my weight', 'Udržet váhu'], [0.25, 'Gain slowly / lean muscle', 'Přibrat pomalu / čisté svaly'], [0.5, 'Gain', 'Přibrat'],
];
function targetsForm() {
  const n = nut(), p = n.profile || {};
  openForm({
    title: 'Calculate daily targets',
    submit: 'Calculate & save',
    fields: [
      [{ name: 'sex', label: 'Sex', type: 'select', options: [{ value: 'm', label: 'Male', selected: p.sex !== 'f' }, { value: 'f', label: 'Female', selected: p.sex === 'f' }] },
       { name: 'age', label: 'Age', type: 'number', value: p.age ?? '' }],
      [{ name: 'height', label: 'Height (cm)', type: 'number', value: p.height ?? '' },
       { name: 'weight', label: 'Weight (kg)', type: 'number', value: latestWeight() ?? p.weight ?? '' }],
      { name: 'activity', label: 'Activity level', type: 'select', options: [...(p.week && !ACTIVITY.some(([v]) => v === +p.activity) ? [{ value: String(p.activity), label: L2(`From my week (×${p.activity})`, `Podle mého týdne (×${p.activity})`), selected: true }] : []), ...ACTIVITY.map(([v, l]) => ({ value: String(v), label: l, selected: +p.activity === v || (!p.activity && v === 1.375) }))] },
      { name: 'rate', label: L2('Goal', 'Cíl'), type: 'select', options: GOAL_RATES.map(([r, en, cs]) => ({ value: String(r), selected: goalRate(p) === r,
        label: L2(en, cs) + (r ? ` · ${r < 0 ? '−' : '+'}${kgNum(r)} ${L2('kg per week', 'kg týdně')}` : '') })) },
    ],
    onSubmit: v => {
      const rate = num(v.rate) || 0;
      const prof = { sex: v.sex, age: num(v.age), height: num(v.height), weight: num(v.weight), activity: num(v.activity), rate, goal: rate < 0 ? 'lose' : rate > 0 ? 'gain' : 'keep' };
      if (!prof.age || prof.age < 14 || prof.age > 100) return 'Enter your age';
      if (!prof.height || prof.height < 120 || prof.height > 230) return 'Enter your height in cm';
      if (!prof.weight || prof.weight < 30 || prof.weight > 300) return 'Enter your weight in kg';
      n.profile = { ...prof, ...(n.profile?.week ? { week: n.profile.week } : {}) }; // keep the usual training week
      n.targets = calcTargets(prof);
      if (!n.weight[dkey()]) n.weight[dkey()] = prof.weight;
      commit();
      const t = n.targets;
      if (t.realRate > t.rate + 0.05) toast(L2(`Targets set: ${fmtKcal(t.kcal)} kcal per day. That is the safe minimum, so expect about −${kgNum(Math.round(t.realRate * 10) / 10)} kg per week.`, `Cíle nastaveny: ${fmtKcal(t.kcal)} kcal denně. To je bezpečné minimum, počítej asi s −${kgNum(Math.round(t.realRate * 10) / 10)} kg týdně.`), 6000);
      else toast(`Targets set: ${fmtKcal(t.kcal)} kcal per day`);
    },
  });
  $('#modal form').insertAdjacentHTML('beforeend', `<p class="small muted no-tr" style="margin:0">${L2('−1 kg or more per week is a big deficit: more hunger and some muscle loss, best for a few weeks or with a lot to lose. Calories never go below 1 500 (men) / 1 200 (women).', '−1 kg a víc týdně je velký deficit: víc hladu a trochu ztráty svalů, vhodné na pár týdnů nebo při větší nadváze. Kalorie nikdy neklesnou pod 1 500 (muži) / 1 200 (ženy).')}</p>` + '<p class="small muted" style="margin:0">Uses the Mifflin–St Jeor formula. It’s an estimate: adjust after 2–3 weeks based on how your weight actually changes. Not medical advice.</p>');
  $('#modal form').appendChild($('#modal .form-actions'));
}
function targetsManual() {
  const t = nut().targets || { kcal: 2000, protein: 120, carbs: 220, fat: 65 };
  openForm({
    title: 'Edit daily targets',
    fields: [
      { name: 'kcal', label: 'Calories (kcal)', type: 'number', value: t.kcal },
      [{ name: 'protein', label: 'Protein (g)', type: 'number', value: t.protein }, { name: 'carbs', label: 'Carbs (g)', type: 'number', value: t.carbs }],
      { name: 'fat', label: 'Fat (g)', type: 'number', value: t.fat },
    ],
    onSubmit: v => {
      const nt = { kcal: num(v.kcal), protein: num(v.protein), carbs: num(v.carbs), fat: num(v.fat) };
      if (!nt.kcal || nt.kcal < 800) return 'Enter a calorie target';
      nut().targets = { ...nut().targets, ...nt };
      commit(); toast('Targets updated');
    },
  });
}

/* ---------- Open Food Facts ---------- */
function offToFood(p) {
  const n = p.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  if (kcal == null) return null;
  const brand = (Array.isArray(p.brands) ? p.brands.join(', ') : (p.brands || '')).replace(/\bxx:/g, '').replace(/-/g, ' ');
  const sq = num(p.serving_quantity);
  return {
    name: p.product_name_cs || p.product_name || p.product_name_en || 'Unnamed product',
    brand: brand.split(',').map(s => s.trim()).filter(Boolean).slice(0, 2).join(', '),
    per: { kcal: r1(kcal), protein: r1(num(n.proteins_100g) ?? 0), carbs: r1(num(n.carbohydrates_100g) ?? 0), fat: r1(num(n.fat_100g) ?? 0) },
    serving: sq ? { label: p.serving_size || `${sq} g`, grams: sq } : null,
    source: 'off', barcode: p.code || '',
  };
}
async function offSearch(q) {
  const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=30&langs=cs,en&fields=${OFF_FIELDS}`);
  if (!r.ok) throw new Error('Search failed (' + r.status + ')');
  const j = await r.json();
  return (j.hits || []).map(offToFood).filter(Boolean);
}
async function offBarcode(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`);
  if (r.status === 404) return [];
  if (!r.ok) throw new Error('Lookup failed (' + r.status + ')');
  const j = await r.json();
  const f = j.status === 1 && j.product ? offToFood({ ...j.product, code }) : null;
  return f ? [f] : [];
}

/* ---------- AI meal estimate ---------- */
// The AI gives per-100 g values and grams; the app does the multiplication, so totals always add up.
const MEAL_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' }, grams: { type: 'number' },
          kcal_100g: { type: 'number' }, protein_100g: { type: 'number' }, carbs_100g: { type: 'number' }, fat_100g: { type: 'number' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['name', 'grams', 'kcal_100g', 'protein_100g', 'carbs_100g', 'fat_100g', 'confidence'],
        additionalProperties: false,
      },
    },
    note: { type: 'string' },
  },
  required: ['items', 'note'],
  additionalProperties: false,
};
const ESTIMATE_PROMPT = `You are a precise sports nutritionist estimating meals for a food diary. Users write in Czech or English and often eat Czech food (e.g. svíčková, knedlíky, guláš, smažený sýr, chlebíček, řízek, bramborový salát).
For each distinct food or drink return one item:
- name: short, in the user's language, specific (e.g. "Kuřecí prsa grilovaná", "Rýže vařená", not just "maso").
- grams: the amount eaten (ml ≈ g for drinks). Use the user's amounts when given.
- kcal_100g, protein_100g, carbs_100g, fat_100g: values PER 100 g of the food AS EATEN (cooked rice ≈ 130 kcal, not dry rice ≈ 360). Use standard food-composition values (USDA / Czech tables).
- confidence: high (clear food and amount), medium, or low (hard to see or guess).
Rules: if no amount is given, assume a typical adult portion in a Czech household or restaurant. Split composite dishes into parts when that is more accurate (svíčková → sauce, beef, knedlíky). Include cooking oil, butter, sauces, dressings and sugar in drinks as separate items when they add meaningful calories — these are the most commonly missed calories. Don't invent foods that aren't there.
If the user lists their own foods or past corrections, use them: their own foods' values are exact, and corrections show how their real portions compare to your guesses.
note: one short sentence on the assumptions that matter most (portion size, cooking fat, what was unclear). If the input isn't food, return no items and explain in the note.`;
const PHOTO_PROMPT = ESTIMATE_PROMPT + `

The user sends a PHOTO of the meal (plus maybe a note — the note always wins over what you see). Work carefully, step by step:
1. Identify every food and drink, including sauces, toppings, oil sheen, butter, dressings, drinks in the background.
2. Find a size reference: dinner plate ≈ 26–28 cm, side plate ≈ 20 cm, bowl ≈ 15 cm, fork ≈ 19 cm, knife ≈ 22 cm, spoon ≈ 17 cm, adult hand ≈ 18 cm long, standard can 330 ml, glass ≈ 250 ml.
3. Estimate each item's volume or area and thickness from that reference, then convert to grams with realistic densities (cooked rice ~0.8 g/ml, mashed potato ~1.0, meat ~1.05, leafy salad ~0.1, sauce ~1.0).
4. Judge the cooking method (fried, breaded, grilled, boiled) and add the fat it implies; a fried or breaded item absorbs about 10–15 % of its weight in oil.
5. Packaged products: if a brand or label is visible, use that product's real values.
Camera angle shrinks food seen from the side — correct for perspective. If something is partly hidden or ambiguous, pick the most likely option, mark it low confidence and mention it in the note.`;

// Turn the AI's answer into diary items: amounts × per-100 g values, with a sanity check on calories.
function mealFromAi(data) {
  return {
    note: data.note,
    items: data.items.filter(it => it.grams > 0).map(it => {
      const g = Math.max(1, Math.round(it.grams)), k = g / 100;
      const p = Math.max(0, it.protein_100g), c = Math.max(0, it.carbs_100g), f = Math.max(0, it.fat_100g);
      // Calories can't be lower than the macros allow (alcohol can make them higher, so only fix "too low").
      const atw = p * 4 + c * 4 + f * 9;
      const k100 = Math.max(0, it.kcal_100g) < atw * 0.85 ? atw : Math.max(0, it.kcal_100g);
      return { name: it.name, grams: g, kcal: Math.round(k100 * k), protein: r1(p * k), carbs: r1(c * k), fat: r1(f * k), conf: it.confidence, on: true };
    }),
  };
}
// Context that makes estimates personal: the user's own foods and how they corrected past guesses.
function aiPersonalContext() {
  const n = nut(), L = [];
  const foods = [...n.foods].sort((a, b) => (b.uses || 0) - (a.uses || 0)).slice(0, 25);
  if (foods.length) L.push('My own foods (exact values per 100 g): ' + foods.map(f => `${f.name}${f.brand ? ' (' + f.brand + ')' : ''}: ${f.per.kcal} kcal, P ${f.per.protein}, C ${f.per.carbs}, F ${f.per.fat}`).join('; ') + '.');
  const cal = (n.aiCal || []).slice(-15);
  if (cal.length) L.push('My past corrections of your portion guesses (your guess → what I really ate): ' + cal.map(x => `${x.n} ${x.ai} g → ${x.g} g`).join('; ') + '.');
  return L.length ? '\n\n' + L.join('\n') : '';
}

function aiItemsHtml() {
  const c = addCtx, items = c.ai?.items || [];
  if (!items.length || c.aiSource !== c.tab) return ''; // results belong to the tab that asked for them
  return `<div class="food-list">${items.map((it, i) => `<label class="ai-item"><input type="checkbox" data-fa-ai="on" data-i="${i}" ${it.on ? 'checked' : ''}>
      ${typeof rateFood === 'function' ? gradeChip(rateFood(it, c.date)) : ''}<span class="fr-name">${esc(it.name)}${it.conf === 'low' ? ' <span class="conf-low" title="Hard to see — check the amount">check</span>' : ''}</span>
      <input type="text" inputmode="decimal" autocomplete="off" class="grams-in" data-fa-ai="grams" data-i="${i}" value="${it.grams}" min="1" step="any" aria-label="grams"><span class="muted small">g</span>
      <span class="fr-meta" id="fa-ai-m${i}">${fmtKcal(it.kcal)} kcal · P ${it.protein} · C ${it.carbs} · F ${it.fat}</span></label>`).join('')}</div>
    <p class="small muted" style="margin:0">${esc(c.ai.note || '')}</p>${typeof sourcesHtml === 'function' ? sourcesHtml(c.ai.sources) : ''}
    <div class="row"><button type="button" class="btn primary" data-fa="ai-add">Add selected</button><span class="muted small" id="fa-ai-total"></span></div>`;
}

const LABEL_PROMPT = `You read nutrition labels from photos of food packaging (often Czech: "Výživové údaje", "Energetická hodnota", "Bílkoviny", "Sacharidy", "Tuky").
Return the values PER 100 g (or per 100 ml). If only per-serving values are shown, convert to per 100 g using the serving size. Energy in kcal (if only kJ is shown, divide by 4.184).
Read digits carefully (decimal commas, e.g. "3,5" = 3.5). Carbs = total carbohydrates ("Sacharidy"), not "z toho cukry"; fat = total fat ("Tuky"), not "z toho nasycené". Check that kcal ≈ 4×protein + 4×carbs + 9×fat; if not, re-read the numbers.
name: the product name if visible, otherwise a short description in the label's language. brand: if visible, else "". serving_g: the stated serving/portion size in grams, or 0 if none.
readable: false if the label isn't readable; then explain in note. note: one short sentence about anything uncertain.`;
const LABEL_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' }, brand: { type: 'string' },
    kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' },
    serving_g: { type: 'number' }, readable: { type: 'boolean' }, note: { type: 'string' },
  },
  required: ['name', 'brand', 'kcal', 'protein', 'carbs', 'fat', 'serving_g', 'readable', 'note'],
  additionalProperties: false,
};
async function photoContent(blob, text) {
  const img = await resizeImage(blob, 1568, 0.88); // the AI's full detail size: sharper portions and label text
  return [
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await blobToB64(img.blob) } },
    { type: 'text', text },
  ];
}
async function estimateMealPhoto(blob, note) {
  const msg = await callClaude({
    system: PHOTO_PROMPT,
    messages: [{ role: 'user', content: await photoContent(blob, (note ? `My note: ${note}` : 'Estimate this meal.') + aiPersonalContext()) }],
    onText: () => {}, effort: 'high', // best accuracy for photos (takes a few seconds longer)
    format: { type: 'json_schema', schema: MEAL_SCHEMA },
  });
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined to analyze this photo.');
  return mealFromAi(JSON.parse(textOf(msg.content)));
}
async function readLabelPhoto(blob) {
  const msg = await callClaude({
    system: LABEL_PROMPT,
    messages: [{ role: 'user', content: await photoContent(blob, 'Read this nutrition label.') }],
    onText: () => {}, effort: 'medium',
    format: { type: 'json_schema', schema: LABEL_SCHEMA },
  });
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined to read this photo.');
  return JSON.parse(textOf(msg.content));
}

// Describe it can look things up: when the text names a restaurant, chain or product, Claude searches the web and
// reads the brand's nutrition table. Web search answers carry citations, which the strict JSON format doesn't allow,
// so this call asks for the JSON at the end of the answer instead; if that can't be read, the strict call runs with
// what was found.
const ESTIMATE_WEB = `

# Looking things up
You can search the web (web_search) and read pages (web_fetch). When the description names a specific restaurant, chain, café, bakery, menu item or packaged product (for example "bageta z Bageterie Boulevard", "Big Mac", "Pilos tvaroh"), first look up its real nutrition values: prefer the brand's own nutrition or allergen table (PDF menus count), then reliable databases. Use one or two searches and read the best page. Convert the values to per 100 g: if the source gives them per portion, divide by the portion weight (and use that weight as grams when the user ate one portion). For ordinary home-made food, don't search. In the note, say in a few words where the values came from, or that they are estimates.

# Answer format
After any searching, end your answer with only a JSON object in a \`\`\`json code block, exactly in this shape:
{"items":[{"name":"...","grams":0,"kcal_100g":0,"protein_100g":0,"carbs_100g":0,"fat_100g":0,"confidence":"high|medium|low"}],"note":"..."}`;
// The JSON at the end of an answer, checked field by field (null when it isn't usable).
function parseMealJson(raw) {
  const blocks = [...String(raw).matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]);
  const last = blocks.at(-1) ?? (String(raw).match(/\{[\s\S]*\}/) || [])[0];
  if (!last) return null;
  let d;
  try { d = JSON.parse(last); } catch { return null; }
  if (!d || !Array.isArray(d.items)) return null;
  const numOk = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const items = d.items.filter(it => it && typeof it.name === 'string' && ['grams', 'kcal_100g', 'protein_100g', 'carbs_100g', 'fat_100g'].every(k => numOk(it[k])))
    .map(it => ({ ...it, confidence: ['high', 'medium', 'low'].includes(it.confidence) ? it.confidence : 'medium' }));
  if (d.items.length && !items.length) return null;
  return { items, note: typeof d.note === 'string' ? d.note : '' };
}
async function estimateMeal(text, onStatus = null) {
  let found = '';
  if (typeof webOn === 'function' && webOn()) {
    const msg = await callClaude({
      system: ESTIMATE_PROMPT + ESTIMATE_WEB,
      messages: [{ role: 'user', content: text + aiPersonalContext() }],
      onText: () => {}, effort: 'medium', web: true, onStatus,
    });
    if (msg.stop_reason === 'refusal') throw new Error('The AI declined to estimate this.');
    const raw = textOf(msg.content), data = parseMealJson(raw), sources = sourcesOf(msg.content);
    if (data) return { ...mealFromAi(data), sources };
    found = raw.replace(/```[\s\S]*?```/g, '').trim().slice(0, 4000); // the answer wasn't usable JSON: pass on what it found
  }
  const msg = await callClaude({
    system: ESTIMATE_PROMPT,
    messages: [{ role: 'user', content: text + aiPersonalContext() + (found ? `\n\nWhat was found on the web about these foods (use these values if they fit):\n${found}` : '') }],
    onText: () => {},
    effort: 'medium',
    format: { type: 'json_schema', schema: MEAL_SCHEMA },
  });
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined to estimate this.');
  return mealFromAi(JSON.parse(textOf(msg.content)));
}

/* ---------- Logging ---------- */
function upsertFood(food) {
  const n = nut();
  let f = food.id && food.source !== 'basic' ? n.foods.find(x => x.id === food.id) : null;
  if (!f && food.barcode) f = n.foods.find(x => x.barcode === food.barcode);
  if (!f) f = n.foods.find(x => x.name === food.name && (x.brand || '') === (food.brand || ''));
  if (!f) { f = { ...food, id: uid(), uses: 0, source: food.source === 'basic' ? 'manual' : food.source }; n.foods.push(f); }
  else if (food !== f && (food.source === 'manual' || food.source === 'label')) {
    // You just typed or photographed new values: they win over the old saved ones.
    Object.assign(f, { per: food.per, serving: food.serving || f.serving });
  }
  if (food.barcode && !f.barcode) f.barcode = food.barcode;
  f.uses = (f.uses || 0) + 1; f.lastUsed = dkey();
  return f;
}
function logFood(food, grams, meal, date, t = nowTime()) {
  const f = upsertFood(food);
  (nut().log[date] ||= []).push({ id: uid(), meal, t, name: f.brand ? `${f.name} · ${f.brand}` : f.name, grams, foodId: f.id, ...macrosFor(f.per, grams) });
}
function logRaw(item, meal, date, t = nowTime()) {
  (nut().log[date] ||= []).push({ id: uid(), meal, t, name: item.name, grams: item.grams, kcal: item.kcal, protein: item.protein, carbs: item.carbs, fat: item.fat });
}

/* ---------- Barcode scanning (camera) ---------- */
// Each camera frame is cut to the area inside the white box (bigger, sharper barcode) and read by
// Chrome's built-in barcode reader when the phone has one, and by a backup reader (ZXing) as well,
// so it works even on phones where the built-in reader is missing or silently returns nothing.
const SCAN_BUILD = 's9';
// Food barcodes end with a check digit: a misread almost always fails this test.
function validGtin(code) {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  const d = [...code].map(Number), check = d.pop();
  const sum = d.reverse().reduce((t, x, i) => t + x * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check;
}
const canScan = () => !!navigator.mediaDevices?.getUserMedia;
const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
// Backup reader: ZXing (WebAssembly) used directly, so we can turn on its extra-effort options.
let backupDetector = null;
function getBackupDetector() {
  if (!backupDetector) {
    backupDetector = import('https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.6/reader/+esm')
      .then(async m => {
        await m.prepareZXingModule({ fireImmediately: true });
        const formats = ['EAN13', 'EAN8', 'UPCA', 'UPCE'];
        return {
          // Lenient settings so tilted, dim and blurry codes are found; wrong reads are filtered
          // out afterwards by the check digit and by voting across many frames (see startScan).
          detect: async (cv, opts = {}) => {
            const x = cv.getContext('2d', { willReadFrequently: true });
            const res = await m.readBarcodes(x.getImageData(0, 0, cv.width, cv.height), { formats, tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, minLineCount: 1, maxNumberOfSymbols: 3, ...opts });
            return res.filter(r => r.isValid).map(r => ({ rawValue: r.text }));
          },
        };
      })
      .catch(e => { backupDetector = null; throw e; });
  }
  return backupDetector;
}
async function getNativeDetector() {
  try {
    if (!('BarcodeDetector' in window)) return null;
    const supported = [].concat(await BarcodeDetector.getSupportedFormats());
    const ok = SCAN_FORMATS.filter(f => supported.includes(f));
    return ok.length ? new BarcodeDetector({ formats: ok }) : null;
  } catch { return null; }
}
function stopCamera(c) {
  if (c?.stream) { c.stream.getTracks().forEach(t => t.stop()); c.stream = null; }
}
// Copy the part of the video that is inside the on-screen box (a bit larger for tolerance).
// Frame versions tried in turn, so tilted, dim, shiny or far-away barcodes still get read:
// the area inside the box, the whole picture, boosted contrast, and the picture turned in 10° steps
// (the reader also tries 90°, so together every angle is covered).
const SCAN_VARIANTS = [
  { crop: true },
  { crop: false, rotate: 10 },
  { crop: false, rotate: -10 },
  { crop: true, boost: true, opts: { binarizer: 'GlobalHistogram' } },
  { crop: false, rotate: 20 },
  { crop: false, rotate: -20 },
  { crop: false },
  { crop: false, rotate: 30 },
  { crop: false, rotate: -30 },
  { crop: true, boost: true, opts: { tryDenoise: true } },
  { crop: false, rotate: 40 },
  { crop: false, rotate: -40 },
];
function grabFrame(v, cv, vr) {
  const vw = v.videoWidth, vh = v.videoHeight;
  let sx = 0, sy = 0, sw = vw, sh = vh;
  if (vr.crop) {
    // Read exactly what is inside the on-screen square (plus a small margin).
    const W = v.clientWidth || vw, H = v.clientHeight || vh;
    const sc = Math.max(W / vw, H / vh); // object-fit: cover
    const offX = (vw - W / sc) / 2, offY = (vh - H / sc) / 2;
    const fr = document.querySelector('.scan-frame')?.getBoundingClientRect(), vb = v.getBoundingClientRect?.();
    let fx = W * 0.08, fy = (H - W * 0.84) / 2, fw = W * 0.84, fh = W * 0.84;
    if (fr && vb && fr.width) { fx = fr.left - vb.left; fy = fr.top - vb.top; fw = fr.width; fh = fr.height; }
    const m = 0.06 * fw;
    sx = Math.max(0, offX + (fx - m) / sc); sy = Math.max(0, offY + (fy - m) / sc);
    sw = Math.min(vw - sx, (fw + 2 * m) / sc); sh = Math.min(vh - sy, (fh + 2 * m) / sc);
  }
  const scale = Math.min(1, 1280 / Math.max(sw, sh));
  cv.width = Math.round(sw * scale); cv.height = Math.round(sh * scale);
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.save();
  if (vr.rotate) {
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
    x.translate(cv.width / 2, cv.height / 2); x.rotate(vr.rotate * Math.PI / 180); x.translate(-cv.width / 2, -cv.height / 2);
  }
  x.drawImage(v, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  x.restore();
  if (vr.boost) boostContrast(x, cv.width, cv.height);
  return cv;
}
// Grey + stretch the darkest 2 % to black and brightest 2 % to white (helps dim light and glare).
function boostContrast(x, w, h) {
  const img = x.getImageData(0, 0, w, h), d = img.data, hist = new Uint32Array(256), n = w * h;
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = g; hist[g]++; }
  let lo = 0, hi = 255, acc = 0;
  while (lo < 255 && (acc += hist[lo]) < n * 0.02) lo++;
  acc = 0;
  while (hi > 0 && (acc += hist[hi]) < n * 0.02) hi--;
  const k = 255 / Math.max(16, hi - lo);
  for (let i = 0; i < d.length; i += 4) { const g = Math.max(0, Math.min(255, (d[i] - lo) * k)); d[i] = d[i + 1] = d[i + 2] = g; }
  x.putImageData(img, 0, 0);
  return (lo + hi) / 2; // rough brightness
}
function frameBrightness(cv) {
  const x = cv.getContext('2d', { willReadFrequently: true }), w = Math.min(64, cv.width), h = Math.min(36, cv.height);
  const t = document.createElement('canvas'); t.width = w; t.height = h;
  const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(cv, 0, 0, w, h);
  const d = tx.getImageData(0, 0, w, h).data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
  return sum / (d.length / 4) / 3;
}
// The camera needs a moment to switch on, so it starts early: when the Add food menu opens, or when the finger
// touches a Scan button. Only once a scan has worked before, so opening the menu never asks for permission.
const CAM_OK = 'lifeprogress.camOk';
const openCamera = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
let warm = null, warmTimer = 0; // a camera started early and not used yet
function warmCamera(ms) { // switched off again after ms unless a scan takes it over
  if (mlScanner()) return; // the phone's own scanner opens its own camera
  try { if (!canScan() || !localStorage.getItem(CAM_OK)) return; } catch { return; }
  warm ||= openCamera();
  warm.catch(() => { warm = null; });
  clearTimeout(warmTimer); warmTimer = setTimeout(coolCamera, ms);
}
function coolCamera() {
  clearTimeout(warmTimer);
  warm?.then(s => s.getTracks().forEach(t => t.stop())).catch(() => {});
  warm = null;
}
function takeCamera() {
  clearTimeout(warmTimer);
  const cam = warm;
  warm = null;
  return cam ? cam.catch(openCamera) : openCamera();
}
(() => {
  const onScan = e => e.target.closest?.('[data-action="food-scan"], [data-action="today-scan"], [data-sheet="sheet-scan"], [data-fa="scan"]');
  const menuOpen = () => !!$('#modal .add-sheet') && $('#modal').open;
  document.addEventListener('pointerdown', e => { if (onScan(e)) warmCamera(menuOpen() ? 30000 : 1500); }, { passive: true });
  document.addEventListener('pointercancel', () => { if (warm && !menuOpen()) coolCamera(); }, { passive: true }); // it was a scroll, not a tap
  document.addEventListener('visibilitychange', () => { if (document.hidden) coolCamera(); });
})();
// Android app 5+: Google's ML Kit scanner, run by the phone itself (real autofocus, fast). The camera in the
// app's web view (below) stays as the backup: in the browser, or while Google's scanner part is still downloading.
const mlScanner = () => (typeof NATIVE !== 'undefined' && NATIVE ? window.Capacitor?.Plugins?.BarcodeScanner : null);
// The scanner screen (S1): the phone's camera runs natively behind the app, ML Kit reads the codes, and the app
// draws its own frame and buttons on top (light, 1×/2× zoom, type the number, close).
let mlkCancel = null;
async function mlScan(c) {
  const bs = mlScanner();
  try {
    let p = await bs.checkPermissions();
    if (p.camera !== 'granted') p = await bs.requestPermissions();
    if (p.camera !== 'granted') return false; // the backup scanner explains how to allow the camera
  } catch { return false; }
  const torch = await bs.isTorchAvailable().then(r => r.available).catch(() => false);
  const maxZoom = await bs.getMaxZoomRatio().then(r => r.zoomRatio).catch(() => 1);
  return new Promise(resolve => {
    let done = false, sub = null, zoom = 1, hintT = 0;
    const seen = new Map();
    const ov = document.createElement('div');
    ov.id = 'mlk'; ov.className = 'no-tr';
    ov.innerHTML = `<div class="mlk-top"><button class="mlk-rb" data-mlk="close" aria-label="${L2('Close', 'Zavřít')}">✕</button><span class="mlk-pill">${L2('Scan barcode', 'Skenuj čárový kód')}</span><span class="mlk-rb" style="visibility:hidden"></span></div>
      <div class="mlk-mid"><div class="mlk-frame"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span class="mlk-laser"></span></div>
        <div class="mlk-pill" id="mlk-hint">${L2('Hold the barcode inside the frame', 'Drž čárový kód v rámečku')}</div></div>
      <div class="mlk-btns">
        ${torch ? `<button class="mlk-bb" data-mlk="torch"><span>🔦</span>${L2('Light', 'Světlo')}</button>` : ''}
        ${maxZoom >= 2 ? `<button class="mlk-bb" data-mlk="zoom"><span id="mlk-z">1×</span>${L2('Zoom', 'Přiblížit')}</button>` : ''}
        <button class="mlk-bb" data-mlk="type"><span>⌨</span>${L2('Type number', 'Napsat číslo')}</button>
      </div>`;
    const d = $('#modal');
    d.appendChild(ov);
    document.body.classList.add('mlk-on');
    const finish = async code => {
      if (done) return;
      done = true; mlkCancel = null; clearTimeout(hintT);
      await sub?.remove().catch(() => {});
      await bs.stopScan().catch(() => {});
      document.body.classList.remove('mlk-on');
      ov.remove();
      resolve(true);
      if (addCtx !== c) return;
      if (code === 'type') { c.scan = false; c.tab = 'search'; renderAdd(); autoFocus($('#fa-sq')); }
      else if (code) { navigator.vibrate?.(60); await lookupScanned(code); }
      else { c.scan = false; renderAdd(); }
    };
    mlkCancel = () => finish(null);
    ov.addEventListener('click', async e => {
      const b = e.target.closest('[data-mlk]');
      if (!b) return;
      const a = b.dataset.mlk;
      if (a === 'close') finish(null);
      else if (a === 'type') finish('type');
      else if (a === 'torch') { await bs.toggleTorch().catch(() => {}); b.classList.toggle('on'); }
      else if (a === 'zoom') { zoom = zoom === 1 ? 2 : 1; await bs.setZoomRatio({ zoomRatio: zoom }).catch(() => {}); $('#mlk-z').textContent = zoom + '×'; b.classList.toggle('on', zoom > 1); }
    });
    hintT = setTimeout(() => { const h = $('#mlk-hint'); if (h) h.textContent = L2('Not reading? Try 🔦 Light or 2× zoom, or type the number.', 'Nečte to? Zkus 🔦 světlo nebo 2× zoom, nebo napiš číslo.'); }, 15000);
    (async () => {
      try {
        sub = await bs.addListener('barcodesScanned', r => {
          for (const x of r.barcodes || []) {
            const v = (x.rawValue || '').trim();
            if (!v) continue;
            const n = (seen.get(v) || 0) + 1;
            seen.set(v, n);
            // A code with a correct check digit is taken at once; others (e.g. UPC-E) once read twice.
            if (validGtin(v) || n >= 2) { finish(v); return; }
          }
        });
        await bs.startScan({ formats: ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E'], resolution: 2 });
      } catch (e) {
        console.warn('Scanner failed: ' + (e?.message || e));
        if (done) return;
        done = true; mlkCancel = null; clearTimeout(hintT);
        await sub?.remove().catch(() => {});
        document.body.classList.remove('mlk-on'); ov.remove();
        resolve(false); // fall back to the scanner in the app
      }
    })();
  });
}
async function startScan() {
  const c = addCtx;
  if (!c) return;
  if (mlScanner() && !c.webScan && await mlScan(c)) return;
  stopCamera(c);
  const token = c.scanId = uid(); // a newer Scan/Cancel makes this run stop quietly
  const live = () => addCtx === c && c.scan && c.scanId === token;
  c.scan = true; c.sel = null; c.torchOn = false;
  // The camera is asked for first; everything else (the readers) waits until its picture is on screen.
  const camera = takeCamera();
  camera.catch(() => {}); // handled below
  renderAdd();
  const info = { native: null, backup: 'loading', frames: 0, err: '' };
  const showInfo = () => {
    const el = $('#fa-scan-dbg');
    if (el) el.textContent = `${SCAN_BUILD} · built-in: ${info.native ?? '…'} · backup: ${info.backup} · ${info.size || 'no camera yet'} · ${info.frames} frames${info.err ? ' · ' + info.err : ''}`;
  };
  showInfo();
  let backup = null, native = null;
  let stream = null;
  try {
    stream = await camera;
    try { localStorage.setItem(CAM_OK, '1'); } catch { /* ignore */ }
    if (!live()) { stream.getTracks().forEach(t => t.stop()); return; }
    c.stream = stream;
    const v = $('#fa-video');
    v.srcObject = stream;
    v.addEventListener('playing', () => v.closest('.scanner')?.classList.add('on'), { once: true });
    await v.play().catch(() => {});
    if (!live()) return;
    getNativeDetector().then(d => { native = d; info.native = d ? 'yes' : 'no'; });
    getBackupDetector().then(d => { backup = d; info.backup = 'ready'; }).catch(e => { info.backup = 'failed (' + (e.message || e.name) + ')'; });
    const track = stream.getVideoTracks()[0];
    const caps = track.getCapabilities?.() || {};
    if (caps.torch) $('#fa-torch').hidden = false;
    // Keep focusing and adjusting brightness, and zoom in a little so the phone can be held further
    // away (sharper focus, less tilt) when the camera allows it.
    const adv = {};
    if (caps.focusMode?.includes('continuous')) adv.focusMode = 'continuous';
    if (caps.exposureMode?.includes('continuous')) adv.exposureMode = 'continuous';
    if (caps.whiteBalanceMode?.includes('continuous')) adv.whiteBalanceMode = 'continuous';
    if (caps.zoom && caps.zoom.max >= 1.5) adv.zoom = Math.min(caps.zoom.max, 1.8);
    if (Object.keys(adv).length) track.applyConstraints({ advanced: [adv] }).catch(() => {});
    let darkWarned = false, vi = 0;
    const cv = document.createElement('canvas');
    const read = async (det, img, opts) => {
      try { return await det.detect(img, opts); } catch (e) { info.err = (e.message || e.name || 'read error').slice(0, 60); return []; }
    };
    const started = Date.now();
    let hinted = false;
    // Voting: every read of a valid code scores a point. A code wins once it has 3+ points from 2+
    // frames (8-digit codes: 4+) and at least twice the points of any other code — a one-off misread
    // can't win against the real number, which many frame versions keep reading.
    const votes = new Map(), framesSeen = new Map();
    while (live()) {
      let hit = null;
      if (v.readyState >= 2 && v.videoWidth) {
        info.size = `${v.videoWidth}×${v.videoHeight}`;
        if (info.frames % 12 === 0 && !darkWarned && frameBrightness(grabFrame(v, cv, { crop: true })) < 55) {
          darkWarned = true;
          const h = $('#fa-scan-hint');
          if (h) h.textContent = caps.torch ? 'It’s quite dark — tap 🔦 Light.' : 'It’s quite dark — move to better light.';
          if (caps.torch) $('#fa-torch')?.classList.add('primary', 'pulse');
        }
        info.frames++;
        // Try as many versions of this frame as fit in ~90 ms, continuing where the last frame stopped.
        const seen = [], t0 = performance.now();
        do {
          const vr = SCAN_VARIANTS[vi++ % SCAN_VARIANTS.length];
          const img = grabFrame(v, cv, vr);
          if (native && !vr.rotate) (await read(native, img)).forEach(x => seen.push(x.rawValue));
          if (backup && live()) (await read(backup, img, vr.opts)).forEach(x => seen.push(x.rawValue));
        } while (backup && live() && performance.now() - t0 < 90);
        const valid = seen.filter(validGtin);
        valid.forEach(code => votes.set(code, (votes.get(code) || 0) + 1));
        new Set(valid).forEach(code => framesSeen.set(code, (framesSeen.get(code) || 0) + 1));
        for (const [code, n] of votes) {
          const rival = Math.max(0, ...[...votes].filter(([k]) => k !== code).map(([, x]) => x));
          if (n >= (code.length === 8 ? 4 : 3) && framesSeen.get(code) >= 2 && n >= rival * 2) { hit = { rawValue: code }; break; }
        }
        if (votes.size) info.err = 'reading ' + [...votes.keys()].slice(-1)[0];
      }
      showInfo();
      if (hit && live()) {
        stopCamera(c);
        navigator.vibrate?.(60);
        await lookupScanned(hit.rawValue);
        return;
      }
      if (!hinted && Date.now() - started > 15000) {
        hinted = true;
        const h = $('#fa-scan-hint');
        if (h) h.textContent = 'Not reading? Hold the barcode flat, 10–20 cm away, in good light — or type the number below.';
      }
      await new Promise(r => setTimeout(r, 40));
    }
  } catch (e) {
    if (stream && c.stream !== stream) stream.getTracks().forEach(t => t.stop());
    if (c.scanId !== token) return; // cancelled or restarted: not a real camera error
    stopCamera(c);
    if (addCtx !== c || !c.scan) return;
    c.scan = false; c.tab = 'search';
    c.status = e.name === 'NotAllowedError'
      ? 'Camera access was blocked. In Chrome: tap the icon left of the address (or App info → Permissions) and allow the camera, then try again.'
      : 'Could not start the scanner (' + (e.message || e.name) + '). You can type the barcode number here instead.';
    renderAdd();
  }
}
async function lookupScanned(code) {
  const c = addCtx;
  if (!c) return;
  c.scan = false;
  const mine = nut().foods.find(f => f.barcode === code);
  if (mine) { c.sel = { food: mine, grams: mine.serving?.grams || 100, code }; renderAdd(); autoFocus($('#fa-grams'), true); return; }
  c.tab = 'search'; c.sq = code; c.busy = true; c.results = null; c.status = '';
  renderAdd();
  try {
    const res = await offBarcode(code);
    if (addCtx !== c) return;
    c.busy = false;
    if (res.length) { c.sel = { food: res[0], grams: res[0].serving?.grams || 100, code }; renderAdd(); autoFocus($('#fa-grams'), true); return; }
    c.tab = 'manual'; c.manualBarcode = code;
    c.manualNote = `Barcode ${code} isn’t in the database yet. Enter the values from the label once and it will be found instantly next time.`;
  } catch (e) {
    if (addCtx !== c) return;
    c.busy = false;
    c.status = 'Could not look up the barcode. Check your internet connection. (' + e.message + ')';
  }
  renderAdd();
}
async function toggleTorch() {
  const c = addCtx, track = c?.stream?.getVideoTracks()[0];
  if (!track) return;
  try { c.torchOn = !c.torchOn; await track.applyConstraints({ advanced: [{ torch: c.torchOn }] }); $('#fa-torch').classList.toggle('primary', c.torchOn); }
  catch { toast('Light not available on this camera'); }
}

/* ---------- Add-food dialog ---------- */
let addCtx = null;
// One tap from Today/Food: open the dialog on the Photo (AI) tab and go straight to camera/gallery.
function startPhotoAdd(date, mode = 'meal', meal = 'auto') {
  openAddFood(date, meal);
  addCtx.tab = 'photo'; addCtx.photoMode = mode;
  renderAdd();
  if (getKey()) $('#fa-photo')?.click(); // still inside the tap, so Android allows opening the picker
}
// The meal is picked from the time you ate ("auto"), unless you choose one yourself.
const ctxMeal = c => (c.mealMode && c.mealMode !== 'auto' ? c.mealMode : mealForTime(c.time));
function whenRowHtml() {
  const c = addCtx;
  return `<div class="when-row">
    <span class="when-ic">${icon('clock')}</span>${timeInputHtml({ id: 'fa-time', name: 'fa-time', value: c.time })}
    <select id="fa-mealsel" aria-label="Meal">
      <option value="auto" ${c.mealMode === 'auto' ? 'selected' : ''}>Auto (${mealName(mealForTime(c.time))})</option>
      ${MEALS.filter(([id]) => id !== 'drinks').map(([id, l]) => `<option value="${id}" ${c.mealMode === id ? 'selected' : ''}>${l}</option>`).join('')}
    </select>
  </div>`;
}
function openAddFood(date, mealMode = 'auto') {
  addCtx = { date, time: nowTime(), mealMode, tab: 'mine', q: '', sq: '', results: null, status: '', busy: false, sel: null, aiText: '', ai: null, aiErr: '', scan: false, stream: null, manualBarcode: '', manualNote: '', photoMode: 'meal', photoBlob: null, photoUrl: '', pnote: '' };
  renderAdd();
  const d = $('#modal');
  if (!d.open) d.showModal();
  autoFocus($('#fa-q'));
}
function foodRow(f, attrs) {
  const sv = f.serving ? ` · ${esc(f.serving.label)}` : '';
  return `<button type="button" class="food-row" ${attrs}>
    <span class="fr-name">${esc(f.name)}${f.brand ? ` <span class="muted">· ${esc(f.brand)}</span>` : ''}${f.source === 'basic' ? ' <span class="chip">basic</span>' : ''}</span>
    <span class="fr-meta">${fmtKcal(f.per.kcal)} kcal / 100 g${sv}</span></button>`;
}
function mineListHtml() {
  const n = nut(), q = addCtx.q.trim().toLowerCase();
  const match = s => !q || s.toLowerCase().includes(q);
  const meals = n.meals.filter(m => match(m.name));
  const mine = n.foods.filter(f => match(`${f.name} ${f.brand || ''}`)).sort((a, b) => (b.uses || 0) - (a.uses || 0) || a.name.localeCompare(b.name));
  const basics = BASIC_FOODS.filter(f => match(f.name) && !n.foods.some(m => m.name === f.name && !m.brand));
  let h = '';
  if (meals.length) h += `<div class="fr-group">Saved meals</div>` + meals.map(m => `<div class="row" style="flex-wrap:nowrap;gap:4px">
      <button type="button" class="food-row" data-fa="meal" data-id="${m.id}"><span class="fr-name">📋 ${esc(m.name)}</span><span class="fr-meta">${m.items.length} item${m.items.length === 1 ? '' : 's'} ·${fmtKcal(m.items.reduce((s, i) => s + i.kcal, 0))} kcal</span></button>
      <button type="button" class="icon-btn" title="Delete saved meal" data-fa="del-meal" data-id="${m.id}">✕</button></div>`).join('');
  if (mine.length) h += `<div class="fr-group">My foods</div>` + mine.map(f => `<div class="row" style="flex-wrap:nowrap;gap:4px">${foodRow(f, `data-fa="pick" data-src="mine" data-id="${f.id}"`)}<button type="button" class="icon-btn" title="Remove from My foods" data-fa="del-food" data-id="${f.id}">✕</button></div>`).join('');
  if (basics.length) h += `<div class="fr-group">Basic foods</div>` + basics.map(f => foodRow(f, `data-fa="pick" data-src="basic" data-id="${f.id}"`)).join('');
  return h || `<p class="muted small">Nothing found. Try the <b>Search</b> tab or <b>Describe (AI)</b>.</p>`;
}
function tabBody() {
  const c = addCtx;
  if (c.tab === 'mine') return `<input id="fa-q" type="search" placeholder="Filter my foods…" value="${esc(c.q)}" autocomplete="off">
    <div class="food-list" id="fa-list">${mineListHtml()}</div>`;
  if (c.tab === 'search') return `<div class="row" style="flex-wrap:nowrap"><input id="fa-sq" type="search" placeholder="Product name or barcode number…" value="${esc(c.sq)}" autocomplete="off">
      <button type="button" class="btn primary" data-fa="search" ${c.busy ? 'disabled' : ''}>Search</button></div>
    <div class="food-list">${c.busy ? skeletonRows(5) : c.status ? `<p class="muted small">${esc(c.status)}</p>` : ''}
      ${(c.results || []).map((f, i) => foodRow(f, `data-fa="pick" data-src="res" data-id="${i}"`)).join('')}</div>
    <p class="small muted" style="margin:0">Data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, a free community database. Check values against the label.</p>`;
  const noKey = `<p>AI features use your AI Coach key. <a href="#coach" data-fa="close">Set up the AI Coach</a> first.</p>`;
  const err = c.aiErr ? `<p class="small" style="color:var(--bad);margin:0">${esc(c.aiErr)}</p>` : '';
  if (c.tab === 'ai') {
    if (!getKey()) return noKey;
    return `<textarea id="fa-ai" rows="3" placeholder="e.g. svíčková se 4 knedlíky a malé pivo, or: 2 eggs, toast with butter, coffee with milk">${esc(c.aiText)}</textarea>
      <div><button type="button" class="btn primary" data-fa="estimate" ${c.busy ? 'disabled' : ''}>${c.busy ? 'Estimating…' : '✦ Estimate'}</button></div>
      ${c.busy ? skeletonRows(3) : err + aiItemsHtml()}`;
  }
  if (c.tab === 'photo') {
    if (!getKey()) return noKey;
    const label = c.photoMode === 'label';
    return `<div class="tabs" style="margin:0">
        <button type="button" class="tab ${!label ? 'active' : ''}" data-fa="pmode" data-id="meal">🍽 Meal on a plate</button>
        <button type="button" class="tab ${label ? 'active' : ''}" data-fa="pmode" data-id="label">📄 Nutrition label</button></div>
      <label class="ph-pick">${c.photoUrl ? `<img src="${c.photoUrl}" alt="">` : `<span>${icon('camera')}<br>Tap to take a photo</span>`}<input type="file" accept="image/*" capture="environment" id="fa-photo" hidden></label>
      <label class="chip-btn ph-gal">🖼 ${c.photoUrl ? 'Use another photo from the gallery' : 'Or choose from the gallery'}<input type="file" accept="image/*" id="fa-photo-gal" hidden></label>
      ${label
        ? `<p class="small muted" style="margin:0">Photograph the nutrition table on the package, ideally the “per 100 g” column. The product is saved to My foods${c.manualBarcode ? ` with barcode ${esc(c.manualBarcode)}, so scanning finds it next time` : ''}.</p>`
        : `${c.photoUrl ? '' : `<div class="photo-tips small"><b>📸 For the best estimate</b><span>Whole plate in the frame, from about 45° above</span><span>A fork, hand or can next to it for size</span><span>Good light, no flash glare</span><span>Mention hidden things below: oil, butter, sugar, “I ate half”</span></div>`}
          <input id="fa-pnote" placeholder="Optional details: “200 g rice”, “fried in butter”, “I ate half”" value="${esc(c.pnote || '')}">`}
      <div><button type="button" class="btn primary" data-fa="analyze" ${!c.photoBlob || c.busy ? 'disabled' : ''}>${c.busy ? 'Analyzing…' : label ? '✦ Read label' : '✦ Estimate meal'}</button></div>
      ${c.busy ? skeletonRows(label ? 2 : 3) : err + (!label ? aiItemsHtml() : '')}
      <p class="small muted" style="margin:0">The photo is sent to the AI only to analyze it and isn’t stored by the app. About 2–4 cents per photo.</p>`;
  }
  // manual
  return `${c.manualNote ? `<p class="callout small" style="margin:0">${esc(c.manualNote)}</p>` : ''}
    ${c.manualBarcode && getKey() ? `<button type="button" class="btn" data-fa="to-label">📄 Read the label with AI instead</button>` : ''}
    <form id="fa-manual" class="stack" novalidate>
      <label class="field"><span>Food name</span><input name="name" required placeholder="e.g. Grandma’s goulash"></label>
      <div class="field-row"><label class="field"><span>Amount eaten (g)</span><input name="grams" type="text" inputmode="decimal" autocomplete="off" step="any" value="100"></label>
        <label class="field"><span>Calories (kcal)</span><input name="kcal" type="text" inputmode="decimal" autocomplete="off" step="any"></label></div>
      <div class="field-row"><label class="field"><span>Protein (g)</span><input name="protein" type="text" inputmode="decimal" autocomplete="off" step="any" value="0"></label>
        <label class="field"><span>Carbs (g)</span><input name="carbs" type="text" inputmode="decimal" autocomplete="off" step="any" value="0"></label></div>
      <div class="field-row"><label class="field"><span>Fat (g)</span><input name="fat" type="text" inputmode="decimal" autocomplete="off" step="any" value="0"></label>
        <label class="field"><span>Barcode (optional)</span><input name="barcode" inputmode="numeric" placeholder="for later scanning" value="${esc(c.manualBarcode)}"></label></div>
      <label class="row small"><input type="checkbox" name="save" checked style="width:auto"> Save to My foods for next time</label>
      <div><button class="btn primary" type="submit">Add</button></div>
      <p class="small muted" style="margin:0">Enter values for the amount you ate. Tip: on a label, use the “per 100 g” column with amount 100.</p>
    </form>`;
}
// The rating card while adding (R1): how this amount fits today, given what's already eaten.
const addRatingHtml = (m, grams) => typeof rateFood === 'function' && addCtx ? ratingCardHtml(rateFood({ ...m, grams }, addCtx.date, dayTotals(addCtx.date))) : '';
function amountStep() {
  const s = addCtx.sel, f = s.food;
  const m = macrosFor(f.per, s.grams);
  const sv = f.serving;
  return `<button type="button" class="btn sm ghost" data-fa="back" style="align-self:flex-start">‹ Back to list</button>
    <div><b>${esc(f.name)}</b>${f.brand ? ` <span class="muted">· ${esc(f.brand)}</span>` : ''}
      <div class="small muted">Per 100 g: ${fmtKcal(f.per.kcal)} kcal · P ${f.per.protein} g · C ${f.per.carbs} g · F ${f.per.fat} g</div>
      ${s.code ? `<div class="small muted scanned-code">Barcode <b class="num no-tr">${esc(s.code)}</b> · <button type="button" class="linkbtn" data-fa="scan">Wrong product? Scan again</button></div>` : ''}</div>
    <div class="row">
      <label class="field" style="width:130px"><span>Amount (g)</span><input id="fa-grams" type="text" inputmode="decimal" autocomplete="off" min="1" step="any" value="${s.grams}"></label>
      ${sv ? `<div class="row" style="align-self:flex-end">${[0.5, 1, 2].map(x => `<button type="button" class="btn sm" data-fa="srv" data-x="${x}">${x === 0.5 ? '½' : x}× ${esc(sv.label)}</button>`).join('')}</div>` : ''}
    </div>
    <div class="calc" id="fa-calc">${calcHtml(m)}</div>
    <div id="fa-rate">${addRatingHtml(m, s.grams)}</div>
    <div class="row"><button type="button" class="btn primary" data-fa="add">Add to diary</button></div>`;
}
// Without its own (empty) poster, Android shows a grey crossed-out camera until the first picture arrives.
const NO_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const scannerHtml = () => `<div class="scanner"><video id="fa-video" playsinline muted autoplay poster="${NO_POSTER}"></video><div class="scan-frame"></div><div class="scan-wait no-tr">${L2('Starting camera…', 'Spouštím kameru…')}</div></div>
  <p class="small muted" id="fa-scan-hint" style="margin:0;text-align:center">Point the camera at the barcode. It scans automatically.</p>
  <form class="row scan-type" id="fa-code-form" autocomplete="off"><input id="fa-code" inputmode="numeric" pattern="[0-9]*" placeholder="Or type the barcode number" maxlength="14"><button class="btn">Find</button></form>
  <div class="row" style="justify-content:center">
    <button type="button" class="btn" data-fa="scan-stop">Cancel</button>
    <button type="button" class="btn" id="fa-torch" data-fa="torch" hidden>🔦 Light</button>
  </div>
  <p class="muted no-tr" id="fa-scan-dbg" style="margin:0;text-align:center;opacity:.6;font-size:.7rem"></p>`;
const calcHtml = m => `<b>${fmtKcal(m.kcal)} kcal</b><span>Protein ${m.protein} g</span><span>Carbs ${m.carbs} g</span><span>Fat ${m.fat} g</span>`;

function renderAdd() {
  const c = addCtx;
  const tabs = [['photo', `${icon('camera')} Photo (AI)`], ['mine', 'My foods'], ['search', 'Search'], ['ai', '✦ Describe (AI)'], ['manual', 'Manual']];
  $('#modal').innerHTML = `<div class="form food-dialog">
    <div class="row" style="flex-wrap:nowrap"><h2>Add food</h2><span class="muted small">${c.date === dkey() ? 'today' : fmtDate(c.date)}</span><span class="spacer"></span>
      <button type="button" class="icon-btn" data-fa="close" aria-label="Close">✕</button></div>
    ${c.scan ? '' : whenRowHtml()}
    ${c.scan ? scannerHtml() : c.sel ? amountStep() : `<div class="tabs" style="margin:0">${canScan() ? `<button type="button" class="tab scan-tab" data-fa="scan">${icon('scan')} Scan</button>` : ''}${tabs.map(([id, l]) => `<button type="button" class="tab ${c.tab === id ? 'active' : ''}" data-fa="tab" data-id="${id}">${l}</button>`).join('')}</div>${tabBody()}`}
  </div>`;
  if ((c.tab === 'ai' || c.tab === 'photo') && c.ai && c.aiSource === c.tab) updateAiTotal();
}
function updateAiTotal() {
  const items = addCtx.ai.items.filter(i => i.on);
  const el = $('#fa-ai-total');
  if (el) el.textContent = items.length ? `${items.length} item${items.length > 1 ? 's' : ''} · ${fmtKcal(items.reduce((s, i) => s + i.kcal, 0))} kcal` : '';
}
function afterAdd(msg) {
  commit();
  toast(msg);
  $('#modal').close();
}

async function addDialogClick(e) {
  if (!addCtx) return;
  const el = e.target.closest('[data-fa]');
  if (!el) return;
  const c = addCtx, a = el.dataset.fa, n = nut();
  if (a === 'close') { $('#modal').close(); return; }
  if (a === 'scan') { startScan(); return; }
  if (a === 'scan-stop') { c.scan = false; c.scanId = null; stopCamera(c); renderAdd(); return; }
  if (a === 'torch') { toggleTorch(); return; }
  if (a === 'tab') { c.tab = el.dataset.id; c.manualNote = ''; renderAdd(); autoFocus($('#fa-q') || $('#fa-sq') || $('#fa-ai') || $('#fa-manual input')); return; }
  if (a === 'back') { c.sel = null; renderAdd(); return; }
  if (a === 'pick') {
    const src = el.dataset.src, id = el.dataset.id;
    const food = src === 'mine' ? n.foods.find(f => f.id === id) : src === 'basic' ? BASIC_FOODS.find(f => f.id === id) : c.results[+id];
    if (!food) return;
    c.sel = { food, grams: food.serving?.grams || 100 };
    renderAdd(); autoFocus($('#fa-grams'), true);
    return;
  }
  if (a === 'srv') { c.sel.grams = round(c.sel.food.serving.grams * +el.dataset.x, 1); renderAdd(); return; }
  if (a === 'add') {
    const g = num($('#fa-grams').value);
    if (!g || g <= 0) { toast('Enter an amount in grams'); return; }
    const meal = ctxMeal(c);
    logFood(c.sel.food, g, meal, c.date, c.time);
    afterAdd(`Added to ${mealName(meal).toLowerCase()} ✓`);
    return;
  }
  if (a === 'meal') {
    const m = n.meals.find(x => x.id === el.dataset.id);
    m.items.forEach(it => logRaw(it, ctxMeal(c), c.date, c.time));
    afterAdd(`Added “${m.name}” ✓`);
    return;
  }
  if (a === 'del-meal') { if (confirm('Delete this saved meal?')) { n.meals = n.meals.filter(x => x.id !== el.dataset.id); save(); $('#fa-list').innerHTML = mineListHtml(); } return; }
  if (a === 'del-food') { if (confirm('Remove this food from My foods? Diary entries stay.')) { n.foods = n.foods.filter(x => x.id !== el.dataset.id); save(); $('#fa-list').innerHTML = mineListHtml(); } return; }
  if (a === 'search') { runSearch(); return; }
  if (a === 'estimate') { runEstimate(); return; }
  if (a === 'pmode') { c.photoMode = el.dataset.id; c.aiErr = ''; c.ai = null; renderAdd(); return; }
  if (a === 'to-label') { c.tab = 'photo'; c.photoMode = 'label'; c.manualNote = ''; renderAdd(); return; }
  if (a === 'analyze') { runPhoto(); return; }
  if (a === 'ai-add') {
    const items = c.ai.items.filter(i => i.on);
    if (!items.length) { toast('Select at least one item'); return; }
    items.forEach(it => logRaw(it, ctxMeal(c), c.date, c.time));
    // Learn: remember amounts the user corrected (by more than 10 %), so future guesses fit their portions.
    const fixes = items.filter(it => it.base && Math.abs(it.grams - it.base.grams) / it.base.grams > 0.1).map(it => ({ n: it.name, ai: it.base.grams, g: it.grams }));
    if (fixes.length) n.aiCal = [...(n.aiCal || []), ...fixes].slice(-20);
    afterAdd(`Added ${items.length} item${items.length > 1 ? 's' : ''} ✓`);
  }
}
async function runSearch() {
  const c = addCtx, q = ($('#fa-sq')?.value || '').trim();
  if (!c || c.busy) return; // no overlapping requests
  c.sq = q;
  if (!q) return;
  c.busy = true; c.status = ''; c.results = null; renderAdd();
  try {
    const res = /^\d{8,14}$/.test(q) ? await offBarcode(q) : await offSearch(q);
    if (addCtx !== c) return;
    c.results = res;
    c.status = res.length ? '' : /^\d+$/.test(q) ? 'No product with this barcode. Add it in the Manual tab (with the barcode) and it will be remembered.' : 'Nothing found. Try a simpler or Czech name, or use Describe (AI).';
  } catch (e) {
    if (addCtx !== c) return;
    c.status = 'Could not reach Open Food Facts. Check your internet connection. (' + e.message + ')';
  }
  c.busy = false; renderAdd();
  autoFocus($('#fa-sq')); // on phones keep the keyboard closed so the results are visible
}
async function runEstimate() {
  const c = addCtx, text = ($('#fa-ai')?.value || '').trim();
  if (!c || c.busy) return; // e.g. Enter pressed twice: don't pay for two AI calls
  c.aiText = text;
  if (!text) { toast('Describe what you ate first'); return; }
  c.busy = true; c.aiErr = ''; c.ai = null; renderAdd();
  try {
    const res = await estimateMeal(text, name => { // show what it's doing while it looks things up
      const b = $('[data-fa="estimate"]');
      if (b && addCtx === c) b.textContent = name === 'web_fetch' ? L2('📄 Reading the page…', '📄 Čtu stránku…') : L2('🔎 Searching the web…', '🔎 Hledám na webu…');
    });
    if (addCtx !== c) return;
    c.ai = res; c.aiSource = 'ai';
    if (!res.items.length) c.aiErr = res.note || 'No food found in the description.';
  } catch (e) {
    if (addCtx !== c) return;
    c.aiErr = e.aborted ? '' : e.message;
  }
  c.busy = false; renderAdd();
}
async function runPhoto() {
  const c = addCtx;
  if (!c?.photoBlob || c.busy) return;
  c.pnote = ($('#fa-pnote')?.value || '').trim();
  c.busy = true; c.aiErr = ''; c.ai = null; renderAdd();
  try {
    if (c.photoMode === 'label') {
      const d = await readLabelPhoto(c.photoBlob);
      if (addCtx !== c) return;
      if (!d.readable || !(d.kcal >= 0)) { c.aiErr = d.note || 'Couldn’t read the label. Try a sharper, closer photo.'; }
      else {
        const food = { name: d.name || 'Product', brand: d.brand || '', per: { kcal: r1(d.kcal), protein: r1(d.protein), carbs: r1(d.carbs), fat: r1(d.fat) },
          serving: d.serving_g > 0 ? { label: `${d.serving_g} g`, grams: d.serving_g } : null, source: 'label', barcode: c.manualBarcode || '' };
        c.sel = { food, grams: food.serving?.grams || 100 };
        if (d.note) toast(d.note);
      }
    } else {
      const res = await estimateMealPhoto(c.photoBlob, c.pnote);
      if (addCtx !== c) return;
      c.ai = res; c.aiSource = 'photo';
      if (!res.items.length) c.aiErr = res.note || 'No food found in the photo.';
    }
  } catch (e) {
    if (addCtx !== c) return;
    c.aiErr = e.aborted ? '' : e.message;
  }
  c.busy = false; renderAdd();
}
function addDialogInput(e) {
  if (!addCtx) return;
  const t = e.target, c = addCtx;
  if (t.id === 'fa-photo' || t.id === 'fa-photo-gal') { // camera (opens straight away) or gallery
    if (e.type !== 'change' || !t.files[0]) return;
    if (c.photoUrl) URL.revokeObjectURL(c.photoUrl);
    c.photoBlob = t.files[0]; c.photoUrl = URL.createObjectURL(t.files[0]); c.ai = null; c.aiErr = '';
    renderAdd();
    if (c.photoMode === 'label') runPhoto(); // a label needs no extra details: read it straight away
    return;
  }
  if (t.id === 'fa-pnote') { c.pnote = t.value; return; }
  if (t.id === 'fa-time') { // changing the time re-picks the meal (when it's on Auto)
    const n = t.value.length === 5 ? normTime(t.value) : null;
    if (n) { c.time = n; const o = $('#fa-mealsel option[value=auto]'); if (o) o.textContent = tr(`Auto (${mealName(mealForTime(n))})`); }
    return;
  }
  if (t.id === 'fa-mealsel') { c.mealMode = t.value; return; }
  if (t.id === 'fa-q') { c.q = t.value; $('#fa-list').innerHTML = mineListHtml(); }
  else if (t.id === 'fa-sq') c.sq = t.value;
  else if (t.id === 'fa-ai') c.aiText = t.value;
  else if (t.id === 'fa-grams') { const g = num(t.value); if (g > 0) { c.sel.grams = g; const m = macrosFor(c.sel.food.per, g); $('#fa-calc').innerHTML = calcHtml(m); const r = $('#fa-rate'); if (r) r.innerHTML = addRatingHtml(m, g); } }
  else if (t.dataset.faAi) {
    const it = c.ai.items[+t.dataset.i];
    if (t.dataset.faAi === 'on') it.on = t.checked;
    else {
      const g = num(t.value);
      if (g > 0) {
        // Always scale from the AI's original values, so typing "1", "15", "150" doesn't compound rounding errors.
        const b = it.base || (it.base = { grams: it.grams, kcal: it.kcal, protein: it.protein, carbs: it.carbs, fat: it.fat });
        const k = g / b.grams;
        Object.assign(it, { grams: g, kcal: Math.round(b.kcal * k), protein: r1(b.protein * k), carbs: r1(b.carbs * k), fat: r1(b.fat * k) });
        $('#fa-ai-m' + t.dataset.i).textContent = `${fmtKcal(it.kcal)} kcal · P ${it.protein} · C ${it.carbs} · F ${it.fat}`;
      }
    }
    updateAiTotal();
  }
}
function addDialogKey(e) {
  if (!addCtx || e.key !== 'Enter') return;
  if (e.target.id === 'fa-sq') { e.preventDefault(); runSearch(); }
  else if (e.target.id === 'fa-grams') { e.preventDefault(); $('[data-fa=add]')?.click(); }
  else if (e.target.id === 'fa-ai' && !e.shiftKey) { e.preventDefault(); runEstimate(); }
}
function addDialogSubmit(e) {
  if (addCtx && e.target.id === 'fa-code-form') {
    e.preventDefault();
    const code = ($('#fa-code').value || '').replace(/\D/g, '');
    if (code.length < 8) { toast('A barcode has 8–14 digits'); return; }
    addCtx.scanId = null; stopCamera(addCtx); lookupScanned(code);
    return;
  }
  if (!addCtx || e.target.id !== 'fa-manual') return;
  e.preventDefault();
  const fd = new FormData(e.target), v = Object.fromEntries([...fd.entries()].map(([k, x]) => [k, String(x).trim()]));
  const grams = num(v.grams), kcal = num(v.kcal);
  if (!v.name) { toast('Enter a food name'); return; }
  if (!grams || grams <= 0) { toast('Enter the amount in grams'); return; }
  if (kcal == null) { toast('Enter the calories'); return; }
  const item = { name: v.name, grams, kcal: Math.round(kcal), protein: r1(num(v.protein) ?? 0), carbs: r1(num(v.carbs) ?? 0), fat: r1(num(v.fat) ?? 0) };
  if (v.save) {
    const k = 100 / grams;
    logFood({ name: v.name, brand: '', per: { kcal: r1(item.kcal * k), protein: r1(item.protein * k), carbs: r1(item.carbs * k), fat: r1(item.fat * k) }, serving: { label: `${grams} g`, grams }, source: 'manual', barcode: v.barcode || '' }, grams, ctxMeal(addCtx), addCtx.date, addCtx.time);
  } else logRaw(item, ctxMeal(addCtx), addCtx.date, addCtx.time);
  afterAdd('Added ✓');
}
(() => {
  const d = $('#modal');
  d.addEventListener('click', addDialogClick);
  d.addEventListener('input', addDialogInput);
  d.addEventListener('change', addDialogInput);
  d.addEventListener('keydown', addDialogKey);
  d.addEventListener('submit', addDialogSubmit);
  d.addEventListener('close', () => {
    if (d.open) return; // the dialog was reopened before this (async) event fired
    if (addCtx) { addCtx.scan = false; stopCamera(addCtx); if (addCtx.photoUrl) URL.revokeObjectURL(addCtx.photoUrl); }
    addCtx = null;
  });
})();

/* ---------- Food page ---------- */
let foodDate = dkey();
function progressRow(label, val, target, unit) {
  const p = target ? val / target : 0;
  const over = target && val > target * 1.05;
  return `<div class="macro">
    <div class="row small"><span>${label}</span><span class="spacer"></span><span class="num"><b>${unit === 'kcal' ? fmtKcal(val) : r1(val)}</b>${target ? ` / ${unit === 'kcal' ? fmtKcal(target) : target} ${unit}` : ` ${unit}`}</span></div>
    <div class="bar"><i style="width:${Math.min(100, p * 100)}%;${over ? 'background:var(--warn)' : ''}"></i></div>
  </div>`;
}
// The lower part of the Food page: vitamins and minerals, the last 7 days and weight (folded on phones).
function foodExtras(k) {
  const n = nut(), t = dayTargets(k), today = dkey();
  const days7 = Array.from({ length: 7 }, (_, i) => dkey(addDays(parseKey(k), i - 6)));
  const wk = Object.keys(n.weight).sort(), wk60 = wk.filter(d => d >= dkey(addDays(new Date(), -90))), wToday = n.weight[k];
  return `
      ${microCard(k)}
      <details class="card fold" ${isWide() ? 'open' : ''}>
        <summary><h2>Last 7 days</h2><span class="small muted">kcal${t ? ` · target ${fmtKcal(t.kcal)}` : ''}</span><span class="spacer"></span>${icon('right', 'chev')}</summary><div class="fold-body">
        ${columnChart(days7.map(d => { const v = dayTotals(d).kcal; return { name: parseKey(d).toLocaleDateString(undefined, { weekday: 'narrow' }), value: v || null, label: true, title: `${fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${fmtKcal(v)} kcal` }; }),
          { max: Math.max(t?.kcal * 1.25 || 0, ...days7.map(d => dayTotals(d).kcal), 1000), fmt: v => fmtKcal(v) })}
        ${(() => {
          const logged = days7.filter(d => dayTotals(d).kcal > 0);
          if (!logged.length) return '';
          const a = avg(logged.map(d => dayTotals(d).kcal)), ap = avg(logged.map(d => dayTotals(d).protein));
          return `<p class="small muted" style="margin:8px 0 0">Average on ${logged.length} logged day${logged.length > 1 ? 's' : ''}: <b>${fmtKcal(a)} kcal</b>, ${Math.round(ap)} g protein.</p>`;
        })()}
      </div></details>

      <details class="card fold" ${isWide() ? 'open' : ''}>
        <summary><h2>Weight</h2>${wk.length >= 2 ? (() => { const d = n.weight[wk.at(-1)] - n.weight[wk[0]]; return `<span class="small ${d <= 0 ? 'up' : 'muted'}">${d > 0 ? '+' : ''}${r1(d)} kg since ${fmtDate(wk[0])}</span>`; })() : `<span class="small muted">${wToday != null ? wToday + ' kg' : ''}</span>`}<span class="spacer"></span>${icon('right', 'chev')}</summary><div class="fold-body">
        <form id="weight-form" class="row" style="flex-wrap:nowrap">
          <input name="kg" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 82.4" value="${wToday ?? ''}" style="width:110px">
          <button class="btn" type="submit">${wToday != null ? 'Update' : 'Log'} ${k === today ? 'today' : fmtDate(k)}</button>
        </form>
        <div style="margin-top:12px">${wk60.length >= 2 ? (() => {
          const vals = wk60.map(d => n.weight[d]);
          const lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
          return lineChart([{ name: 'Weight', color: 'var(--accent)', values: vals }], wk60.map(d => fmtDate(d)), { min: lo, max: hi, ticks: 4 });
        })() : '<p class="small muted" style="margin:0">Log your weight a few times a week (same time of day) to see the trend.</p>'}</div>
        ${weightHistoryHtml(6)}
        <a href="#photos" class="small" style="display:inline-block;margin-top:10px">📸 Progress photos →</a>
      </div></details>`;
}
views.food = () => {
  const n = nut(), t = dayTargets(foodDate), k = foodDate, today = dkey();
  const tot = dayTotals(k), entries = dayEntries(k);
  const left = t ? t.kcal - tot.kcal : null;
  const yest = dkey(addDays(parseKey(k), -1));
  const days7 = Array.from({ length: 7 }, (_, i) => dkey(addDays(parseKey(k), i - 6)));
  const wk = Object.keys(n.weight).sort();
  const wk60 = wk.filter(d => d >= dkey(addDays(new Date(), -90)));
  const wToday = n.weight[k];

  return `
  <div class="page-head">
    <div><h1>Food</h1><p>Track calories and macros, and see how food connects to the rest of your life.</p></div>
    <div class="row">
      ${dayNavLabel(k)}
    </div>
  </div>
  ${weekStrip('food')}
  ${macroCard(k)}
  <button class="add-food-big no-tr" data-action="food-add">${icon('plus')} ${L2('Add food', 'Přidat jídlo')}</button>

  <div style="margin-top:16px">${waterCard(k)}</div>

  <div class="grid cols-2" style="margin-top:16px;align-items:start">
    <div class="stack">
      ${!entries.length ? `<div class="card">${emptyState({ emoji: '🍽️', title: 'Nothing logged yet', text: "Tap to add food. It's sorted into breakfast, lunch, dinner or snacks by the time you ate.", action: 'food-add', label: 'Add food' })}</div>` : ''}
      ${MEALS.map(([id, label, icn]) => {
        // entries in time order; older entries without a time go first
        const es = entries.filter(e => e.meal === id).sort((a, b) => (a.t || '').localeCompare(b.t || ''));
        if (!es.length) return id === 'drinks' || !entries.length ? '' : `<button class="card meal-empty" data-action="food-add-meal" data-id="${id}"><b>${icn} ${label}</b><span class="spacer"></span><span class="me-add no-tr">${icon('plus')} ${L2('Add', 'Přidat')}</span></button>`;
        const mt = es.reduce((s, e) => s + e.kcal, 0);
        // Macro stripe: how this meal's calories split into protein / carbs / fat, and its share of the day.
        const mp = es.reduce((s, e) => s + (e.protein || 0), 0), mc = es.reduce((s, e) => s + (e.carbs || 0), 0), mf = es.reduce((s, e) => s + (e.fat || 0), 0);
        const pk = mp * 4, ck = mc * 4, fk = mf * 9, share = tot.kcal ? Math.round(mt / tot.kcal * 100) : 0;
        const stripe = pk + ck + fk > 0 ? `<div class="meal-mac">
            <div class="mm-bar" aria-hidden="true"><span class="mm-p" style="flex:${pk.toFixed(1)}"></span><span class="mm-c" style="flex:${ck.toFixed(1)}"></span><span class="mm-f" style="flex:${fk.toFixed(1)}"></span></div>
            <div class="mm-legend small muted num"><span><i class="mm-dot p"></i>P ${r1(mp)} g</span><span><i class="mm-dot c"></i>C ${r1(mc)} g</span><span><i class="mm-dot f"></i>F ${r1(mf)} g</span><span class="mm-share">${share}% of day</span></div>
          </div>` : '';
        return `<div class="card">
          <div class="card-head"><h2>${icn} ${label}</h2>
            <div class="row"><span class="small muted num">${fmtKcal(mt)} kcal</span>
              <button class="icon-btn" title="Save as a meal for quick re-use" data-action="food-save-meal" data-id="${id}">☆</button>
              ${id !== 'drinks' ? `<button class="icon-btn meal-plus" aria-label="Add" data-action="food-add-meal" data-id="${id}">${icon('plus')}</button>` : ''}</div></div>
          ${stripe}
          ${es.map(e => `<button class="entry-row" data-action="food-edit" data-id="${e.id}" title="Tap to change or remove">
              ${e.t ? `<span class="er-time num">${esc(e.t)}</span>` : ''}
              <span class="er-main"><span>${esc(e.name)}</span><span class="small muted num">${r1(e.grams)} ${e.waterId ? 'ml' : 'g'} · P ${r1(e.protein)} · C ${r1(e.carbs)} · F ${r1(e.fat)}</span></span>
              <span class="num er-kcal">${fmtKcal(e.kcal)}</span>
            </button>`).join('')}
        </div>`;
      }).join('')}
      ${!entries.length && dayEntries(yest).length ? `<button class="btn" data-action="food-copy" data-date="${yest}">⧉ Copy everything from ${fmtDate(yest, { weekday: 'long' })}</button>` : ''}
    </div>

    <div class="stack">
      ${foodExtras(k)}
    </div>
  </div>`;
};
views.food.after = () => {
  $('#weight-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const v = num(new FormData(e.target).get('kg'));
    if (!v || v < 20 || v > 400) { toast('Enter your weight in kg, e.g. 82.4'); return; }
    nut().weight[foodDate] = r1(v);
    commit(); toast('Weight saved ✓');
  });
};

Object.assign(actions, {
  'food-day': d => { foodDate = d.date > dkey() ? dkey() : d.date; render(); },
  'food-add': () => openAddSheet(foodDate),
  'food-add-meal': d => openAddSheet(foodDate, d.id),
  'food-scan': () => { openAddFood(foodDate); startScan(); },
  'food-photo': () => startPhotoAdd(foodDate),
  'food-label': () => startPhotoAdd(foodDate, 'label'),
  'food-targets': (d, el, e) => { e.preventDefault(); targetsForm(); },
  'food-targets-manual': () => targetsManual(),
  'food-del': d => {
    const n = nut();
    n.log[foodDate] = n.log[foodDate].filter(x => x.id !== d.id);
    n.water[foodDate] = waterEntries(foodDate).filter(w => w.foodId !== d.id); // linked drink
    commit();
  },
  'drink-kind': d => { drinkKind = d.id; render(); },
  'drink-add': d => {
    const drink = DRINKS.find(x => x.id === drinkKind) || DRINKS[0];
    waterWithCelebration(drink.id, +d.id, foodDate);
    toast(`${drink.icon} +${d.id} ml ${tr(drink.name).toLowerCase()} · ${fmtL(waterTotal(foodDate))} ${tr('today')}`);
  },
  'drink-custom': () => {
    const drink = DRINKS.find(x => x.id === drinkKind) || DRINKS[0];
    openForm({
      title: `Add ${drink.icon} ${drink.name}`,
      fields: [{ name: 'ml', label: 'Amount (ml)', type: 'number', value: 200 }],
      onSubmit: v => {
        const ml = num(v.ml);
        if (!ml || ml <= 0 || ml > 5000) return 'Enter an amount in ml';
        addDrink(drink.id, Math.round(ml), foodDate); commit();
      },
    });
  },
  'drink-del': d => { removeDrink(foodDate, d.id); commit(); },
  'water-goal': () => {
    openForm({
      title: 'Daily water goal',
      fields: [{ name: 'ml', label: 'Goal (ml)', type: 'number', value: waterGoal() }],
      onSubmit: v => {
        const ml = num(v.ml);
        if (!ml || ml < 500 || ml > 8000) return 'Enter a goal between 500 and 8000 ml';
        nut().waterGoal = Math.round(ml); commit();
      },
    });
    $('#modal form').insertAdjacentHTML('beforeend', `<p class="small muted" style="margin:0">A common guide is about 35 ml per kg of body weight${latestWeight() ? ` (≈ ${fmtL(defaultWaterGoal())} for you)` : ''}, more when it’s hot or you exercise.</p>`);
    $('#modal form').appendChild($('#modal .form-actions'));
  },
  'dash-water': () => { addDrink('water', 250, dkey()); commit(); toast(`💧 +250 ml · ${fmtL(waterTotal(dkey()))} today`); },
  'food-edit': d => {
    const e = dayEntries(foodDate).find(x => x.id === d.id);
    openForm({
      title: e.name,
      onDelete: () => { actions['food-del']({ id: e.id }); toast('Removed'); },
      deleteLabel: 'Remove',
      fields: [{ name: 'grams', label: `Amount (${e.waterId ? 'ml' : 'g'}) · ${fmtKcal(e.kcal)} kcal now`, type: 'number', value: e.grams },
        ...(e.waterId ? [{ name: 'time', label: 'Time', type: 'time', value: e.t || '' }] : [[
          { name: 'time', label: 'Time', type: 'time', value: e.t || '' },
          { name: 'meal', label: 'Meal', type: 'select', options: [
            { value: 'auto', label: 'Auto (by time)', selected: !e.t || e.meal === mealForTime(e.t) },
            ...MEALS.filter(([id]) => id !== 'drinks').map(([id, l]) => ({ value: id, label: l, selected: e.t && id === e.meal && id !== mealForTime(e.t) })),
          ] },
        ]])],
      onSubmit: v => {
        const g = num(v.grams);
        if (!g || g <= 0) return 'Enter an amount';
        const t = v.time ? normTime(v.time) : '';
        if (t === null) return 'Enter the time as HH:MM (24-hour), e.g. 20:00';
        const meal = e.waterId ? e.meal : v.meal === 'auto' ? (t ? mealForTime(t) : e.meal) : v.meal;
        if (e.waterId && t) { const we = waterEntries(foodDate).find(w => w.id === e.waterId); if (we) we.t = t; }
        const k = g / e.grams;
        Object.assign(e, { grams: g, meal, t: t || e.t, kcal: Math.round(e.kcal * k), protein: r1(e.protein * k), carbs: r1(e.carbs * k), fat: r1(e.fat * k) });
        if (e.waterId) {
          const we = waterEntries(foodDate).find(w => w.id === e.waterId);
          if (we) { we.ml = Math.round(g); e.name = e.name.replace(/\d+ ml$/, `${Math.round(g)} ml`); }
        }
        commit();
      },
    });
  },
  'food-copy': d => {
    dayEntries(d.date).forEach(e => {
      if (e.waterId) { // a drink: recreate it so its water entry is linked on the new day too
        const we = waterEntries(d.date).find(w => w.id === e.waterId);
        if (we) { addDrink(we.kind, we.ml, foodDate); return; }
        const { waterId, ...plain } = e;
        (nut().log[foodDate] ||= []).push({ ...plain, id: uid() });
        return;
      }
      (nut().log[foodDate] ||= []).push({ ...e, id: uid() });
    });
    commit(); toast('Copied ✓');
  },
  'food-save-meal': d => {
    const items = dayEntries(foodDate).filter(e => e.meal === d.id);
    openForm({
      title: 'Save as a meal',
      fields: [{ name: 'name', label: 'Name', value: '', placeholder: `e.g. My usual ${mealName(d.id).toLowerCase()}`, required: true }],
      onSubmit: v => {
        if (!v.name) return 'Give the meal a name';
        nut().meals.push({ id: uid(), name: v.name, items: items.map(({ name, grams, kcal, protein, carbs, fat }) => ({ name, grams, kcal, protein, carbs, fat })) });
        commit(); toast('Saved. Find it under My foods when adding food.');
      },
    });
  },
});

/* ---------- Dashboard card ---------- */
function foodDashCard() {
  const n = nut(), t = n.targets, k = dkey(), tot = dayTotals(k);
  const water = `<div class="row" style="flex-wrap:nowrap;margin-top:12px">
      <div style="flex:1;min-width:0">${progressRow('💧 Water', waterTotal(k), waterGoal(), 'ml')}</div>
      <button class="btn sm" data-action="dash-water" title="Add a glass of water">+250 ml</button></div>`;
  if (!t && !Object.keys(n.log).length) return `<div class="card"><div class="card-head"><h2>Food & drinks today</h2><a href="#food" class="small">Open</a></div>
    <div class="empty" style="padding:8px 12px">Track calories and macros.<br><button type="button" class="btn sm" data-action="food-targets" style="margin-top:8px">🎯 Set your daily targets</button></div>${water}</div>`;
  return `<div class="card"><div class="card-head"><h2>Food & drinks today</h2><a href="#food" class="small">Log food</a></div>
    <div class="macros">${progressRow('Calories', tot.kcal, t?.kcal, 'kcal')}${MACROS.map(([id, l]) => progressRow(l, tot[id], t?.[id], 'g')).join('')}</div>${water}</div>`;
}

/* ---------- Insights & coach hooks ---------- */
function nutritionFindings(days, add) {
  const n = nut(), t = n.targets;
  const logged = days.filter(d => dayTotals(d).kcal > 0);
  if (t && logged.length >= 5) {
    const a = avg(logged.map(d => dayTotals(d).kcal)), diff = a - t.kcal;
    if (Math.abs(diff) > t.kcal * 0.1) add(diff > 0 ? 'warn' : 'info', '🍽', `On days you log food you average <b>${fmtKcal(a)} kcal</b>, ${fmtKcal(Math.abs(diff))} ${diff > 0 ? 'above' : 'below'} your ${fmtKcal(t.kcal)} target.`, 3);
    else add('good', '🍽', `Your calories are on target: ${fmtKcal(a)} kcal on average vs ${fmtKcal(t.kcal)}.`, 2);
    const hit = logged.filter(d => dayTotals(d).protein >= t.protein * 0.9);
    if (hit.length / logged.length < 0.5) add('warn', '🥚', `You reach your protein target (${t.protein} g) on only ${hit.length} of ${logged.length} logged days.`, 3);
    const moodHit = hit.map(d => state.journal[d]?.mood).filter(Boolean), moodMiss = logged.filter(d => !hit.includes(d)).map(d => state.journal[d]?.mood).filter(Boolean);
    if (moodHit.length >= 3 && moodMiss.length >= 3) {
      const dm = avg(moodHit) - avg(moodMiss);
      if (Math.abs(dm) >= 0.3) add(dm > 0 ? 'good' : 'info', '💪', `Your mood averages ${round(avg(moodHit))} on days you hit your protein target vs ${round(avg(moodMiss))} on days you don’t.`, 3);
    }
  }
  // Water
  const wDays = days.filter(d => waterTotal(d) > 0);
  if (wDays.length >= 5) {
    const goal = waterGoal(), a = avg(wDays.map(waterTotal));
    const hitW = wDays.filter(d => waterTotal(d) >= goal);
    if (a < goal * 0.8) add('warn', '💧', `You drink about <b>${fmtL(a)}</b> a day on days you log drinks, below your ${fmtL(goal)} goal. You hit it on ${hitW.length} of ${wDays.length} days.`, 3);
    else if (hitW.length / wDays.length >= 0.6) add('good', '💧', `You reach your water goal on ${hitW.length} of ${wDays.length} logged days. Nice!`, 1);
    const mHit = hitW.map(d => state.journal[d]?.mood).filter(Boolean), mMiss = wDays.filter(d => !hitW.includes(d)).map(d => state.journal[d]?.mood).filter(Boolean);
    if (mHit.length >= 3 && mMiss.length >= 3) {
      const dm = avg(mHit) - avg(mMiss);
      if (Math.abs(dm) >= 0.3) add(dm > 0 ? 'good' : 'info', '💧', `Your mood averages ${round(avg(mHit))} on days you drink enough water vs ${round(avg(mMiss))} on days you don’t.`, 3);
    }
  }
  const alcoholDays = days.filter(d => waterEntries(d).some(e => e.kind === 'beer' || e.kind === 'wine'));
  if (alcoholDays.length >= 3) {
    const next = alcoholDays.map(d => dkey(addDays(parseKey(d), 1))).filter(d => d <= dkey());
    const mNext = next.map(d => state.journal[d]?.mood).filter(Boolean);
    const mOther = days.filter(d => !next.includes(d)).map(d => state.journal[d]?.mood).filter(Boolean);
    if (mNext.length >= 3 && mOther.length >= 3 && avg(mOther) - avg(mNext) >= 0.3)
      add('info', '🍺', `On days after drinking alcohol your mood averages ${round(avg(mNext))} vs ${round(avg(mOther))} on other days.`, 3);
  }

  const ws = Object.keys(n.weight).filter(d => d >= days[0]).sort();
  if (ws.length >= 2 && daysBetween(ws[0], ws.at(-1)) >= 7) {
    const d = n.weight[ws.at(-1)] - n.weight[ws[0]];
    const weeks = daysBetween(ws[0], ws.at(-1)) / 7;
    add('info', '⚖', `Your weight went from ${n.weight[ws[0]]} to ${n.weight[ws.at(-1)]} kg (${d > 0 ? '+' : ''}${r1(d)} kg, about ${r1(d / weeks)} kg per week).`, 2);
  }
}
function nutritionSnapshot() {
  const n = nut(), t = n.targets, L = ['', '## Nutrition'];
  if (n.profile) L.push(`Profile: ${n.profile.sex === 'f' ? 'female' : 'male'}, ${n.profile.age} y, ${n.profile.height} cm, goal: ${n.profile.goal} weight (${goalRate(n.profile)} kg per week).`);
  if (n.profile?.week?.sessions?.length) L.push(`Typical training week: ${n.profile.week.sessions.map(s => `${s.day} ${s.activity} ${s.minutes} min (~${s.kcal} kcal)`).join('; ')}; daily life: ${n.profile.week.life}.`);
  if (typeof currentDiet === 'function') { const d = currentDiet(); L.push(`Chosen diet: ${d.name[0]} (${d.tag[0]}). Suggest foods and meals that fit it.`); }
  L.push(t ? `Daily targets: ${t.kcal} kcal, protein ${t.protein} g, carbs ${t.carbs} g, fat ${t.fat} g.` : 'No calorie targets set.');
  if (t && n.profile?.week) { const dt = dayTargets(dkey()); L.push(`Calories follow the training: today's target is ${dt.kcal} kcal (${dt.burn ? 'training day, ~' + dt.burn + ' kcal of training' : 'rest day'}), carbs ${dt.carbs} g. The week's average matches the goal.`); }
  const days = lastNDays(14).filter(d => dayTotals(d).kcal > 0);
  if (days.length) {
    L.push('Logged days (date: kcal / protein / carbs / fat g): ' + days.map(d => { const x = dayTotals(d); return `${d.slice(5)}: ${Math.round(x.kcal)}/${Math.round(x.protein)}/${Math.round(x.carbs)}/${Math.round(x.fat)}`; }).join('; '));
    const last = days.at(-1);
    L.push(`Foods on ${last}: ` + [...dayEntries(last)].sort((a, b) => (a.t || '').localeCompare(b.t || '')).map(e => `${e.t ? e.t + ' ' : ''}${e.name} ${Math.round(e.grams)} g`).join(', '));
  } else L.push('No food logged in the last 14 days.');
  const ws = Object.keys(n.weight).sort().slice(-10);
  if (ws.length) L.push('Weight (kg): ' + ws.map(d => `${d}: ${n.weight[d]}`).join('; '));
  const wd = lastNDays(14).filter(d => waterEntries(d).length);
  L.push(`Water goal: ${waterGoal()} ml/day.` + (wd.length
    ? ' Drinks logged (date: hydrating ml; other drinks): ' + wd.map(d => {
        const other = waterEntries(d).filter(e => e.kind !== 'water').map(e => `${e.kind} ${e.ml}`).join(', ');
        return `${d.slice(5)}: ${waterTotal(d)}${other ? ` (${other})` : ''}`;
      }).join('; ')
    : ' No drinks logged in the last 14 days.'));
  return L;
}
