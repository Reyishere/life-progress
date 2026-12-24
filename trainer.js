'use strict';
/* The trainer, stage 1: a short consultation (goal, body, pace, training, daily life), "Your plan" (the goal line with
   checkpoints, what to eat, train, move and sleep), calories that adapt once a week from your real weight trend and
   food, today's orders on Today, and a daily automatic backup in the Android app. Texts in both languages (L2). */

const TR_GOALS = {
  lose: ['🔥', '#ff8a3d', 'Lose fat', 'Zhubnout tuk', 'Get leaner, keep your muscle', 'Zhubnout a udržet svaly'],
  muscle: ['💪', '#a3ff5e', 'Build muscle', 'Nabrat svaly', 'Get bigger and stronger', 'Zvětšit se a zesílit'],
  recomp: ['⚖️', '#3dd9ff', 'Both', 'Obojí', 'Lose a little fat, build muscle', 'Trochu zhubnout, nabrat svaly'],
  fit: ['❤️', '#8b87f7', 'Get fit and healthy', 'Být fit a zdravý', 'Feel better, keep your weight', 'Cítit se líp, udržet váhu'],
};
const TR_PACES = {
  lose: [[-0.25, 'Gentle', 'Pomalu'], [-0.5, 'Steady', 'Středně'], [-0.75, 'Faster', 'Rychleji'], [-1, 'Fast', 'Rychle']],
  muscle: [[0.15, 'Lean', 'Čistě'], [0.25, 'Steady', 'Středně'], [0.4, 'Faster', 'Rychleji']],
};
const TR_EQUIP = { gym: ['🏋️', 'Gym', 'Posilovna', 5], home: ['🏠', 'Home, some weights', 'Doma, pár činek', 4.5], none: ['🤸', 'No equipment', 'Bez vybavení', 4] };
const TR_EXP = { new: ['New to training', 'Začínám'], some: ['Under 2 years', 'Do 2 let'], exp: ['2+ years', '2+ roky'] };
const trDec = (v, d = 1) => String(round(v, d)).replace('.', LANG === 'cs' ? ',' : '.');
const trGoalName = g => L2(TR_GOALS[g][2], TR_GOALS[g][3]);
const trWeek = () => state.trainer ? Math.max(1, Math.floor(daysBetween(state.trainer.start, dkey()) / 7) + 1) : 0;

