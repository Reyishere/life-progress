'use strict';
/* Vitamins & nutrients: the AI roughly estimates each logged food once (per 100 g); the result is
   remembered, so logging the same food again is free. Every value here is an estimate.
   Texts are written in both languages here (L2 from diets.js), no runtime translation. */

// [id, English, Czech, unit, adult reference per day, 'goal' = reach it / 'limit' = stay under it]
// References: EU Regulation 1169/2011 (Annex XIII); fibre: EFSA adequate intake.
const NUTRIENTS = [
  ['fiber', 'Fibre', 'Vláknina', 'g', 25, 'goal'],
  ['vit_a', 'Vitamin A', 'Vitamin A', 'µg', 800, 'goal'],
  ['vit_c', 'Vitamin C', 'Vitamin C', 'mg', 80, 'goal'],
  ['vit_d', 'Vitamin D', 'Vitamin D', 'µg', 5, 'goal'],
  ['vit_b12', 'Vitamin B12', 'Vitamin B12', 'µg', 2.5, 'goal'],
  ['folate', 'Folate (B9)', 'Kyselina listová (B9)', 'µg', 200, 'goal'],
  ['calcium', 'Calcium', 'Vápník', 'mg', 800, 'goal'],
  ['iron', 'Iron', 'Železo', 'mg', 14, 'goal'],
  ['magnesium', 'Magnesium', 'Hořčík', 'mg', 375, 'goal'],
  ['potassium', 'Potassium', 'Draslík', 'mg', 2000, 'goal'],
  ['zinc', 'Zinc', 'Zinek', 'mg', 10, 'goal'],
  ['sugar', 'Sugar', 'Cukr', 'g', 90, 'limit'],
  ['sat_fat', 'Saturated fat', 'Nasycené tuky', 'g', 20, 'limit'],
  ['salt', 'Salt', 'Sůl', 'g', 6, 'limit'],
].map(([id, en, cs, unit, ref, kind]) => ({ id, en, cs, unit, ref, kind }));

const MICRO_SCHEMA = {
  type: 'object',
  properties: {
    foods: {
      type: 'array',
      items: {
        type: 'object',
        properties: { i: { type: 'integer' }, ...Object.fromEntries(NUTRIENTS.map(n => [n.id, { type: 'number' }])) },
        required: ['i', ...NUTRIENTS.map(n => n.id)],
        additionalProperties: false,
      },
    },
  },
  required: ['foods'],
  additionalProperties: false,
};
const MICRO_PROMPT = `You estimate vitamins, minerals and other nutrients of foods for a food diary. Names are in Czech or English and may include a brand.
For each numbered food return one item with the same number in "i" and the amounts PER 100 g (100 ml for drinks) of the food as eaten: ${NUTRIENTS.map(n => `${n.id} in ${n.unit}`).join(', ')}.
Use typical values from food-composition tables (USDA, Czech tables). Use the given macros to tell which version of the food it is (raw or cooked, lean or fatty), and for a brand you know, its usual composition and fortification. Vitamin A in µg retinol equivalents. Salt = sodium × 2.5.
Use 0 when a food has practically none of something. These are rough estimates, so give your best typical value instead of leaving things out.`;

