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
  ['folate', 'Folate (B9)', 'Folát (B9)', 'µg', 200, 'goal'],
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
const MICRO_SHORT = { fiber: L2('fibre', 'vláknina'), vit_a: 'A', vit_c: 'C', vit_d: 'D', vit_b12: 'B12', folate: 'B9', calcium: 'Ca', iron: 'Fe', magnesium: 'Mg', potassium: 'K', zinc: 'Zn' };
// Everyday foods that are good sources: [English, Czech, name in Basic foods or null, what they are rich in]
const MICRO_FOODS = [
  ['Lentils', 'Čočka', 'Lentils', ['fiber', 'folate', 'iron', 'magnesium', 'potassium', 'zinc']],
  ['Spinach', 'Špenát', null, ['folate', 'vit_a', 'magnesium', 'iron', 'potassium']],
  ['Salmon', 'Losos', 'Salmon', ['vit_d', 'vit_b12', 'potassium']],
  ['Eggs', 'Vejce', 'Egg', ['vit_d', 'vit_b12', 'vit_a']],
  ['Beans', 'Fazole', null, ['fiber', 'folate', 'potassium', 'iron', 'magnesium']],
  ['Broccoli', 'Brokolice', 'Broccoli', ['vit_c', 'folate', 'fiber', 'potassium']],
  ['Greek yogurt', 'Řecký jogurt', 'Greek yogurt', ['calcium', 'vit_b12']],
  ['Bell pepper', 'Paprika', null, ['vit_c', 'vit_a']],
  ['Pumpkin seeds', 'Dýňová semínka', null, ['magnesium', 'zinc', 'iron']],
  ['Beef', 'Hovězí maso', 'Beef', ['zinc', 'iron', 'vit_b12']],
  ['Oats', 'Ovesné vločky', 'Oats', ['fiber', 'magnesium', 'zinc', 'iron']],
  ['Carrots', 'Mrkev', null, ['vit_a', 'fiber']],
  ['Sardines', 'Sardinky', null, ['vit_d', 'calcium', 'vit_b12']],
  ['Kiwi', 'Kiwi', null, ['vit_c', 'fiber', 'potassium']],
  ['Eidam cheese', 'Eidam', 'Eidam', ['calcium', 'zinc', 'vit_b12']],
  ['Almonds', 'Mandle', 'Almonds', ['magnesium', 'fiber', 'calcium']],
  ['Milk', 'Mléko', 'Milk', ['calcium', 'vit_b12', 'potassium']],
  ['Avocado', 'Avokádo', 'Avocado', ['fiber', 'potassium', 'folate']],
  ['Orange', 'Pomeranč', 'Orange', ['vit_c', 'folate']],
  ['Banana', 'Banán', 'Banana', ['potassium', 'magnesium']],
  ['Potatoes', 'Brambory', 'Potatoes', ['potassium', 'vit_c']],
].map(([en, cs, basic, has]) => ({ en, cs, basic, has }));
// Up to 3 foods that together cover the biggest gaps; a gap already covered counts less for the next pick.
function microIdeas(sum) {
  const w = {};
  for (const n of NUTRIENTS) if (n.kind === 'goal' && sum[n.id] / n.ref < 0.8) w[n.id] = 1 - sum[n.id] / n.ref;
  const picks = [];
  while (picks.length < 3) {
    let best = null, bestS = 0.15;
    MICRO_FOODS.forEach((f, i) => {
      if (picks.some(p => p.i === i)) return;
      const s = f.has.reduce((t, id) => t + (w[id] || 0), 0);
      if (s > bestS) { best = i; bestS = s; }
    });
    if (best === null) break;
    const f = MICRO_FOODS[best], fills = f.has.filter(id => w[id]).sort((a, b) => w[b] - w[a]).slice(0, 3);
    picks.push({ i: best, f, fills });
    for (const id of f.has) if (w[id]) w[id] *= 0.3;
  }
  return picks;
}
function microRow(n, v, all) {
  const p = v / n.ref, cls = n.kind === 'limit' ? (p > 1 ? 'limit over' : 'limit') : p >= 1 ? 'full' : '';
  return `<div class="mi-row ${cls}"><span class="mi-n">${microName(n)}</span>
    <span class="mi-bar"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></span><span class="mi-p num">${Math.round(p * 100)}%</span>
    ${all ? `<span class="mi-v num">${microNum(v)} / ${n.ref} ${n.unit}</span>` : ''}</div>`;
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
let microAll = false;
function microCard(k) {
  const t = microTotals(k), miss = microMissing(k).length, es = dayEntries(k).filter(e => e.grams > 0);
  const p = n => t.sum[n.id] / n.ref;
  const goals = NUTRIENTS.filter(n => n.kind === 'goal').sort((a, b) => p(a) - p(b)), limits = NUTRIENTS.filter(n => n.kind === 'limit');
  const low = goals.filter(n => p(n) < 0.5).length, over = limits.filter(n => p(n) > 1).length;
  const btn = miss ? `<button type="button" class="btn primary" data-action="micro-estimate" data-date="${k}" ${microBusy ? 'disabled' : ''}>✦ ${microBusy ? L2('Estimating…', 'Odhaduji…') : L2(`Estimate ${miss} food${miss === 1 ? '' : 's'}`, `Odhadnout ${miss} ${plCs(miss, 'jídlo', 'jídla', 'jídel')}`)}</button>` : '';
  const shown = microAll ? goals : goals.slice(0, 6), hidden = goals.length - shown.length;
  const ideas = t.known ? microIdeas(t.sum) : [];
  const ideasHtml = !t.known ? '' : ideas.length
    ? `<div class="mi-ideas"><div class="mi-it">💡 ${L2('Eat to fill the gaps', 'Co sníst na doplnění')}</div><div class="mi-iv">${ideas.map(x => `<button type="button" class="mi-idea" data-action="micro-food" data-i="${x.i}"><b>${L2(x.f.en, x.f.cs)}</b><small>${x.fills.map(id => MICRO_SHORT[id]).join(' · ')}</small></button>`).join('')}</div></div>`
    : `<p class="mi-good small">✓ ${L2('Vitamins and minerals are well covered today.', 'Vitamíny a minerály máš dnes dobře pokryté.')}</p>`;
  const body = !es.length
    ? `<p class="small muted" style="margin:0">${L2('Log some food first.', 'Nejdřív zapiš nějaké jídlo.')}</p>`
    : `${microBusy ? skeletonRows(2) : ''}
      ${microErr ? `<p class="small" style="color:var(--bad);margin:0">⚠ ${esc(microErr)}</p>` : ''}
      ${btn}
      ${t.known ? `${t.known < t.count ? `<p class="small mi-part">${L2(`Only ${t.known} of ${t.count} foods counted so far.`, `Zatím započítáno jen ${t.known} z ${t.count} jídel.`)}</p>` : ''}
        <div class="mi-list">${shown.map(n => microRow(n, t.sum[n.id], microAll)).join('')}</div>
        <div class="mi-sep">${L2('Keep under', 'Nepřekračuj')}</div><div class="mi-list">${limits.map(n => microRow(n, t.sum[n.id], microAll)).join('')}</div>
        ${ideasHtml}` : ''}
      <button type="button" class="mi-more" data-action="micro-all">${microAll ? L2('Show less', 'Zobrazit méně') : `${hidden && t.known ? L2(`+ ${hidden} more`, `+ ${hidden} další`) + ' · ' : ''}${L2('amounts & by food', 'množství a podle jídla')}`}</button>
      ${microAll ? `<div class="fr-group">${L2('By food', 'Podle jídla')}</div><div class="mi-foods">${es.map(microFood).join('')}</div>
        <p class="small muted" style="margin:0">${L2('Rough AI estimates compared with EU adult reference amounts.', 'Hrubé odhady AI v porovnání s referenčními hodnotami EU pro dospělé.')}</p>` : ''}`;
  const hint = !t.known ? '' : [low && L2(`${low} low`, `${low} málo`), over && L2(`${over} over`, `${over} přes`)].filter(Boolean).join(' · ') || '✓';
  return `<details class="card fold no-tr micro-card" ${microOpen || isWide() ? 'open' : ''}>
    <summary><h2>${L2('Vitamins & nutrients', 'Vitamíny a živiny')}</h2><span class="small mi-hint ${over ? 'bad' : ''}">${hint}</span><span class="spacer"></span>${icon('right', 'chev')}</summary>
    <div class="fold-body micro-body">${body}</div></details>`;
}
// Remember whether the card is open, because the page is redrawn after every change.
document.addEventListener('toggle', e => { if (e.target.classList?.contains('micro-card')) microOpen = e.target.open; }, true);

Object.assign(actions, {
  'micro-estimate': d => estimateMicros(d.date),
  'micro-redo': d => { const e = dayEntries(foodDate).find(x => microKey(x) === d.key && x.grams > 0); if (e) estimateMicros(foodDate, e); },
  'micro-all': () => { microAll = !microAll; render(); },
  'micro-food': d => { // a suggested food: Basic foods when it is there, otherwise a product search
    const f = MICRO_FOODS[+d.i];
    if (!f) return;
    openAddFood(foodDate);
    if (f.basic) { addCtx.q = f.basic; renderAdd(); }
    else { addCtx.tab = 'search'; addCtx.sq = L2(f.en, f.cs); renderAdd(); runSearch(); }
  },
});