/* ---------- Consultation ---------- */
let cs = null;
function csFresh() {
  const p = nut().profile || {}, T = state.trainer || {}, w = latestWeight() ?? p.weight ?? '';
  return { step: 0, goal: T.goal || (p.goal === 'gain' ? 'muscle' : p.goal === 'keep' ? 'fit' : 'lose'), sex: p.sex || '', age: p.age || '', height: p.height || '', weight: w,
    target: T.goalWeight ?? nut().goalWeight ?? '', pace: T.rate ?? (p.goal ? goalRate(p) : null), days: T.days || 3, minutes: T.minutes || 60, equip: T.equip || 'gym', exp: T.exp || 'some',
    life: T.life || p.week?.life || 'light', steps: T.steps || (act().goals.steps || 8000), sleep: T.sleep || (act().goals.sleepH || 8) };
}
const csBmi = () => +cs.weight / Math.pow(+cs.height / 100, 2);
const csBodyOk = () => (cs.sex === 'm' || cs.sex === 'f') && cs.age >= 14 && cs.age <= 100 && cs.height >= 120 && cs.height <= 230 && cs.weight >= 30 && cs.weight <= 300;
function csPaces() {
  const list = TR_PACES[cs.goal] || [], w = +cs.weight || 75;
  return list.filter(([r]) => (r > -0.01 * w - 1e-9) && !(+cs.age < 18 && Math.abs(r) > 0.25));
}
function csRate() {
  if (cs.goal === 'recomp') return -0.1;
  if (cs.goal === 'fit') return 0;
  const ps = csPaces();
  return ps.some(([r]) => r === cs.pace) ? cs.pace : (ps[1] || ps[0])[0];
}
function csCalc() {
  const sex = cs.sex, age = Math.round(+cs.age), height = +cs.height, weight = +cs.weight, rate = csRate();
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161);
  const train = cs.days * cs.minutes * (TR_EQUIP[cs.equip][3] - 1) * weight / 60 / 7;
  const tdee = bmr * WEEK_LIFE[cs.life][0] + train;
  const prof = { ...(nut().profile || {}), sex, age, height, weight, activity: Math.round(tdee / bmr * 1000) / 1000, rate, goal: rate < 0 ? 'lose' : rate > 0 ? 'gain' : 'keep' };
  const targets = calcTargets(prof);
  const target = ['lose', 'muscle'].includes(cs.goal) && +cs.target ? +cs.target : null;
  const weeks = target && rate ? Math.max(1, Math.ceil(Math.abs(target - weight) / Math.abs(rate))) : null;
  return { prof, targets, rate, target, weeks, end: weeks ? dkey(addDays(new Date(), weeks * 7)) : null };
}
const csChip = (key, val, label, sub = '') => `<button type="button" class="tr-opt ${cs[key] === val ? 'on' : ''}" data-action="cs-set" data-k="${key}" data-v="${esc(String(val))}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
const csNum = (key, label, unit, ph) => `<label class="tr-in"><span>${label}</span><span class="tr-inw"><input inputmode="decimal" autocomplete="off" data-cs="${key}" value="${esc(String(cs[key] ?? ''))}" placeholder="${ph}"><small>${unit}</small></span></label>`;
views.consult = () => {
  if (!cs) cs = csFresh();
  const s = cs.step, STEPS = 5;
  const head = `<div class="pl-top"><button class="icon-btn" data-action="cs-step" data-step="${s - 1}" aria-label="${L2('Back', 'Zpět')}">${icon('left')}</button>
    <span class="small muted">${L2('Your consultation', 'Tvoje konzultace')}</span><span class="spacer"></span>
    <button class="icon-btn" data-action="cs-close" aria-label="${L2('Close', 'Zavřít')}">✕</button></div>
    ${s < STEPS ? `<div class="pl-prog">${Array.from({ length: STEPS }, (_, i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  let body = '', next = L2('Next', 'Dál'), ok = true;
  if (s === 0) {
    body = `<h1 class="pl-q">${L2('What do you want to achieve?', 'Čeho chceš dosáhnout?')}</h1>
      <div class="tr-goals">${Object.entries(TR_GOALS).map(([k, g]) => `<button type="button" class="tr-goal ${cs.goal === k ? 'on' : ''}" style="--c:${g[1]}" data-action="cs-set" data-k="goal" data-v="${k}">
        <span class="tr-ge">${g[0]}</span><b>${L2(g[2], g[3])}</b><small>${L2(g[4], g[5])}</small></button>`).join('')}</div>`;
  } else if (s === 1) {
    ok = csBodyOk();
    body = `<h1 class="pl-q">${L2('About you', 'O tobě')}</h1>
      <p class="small muted">${L2('Used to work out your calories. Stays on your phone.', 'Potřebné pro výpočet kalorií. Zůstane v telefonu.')}</p>
      <div class="tr-row2">${csChip('sex', 'm', L2('Man', 'Muž'))}${csChip('sex', 'f', L2('Woman', 'Žena'))}</div>
      <div class="tr-ins">${csNum('age', L2('Age', 'Věk'), L2('years', 'let'), '30')}${csNum('height', L2('Height', 'Výška'), 'cm', '180')}${csNum('weight', L2('Weight', 'Váha'), 'kg', '80')}</div>`;
  } else if (s === 2) {
    const bmi = csBmi(), lowBmi = cs.goal === 'lose' && bmi < 20;
    if (lowBmi) { cs.goal = 'recomp'; }
    if (['lose', 'muscle'].includes(cs.goal)) {
      if (!+cs.target) cs.target = cs.goal === 'lose' ? Math.round(+cs.weight - 5) : Math.round(+cs.weight + 3);
      const rate = csRate(), r = csCalc();
      const wrongWay = cs.goal === 'lose' ? +cs.target >= +cs.weight : +cs.target <= +cs.weight;
      ok = +cs.target >= 35 && +cs.target <= 250 && !wrongWay && Math.abs(+cs.target - +cs.weight) / +cs.weight <= 0.35;
      body = `<h1 class="pl-q">${cs.goal === 'lose' ? L2('Where do you want to get?', 'Kam se chceš dostat?') : L2('How much do you want to gain?', 'Kolik chceš nabrat?')}</h1>
        <div class="tr-ins">${csNum('target', L2('Goal weight', 'Cílová váha'), 'kg', '75')}</div>
        ${wrongWay ? `<p class="small tr-warn">${cs.goal === 'lose' ? L2('The goal should be below your weight now.', 'Cíl by měl být pod tvou současnou váhou.') : L2('The goal should be above your weight now.', 'Cíl by měl být nad tvou současnou váhou.')}</p>` : ''}
        <div class="fr-group" style="margin-top:14px">${L2('How fast?', 'Jak rychle?')}</div>
        <div class="tr-opts">${csPaces().map(([v, en, csx]) => `<button type="button" class="tr-opt ${v === rate ? 'on' : ''}" data-action="cs-set" data-k="pace" data-v="${v}"><b>${L2(en, csx)}</b><small class="num">${v > 0 ? '+' : '−'}${trDec(Math.abs(v), 2)} ${L2('kg a week', 'kg týdně')}</small></button>`).join('')}</div>
        ${ok && r.end ? `<p class="small muted" style="margin-top:12px">${L2('You get there around', 'Dostaneš se tam kolem')} <b style="color:var(--text)">${fmtDate(r.end, { day: 'numeric', month: 'long', year: 'numeric' })}</b> · ${r.weeks} ${L2('weeks', 'týdnů')}.</p>` : ''}
        ${+cs.age < 18 ? `<p class="small muted">${L2('Under 18 the plan stays gentle: your body is still growing.', 'Pod 18 let zůstává plán mírný: tělo ještě roste.')}</p>` : ''}`;
    } else {
      body = `<h1 class="pl-q">${cs.goal === 'recomp' ? L2('Lose fat and build muscle', 'Zhubnout a nabrat svaly') : L2('Get fit, keep your weight', 'Být fit a udržet váhu')}</h1>
        ${lowBmi ? `<p class="small tr-warn">${L2('Your weight is already in a lean range, so the plan focuses on building muscle and fitness instead of losing weight.', 'Tvoje váha už je ve štíhlém pásmu, takže se plán zaměří na svaly a kondici místo hubnutí.')}</p>` : ''}
        <p class="small muted">${cs.goal === 'recomp' ? L2('Calories stay just under what you burn, protein stays high and training does the rest. Your weight changes slowly, your shape changes more.', 'Kalorie zůstanou těsně pod tím, co spálíš, bílkovin hodně a zbytek udělá trénink. Váha se mění pomalu, postava víc.') : L2('Calories match what you burn. The focus is training, steps and sleep.', 'Kalorie odpovídají tomu, co spálíš. Důraz je na trénink, kroky a spánek.')}</p>`;
    }
  } else if (s === 3) {
    body = `<h1 class="pl-q">${L2('Your training', 'Tvůj trénink')}</h1>
      <div class="fr-group">${L2('Days a week', 'Dní v týdnu')}</div>
      <div class="tr-opts tr-n">${[2, 3, 4, 5, 6].map(n => csChip('days', n, String(n))).join('')}</div>
      <div class="fr-group">${L2('Minutes per workout', 'Minut na trénink')}</div>
      <div class="tr-opts tr-n">${[30, 45, 60, 75, 90].map(n => csChip('minutes', n, String(n))).join('')}</div>
      <div class="fr-group">${L2('Where', 'Kde')}</div>
      <div class="tr-opts">${Object.entries(TR_EQUIP).map(([k, e]) => csChip('equip', k, `${e[0]} ${L2(e[1], e[2])}`)).join('')}</div>
      <div class="fr-group">${L2('Experience', 'Zkušenosti')}</div>
      <div class="tr-opts">${Object.entries(TR_EXP).map(([k, e]) => csChip('exp', k, L2(e[0], e[1]))).join('')}</div>`;
  } else if (s === 4) {
    body = `<h1 class="pl-q">${L2('Your days', 'Tvoje dny')}</h1>
      <div class="fr-group">${L2('Outside training you are…', 'Mimo trénink jsi…')}</div>
      <div class="tr-opts">${Object.entries(WEEK_LIFE).map(([k, l]) => csChip('life', k, L2(l[1], l[2]), L2(l[3], l[4]))).join('')}</div>
      <div class="fr-group">${L2('Daily steps goal', 'Denní cíl kroků')}</div>
      <div class="tr-opts tr-n">${[6000, 8000, 10000, 12000].map(n => csChip('steps', n, fmtKcal(n))).join('')}</div>
      <div class="fr-group">${L2('Sleep goal', 'Cíl spánku')}</div>
      <div class="tr-opts tr-n">${[7, 7.5, 8, 9].map(n => csChip('sleep', n, trDec(n) + ' h')).join('')}</div>`;
    next = L2('Make my plan', 'Vytvořit plán');
  } else {
    const r = csCalc(), g = TR_GOALS[cs.goal];
    body = `<div class="tr-done" style="--c:${g[1]}">${g[0]}</div>
      <h1 class="pl-q" style="text-align:center">${L2('Your plan is ready', 'Tvůj plán je hotový')}</h1>
      <p class="small muted" style="text-align:center">${trHeadline(cs.goal, r.target, +cs.weight, r.end)}</p>
      ${trTiles({ kcal: r.targets.kcal, protein: r.targets.protein, days: cs.days, minutes: cs.minutes, equip: cs.equip, steps: cs.steps, sleep: cs.sleep })}
      <div class="card tr-why">${icon('sparkles')}<span class="small">${L2('Every Monday the app checks your weight trend and what you ate, and adjusts your calories if your body burns more or less than the formula guessed.', 'Každé pondělí aplikace porovná vývoj váhy a co jsi snědl, a upraví kalorie, pokud tvoje tělo pálí víc nebo míň, než vzorec odhadl.')}</span></div>`;
    next = L2('Start my plan', 'Začít plán');
  }
  return `<div class="pl tr-cs no-tr">${head}${body}<button class="btn primary pl-next" data-action="${s === STEPS ? 'cs-save' : 'cs-step'}" data-step="${s + 1}" ${ok ? '' : 'disabled'}>${next}</button></div>`;
};
views.consult.after = () => {
  $$('[data-cs]').forEach(inp => inp.addEventListener('input', () => {
    const v = num(inp.value); cs[inp.dataset.cs] = v ?? '';
    const btn = $('.pl-next');
    if (btn && cs.step === 1) btn.disabled = !csBodyOk();
    if (btn && cs.step === 2) { clearTimeout(cs.t); cs.t = setTimeout(() => { const y = scrollY; render(); scrollTo(0, y); const i = $(`[data-cs="${inp.dataset.cs}"]`); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 700); }
  }));
};
function trHeadline(goal, target, weight, end) {
  if (goal === 'lose' && target) return L2(`Lose ${trDec(weight - target)} kg by ${fmtDate(end, { day: 'numeric', month: 'long' })}`, `Zhubnout ${trDec(weight - target)} kg do ${fmtDate(end, { day: 'numeric', month: 'long' })}`);
  if (goal === 'muscle' && target) return L2(`Gain ${trDec(target - weight)} kg of muscle by ${fmtDate(end, { day: 'numeric', month: 'long' })}`, `Nabrat ${trDec(target - weight)} kg svalů do ${fmtDate(end, { day: 'numeric', month: 'long' })}`);
  if (goal === 'recomp') return L2('Lose fat and build muscle at the same time', 'Hubnout tuk a zároveň nabírat svaly');
  return L2('Get fit and healthy, keep your weight', 'Být fit a zdravý, udržet váhu');
}
function trTiles(o) {
  const tile = (ic, col, label, big, sub, act = '') => `<${act ? `button type="button" data-action="${act}"` : 'div'} class="card tr-tile" style="--c:${col}"><span class="tr-ti">${icon(ic)}</span><span class="small muted">${label}</span><b class="num">${big}</b><small class="muted">${sub}</small></${act ? 'button' : 'div'}>`;
  return `<div class="tr-tiles">
    ${tile('utensils', '#ff8a3d', L2('Eat', 'Jez'), `${fmtKcal(o.kcal)} kcal`, `${o.protein} g ${L2('protein', 'bílkovin')}`, o.kcalAct)}
    ${tile('activity', '#ff5c7a', L2('Train', 'Trénuj'), `${o.days}× ${L2('a week', 'týdně')}`, `${o.minutes} min · ${L2(TR_EQUIP[o.equip][1], TR_EQUIP[o.equip][2])}`, o.kcalAct ? 'wo-program' : '')}
    ${tile('steps', '#8b87f7', L2('Move', 'Hýbej se'), fmtKcal(o.steps), L2('steps a day', 'kroků denně'))}
    ${tile('moon', '#3dd9ff', L2('Sleep', 'Spi'), `${trDec(o.sleep)} h`, L2('a night', 'za noc'))}
  </div>`;
}
Object.assign(actions, {
  'consult-start': () => { cs = csFresh(); location.hash = '#consult'; },
  'cs-close': () => { cs = null; history.length > 1 ? history.back() : (location.hash = '#today'); },
  'cs-step': d => { const s = +d.step; if (s < 0) { actions['cs-close'](); return; } cs.step = s; render(); scrollTo(0, 0); },
  'cs-set': d => { const v = d.v, k = d.k; cs[k] = ['days', 'minutes', 'steps', 'sleep', 'pace'].includes(k) ? +v : v; if (k === 'goal') cs.target = ''; render(); },
  'cs-save': () => {
    const r = csCalc(), n = nut(), a = act(), today = dkey();
    n.profile = r.prof; n.targets = { ...r.targets };
    if (r.target) n.goalWeight = r.target; else delete n.goalWeight;
    n.startWeight = +cs.weight;
    if (!n.weight[today]) n.weight[today] = +cs.weight;
    a.goals.steps = cs.steps; a.goals.sleepH = cs.sleep;
    const old = state.trainer;
    state.trainer = { goal: cs.goal, rate: r.rate, goalWeight: r.target, end: r.end, start: today, startWeight: +cs.weight, days: cs.days, minutes: cs.minutes, equip: cs.equip, exp: cs.exp,
      life: cs.life, steps: cs.steps, sleep: cs.sleep, adapt: { last: weekStart(), pending: null, hist: old?.adapt?.hist || [] } };
    cs = null; commit(); location.hash = '#trainer';
    toast(L2('Your plan is set ✓', 'Plán je nastavený ✓'));
  },
});

/* ---------- Calories that adapt (checked once a week, from Monday) ---------- */
function trMeasure() {
  const T = state.trainer, n = nut(), today = dkey();
  const from = [dkey(addDays(new Date(), -21)), T.start].sort().at(-1);
  const days = []; for (let d = parseKey(from); dkey(d) < today; d = addDays(d, 1)) days.push(dkey(d));
  const ws = days.filter(d => n.weight[d] != null).map(d => [daysBetween(from, d), +n.weight[d]]);
  const food = days.filter(d => dayTotals(d).kcal >= 1000);
  const span = ws.length ? ws.at(-1)[0] - ws[0][0] : 0;
  if (ws.length < 5 || span < 10 || food.length < 10) return { ready: false, ws: ws.length, food: food.length, span };
  const mx = avg(ws.map(p => p[0])), my = avg(ws.map(p => p[1]));
  const slope = ws.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / ws.reduce((s, [x]) => s + (x - mx) ** 2, 0); // kg a day
  const intake = avg(food.map(d => dayTotals(d).kcal));
  const tdee = Math.max(1200, Math.min(5000, intake - slope * KCAL_PER_KG));
  return { ready: true, slope, intake, tdee, perWeek: slope * 7 };
}
function trCheck() {
  const T = state.trainer, t = nut().targets;
  if (!T || !t) return;
  T.adapt ||= { last: null, pending: null, hist: [] };
  const wk = weekStart();
  if (T.adapt.last === wk) return;
  T.adapt.last = wk;
  const m = trMeasure();
  if (m.ready) {
    const floor = nut().profile?.sex === 'f' ? 1200 : 1500;
    const want = Math.max(floor, m.tdee + T.rate * KCAL_PER_KG / 7), diff = want - t.kcal;
    if (Math.abs(diff) < 80) T.adapt.hist.unshift({ wk, ok: true, tdee: Math.round(m.tdee), perWeek: m.perWeek });
    else T.adapt.pending = { wk, from: t.kcal, to: Math.round((t.kcal + Math.max(-200, Math.min(200, diff))) / 10) * 10, tdee: Math.round(m.tdee), intake: Math.round(m.intake), perWeek: m.perWeek };
    T.adapt.hist = T.adapt.hist.slice(0, 12);
  }
  save();
}
function trPendingText(p) {
  const kg = `${p.perWeek < 0 ? '−' : '+'}${trDec(Math.abs(p.perWeek), 2)} kg`;
  return L2(`Last weeks you ate about ${fmtKcal(p.intake)} kcal a day and your weight changed ${kg} a week. So your body burns about ${fmtKcal(p.tdee)} kcal a day.`,
    `Poslední týdny jsi jedl kolem ${fmtKcal(p.intake)} kcal denně a váha se měnila o ${kg} týdně. Tvoje tělo tedy pálí asi ${fmtKcal(p.tdee)} kcal denně.`);
}
function trPendingCard(p) {
  return `<div class="card tr-sugg">
    <div class="row" style="flex-wrap:nowrap;gap:8px">${icon('sparkles')}<b>${L2('New calorie target', 'Nový cíl kalorií')}</b><span class="spacer"></span><b class="num">${fmtKcal(p.from)} → <span style="color:var(--accent)">${fmtKcal(p.to)}</span></b></div>
    <p class="small muted" style="margin:6px 0 10px">${trPendingText(p)}</p>
    <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn primary sm" style="flex:1" data-action="tr-accept">${L2('Use', 'Použít')} ${fmtKcal(p.to)} kcal</button><button class="btn ghost sm" data-action="tr-keep">${L2('Keep', 'Ponechat')} ${fmtKcal(p.from)}</button></div>
  </div>`;
}
Object.assign(actions, {
  'tr-accept': () => {
    const T = state.trainer, p = T?.adapt?.pending, n = nut();
    if (!p) return;
    const m = dietMacros(currentDiet(), p.to, latestWeight() ?? n.profile?.weight, n.profile?.goal);
    n.targets = { ...n.targets, kcal: p.to, ...m, tdee: p.tdee };
    T.adapt.hist.unshift({ ...p, accepted: true }); T.adapt.pending = null;
    commit(); toast(L2(`Calories: ${fmtKcal(p.to)} kcal a day`, `Kalorie: ${fmtKcal(p.to)} kcal denně`));
  },
  'tr-keep': () => { const T = state.trainer, p = T?.adapt?.pending; if (!p) return; T.adapt.hist.unshift({ ...p, kept: true }); T.adapt.pending = null; commit(); },
});

/* ---------- Your plan ---------- */
function trChart(T) {
  const n = nut(), start = T.start, end = T.end || dkey(addDays(parseKey(start), 84)), total = Math.max(7, daysBetween(start, end));
  const goalW = T.goalWeight ?? (T.startWeight + T.rate * total / 7);
  const pts = Object.keys(n.weight).filter(d => d >= start).sort().map(d => [daysBetween(start, d), +n.weight[d]]).filter(p => p[0] <= total * 1.15);
  const vals = [T.startWeight, goalW, ...pts.map(p => p[1])], lo = Math.min(...vals) - 0.8, hi = Math.max(...vals) + 0.8;
  const W = 300, H = 120, px = d => 12 + (W - 24) * d / (total * 1.0), py = v => 14 + (H - 34) * (hi - v) / (hi - lo);
  const checks = []; for (let d = 28; d < total; d += 28) checks.push(d);
  const today = daysBetween(start, dkey());
  return `<svg class="tr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L2('Plan line', 'Linie plánu')}">
    <line x1="${px(0)}" y1="${py(T.startWeight)}" x2="${px(total)}" y2="${py(goalW)}" stroke="#a3ff5e" stroke-width="2" stroke-dasharray="5 4" opacity=".75"/>
    ${checks.map(d => `<circle cx="${px(d)}" cy="${py(T.startWeight + (goalW - T.startWeight) * d / total)}" r="3" fill="#2a2e3e" stroke="#8a8fb0"/>`).join('')}
    ${today > 0 && today < total ? `<line x1="${px(today)}" y1="10" x2="${px(today)}" y2="${H - 20}" stroke="rgba(255,255,255,.12)"/>` : ''}
    ${pts.length > 1 ? `<polyline points="${pts.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="#f2f3f8" stroke-width="2" stroke-linejoin="round"/>` : ''}
    ${pts.map(p => `<circle cx="${px(p[0]).toFixed(1)}" cy="${py(p[1]).toFixed(1)}" r="2.4" fill="#f2f3f8"/>`).join('')}
    <circle cx="${px(total)}" cy="${py(goalW)}" r="5" fill="#a3ff5e"/>
    <text x="${px(0)}" y="${py(T.startWeight) - 8}" class="tr-cl">${trDec(T.startWeight)} kg</text>
    <text x="${px(total)}" y="${py(goalW) - 9}" text-anchor="end" class="tr-cl" fill="#a3ff5e">${trDec(goalW)} kg</text>
    <text x="${px(0)}" y="${H - 4}" class="tr-cl">${fmtDate(start, { day: 'numeric', month: 'numeric' })}</text>
    <text x="${px(total)}" y="${H - 4}" text-anchor="end" class="tr-cl">${fmtDate(end, { day: 'numeric', month: 'numeric' })}</text>
  </svg>`;
}
views.trainer = () => {
  const T = state.trainer;
  if (!T) return p2Head(L2('Your plan', 'Tvůj plán')) + `<div class="card">${emptyState({ emoji: '✦', title: L2('Get your personal plan', 'Získej svůj plán'), text: L2('A 2 minute consultation: your goal, body, training and days. You get calories, a training rhythm, steps and sleep, and the plan adjusts itself every week.', 'Dvouminutová konzultace: cíl, tělo, trénink a dny. Dostaneš kalorie, rytmus tréninku, kroky a spánek, a plán se každý týden sám upraví.'), action: 'consult-start', label: L2('Start the consultation', 'Začít konzultaci') })}</div>`;
  trCheck();
  const n = nut(), t = n.targets, g = TR_GOALS[T.goal], w = latestWeight(), m = trMeasure(), wi = typeof weightInfo === 'function' ? weightInfo() : null;
  const hist = (T.adapt?.hist || []).slice(0, 4);
  return `<div class="no-tr">${p2Head(L2('Your plan', 'Tvůj plán'), `<button class="chip-btn" data-action="consult-start">${icon('edit')} ${L2('Change', 'Změnit')}</button>`)}
  <div class="card tr-hero" style="--c:${g[1]}">
    <div class="row" style="flex-wrap:nowrap;gap:10px"><span class="tr-ge">${g[0]}</span><div style="min-width:0"><span class="small muted">${trGoalName(T.goal)} · ${L2('week', 'týden')} ${trWeek()}</span>
      <b class="tr-hl">${trHeadline(T.goal, T.goalWeight, T.startWeight, T.end)}</b></div></div>
    ${trChart(T)}
    ${wi?.p != null && T.goalWeight ? `${p2Bar(wi.p, '#a3ff5e')}<div class="row small muted" style="margin-top:6px"><span>${L2('Now', 'Teď')} <b style="color:var(--text)" class="num">${trDec(w)} kg</b></span><span class="spacer"></span><span class="num">${Math.round(wi.p * 100)} %${T.end && T.end > dkey() ? ` · ${Math.ceil(daysBetween(dkey(), T.end) / 7)} ${L2('weeks left', 'týdnů zbývá')}` : ''}</span></div>` : ''}
  </div>
  ${T.adapt?.pending ? trPendingCard(T.adapt.pending) : ''}
  ${trTiles({ kcal: t?.kcal || 0, protein: t?.protein || 0, days: T.days, minutes: T.minutes, equip: T.equip, steps: stepsGoal(), sleep: sleepGoal(), kcalAct: 'kcal-goal' })}
  <div class="card tr-adapt">
    <div class="row" style="flex-wrap:nowrap;gap:8px">${icon('trend')}<b>${L2('Weekly calorie check', 'Týdenní kontrola kalorií')}</b></div>
    ${m.ready ? `<p class="small muted" style="margin:6px 0 0">${L2(`Your body burns about ${fmtKcal(m.tdee)} kcal a day. Weight trend: ${m.perWeek < 0 ? '−' : '+'}${trDec(Math.abs(m.perWeek), 2)} kg a week (plan ${T.rate > 0 ? '+' : T.rate < 0 ? '−' : ''}${trDec(Math.abs(T.rate), 2)}).`, `Tvoje tělo pálí asi ${fmtKcal(m.tdee)} kcal denně. Vývoj váhy: ${m.perWeek < 0 ? '−' : '+'}${trDec(Math.abs(m.perWeek), 2)} kg týdně (plán ${T.rate > 0 ? '+' : T.rate < 0 ? '−' : ''}${trDec(Math.abs(T.rate), 2)}).`)}</p>`
      : `<p class="small muted" style="margin:6px 0 8px">${L2('Every Monday the app compares your weight trend with what you ate. For that it needs, over the last 3 weeks:', 'Každé pondělí aplikace porovná vývoj váhy s tím, co jsi snědl. Potřebuje k tomu za poslední 3 týdny:')}</p>
        <div class="tr-need"><span>${L2('Weigh-ins', 'Vážení')}</span><b class="num">${Math.min(m.ws, 5)}/5</b>${p2Bar(Math.min(1, m.ws / 5), '#3dd9ff')}</div>
        <div class="tr-need"><span>${L2('Days with food logged', 'Dny se zapsaným jídlem')}</span><b class="num">${Math.min(m.food, 10)}/10</b>${p2Bar(Math.min(1, m.food / 10), '#ff8a3d')}</div>`}
    ${hist.length ? `<div class="tr-hist">${hist.map(h => `<div class="row small"><span class="muted">${fmtDate(h.wk, { day: 'numeric', month: 'numeric' })}</span><span class="spacer"></span>${h.ok ? `<span style="color:var(--accent)">${L2('On track, no change', 'V plánu, beze změny')}</span>` : h.accepted ? `<span class="num">${fmtKcal(h.from)} → ${fmtKcal(h.to)} kcal</span>` : `<span class="muted num">${L2('Kept', 'Ponecháno')} ${fmtKcal(h.from)} kcal</span>`}</div>`).join('')}</div>` : ''}
  </div>
  ${fold(L2('How your plan works', 'Jak plán funguje'), `<div class="small tr-how">
    <p>${L2('<b>Calories</b> start from a formula, then follow your body: if you lose slower or faster than planned for a few weeks, the target moves by up to 200 kcal.', '<b>Kalorie</b> začínají ze vzorce a pak se řídí tvým tělem: když pár týdnů hubneš pomaleji nebo rychleji, než je v plánu, cíl se posune až o 200 kcal.')}</p>
    <p>${L2('<b>Training days</b> get more food and rest days less, while the week stays on target (from your Sunday plan).', '<b>Tréninkové dny</b> dostanou víc jídla a dny volna míň, týden ale zůstane v cíli (podle nedělního plánu).')}</p>
    <p>${L2('<b>Weigh yourself</b> 3 or more times a week in the morning. Single days jump around; the trend counts.', '<b>Važ se</b> 3× týdně nebo víc, ráno. Jednotlivé dny skáčou, počítá se trend.')}</p>
    <p>${L2('<b>Safety:</b> calories never go below a healthy minimum and weight loss stays at most 1 % of your weight a week.', '<b>Bezpečnost:</b> kalorie nikdy nejdou pod zdravé minimum a hubnutí je nejvýš 1 % váhy týdně.')}</p></div>`)}
  </div>`;
};

/* ---------- Today: your trainer's orders ---------- */
const TR_TIPS = [
  ['Protein at every meal keeps you full and protects muscle.', 'Bílkoviny ke každému jídlu zasytí a chrání svaly.'],
  ['Weigh yourself in the morning, after the toilet, before eating.', 'Važ se ráno po záchodě a před jídlem.'],
  ['A 10 minute walk after a meal helps your blood sugar and your steps.', '10 minut chůze po jídle pomůže cukru v krvi i krokům.'],
  ['Sleep under 7 hours makes you hungrier the next day. Protect your bedtime.', 'Spánek pod 7 hodin zvyšuje hlad další den. Hlídej si večerku.'],
  ['On training days have carbs 1–3 hours before the workout.', 'V tréninkové dny si dej sacharidy 1–3 hodiny před tréninkem.'],
  ['Drink a glass of water before each meal.', 'Před každým jídlem vypij sklenici vody.'],
  ['Progress is not linear. Water can hide fat loss for a week or two.', 'Pokrok není lineární. Voda může týden dva schovat úbytek tuku.'],
  ['Plan tomorrow’s food tonight; deciding hungry is harder.', 'Naplánuj zítřejší jídlo dnes večer; rozhodovat se hladový je těžší.'],
  ['Vegetables add volume for very few calories. Fill half the plate.', 'Zelenina přidá objem za málo kalorií. Naplň jí půlku talíře.'],
  ['Missed a day? Just do the next planned thing. One day changes nothing.', 'Vynechal jsi den? Prostě udělej další věc z plánu. Jeden den nic nezmění.'],
  ['Lift with good form first, then add weight.', 'Nejdřív správná technika, pak přidávej váhu.'],
  ['Liquid calories (juice, soda, alcohol) do not fill you up. Count them.', 'Kalorie v pití (džus, limo, alkohol) nezasytí. Počítej je.'],
  ['Caffeine after 14:00 can hurt your sleep even if you fall asleep fine.', 'Kofein po 14:00 může zhoršit spánek, i když usneš v pohodě.'],
  ['Stress and poor sleep raise cravings. A walk helps both.', 'Stres a špatný spánek zvyšují chutě. Procházka pomůže obojímu.'],
];
function trTodayCard(k) {
  const T = state.trainer, isToday = k === dkey();
  if (!T) return state.meta?.trInviteOff || !isToday ? '' : `<div class="card tr-invite no-tr"><span class="tr-ge">✦</span><span class="tr-it"><b>${L2('Get your personal plan', 'Získej svůj plán')}</b><span class="small muted">${L2('Goal, calories, training rhythm · 2 minutes', 'Cíl, kalorie, rytmus tréninku · 2 minuty')}</span></span>
    <button class="btn sm primary" data-action="consult-start">${L2('Start', 'Začít')}</button><button class="icon-btn tr-x" data-action="tr-invite-off" aria-label="${L2('Hide', 'Skrýt')}">✕</button></div>`;
  trCheck();
  const t = dayTargets(k), tot = dayTotals(k), g = TR_GOALS[T.goal];
  const rows = [];
  const ss = planSessions(k).map((s, j) => ({ s, j })).filter(({ j }) => !isSkipped(k, j));
  ss.forEach(({ s, j }) => rows.push((typeof woRow === 'function' && woRow(k, s, j)) || { ic: WK_ACTS[s.a]?.[0] || '🏋️', txt: `${planName(s)} · ${s.min} min`, done: planDone(k, j), act: `data-action="plan-done" data-date="${k}" data-i="${j}"` }));
  const weekN = weekDays(weekKeyOf(k)).reduce((s, d) => s + planSessions(d).length, 0);
  if (!weekN) rows.push({ ic: '🏋️', txt: L2(`Set up your training: ${T.days} workouts a week`, `Nastav si trénink: ${T.days} ${plCs(T.days, "trénink", "tréninky", "tréninků")} týdně`), done: null, act: 'data-href="#program"' });
  else if (!ss.length) rows.push({ ic: '🌿', txt: L2('Rest day · an easy walk counts', 'Den volna · stačí lehká procházka'), done: null });
  if (t) {
    const left = t.kcal - tot.kcal, pl = Math.round(t.protein - tot.protein);
    const done = tot.kcal >= t.kcal * 0.9 && tot.kcal <= t.kcal * 1.08 && tot.protein >= t.protein * 0.9;
    rows.push({ ic: '🍽', txt: done ? L2('Food on target', 'Jídlo v cíli') : left > 0 ? L2(`${fmtKcal(left)} kcal left${pl > 0 ? ` · ${pl} g protein` : ''}`, `Zbývá ${fmtKcal(left)} kcal${pl > 0 ? ` · ${pl} g bílkovin` : ''}`) : L2(`${fmtKcal(-left)} kcal over`, `${fmtKcal(-left)} kcal navíc`), done, act: 'data-href="#meals"' });
  }
  const st = stepsOn(k) || 0;
  rows.push({ ic: '👟', txt: `${fmtKcal(st)} / ${fmtKcal(stepsGoal())} ${L2('steps', 'kroků')}`, done: st >= stepsGoal(), act: 'data-action="act-steps"' });
  const wt = waterTotal(k);
  rows.push({ ic: '💧', txt: `${String(Math.round(wt / 100) / 10).replace('.', LANG === 'cs' ? ',' : '.')} / ${String(Math.round(waterGoal() / 100) / 10).replace('.', LANG === 'cs' ? ',' : '.')} l ${L2('water', 'vody')}`, done: wt >= waterGoal(), act: 'data-action="today-water"' });
  const sh = sleepHours(k);
  rows.push({ ic: '😴', txt: sh != null ? L2(`Slept ${fmtHM(sh)} · goal ${trDec(sleepGoal())} h`, `Spánek ${fmtHM(sh)} · cíl ${trDec(sleepGoal())} h`) : L2(`Sleep ${trDec(sleepGoal())} h tonight`, `Dnes v noci ${trDec(sleepGoal())} h spánku`), done: sh != null ? sh >= sleepGoal() - 0.25 : null, act: 'data-action="today-sleep"' });
  const sp = typeof mpTodayRow === 'function' && mpTodayRow(k); if (sp) rows.push(sp);
  const doneN = rows.filter(r => r.done).length, countN = rows.filter(r => r.done != null).length;
  const tip = TR_TIPS[(daysBetween('2026-01-01', k) % TR_TIPS.length + TR_TIPS.length) % TR_TIPS.length];
  return `<div class="card tr-today no-tr" style="--c:${g[1]}">
    <div class="row tr-th"><a href="#trainer" class="tr-tl"><b>${L2('Your plan', 'Tvůj plán')}</b><span class="small muted">${g[0]} ${trGoalName(T.goal)} · ${L2('week', 'týden')} ${trWeek()}</span></a><span class="spacer"></span><span class="small muted num">${doneN}/${countN}</span></div>
    ${T.adapt?.pending ? `<a href="#trainer" class="tr-flag">${icon('sparkles')} ${L2('New calorie target suggested', 'Navržen nový cíl kalorií')} ›</a>` : ''}
    ${rows.map(r => `<button type="button" class="tr-o ${r.done ? 'done' : ''}" ${r.act || ''}><span class="tr-oi">${r.ic}</span><span class="tr-ot">${r.txt}</span>${r.done == null ? '' : `<span class="tr-ck">${r.done ? icon('check') : ''}</span>`}</button>`).join('')}
    <div class="tr-tip">${icon('sparkles')}<span>${L2(tip[0], tip[1])}</span></div>
  </div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('.tr-o[data-href]'); if (b) location.hash = b.dataset.href; });