const microStore = () => (nut().micro ||= {});
const microKey = e => e.name.trim().toLowerCase();
const microOf = e => microStore()[microKey(e)] || null; // per 100 g, or null when not estimated yet
// Foods of a day that still need an estimate, one per name.
function microMissing(k) {
  const seen = new Set();
  return dayEntries(k).filter(e => e.grams > 0 && !microOf(e) && !seen.has(microKey(e)) && seen.add(microKey(e)));
}
function microTotals(k) {
  const es = dayEntries(k).filter(e => e.grams > 0), known = es.filter(microOf);
  const sum = Object.fromEntries(NUTRIENTS.map(n => [n.id, known.reduce((t, e) => t + microOf(e)[n.id] * e.grams / 100, 0)]));
  return { count: es.length, known: known.length, sum };
}
// Keep only numbers that can be true for this food (100 g can't hold more sugar than carbs, etc.).
function cleanMicro(raw, e) {
  const k = 100 / e.grams, out = {};
  for (const n of NUTRIENTS) {
    let v = Number(raw[n.id]);
    if (!Number.isFinite(v) || v < 0) v = 0;
    if (n.unit === 'g') v = Math.min(v, 100);
    if (n.id === 'sugar') v = Math.min(v, e.carbs * k);
    if (n.id === 'sat_fat') v = Math.min(v, e.fat * k);
    out[n.id] = Math.round(v * 1000) / 1000;
  }
  return out;
}

let microBusy = false, microErr = '', microOpen = false;
async function estimateMicros(k, only = null) { // only: re-estimate this one food; its old values stay until new ones arrive
  if (microBusy) return;
  if (!getKey()) { coachSettings(); return; }
  const list = only ? [only] : microMissing(k).slice(0, 20); // a longer day takes another tap
  if (!list.length) return;
  microBusy = true; microErr = ''; microOpen = true; render();
  try {
    const lines = list.map((e, i) => {
      const f = 100 / e.grams;
      return `${i + 1}. ${e.name} (per 100 g: ${Math.round(e.kcal * f)} kcal, protein ${r1(e.protein * f)} g, carbs ${r1(e.carbs * f)} g, fat ${r1(e.fat * f)} g)`;
    });
    const msg = await callClaude({
      system: MICRO_PROMPT, messages: [{ role: 'user', content: lines.join('\n') }],
      onText: () => {}, effort: 'low', format: { type: 'json_schema', schema: MICRO_SCHEMA },
    });
    if (msg.stop_reason === 'refusal') throw new Error(L2('The AI declined to estimate this.', 'AI odhad odmítla.'));
    if (msg.stop_reason === 'max_tokens') throw new Error(L2('The answer was cut off. Try again.', 'Odpověď byla useknutá. Zkus to znovu.'));
    const got = JSON.parse(textOf(msg.content)).foods;
    let n = 0;
    for (const f of got) {
      const e = list[f.i - 1];
      if (e) { microStore()[microKey(e)] = cleanMicro(f, e); n++; }
    }
    if (!n) throw new Error(L2('The AI returned no values. Try again.', 'AI nevrátila žádné hodnoty. Zkus to znovu.'));
  } catch (err) {
    if (!err.aborted) microErr = err.message;
  }
  microBusy = false;
  commit();
}

