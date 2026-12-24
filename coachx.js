'use strict';
/* The trainer, stage 7: the coach. A morning briefing (today's training, food and one focus), an evening recap (how
   the day went and one tip for tomorrow), proactive messages when a trend goes wrong (low protein, short sleep,
   missed workouts, no weigh-ins…), and long-term memory you can see and edit: facts you pin (injuries, likes, why
   you train) are always remembered, notes from chats are kept, and patterns from your data are added. The local
   versions are free; "Ask the coach" writes a personal one with your key (cheapest model). Texts in both languages. */

const cx = () => { state.coachx ||= { facts: [], daily: {}, hide: {} }; return state.coachx; };
const cxNum = v => fmtKcal(Math.round(v));

/* ---------- Proactive messages ---------- */
function lastDays(n) { return Array.from({ length: n }, (_, i) => dkey(addDays(new Date(), -(i + 1)))); }
function coachIssues() {
  const out = [], t0 = dayTargets(dkey()), days4 = lastDays(4), logged = days4.filter(d => dayTotals(d).kcal >= 1000);
  if (t0 && logged.length >= 3) {
    const lowP = logged.filter(d => dayTotals(d).protein < (dayTargets(d)?.protein || t0.protein) * 0.85);
    if (lowP.length >= 3) out.push({ id: 'protein', e: '🥩', text: L2(`Protein has been low on ${lowP.length} of the last 4 days (about ${Math.round(avg(lowP.map(d => dayTotals(d).protein)))} g of ${t0.protein} g).`, `Bílkoviny byly nízko ${lowP.length} ze 4 posledních dní (asi ${Math.round(avg(lowP.map(d => dayTotals(d).protein)))} g z ${t0.protein} g).`), ask: L2('My protein has been low for a few days. Give me simple ways to hit my protein target with foods I already eat.', 'Pár dní mám málo bílkovin. Poraď mi jednoduché způsoby, jak trefit cíl bílkovin s jídly, která už jím.') });
    const over = logged.filter(d => dayTotals(d).kcal > (dayTargets(d)?.kcal || t0.kcal) * 1.1);
    if (over.length >= 3) out.push({ id: 'over', e: '🍽', text: L2(`You went over your calories on ${over.length} of the last 4 days.`, `${over.length} ze 4 posledních dní jsi přešvihl kalorie.`), ask: L2('I keep going over my calories. Look at what I eat and tell me the 2 easiest changes.', 'Pořád přešvihuju kalorie. Podívej se, co jím, a řekni mi 2 nejjednodušší změny.') });
    const under = logged.filter(d => dayTotals(d).kcal < (dayTargets(d)?.kcal || t0.kcal) * 0.7);
    if (under.length >= 3) out.push({ id: 'under', e: '⚠️', text: L2('You ate far below your target on 3 of the last 4 days. Too little food costs muscle and energy.', '3 ze 4 posledních dní jsi jedl hodně pod cílem. Málo jídla stojí svaly a energii.'), ask: L2('I have been eating much less than my target. Is that a problem and how do I fix it?', 'Jím mnohem méně, než je můj cíl. Je to problém a jak to spravit?') });
  }
  const sl = days4.map(d => sleepHours(dkey(addDays(parseKey(d), 1)))).filter(v => v != null);
  if (sl.length >= 3 && sl.filter(h => h < 6.5).length >= 3) out.push({ id: 'sleep', e: '😴', text: L2(`Short sleep: under 6½ hours on ${sl.filter(h => h < 6.5).length} of the last 4 nights. It makes training harder and hunger stronger.`, `Málo spánku: pod 6½ hodiny ${sl.filter(h => h < 6.5).length} ze 4 posledních nocí. Zhoršuje to trénink a zvyšuje hlad.`), ask: L2('I have been sleeping badly. What should I change this week?', 'Poslední dny špatně spím. Co mám tento týden změnit?') });
  const ws = Object.keys(nut().weight).sort();
  if (state.trainer && (!ws.length || daysBetween(ws.at(-1), dkey()) >= 7)) out.push({ id: 'weigh', e: '⚖️', text: L2('No weigh-in for a week. 2–3 morning weigh-ins a week keep your calories accurate.', 'Týden bez vážení. 2–3 ranní vážení týdně udrží kalorie přesné.'), act: 'today-weight' });
  const md = typeof missedDay === 'function' ? missedDay() : null;
  if (md) out.push({ id: 'skip', e: '🏋️', text: L2(`You missed ${WKD[md.wd][2]}’s workout ${md.n} of the last 3 times. Moving it might help.`, `Trénink v ${WKD[md.wd][3].toLowerCase()} jsi vynechal ${md.n} z posledních 3. Možná pomůže ho přesunout.`), href: '#program' });
  const wd = days4.filter(d => waterTotal(d) > 0);
  if (wd.length >= 3 && wd.filter(d => waterTotal(d) < waterGoal() * 0.6).length >= 3) out.push({ id: 'water', e: '💧', text: L2('Water has been low for a few days. Keep a bottle where you can see it.', 'Pár dní piješ málo. Měj láhev na očích.'), act: 'water-remind' });
  const rd = typeof readiness === 'function' ? lastDays(3).map(d => readiness(d)).filter(v => v != null) : [];
  if (rd.length === 3 && rd.every(v => v < 55)) out.push({ id: 'ready', e: '🔋', text: L2('Readiness has been low for 3 days. Consider a lighter week or more sleep.', '3 dny nízká připravenost. Zvaž lehčí týden nebo víc spánku.'), href: '#recovery' });
  if (state.trainer && typeof trMeasure === 'function') {
    const m = trMeasure(), r = state.trainer.rate;
    if (m.ready && r < 0 && m.perWeek < r - 0.35) out.push({ id: 'fast', e: '📉', text: L2(`You are losing ${String(round(-m.perWeek, 1)).replace('.', ',')} kg a week, faster than planned. Eat a bit more to keep your muscle.`, `Hubneš ${String(round(-m.perWeek, 1)).replace('.', ',')} kg týdně, rychleji než plán. Jez trochu víc, ať udržíš svaly.`), href: '#trainer' });
  }
  if (new Date().getHours() >= 19) {
    const h = state.habits.find(x => hDue(x, dkey()) && !hDone(x, dkey()) && streak(x) >= 5);
    if (h) out.push({ id: 'streak', e: '🔥', text: L2(`Your ${streak(h)}-day streak of “${h.name}” is waiting for today.`, `Tvá ${streak(h)}denní série „${h.name}“ dnes čeká.`), href: '#habits' });
  }
  return out.filter(x => !cx().hide[`${dkey()}:${x.id}`]);
}