actions['tr-invite-off'] = () => { state.meta.trInviteOff = true; commit(); };
{
  const base = views.today;
  views.today = () => {
    const html = base(), k = todayDate, i = html.indexOf('<div class="quick-row q4');
    const j = i < 0 ? -1 : html.indexOf('</div>', i);
    return j < 0 ? html : html.slice(0, j + 6) + trTodayCard(k) + html.slice(j + 6);
  };
  Object.assign(views.today, base);
}

/* ---------- The coach knows the plan ---------- */
{
  const base = buildSnapshot;
  buildSnapshot = function () {
    const s = base(), T = state.trainer;
    if (!T) return s;
    return s + `\n\n## Trainer plan\nGoal: ${TR_GOALS[T.goal][2]}${T.goalWeight ? `, from ${T.startWeight} kg to ${T.goalWeight} kg by ${T.end}` : ''}; pace ${T.rate} kg/week; started ${T.start} (week ${trWeek()}). Training ${T.days}× a week, ${T.minutes} min, ${TR_EQUIP[T.equip][1]}, experience: ${TR_EXP[T.exp][0]}. Steps goal ${stepsGoal()}, sleep goal ${sleepGoal()} h.${T.adapt?.hist?.[0] ? ` Last weekly calorie check: ${T.adapt.hist[0].ok ? 'on track' : `${T.adapt.hist[0].from} → ${T.adapt.hist[0].to} kcal`}.` : ''}`;
  };
}

