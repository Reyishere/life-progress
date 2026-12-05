'use strict';
/* "Plan calories from my week": you describe your usual week (MMA Monday, football Wednesday…),
   the AI asks a few questions and estimates what each training burns; this app then calculates the
   daily target with the same formula, goal speeds and safe minimum as the normal calculator.
   Texts in both languages (L2). */

// Daily life without the training: multiplier of the resting burn (BMR)
const WEEK_LIFE = {
  desk: [1.2, 'Mostly sitting', 'Většinou sedím'],
  light: [1.3, 'Some walking', 'Trochu chůze'],
  feet: [1.4, 'On my feet a lot', 'Hodně na nohou'],
  physical: [1.55, 'Physical work', 'Fyzická práce'],
};
const WEEK_SCHEMA = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    done: { type: 'boolean' },
    plan: {
      type: 'object',
      properties: {
        sex: { type: 'string', enum: ['m', 'f'] },
        age: { type: 'integer' },
        height_cm: { type: 'number' },
        weight_kg: { type: 'number' },
        rate_kg_week: { type: 'number' },
        daily_life: { type: 'string', enum: Object.keys(WEEK_LIFE) },
        sessions: {
          type: 'array',
          items: {
            type: 'object',
            properties: { day: { type: 'string' }, activity: { type: 'string' }, minutes: { type: 'number' }, kcal: { type: 'number' } },
            required: ['day', 'activity', 'minutes', 'kcal'],
            additionalProperties: false,
          },
        },
      },
      required: ['sex', 'age', 'height_cm', 'weight_kg', 'rate_kg_week', 'daily_life', 'sessions'],
      additionalProperties: false,
    },
  },
  required: ['message', 'done'],
  additionalProperties: false,
};
function weekSystem() {
  const p = nut().profile || {}, w = latestWeight() ?? p.weight;
  const known = [p.sex && `sex: ${p.sex === 'f' ? 'female' : 'male'}`, p.age && `age: ${p.age}`, p.height && `height: ${p.height} cm`, w && `weight: ${w} kg`,
    p.goal && `goal: ${goalRate(p)} kg per week`].filter(Boolean).join(', ');
  return `You help the user of a food diary app set a daily calorie target from their typical week of activity.
Known about the user: ${known || 'nothing yet'}.${p.week?.sessions?.length ? `\nTheir previous week plan: ${p.week.sessions.map(s => `${s.day} ${s.activity} ${s.minutes} min`).join('; ')}; daily life: ${p.week.life}.` : ''}

How to talk:
- Ask short follow-up questions only about things that change the estimate and that you don't know yet: for each training or sport how long it usually lasts and how hard it is (e.g. MMA sparring vs technique drills, a full football match vs a casual kickabout), the user's daily life outside training (sitting job or on their feet, roughly how many steps), and whatever of sex, age, height, weight and goal is unknown. For the goal, offer: lose about 0.25 / 0.5 / 0.75 / 1 / 1.5 kg per week, keep, or gain 0.25 / 0.5 kg per week.
- At most 3 questions at once, numbered, one line each. Usually one round of questions is enough, two at most. If the user says to just estimate, use sensible typical values.
- Plain friendly text, no headings, no tables. Never ask for anything you already know.

When you have enough, set done = true and fill plan:
- sessions: one item per training session in a typical week (a sport done twice a week is two items), day as the user said it, activity short (e.g. "MMA sparring"), minutes, and kcal = calories burned ABOVE resting during that session for this person: (MET − 1) × weight in kg × hours. Typical METs: MMA/boxing sparring 10–12, martial arts technique 6–8, football match 8–10, casual football 6–7, running 8–11, cycling 6–9, weight training 4–6, swimming 6–9, brisk walk 4. Adjust for how hard they said it is.
- daily_life (without the training): desk = mostly sitting, under ~5 000 steps; light = some walking, ~5–8 000 steps; feet = on their feet a lot or ~8–12 000 steps; physical = manual work or more.
- rate_kg_week: their goal, negative to lose (one of −1.5, −1, −0.75, −0.5, −0.25, 0, 0.25, 0.5).
- message: 2–4 short sentences summing up what you assumed (e.g. "MMA twice a week, 90 min of hard sparring…"). Do NOT give the calorie target: the app calculates it from your plan and shows it.
While asking questions, done = false and leave plan out.`;
}