/* ---------- Briefing and recap (free local versions) ---------- */
function localBriefing(k = dkey()) {
  const L = [], t = dayTargets(k), ss = planSessions(k).filter((_, j) => !isSkipped(k, j)), s = typeof readiness === 'function' ? readiness(k) : null;
  const gym = ss.find(x => x.a === 'gym'), run = ss.find(x => x.a === 'run');
  if (typeof modeNow === 'function' && modeNow(k) === 'sick') L.push(L2('🛌 Sick mode: rest, drink, sleep. No training today.', '🛌 Režim nemoci: odpočívej, pij, spi. Dnes žádný trénink.'));
  else if (gym) L.push(`🏋️ ${state.training?.prog ? L2(...nextSession().name) : L2('Gym', 'Posilovna')}${s != null && s < 55 ? L2(' — keep it light, readiness is low.', ' — dnes lehce, připravenost je nízká.') : s != null && s >= 75 ? L2(' — you are fresh, go for progress.', ' — jsi odpočatý, jdi po pokroku.') : '.'}`);
  else if (run) L.push(`🏃 ${L2('Run day', 'Den běhu')}${state.training?.run?.on ? ` · ${L2('week', 'týden')} ${runWeek() + 1}` : ''}.`);
  else L.push(L2('🌿 Rest day: an easy walk and stretching help recovery.', '🌿 Den volna: lehká procházka a protažení pomůžou regeneraci.'));
  if (t) L.push(L2(`🍽 ${cxNum(t.kcal)} kcal and ${t.protein} g protein${t.burn ? ' — more carbs before training' : ''}.`, `🍽 ${cxNum(t.kcal)} kcal a ${t.protein} g bílkovin${t.burn ? ' — víc sacharidů před tréninkem' : ''}.`));
  const iss = coachIssues()[0];
  L.push(iss ? `${iss.e} ${iss.text}` : `✦ ${L2(...(TR_TIPS[(daysBetween('2026-01-01', k) % TR_TIPS.length + TR_TIPS.length) % TR_TIPS.length]))}`);
  return L;
}
function localRecap(k = dkey()) {
  const L = [], t = dayTargets(k), tot = dayTotals(k);
  if (t && tot.kcal) {
    const d = tot.kcal - t.kcal, pOk = tot.protein >= t.protein * 0.9;
    L.push(Math.abs(d) <= t.kcal * 0.08 ? L2(`🍽 Calories on target${pOk ? ' and protein hit' : `, protein ${Math.round(tot.protein)} of ${t.protein} g`}.`, `🍽 Kalorie v cíli${pOk ? ' a bílkoviny splněny' : `, bílkoviny ${Math.round(tot.protein)} z ${t.protein} g`}.`)
      : d > 0 ? L2(`🍽 ${cxNum(d)} kcal over today. One day changes nothing; just keep tomorrow normal.`, `🍽 Dnes ${cxNum(d)} kcal navíc. Jeden den nic nemění, zítra normálně.`)
        : L2(`🍽 ${cxNum(-d)} kcal under. ${pOk ? 'Protein is fine.' : 'A protein snack would round the day off.'}`, `🍽 ${cxNum(-d)} kcal pod cílem. ${pOk ? 'Bílkoviny jsou v pořádku.' : 'Svačina s bílkovinou by den dorovnala.'}`));
  } else L.push(L2('🍽 No food logged today. Even a rough log keeps the weekly check accurate.', '🍽 Dnes žádné jídlo zapsané. I hrubý zápis udrží týdenní kontrolu přesnou.'));
  const ss = planSessions(k).map((s, j) => ({ s, j })).filter(({ j }) => !isSkipped(k, j));
  if (ss.length) { const done = ss.filter(({ j }) => planDone(k, j)).length; L.push(done === ss.length ? L2('💪 Training done. Well done.', '💪 Trénink hotový. Dobrá práce.') : L2('🏋️ Training not done yet. A short session or a walk still counts.', '🏋️ Trénink ještě není hotový. I krátký trénink nebo procházka se počítá.')); }
  const st = stepsOn(k) || 0; if (st) L.push(`👟 ${fmtKcal(st)} ${L2('steps', 'kroků')}${st >= stepsGoal() ? ' ✓' : ''}.`);
  const tm = dkey(addDays(parseKey(k), 1)), ts = planSessions(tm)[0];
  L.push(`🌙 ${typeof bedtime === 'function' ? L2(`Bed by ${bedtime()}.`, `Do postele v ${bedtime()}.`) : ''} ${ts ? L2(`Tomorrow: ${planName(ts)}.`, `Zítra: ${planName(ts)}.`) : L2('Tomorrow is a rest day.', 'Zítra je den volna.')}`);
  return L;
}
async function aiDaily(kind) {
  if (!getKey()) { location.hash = '#coach'; return; }
  const k = dkey(), D = cx().daily[k] ||= {};
  D.busy = kind; render();
  try {
    const msg = await callClaude({
      system: [{ type: 'text', text: COACH_PERSONA }, { type: 'text', text: '# The user’s data\n\n' + buildSnapshot() }, ...(memoryText() ? [{ type: 'text', text: memoryText() }] : [])],
      messages: [{ role: 'user', content: kind === 'brief' ? 'Write my morning briefing for today: exactly 3 short lines, each starting with one emoji. Line 1 today’s training (or rest) and how hard to go given my readiness; line 2 food for today with numbers; line 3 the one thing to focus on today, personal to my recent data and what you remember. No headings, no intro.'
        : 'Write my evening recap of today: exactly 3 short lines, each starting with one emoji. Line 1 how food went against my targets; line 2 training, steps or recovery today; line 3 one concrete tip for tomorrow. Be warm and honest. No headings, no intro.' }],
      onText: () => {}, effort: 'low', modelId: 'claude-haiku-5-5',
    });
    D[kind] = textOf(msg.content).split('\n').map(s => s.trim()).filter(Boolean).slice(0, 4);
  } catch (e) { toast(e.message); }
  D.busy = null; commit();
}