/* ---------- Automatic daily backup (Android app): Documents/Formator/auto, the last 7 days ---------- */
async function autoBackup() {
  if (!NATIVE || state.meta?.autoBackup === dkey()) return;
  const hasData = state.habits.length || Object.keys(state.nutrition?.log || {}).length || Object.keys(state.journal).length;
  if (!hasData) return;
  try {
    const { blob } = backupFile();
    await nativeWrite(blob, `Formator/auto/formator-auto-${dkey()}.json`, 'DOCUMENTS');
    const r = await nativeCall('Filesystem', 'readdir', { path: 'Formator/auto', directory: 'DOCUMENTS' });
    const names = (r.files || []).map(f => typeof f === 'string' ? f : f.name).filter(x => /^formator-auto-\d{4}-\d\d-\d\d\.json$/.test(x)).sort();
    for (const old of names.slice(0, Math.max(0, names.length - 7))) await nativeCall('Filesystem', 'deleteFile', { path: 'Formator/auto/' + old, directory: 'DOCUMENTS' }).catch(() => {});
    state.meta.autoBackup = dkey(); save();
  } catch (e) { console.warn('Automatic backup failed: ' + e.message); }
}
if (NATIVE) document.addEventListener('DOMContentLoaded', () => setTimeout(autoBackup, 4000));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(autoBackup, 2000); });
{
  const base = views.settings;
  views.settings = () => {
    const html = base(), T = state.trainer;
    const row = setRow({ c: '#a3ff5e', ic: 'target', title: L2('Your plan', 'Tvůj plán'), sub: T ? `${trGoalName(T.goal)} · ${L2('week', 'týden')} ${trWeek()}` : L2('Not set yet', 'Zatím nenastaveno'), action: T ? 'tr-open' : 'consult-start' })
      + (NATIVE ? setRow({ c: '#3dd9ff', ic: 'database', title: L2('Automatic backup', 'Automatická záloha'), sub: state.meta?.autoBackup ? L2(`Daily · last ${fmtDate(state.meta.autoBackup)} · Documents/Formator/auto`, `Denně · naposledy ${fmtDate(state.meta.autoBackup)} · Documents/Formator/auto`) : L2('Daily, to Documents/Formator/auto', 'Denně do Documents/Formator/auto'), action: 'auto-backup-now' }) : '');
    const i = html.indexOf('<button type="button" class="set-row');
    return i < 0 ? html + row : html.slice(0, i) + row + html.slice(i);
  };
  Object.assign(views.settings, base);
}
actions['tr-open'] = () => { location.hash = '#trainer'; };
actions['auto-backup-now'] = async () => { state.meta.autoBackup = null; await autoBackup(); render(); toast(state.meta.autoBackup ? L2('Backup saved ✓', 'Záloha uložena ✓') : L2('Backup failed', 'Záloha se nepovedla')); };