let wp = null; // { api: [...messages], msgs: [{ me, text }], busy, err, plan, ctl }
const wpFresh = () => ({ api: [], msgs: [], busy: false, err: '', plan: null, ctl: null });

// The result: the same calculation as "Calculate daily targets", with the week's training added.
function weekResult(plan) {
  const sex = plan.sex === 'f' ? 'f' : 'm', age = Math.round(plan.age), height = plan.height_cm, weight = plan.weight_kg;
  const rate = GOAL_RATES.map(g => g[0]).reduce((b, r) => Math.abs(r - plan.rate_kg_week) < Math.abs(b - plan.rate_kg_week) ? r : b, 0);
  const life = WEEK_LIFE[plan.daily_life] ? plan.daily_life : 'light';
  // A session can't burn more than ~20 kcal a minute; empty or silly items are dropped.
  const sessions = (plan.sessions || []).filter(s => s.minutes > 0 && s.kcal > 0)
    .map(s => ({ day: String(s.day).slice(0, 20), activity: String(s.activity).slice(0, 40), minutes: Math.round(Math.min(s.minutes, 480)), kcal: Math.round(Math.min(s.kcal, s.minutes * 20)) }));
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161);
  const base = bmr * WEEK_LIFE[life][0], weekKcal = sessions.reduce((t, s) => t + s.kcal, 0), tdee = base + weekKcal / 7;
  const prof = { sex, age, height, weight, activity: Math.round(tdee / bmr * 1000) / 1000, rate, goal: rate < 0 ? 'lose' : rate > 0 ? 'gain' : 'keep', week: { sessions, life } };
  return { prof, targets: calcTargets(prof), bmr: Math.round(bmr), base: Math.round(base), weekKcal, perDay: Math.round(weekKcal / 7), tdee: Math.round(tdee) };
}
const wpValid = p => p && p.age >= 14 && p.age <= 100 && p.height_cm >= 120 && p.height_cm <= 230 && p.weight_kg >= 30 && p.weight_kg <= 300;

async function wpSend(text) {
  if (!wp || wp.busy || !text.trim()) return;
  wp.msgs.push({ me: true, text: text.trim() });
  wp.api.push({ role: 'user', content: text.trim() });
  wp.busy = true; wp.err = ''; wp.ctl = new AbortController();
  wpRender();
  try {
    const msg = await callClaude({ system: weekSystem(), messages: wp.api, onText: () => {}, effort: 'low', format: { type: 'json_schema', schema: WEEK_SCHEMA }, signal: wp.ctl.signal });
    if (msg.stop_reason === 'refusal') throw new Error(L2('The coach declined to answer. Try rephrasing.', 'Kouč odmítl odpovědět. Zkus to napsat jinak.'));
    const raw = textOf(msg.content), out = JSON.parse(raw);
    wp.api.push({ role: 'assistant', content: raw });
    wp.msgs.push({ me: false, text: out.message || '' });
    if (out.done && wpValid(out.plan)) wp.plan = out.plan;
    else if (out.done) wp.msgs.push({ me: false, text: L2('I still need your age, height and weight to calculate this.', 'Ještě potřebuju tvůj věk, výšku a váhu, abych to spočítal.') });
  } catch (e) {
    if (!e.aborted) wp.err = e.message;
    wp.api.pop(); wp.draft = wp.msgs.pop().text; // unanswered: back in the box, to send again
  }
  wp.busy = false; wp.ctl = null;
  if ($('#modal').open && $('#modal').dataset.wp) wpRender();
}