/* ---------- The coach card on Today ---------- */
function coachCard(k) {
  if (k !== dkey() || cx().hide[`${k}:card`]) return '';
  const h = new Date().getHours(), kind = h < 12 ? 'brief' : h >= 19 ? 'recap' : null, D = cx().daily[k] || {}, iss = coachIssues();
  if (!kind && !iss.length) return '';
  const lines = kind ? (D[kind] || (kind === 'brief' ? localBriefing(k) : localRecap(k))) : [];
  const top = !kind ? iss[0] : null;
  return `<div class="card cx-card no-tr">
    <div class="row cx-h"><span class="cx-av">✦</span><b style="flex:1">${kind === 'brief' ? L2('Morning briefing', 'Ranní briefing') : kind === 'recap' ? L2('Evening recap', 'Večerní shrnutí') : L2('Your coach noticed', 'Kouč si všiml')}</b>
      ${D[kind] ? `<span class="small muted">✦ AI</span>` : ''}<button class="icon-btn cx-x" data-action="cx-hide" data-id="card" aria-label="${L2('Hide for today', 'Skrýt na dnes')}">✕</button></div>
    ${kind ? `<div class="cx-lines">${lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>` : `<p class="cx-msg">${top.e} ${esc(top.text)}</p>`}
    <div class="row cx-act">
      ${kind && !D[kind] && getKey() ? `<button class="chip-btn" data-action="cx-ai" data-id="${kind}" ${D.busy ? 'disabled' : ''}>${D.busy === kind ? L2('Writing…', 'Píšu…') : '✦ ' + L2('Make it personal', 'Osobněji')}</button>` : ''}
      ${top ? `${top.act ? `<button class="chip-btn" data-action="${top.act}">${L2('Do it', 'Udělat')}</button>` : top.href ? `<a class="chip-btn" href="${top.href}">${L2('Open', 'Otevřít')}</a>` : ''}${top.ask ? `<button class="chip-btn" data-action="cx-ask" data-id="${top.id}">${L2('Ask the coach', 'Zeptat se kouče')}</button>` : ''}<button class="chip-btn" data-action="cx-hide" data-id="${top.id}">${L2('Got it', 'Rozumím')}</button>` : ''}
      ${kind && iss.length && !cxAll ? `<button class="chip-btn cx-more" data-action="cx-all">+${iss.length} ${L2('note', 'pozn.')}${iss.length > 1 && LANG !== 'cs' ? 's' : ''}</button>` : ''}
    </div>
    ${kind && cxAll ? iss.filter((x, i) => !(i === 0 && kind === 'brief' && !D.brief)).map(x => `<div class="cx-note"><p class="cx-msg">${x.e} ${esc(x.text)}</p><div class="row cx-act">${x.act ? `<button class="chip-btn" data-action="${x.act}">${L2('Do it', 'Udělat')}</button>` : x.href ? `<a class="chip-btn" href="${x.href}">${L2('Open', 'Otevřít')}</a>` : ''}${x.ask ? `<button class="chip-btn" data-action="cx-ask" data-id="${x.id}">${L2('Ask the coach', 'Zeptat se kouče')}</button>` : ''}<button class="chip-btn" data-action="cx-hide" data-id="${x.id}">${L2('Got it', 'Rozumím')}</button></div></div>`).join('') : ''}
  </div>`;
}
let cxAll = false;
Object.assign(actions, {
  'cx-all': () => { cxAll = true; render(); },
  'cx-ai': d => aiDaily(d.id),
  'cx-hide': d => { cx().hide[`${dkey()}:${d.id}`] = 1; const today = dkey(); Object.keys(cx().hide).forEach(x => { if (x.slice(0, 10) < dkey(addDays(new Date(), -7))) delete cx().hide[x]; }); commit(); },
  'cx-ask': d => { const it = coachIssues().find(x => x.id === d.id); if (!it?.ask) return; if (!getKey()) { location.hash = '#coach'; return; } location.hash = '#coach'; setTimeout(() => sendToCoach(it.ask), 300); },
});
{
  const base = views.today;
  views.today = () => {
    const html = base(), k = todayDate, card = coachCard(k);
    if (!card) return html;
    const i = html.indexOf('<div class="card tr-today'), j = html.indexOf('<div class="quick-row q4');
    if (i >= 0) return html.slice(0, i) + card + html.slice(i);
    const e = j < 0 ? -1 : html.indexOf('</div>', j);
    return e < 0 ? html : html.slice(0, e + 6) + card + html.slice(e + 6);
  };
  Object.assign(views.today, base);
}
// One evening nudge from the coach when something needs attention (set when you open the app, for 19:30).
async function coachNudge() {
  const ln = typeof LN === 'function' ? LN() : null;
  if (!ln) return;
  try {
    await ln.cancel({ notifications: [{ id: 6400 }] });
    if (state.meta?.coachNudge === false) return;
    const it = coachIssues()[0], at = new Date(); at.setHours(19, 30, 0, 0);
    if (!it || at <= new Date() || (await ln.checkPermissions()).display !== 'granted') return;
    await ln.schedule({ notifications: [{ id: 6400, title: L2('✦ Your coach', '✦ Tvůj kouč'), body: it.text, schedule: { at, allowWhileIdle: true }, smallIcon: 'ic_stat_logo', iconColor: '#B18CFF' }] });
  } catch (e) { console.warn('Coach nudge failed: ' + e.message); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') coachNudge(); });

/* ---------- Long-term memory ---------- */
const FACT_KINDS = { health: ['🩹', 'Health and injuries', 'Zdraví a zranění'], food: ['🍽', 'Food likes and dislikes', 'Co jím a nejím'], why: ['🎯', 'Why I do this', 'Proč to dělám'], life: ['🗓', 'My schedule and life', 'Můj rozvrh a život'] };
// Patterns the app sees in your data (shared with the coach automatically).
function learnedFacts() {
  const L = [], P = state.mealplan, R = state.recovery;
  const hidden = P ? Object.entries(P.pref || {}).filter(([, v]) => v < 0).map(([id]) => MEAL_LIB[id] && L2(MEAL_LIB[id][0], MEAL_LIB[id][1])).filter(Boolean) : [];
  if (hidden.length) L.push(L2(`Doesn’t want: ${hidden.join(', ')}`, `Nechce: ${hidden.map(x => x).join(', ')}`));
  const liked = P ? Object.entries(P.pref || {}).filter(([, v]) => v > 0).map(([id]) => MEAL_LIB[id] && L2(MEAL_LIB[id][0], MEAL_LIB[id][1])).filter(Boolean) : [];
  if (liked.length) L.push(L2(`Likes: ${liked.join(', ')}`, `Chutná: ${liked.join(', ')}`));
  if (P?.veg) L.push(L2('Eats vegetarian', 'Jí vegetariánsky'));
  if (R?.checks) { const c = {}; Object.values(R.checks).slice(-21).forEach(x => (x.sore || []).forEach(s => { c[s] = (c[s] || 0) + 1; })); const top = Object.entries(c).filter(([, n]) => n >= 4).map(([s]) => s); if (top.length) L.push(L2(`Often sore: ${top.join(', ')}`, `Často bolí: ${top.join(', ')}`)); }
  const md = typeof missedDay === 'function' ? missedDay() : null; if (md) L.push(L2(`Often skips ${WKD[md.wd][2]} workouts`, `Často vynechá trénink v ${WKD[md.wd][3].toLowerCase()}`));
  return L.filter(Boolean);
}
{
  const base = memoryText;
  memoryText = function () {
    const F = cx().facts, auto = learnedFacts();
    const facts = F.length ? '# Facts the user asked you to always remember\n' + F.map(f => `- [${FACT_KINDS[f.kind]?.[1] || 'Note'}] ${f.text}`).join('\n') + '\nAlways respect these (injuries, dislikes, schedule) in every answer.' : '';
    const learned = auto.length ? '# Patterns the app noticed in the user’s data\n' + auto.map(x => `- ${x}`).join('\n') : '';
    return [facts, learned, base()].filter(Boolean).join('\n\n');
  };
}
views.memory = () => {
  const F = cx().facts, notes = [...(state.coachMemory || [])].reverse(), auto = learnedFacts();
  return `<div class="no-tr">${p2Head(L2('What your coach knows', 'Co o tobě kouč ví'))}
    <p class="small muted p2-note" style="margin:0 0 10px">${L2('Pinned facts are always part of every answer. Notes from chats and patterns from your data help the coach follow up.', 'Připnuté informace jsou součástí každé odpovědi. Poznámky z chatů a vzorce z tvých dat pomáhají kouči navazovat.')}</p>
    <div class="set-h p2-sec">📌 ${L2('Pinned facts', 'Připnuté informace')}</div>
    <div class="card cx-facts">${F.length ? F.map(f => `<div class="cx-f"><span>${FACT_KINDS[f.kind]?.[0] || '📌'}</span><span class="cx-ft no-tr">${esc(f.text)}</span><button class="icon-btn" data-action="cx-fact-del" data-id="${f.id}" aria-label="${L2('Forget', 'Zapomenout')}">✕</button></div>`).join('')
      : `<p class="small muted" style="margin:0">${L2('E.g. “Left knee hurts on deep squats”, “I don’t eat fish”, “I train for my wedding in June”, “Night shifts on Thursdays”.', 'Např. „Levé koleno bolí při hlubokých dřepech“, „Nejím ryby“, „Trénuju na svatbu v červnu“, „Ve čtvrtek noční směny“.')}</p>`}
      <button class="wd-add" data-action="cx-fact-add">${icon('plus')} ${L2('Tell the coach something to remember', 'Řekni kouči, co si má pamatovat')}</button></div>
    ${auto.length ? `<div class="set-h p2-sec">🔎 ${L2('Noticed in your data', 'Všiml si v tvých datech')}</div><div class="card cx-facts">${auto.map(x => `<div class="cx-f"><span>•</span><span class="cx-ft">${esc(x)}</span></div>`).join('')}</div>` : ''}
    <div class="set-h p2-sec">💬 ${L2('Notes from your chats', 'Poznámky z chatů')}</div>
    <div class="card cx-facts">${notes.length ? notes.map(m => `<div class="cx-f"><span class="small muted num">${fmtDate(m.date, { day: 'numeric', month: 'numeric' })}</span><span class="cx-ft no-tr">${esc(m.text)}</span><button class="icon-btn" data-action="cx-note-del" data-id="${esc(m.id)}" aria-label="${L2('Forget', 'Zapomenout')}">✕</button></div>`).join('')
      : `<p class="small muted" style="margin:0">${L2('After a chat with the coach, the key points appear here.', 'Po chatu s koučem se tu objeví hlavní body.')}</p>`}</div>
    <div class="wo-set card" style="margin-top:12px"><span style="flex:1">${L2('Evening coach notification', 'Večerní upozornění od kouče')}<br><span class="small muted">${L2('At 19:30 when something needs attention', 'V 19:30, když je potřeba něco řešit')}</span></span><button class="wo-tg ${state.meta?.coachNudge !== false ? 'on' : ''}" data-action="cx-nudge" aria-label="${L2('Evening coach notification', 'Večerní upozornění od kouče')}"><i></i></button></div>
  </div>`;
};
Object.assign(actions, {
  'cx-fact-add': () => openForm({
    title: L2('Remember this', 'Zapamatuj si'),
    fields: [{ name: 'kind', label: L2('About', 'O čem'), type: 'select', options: Object.entries(FACT_KINDS).map(([k, f]) => ({ value: k, label: `${f[0]} ${L2(f[1], f[2])}` })), value: 'health' },
      { name: 'text', label: L2('What should the coach know?', 'Co má kouč vědět?'), type: 'textarea', value: '' }],
    submit: L2('Save', 'Uložit'),
    onSubmit: v => { const t = (v.text || '').trim(); if (!t) return L2('Write something first', 'Nejdřív něco napiš'); cx().facts.push({ id: uid(), kind: v.kind, text: t.slice(0, 300), date: dkey() }); commit(); toast(L2('The coach will remember ✓', 'Kouč si to zapamatuje ✓')); },
  }),
  'cx-fact-del': d => { cx().facts = cx().facts.filter(f => f.id !== d.id); commit(); },
  'cx-note-del': d => { state.coachMemory = state.coachMemory.filter(m => m.id !== d.id); commit(); },
  'cx-nudge': () => { state.meta.coachNudge = state.meta?.coachNudge === false; commit(); coachNudge(); },
});
// The coach page links to the memory page; the coach settings memory link opens it too.
{
  const base = views.coach;
  views.coach = () => base().replace('data-action="coach-settings">🧠', 'data-action="cx-mem">🧠');
  Object.assign(views.coach, base);
}
actions['cx-mem'] = () => { location.hash = '#memory'; };
{
  const sb = views.settings;
  views.settings = () => { const html = sb(), row = setRow({ c: '#b18cff', ic: 'sparkles', title: L2('What your coach knows', 'Co o tobě kouč ví'), sub: `${cx().facts.length} ${L2('pinned', 'připnuto')} · ${(state.coachMemory || []).length} ${L2('notes', 'poznámek')}`, href: '#memory' }), i = html.indexOf('<button type="button" class="set-row'); return i < 0 ? html + row : html.slice(0, i) + row + html.slice(i); };
  Object.assign(views.settings, sb);
}