const microNum = v => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
const microName = n => L2(n.en, n.cs);
function microRow(n, v) {
  const p = v / n.ref, over = n.kind === 'limit' && p > 1;
  return `<div class="mi-row ${n.kind} ${over ? 'over' : ''} ${n.kind === 'goal' && p >= 1 ? 'full' : ''}">
    <span class="mi-n">${microName(n)}</span><span class="mi-v num">${microNum(v)} <span class="muted">/ ${n.ref} ${n.unit}</span></span><span class="mi-p num">${Math.round(p * 100)} %</span>
    <span class="mi-bar"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></span></div>`;
}
// What one logged portion contains, the strongest nutrients first.
function microFood(e) {
  const m = microOf(e);
  const head = `<summary><span class="mi-fn">${esc(e.name)}</span><span class="small muted num">${r1(e.grams)} g</span></summary>`;
  if (!m) return `<div class="mi-food none"><span class="mi-fn">${esc(e.name)}</span><span class="small muted">${L2('no estimate yet', 'zatím bez odhadu')}</span></div>`;
  const vals = NUTRIENTS.map(n => ({ n, v: m[n.id] * e.grams / 100 })).filter(x => x.v / x.n.ref >= 0.01).sort((a, b) => b.v / b.n.ref - a.v / a.n.ref);
  return `<details class="mi-food">${head}<div class="mi-chips">${vals.length ? vals.map(x => `<span class="mi-chip ${x.n.kind}">${microName(x.n)} <b class="num">${microNum(x.v)} ${x.n.unit}</b> · ${Math.round(x.v / x.n.ref * 100)} %</span>`).join('') : `<span class="small muted">${L2('Practically none of the tracked nutrients.', 'Prakticky žádné ze sledovaných látek.')}</span>`}</div>
    <button type="button" class="chip-btn" data-action="micro-redo" data-key="${esc(microKey(e))}" ${microBusy ? 'disabled' : ''}>↻ ${L2('Estimate again', 'Odhadnout znovu')}</button></details>`;
}
function microCard(k) {
  const t = microTotals(k), miss = microMissing(k).length, es = dayEntries(k).filter(e => e.grams > 0);
  const btn = miss ? `<button type="button" class="btn primary" data-action="micro-estimate" data-date="${k}" ${microBusy ? 'disabled' : ''}>✦ ${microBusy ? L2('Estimating…', 'Odhaduji…') : L2(`Estimate ${miss} food${miss === 1 ? '' : 's'}`, `Odhadnout ${miss} ${plCs(miss, 'jídlo', 'jídla', 'jídel')}`)}</button>` : '';
  const group = kind => NUTRIENTS.filter(n => n.kind === kind).map(n => microRow(n, t.sum[n.id])).join('');
  const body = !es.length
    ? `<p class="small muted" style="margin:0">${L2('Log some food first.', 'Nejdřív zapiš nějaké jídlo.')}</p>`
    : `${microBusy ? skeletonRows(2) : ''}
      ${microErr ? `<p class="small" style="color:var(--bad);margin:0">⚠ ${esc(microErr)}</p>` : ''}
      ${btn}
      ${t.known ? `${t.known < t.count ? `<p class="small mi-part">${L2(`Counts only ${t.known} of ${t.count} entries, so the real totals are higher.`, `Započítáno jen ${t.known} z ${t.count} záznamů, skutečné součty jsou vyšší.`)}</p>` : ''}
        <div class="fr-group">${L2('Vitamins, minerals & fibre', 'Vitamíny, minerály a vláknina')}</div><div class="mi-list">${group('goal')}</div>
        <div class="fr-group">${L2('Keep under', 'Nepřekračuj')}</div><div class="mi-list">${group('limit')}</div>` : ''}
      <div class="fr-group">${L2('By food', 'Podle jídla')}</div><div class="mi-foods">${es.map(microFood).join('')}</div>
      <p class="small muted" style="margin:0">${L2('Rough AI estimates from typical food values, not a lab result. Compared with the EU reference amounts for adults; your needs may differ. Each food is estimated once, then remembered.', 'Hrubé odhady AI z běžných hodnot potravin, ne laboratorní výsledek. Porovnáno s referenčními hodnotami EU pro dospělé; tvoje potřeby se mohou lišit. Každé jídlo se odhadne jednou a pak se pamatuje.')}</p>`;
  return `<details class="card fold no-tr micro-card" ${microOpen || isWide() ? 'open' : ''}>
    <summary><h2>${L2('Vitamins & nutrients', 'Vitamíny a živiny')}</h2><span class="small muted">${t.known ? L2('estimates', 'odhady') : ''}</span><span class="spacer"></span>${icon('right', 'chev')}</summary>
    <div class="fold-body micro-body">${body}</div></details>`;
}
// Remember whether the card is open, because the page is redrawn after every change.
document.addEventListener('toggle', e => { if (e.target.classList?.contains('micro-card')) microOpen = e.target.open; }, true);

Object.assign(actions, {
  'micro-estimate': d => estimateMicros(d.date),
  'micro-redo': d => { const e = dayEntries(foodDate).find(x => microKey(x) === d.key && x.grams > 0); if (e) estimateMicros(foodDate, e); },
});