function wpResultHtml() {
  const r = weekResult(wp.plan), t = r.targets, rate = r.prof.rate;
  const kg = v => `${v < 0 ? '−' : '+'}${kgNum(v)} kg`;
  const row = (l, v, cls = '') => `<div class="wp-r ${cls}"><span>${l}</span><b class="num">${v}</b></div>`;
  return `<div class="wp-result">
    <div class="wp-big"><b class="num">${fmtKcal(t.kcal)}</b><span>${L2('kcal per day', 'kcal denně')}</span></div>
    <div class="wp-macros small">${L2('Protein', 'Bílkoviny')} <b class="num">${t.protein} g</b> · ${L2('Carbs', 'Sacharidy')} <b class="num">${t.carbs} g</b> · ${L2('Fat', 'Tuky')} <b class="num">${t.fat} g</b></div>
    <div class="wp-rows small">
      ${row(L2('Resting burn', 'Klidový výdej'), `${fmtKcal(r.bmr)} kcal`)}
      ${row(L2(`Daily life: ${WEEK_LIFE[r.prof.week.life][1].toLowerCase()}`, `Běžný den: ${WEEK_LIFE[r.prof.week.life][2].toLowerCase()}`), `+${fmtKcal(r.base - r.bmr)} kcal`)}
      ${r.prof.week.sessions.map(s => row(`${esc(s.day)} · ${esc(s.activity)} · ${s.minutes} min`, `${fmtKcal(s.kcal)} kcal`, 'wp-sess')).join('')}
      ${r.weekKcal ? row(L2('Training, spread over the week', 'Trénink rozložený do týdne'), `+${fmtKcal(r.perDay)} kcal`) : ''}
      ${row(L2('You burn about', 'Spálíš asi'), `${fmtKcal(r.tdee)} kcal`, 'wp-sum')}
      ${rate ? row(L2(`Goal ${kg(rate)} per week`, `Cíl ${kg(rate)} týdně`), `${t.kcal - r.tdee > 0 ? '+' : '−'}${fmtKcal(Math.abs(t.kcal - r.tdee))} kcal`) : ''}
    </div>
    ${t.realRate > rate + 0.05 ? `<p class="small hc-msg">${L2(`That is the safe minimum, so expect about −${kgNum(Math.round(t.realRate * 10) / 10)} kg per week.`, `To je bezpečné minimum, počítej asi s −${kgNum(Math.round(t.realRate * 10) / 10)} kg týdně.`)}</p>` : ''}
    <p class="small muted" style="margin:0">${L2('An estimate: weigh yourself for 2–3 weeks and adjust if the scale moves faster or slower.', 'Je to odhad: 2–3 týdny se važ a uprav, když váha jde rychleji nebo pomaleji.')}</p>
  </div>`;
}
function wpRender() {
  const d = $('#modal');
  const bubbles = wp.msgs.map(m => m.me
    ? `<div class="msg-row me"><div class="msg user">${esc(m.text).replace(/\n/g, '<br>')}</div></div>`
    : `<div class="msg-row ai"><div class="msg assistant md">${renderMd(m.text)}</div></div>`).join('');
  const start = !wp.msgs.length;
  d.dataset.wp = '1';
  d.innerHTML = `<div class="form no-tr wp-sheet">
    <h2>✦ ${L2('Calories from my week', 'Kalorie podle mého týdne')}</h2>
    ${start ? `<p class="small muted" style="margin:0">${L2('Tell the coach what a usual week looks like: training, sports, your job, how much you walk. It asks a few questions and works out how much to eat for your goal.', 'Napiš koučovi, jak vypadá tvůj běžný týden: tréninky, sporty, práce, kolik chodíš. Zeptá se na pár věcí a spočítá, kolik jíst pro tvůj cíl.')}</p>` : ''}
    <div class="wp-chat">${bubbles}${wp.busy ? '<div class="msg-row ai"><div class="msg assistant"><span class="typing-dots"><i></i><i></i><i></i></span></div></div>' : ''}</div>
    ${wp.err ? `<p class="small" style="color:var(--bad);margin:0">⚠ ${esc(wp.err)}</p>` : ''}
    ${wp.plan && !wp.busy ? wpResultHtml() : ''}
    ${!wp.busy ? `<div class="wp-in"><textarea id="wp-text" rows="${start ? 3 : 2}" placeholder="${start ? L2('e.g. MMA Monday and Friday, football Wednesday, office job, ~6 000 steps a day', 'např. MMA v pondělí a pátek, fotbal ve středu, kancelář, asi 6 000 kroků denně') : wp.plan ? L2('Something off? Tell the coach what to change', 'Něco nesedí? Napiš koučovi, co změnit') : L2('Your answer…', 'Tvoje odpověď…')}">${esc(wp.draft || '')}</textarea>
      <button type="button" class="btn ${wp.plan ? '' : 'primary'}" data-wp="send">${start ? L2('Start', 'Začít') : L2('Send', 'Poslat')}</button></div>` : ''}
    <div class="form-actions">
      ${wp.msgs.length && !wp.busy ? `<button type="button" class="btn ghost" data-wp="reset" style="margin-right:auto">${L2('Start over', 'Znovu')}</button>` : ''}
      <button type="button" class="btn ghost" data-wp="close">${wp.busy ? L2('Stop', 'Zastavit') : L2('Close', 'Zavřít')}</button>
      ${wp.plan && !wp.busy ? `<button type="button" class="btn primary" data-wp="use">${L2('Use these targets', 'Použít tyto cíle')}</button>` : ''}
    </div></div>`;
  if (!d.open) d.showModal();
  const chat = $('.wp-chat', d); if (chat) chat.scrollTop = chat.scrollHeight;
  const ta = $('#wp-text', d);
  if (ta) {
    ta.addEventListener('input', () => { wp.draft = ta.value; });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); $('[data-wp="send"]', d).click(); } });
    if (!wp.plan) autoFocus?.(ta);
  }
  $('.wp-result', d)?.scrollIntoView({ block: 'nearest' });
}
function weekPlanOpen() {
  if (!getKey()) { toast(L2('Set up the AI coach first: it needs your key.', 'Nejdřív nastav AI kouče: potřebuje tvůj klíč.')); coachSettings(); return; }
  wp ||= wpFresh();
  wpRender();
}
$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-wp]'), d = $('#modal');
  if (!el) return;
  const a = el.dataset.wp;
  if (a === 'open') { weekPlanOpen(); return; } // from the targets form
  if (!d.dataset.wp) return;
  if (a === 'send') { const v = $('#wp-text', d)?.value || ''; if (v.trim()) { wp.draft = ''; wpSend(v); } }
  else if (a === 'reset') { wp = wpFresh(); wpRender(); }
  else if (a === 'close') { if (wp.busy) wp.ctl?.abort(); else d.close(); }
  else if (a === 'use') {
    const r = weekResult(wp.plan), n = nut();
    n.profile = r.prof; n.targets = r.targets;
    if (!n.weight[dkey()]) n.weight[dkey()] = r.prof.weight;
    d.close(); commit();
    toast(L2(`Targets set: ${fmtKcal(r.targets.kcal)} kcal per day`, `Cíle nastaveny: ${fmtKcal(r.targets.kcal)} kcal denně`));
    wp = null;
  }
});
$('#modal').addEventListener('close', () => { delete $('#modal').dataset.wp; });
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
  d.dataset.ks = '1';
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
      <button type="button" class="wp-entry" data-ks="week"><b>✦ ${L2('Calories from my week (coach)', 'Kalorie podle mého týdne (kouč)')}</b><span class="small muted">${L2('Tell the coach your training, it works it out', 'Řekni koučovi své tréninky, spočítá to')}</span></button>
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
$('#modal').addEventListener('close', () => { delete $('#modal').dataset.ks; });
actions['kcal-goal'] = () => kcalSheet();
