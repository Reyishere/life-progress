'use strict';
/* The trainer, stage 5: recovery. A 10-second morning check-in (sleep, energy, stress, sore spots) gives a readiness
   score that changes today's workout (hold the weights, or go lighter), a sleep coach (bedtime from your wake time
   and sleep goal, caffeine cut-off, consistency, a wind-down reminder), guided breathing sessions, and life modes
   (sick, travel, busy week) that bend the plan instead of breaking it. Texts in both languages (L2). */

const rcv = () => { state.recovery ||= { checks: {}, mode: null, wake: '', remind: false, after: null }; return state.recovery; };
const SORE = [['legs', '🦵', 'Legs', 'Nohy'], ['glutes', '🍑', 'Glutes', 'Hýždě'], ['back', '🔙', 'Back', 'Záda'], ['chest', '🫁', 'Chest', 'Hrudník'], ['shoulders', '🤷', 'Shoulders', 'Ramena'], ['arms', '💪', 'Arms', 'Ruce'], ['core', '🎯', 'Core', 'Břicho']];
const MUSCLE_TO_SORE = { legs: 'legs', quads: 'legs', hamstrings: 'legs', calves: 'legs', glutes: 'glutes', back: 'back', chest: 'chest', shoulders: 'shoulders', biceps: 'arms', triceps: 'arms', core: 'core' };

/* ---------- Life modes ---------- */
const MODES = { sick: ['🤒', 'Sick', 'Nemoc', 'Rest, eat at maintenance, no training. Get well first.', 'Odpočinek, jídlo na udržení, žádný trénink. Nejdřív se uzdrav.'],
  travel: ['✈️', 'Travel', 'Cestování', 'Bodyweight workouts that need no gym, and tips for eating out.', 'Tréninky s vlastní vahou bez posilovny a tipy na jídlo venku.'],
  busy: ['⏱️', 'Busy week', 'Náročný týden', 'Shorter workouts (about 30 minutes) and simpler days.', 'Kratší tréninky (asi 30 minut) a jednodušší dny.'] };
const modeNow = (k = dkey()) => { const m = rcv().mode; return m && k >= m.from && (!m.until || k <= m.until) ? m.type : null; };
// The 3 days after being sick are a gentle comeback.
const comeback = (k = dkey()) => { const a = rcv().after; return a && k > a && daysBetween(a, k) <= 3; };

/* ---------- Readiness ---------- */
// 0–100 from last night's sleep against your goal (40 %), energy (25 %), sore spots (20 %) and stress (15 %).
function readiness(k = dkey()) {
  const c = rcv().checks[k];
  if (!c) return null;
  const h = sleepHours(k), g = sleepGoal();
  const sleepS = h != null ? Math.max(0, Math.min(1, (h - (g - 3)) / 3)) : c.sleepQ ? (c.sleepQ - 1) / 4 : 0.6;
  const energyS = ((c.energy || 3) - 1) / 4, stressS = 1 - ((c.stress || 2) - 1) / 4, soreS = 1 - Math.min(1, (c.sore || []).length / 4);
  // Training several days in a row adds fatigue.
  let streakDays = 0; for (let i = 1; i <= 4; i++) { if (cardioOn(dkey(addDays(parseKey(k), -i))).length) streakDays++; else break; }
  const score = Math.round(100 * (sleepS * 0.4 + energyS * 0.25 + soreS * 0.2 + stressS * 0.15)) - Math.max(0, streakDays - 2) * 5;
  return Math.max(0, Math.min(100, score));
}
const readyBand = s => s == null ? null : s >= 75 ? 'go' : s >= 55 ? 'easy' : 'rest';
const BAND = { go: ['#a3ff5e', 'Ready to train', 'Připraven trénovat', 'Train as planned. Push for progress today.', 'Trénuj podle plánu. Dnes můžeš přidat.'],
  easy: ['#ffb341', 'Take it a bit easier', 'Dnes trochu volněji', 'Train, but keep the weights from last time. No new records today.', 'Trénuj, ale drž váhy z minula. Dnes bez nových rekordů.'],
  rest: ['#ff5c7a', 'Recovery day', 'Den na regeneraci', 'Your body needs rest. Do a light session or a mobility routine instead.', 'Tělo potřebuje odpočinek. Dej si lehčí trénink nebo protažení.'] };
// Sore spots that today's workout would hit.
function soreClash(k = dkey()) {
  const c = rcv().checks[k], T = state.training;
  if (!c?.sore?.length || !T?.prog) return [];
  const ns = nextSession(), hit = new Set(ns.slots.map(s => MUSCLE_TO_SORE[EX[s.ex]?.[2]]).filter(Boolean));
  return c.sore.filter(x => hit.has(x));
}

/* ---------- Morning check-in ---------- */
let ciDraft = null;
function checkinCard(k) {
  const R = rcv(), c = R.checks[k], h = new Date().getHours();
  if (k !== dkey()) return '';
  if (c) {
    const s = readiness(k), b = BAND[readyBand(s)], clash = soreClash(k);
    return `<div class="card rc-ready no-tr" style="--c:${b[0]}">
      <button class="rc-score" data-action="rc-open" aria-label="${L2('Readiness', 'Připravenost')}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" class="fr-track"/><circle cx="22" cy="22" r="18" class="fr-fill" style="stroke:${b[0]}" stroke-dasharray="${(113.1 * s / 100).toFixed(1)} 113.1" transform="rotate(-90 22 22)"/></svg><b class="num">${s}</b></button>
      <span class="rc-rt"><b>${L2(b[1], b[2])}</b><span class="small muted">${L2(b[3], b[4])}${clash.length ? ' ' + L2(`Sore: ${clash.map(x => SORE.find(y => y[0] === x)[2].toLowerCase()).join(', ')}; go lighter there.`, `Bolí: ${clash.map(x => SORE.find(y => y[0] === x)[3].toLowerCase()).join(', ')}; tam volněji.`) : ''}</span></span>
      ${readyBand(s) === 'rest' ? `<button class="btn sm" data-action="st-play" data-id="full">🧘</button>` : ''}
    </div>`;
  }
  if (h >= 14) return '';
  ciDraft ||= { energy: 0, stress: 0, sore: [], sleepQ: 0 };
  const d = ciDraft, sh = sleepHours(k);
  const scale = (key, icons) => `<div class="rc-scale">${icons.map((e, i) => `<button class="${d[key] === i + 1 ? 'on' : ''}" data-action="ci-set" data-k="${key}" data-v="${i + 1}">${e}</button>`).join('')}</div>`;
  return `<div class="card rc-check no-tr">
    <div class="row" style="flex-wrap:nowrap"><b style="flex:1">☀️ ${L2('Morning check-in', 'Ranní kontrola')}</b><span class="small muted">10 s</span></div>
    <div class="rc-q"><span class="small muted">${L2('Sleep', 'Spánek')}</span>${sh != null ? `<b class="num">${fmtHM(sh)}</b><span class="small muted">${L2('logged', 'zapsáno')}</span>` : scale('sleepQ', ['😫', '😕', '😐', '🙂', '😴'])}</div>
    <div class="rc-q"><span class="small muted">${L2('Energy', 'Energie')}</span>${scale('energy', ['🪫', '😪', '😐', '🙂', '⚡'])}</div>
    <div class="rc-q"><span class="small muted">${L2('Stress', 'Stres')}</span>${scale('stress', ['😌', '🙂', '😐', '😬', '🤯'])}</div>
    <div class="rc-q rc-sq"><span class="small muted">${L2('Sore', 'Bolí')}</span><div class="rc-sore">${SORE.map(([id, e, en, cs]) => `<button class="${d.sore.includes(id) ? 'on' : ''}" data-action="ci-sore" data-id="${id}">${e} ${L2(en, cs)}</button>`).join('')}</div></div>
    <button class="btn primary" style="width:100%;margin-top:8px" data-action="ci-save" ${d.energy ? '' : 'disabled'}>${L2('See my readiness', 'Ukázat připravenost')}</button>
  </div>`;
}
Object.assign(actions, {
  'ci-set': d => { ciDraft[d.k] = +d.v; render(); },
  'ci-sore': d => { const s = ciDraft.sore; ciDraft.sore = s.includes(d.id) ? s.filter(x => x !== d.id) : [...s, d.id]; render(); },
  'ci-save': () => { rcv().checks[dkey()] = { ...ciDraft, t: Date.now() }; ciDraft = null; navigator.vibrate?.(20); commit(); },
  'rc-open': () => { location.hash = '#recovery'; },
});

/* ---------- Readiness changes the workout ---------- */
{
  const base = suggest;
  suggest = function (slot) {
    const sg = base(slot), k = dkey(), band = readyBand(readiness(k)), step = EX[slot.ex]?.[4] || 1, L = tr2().last[slot.ex];
    const sore = soreClash(k).includes(MUSCLE_TO_SORE[EX[slot.ex]?.[2]]);
    if (band === 'rest' || modeNow() === 'sick' || comeback()) {
      return { ...sg, sets: Math.max(1, sg.sets - 1), kg: sg.kg ? Math.round(sg.kg * 0.85 / step) * step : sg.kg, dir: -1, note: comeback() ? L2('Comeback after being sick: lighter for a few days.', 'Návrat po nemoci: pár dní lehčeji.') : L2('Low readiness today: lighter and one set less. Recovery is progress too.', 'Dnes nízká připravenost: lehčeji a o sérii méně. I regenerace je pokrok.') };
    }
    if ((band === 'easy' || sore) && sg.dir > 0 && L?.kg) return { ...sg, kg: L.kg, reps: slot.hi, dir: 0, note: sore ? L2('Sore here today: same weight as last time.', 'Dnes to tu bolí: stejná váha jako minule.') : L2('Readiness is so-so today: same weight as last time, no jump.', 'Připravenost je dnes průměrná: stejná váha jako minule, bez skoku.') };
    return sg;
  };
}
// Travel and busy weeks change the workout itself; sick mode skips it.
{
  const base = woStart;
  woStart = function () {
    const T = tr2(), m = modeNow();
    if (m === 'sick') { toast(L2('Sick mode is on: rest today. Turn it off on the Recovery page when you are well.', 'Je zapnutý režim nemoci: dnes odpočívej. Vypni ho na stránce Regenerace, až budeš zdravý.'), 5000); return; }
    if (!T.active && T.prog && (m === 'travel' || m === 'busy')) {
      const s = nextSession(), P = { ...T.prog, ...(m === 'travel' ? { equip: 'none', bar: false } : { minutes: 30 }) };
      const alt = buildSession(s.key, P);
      T.active = { si: T.next % T.prog.sessions.length, date: dkey(), started: Date.now(), cur: 0, warm: false, mode: m, exs: alt.slots.map(slot => ({ slot: { ...slot }, sets: freshSets(slot) })) };
      save();
    }
    return base();
  };
}
// Sick: eat at maintenance (what you burn), no deficit.
{
  const base = dayTargets;
  dayTargets = function (k) {
    const t = base(k);
    if (!t || modeNow(k) !== 'sick') return t;
    const kcal = Math.round((nut().targets?.tdee || t.kcal) / 10) * 10;
    return { ...t, kcal, carbs: Math.max(40, Math.round(t.carbs + (kcal - t.kcal) / 4)), sick: true };
  };
}
// The weekly calorie check pauses in weeks with sick days (weight jumps around).
{
  const base = trCheck;
  trCheck = function () {
    const m = rcv().mode, wkFrom = dkey(addDays(parseKey(weekStart()), -21));
    if (m?.type === 'sick' && (!m.until || m.until >= wkFrom)) return;
    return base();
  };
}

/* ---------- Sleep coach ---------- */
const avgWake = () => { const w = Object.keys(act().sleep).sort().slice(-14).map(d => act().sleep[d]?.wake).filter(Boolean); if (!w.length) return null; const m = avg(w.map(t => +t.slice(0, 2) * 60 + +t.slice(3))); return `${pad(Math.floor(m / 60) % 24)}:${pad(Math.round(m % 60) % 60)}`; };
const wakeTime = () => rcv().wake || avgWake() || '06:30';
const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3), fromMin = m => { m = ((m % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(Math.round(m % 60))}`; };
const bedtime = () => fromMin(toMin(wakeTime()) - sleepGoal() * 60 - 15);
const cutoff = () => fromMin(toMin(bedtime()) - 8 * 60);
function sleepStats() {
  const ks = Object.keys(act().sleep).sort().slice(-14), beds = ks.map(d => act().sleep[d]?.bed).filter(Boolean).map(t => { const m = toMin(t); return m < 720 ? m + 1440 : m; });
  const hs = ks.map(sleepHours).filter(v => v != null);
  if (beds.length < 4) return null;
  const mean = avg(beds), sd = Math.sqrt(avg(beds.map(b => (b - mean) ** 2)));
  return { avgH: avg(hs), sd, avgBed: fromMin(mean), n: beds.length };
}
async function sleepReminder(ask = false) {
  const ln = typeof LN === 'function' ? LN() : null;
  if (!ln) return;
  try {
    await ln.cancel({ notifications: [{ id: 6300 }] });
    if (!rcv().remind) return;
    let p = await ln.checkPermissions();
    if (p.display !== 'granted') { if (!ask) return; p = await ln.requestPermissions(); if (p.display !== 'granted') return; }
    const [h, m] = fromMin(toMin(bedtime()) - 30).split(':').map(Number);
    await ln.schedule({ notifications: [{ id: 6300, title: L2('🌙 Time to wind down', '🌙 Čas se zklidnit'), body: L2(`Bed at ${bedtime()} for ${String(sleepGoal()).replace('.', ',')} h of sleep. Screens off, lights low.`, `Do postele v ${bedtime()} pro ${String(sleepGoal()).replace('.', ',')} h spánku. Obrazovky pryč, ztlum světla.`), schedule: { on: { hour: h, minute: m }, allowWhileIdle: true }, smallIcon: 'ic_stat_logo', iconColor: '#8B87F7' }] });
  } catch (e) { console.warn('Sleep reminder failed: ' + e.message); }
}

/* ---------- Breathing ---------- */
// phases: [label key, seconds]; in, hold, out
const BREATH = {
  box: ['🟦', 'Box breathing', 'Čtvercové dýchání', 'Calm and focus', 'Klid a soustředění', [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]]],
  sleep: ['🌙', '4-7-8 for sleep', '4-7-8 na spánek', 'Slows you down before bed', 'Zpomalí tě před spaním', [['in', 4], ['hold', 7], ['out', 8]]],
  calm: ['🌊', 'Slow breathing', 'Pomalé dýchání', 'Lower stress in a few minutes', 'Sníží stres za pár minut', [['in', 5], ['out', 6]]],
};
const BWORD = { in: ['Breathe in', 'Nádech'], hold: ['Hold', 'Zadrž'], out: ['Breathe out', 'Výdech'] };
let BS = null, bsTimer = null;
function breathStart(id, min) { BS = { id, min, t0: Date.now(), last: -1, done: false }; location.hash = '#breathe'; }
views.breathe = () => {
  if (!BS) return `<div class="card">${emptyState({ emoji: '🌬️', title: L2('Breathing', 'Dýchání'), action: 'rc-open', label: L2('Recovery', 'Regenerace') })}</div>`;
  const B = BREATH[BS.id];
  if (BS.done) return `<div class="wo no-tr wo-sum"><div class="tr-done" style="--c:#3dd9ff">🌬️</div><h1 class="pl-q" style="text-align:center">${L2('Well done', 'Dobrá práce')}</h1><p class="small muted" style="text-align:center">${L2(B[1], B[2])} · ${BS.min} min</p><button class="btn primary" style="width:100%" data-action="br-close">${L2('Done', 'Hotovo')}</button></div>`;
  return `<div class="wo no-tr br">
    <div class="pl-top"><button class="icon-btn" data-action="br-close" aria-label="${L2('Close', 'Zavřít')}">✕</button><span class="small muted">${L2(B[1], B[2])}</span><span class="spacer"></span><span class="small muted num" id="br-left"></span></div>
    <div class="br-stage"><div class="br-ball" id="br-ball"></div><div class="br-word" id="br-word"></div><div class="br-n num" id="br-n"></div></div>
    <p class="small muted" style="text-align:center">${L2('Breathe through your nose, slow and quiet.', 'Dýchej nosem, pomalu a potichu.')}</p>
  </div>`;
};
views.breathe.after = () => {
  clearInterval(bsTimer);
  if (!BS || BS.done) return;
  keepAwake(true);
  const B = BREATH[BS.id], cyc = B[5], cycLen = cyc.reduce((s, x) => s + x[1], 0), total = BS.min * 60;
  bsTimer = setInterval(() => {
    if (route() !== 'breathe' || !BS) { clearInterval(bsTimer); return; }
    const el = (Date.now() - BS.t0) / 1000;
    if (el >= total) { clearInterval(bsTimer); BS.done = true; keepAwake(false); navigator.vibrate?.(60); render(); return; }
    let t = el % cycLen, i = 0; while (t >= cyc[i][1]) { t -= cyc[i][1]; i++; }
    const [ph, sec] = cyc[i], idx = Math.floor(el / cycLen) * 10 + i;
    const ball = $('#br-ball'), word = $('#br-word'), n = $('#br-n'), left = $('#br-left');
    if (idx !== BS.last) { BS.last = idx; if (ball) { ball.style.transitionDuration = sec + 's'; ball.classList.toggle('big', ph === 'in' || (ph === 'hold' && cyc[i - 1]?.[0] === 'in')); } if (word) word.textContent = L2(...BWORD[ph]); if (ph !== 'hold') beep(60, ph === 'in' ? 520 : 390); }
    if (n) n.textContent = Math.ceil(sec - t);
    if (left) left.textContent = mmss(Math.ceil(total - el));
  }, 100);
};
Object.assign(actions, {
  'br-start': d => breathStart(d.id, +d.min || 3),
  'br-close': () => { BS = null; clearInterval(bsTimer); keepAwake(false); location.hash = '#recovery'; },
});

/* ---------- The Recovery page ---------- */
views.recovery = () => {
  const R = rcv(), k = dkey(), s = readiness(k), band = readyBand(s), st = sleepStats(), m = modeNow();
  const days = Array.from({ length: 14 }, (_, i) => dkey(addDays(new Date(), i - 13)));
  return `<div class="no-tr">${p2Head(L2('Recovery', 'Regenerace'))}
    ${s != null ? checkinCard(k) : `<div class="card rc-none"><span>☀️</span><span class="small">${L2('Do the morning check-in on Today to get your readiness.', 'Udělej ranní kontrolu na Dnes a uvidíš svou připravenost.')}</span></div>`}
    <div class="card rc-trend"><div class="small muted" style="margin-bottom:8px">${L2('Readiness, last 14 days', 'Připravenost, posledních 14 dní')}</div>
      <div class="rc-bars">${days.map(d => { const v = readiness(d); return `<span title="${d}"><i style="height:${v != null ? Math.max(6, v) : 4}%;background:${v != null ? BAND[readyBand(v)][0] : 'rgba(255,255,255,.08)'}"></i><small>${wdShort(planDayIdx(d)).slice(0, 2)}</small></span>`; }).join('')}</div></div>

    <div class="set-h p2-sec">🌙 ${L2('Sleep coach', 'Spánkový kouč')}</div>
    <div class="card rc-sleep">
      <div class="rc-sl"><div><span class="small muted">${L2('Bedtime', 'Do postele')}</span><b class="num">${bedtime()}</b></div><div><span class="small muted">${L2('Wake up', 'Vstávání')}</span><button class="rc-wake num" data-action="rc-wake">${wakeTime()} ✎</button></div><div><span class="small muted">${L2('Last coffee', 'Poslední káva')}</span><b class="num">${cutoff()}</b></div></div>
      <p class="small muted" style="margin:8px 0 0">${L2(`For ${String(sleepGoal()).replace('.', ',')} h of sleep plus 15 minutes to fall asleep.`, `Pro ${String(sleepGoal()).replace('.', ',')} h spánku a 15 minut na usnutí.`)}${st ? ' ' + L2(`Last 2 weeks: ${fmtHM(st.avgH)} a night, bedtime ${st.avgBed} ± ${Math.round(st.sd)} min${st.sd > 45 ? ' — a steadier bedtime would help most.' : '.'}`, `Poslední 2 týdny: ${fmtHM(st.avgH)} za noc, do postele ${st.avgBed} ± ${Math.round(st.sd)} min${st.sd > 45 ? ' — nejvíc by pomohla pravidelnější večerka.' : '.'}`) : ''}</p>
      <div class="wo-set" style="padding:10px 0 0;margin:0;border:0;background:none"><span style="flex:1">${L2('Wind-down reminder', 'Připomínka zklidnění')}<br><span class="small muted">${L2(`At ${fromMin(toMin(bedtime()) - 30)}, 30 minutes before bed`, `V ${fromMin(toMin(bedtime()) - 30)}, 30 minut před spaním`)}</span></span><button class="wo-tg ${R.remind ? 'on' : ''}" data-action="rc-remind" aria-label="${L2('Wind-down reminder', 'Připomínka zklidnění')}"><i></i></button></div>
    </div>

    <div class="set-h p2-sec">🌬️ ${L2('Breathing', 'Dýchání')}</div>
    ${Object.entries(BREATH).map(([id, b]) => `<div class="card rc-br"><span class="wo-ni" style="background:rgba(61,217,255,.12)">${b[0]}</span><span style="flex:1;min-width:0"><b>${L2(b[1], b[2])}</b><br><span class="small muted">${L2(b[3], b[4])}</span></span>
      <button class="chip-btn" data-action="br-start" data-id="${id}" data-min="2">2 min</button><button class="chip-btn" data-action="br-start" data-id="${id}" data-min="5">5 min</button></div>`).join('')}

    <div class="set-h p2-sec">${L2('Life happens', 'Život se děje')}</div>
    ${m ? `<div class="card rc-mode on"><span class="wo-ni">${MODES[m][0]}</span><span style="flex:1"><b>${L2(MODES[m][1], MODES[m][2])} ${L2('mode is on', 'je zapnutý')}</b><br><span class="small muted">${L2(MODES[m][3], MODES[m][4])}${R.mode.until ? ' · ' + L2('until', 'do') + ' ' + fmtDate(R.mode.until) : ''}</span></span><button class="btn sm" data-action="mode-off">${L2('Turn off', 'Vypnout')}</button></div>` : ''}
    <div class="rc-modes">${Object.entries(MODES).filter(([id]) => id !== m).map(([id, x]) => `<button class="card rc-mb" data-action="mode-on" data-id="${id}"><span class="rc-me">${x[0]}</span><b>${L2(x[1], x[2])}</b><small class="muted">${L2(x[3], x[4])}</small></button>`).join('')}</div>
  </div>`;
};
Object.assign(actions, {
  'rc-remind': async () => { rcv().remind = !rcv().remind; commit(); await sleepReminder(true); toast(rcv().remind ? L2(`Reminder at ${fromMin(toMin(bedtime()) - 30)}`, `Připomínka v ${fromMin(toMin(bedtime()) - 30)}`) : L2('Reminder off', 'Připomínka vypnutá')); },
  'rc-wake': () => openForm({ title: L2('When do you get up?', 'Kdy vstáváš?'), fields: [{ name: 'wake', label: L2('Wake-up time', 'Čas vstávání'), type: 'time', value: wakeTime() }], submit: L2('Save', 'Uložit'),
    onSubmit: v => { const t = normTime(v.wake); if (!t) return L2('Enter the time as HH:MM', 'Zadej čas jako HH:MM'); rcv().wake = t; commit(); sleepReminder(); } }),
  'mode-on': d => openForm({
    title: `${MODES[d.id][0]} ${L2(MODES[d.id][1], MODES[d.id][2])}`,
    fields: [{ name: 'until', label: L2('Until (optional)', 'Do (nepovinné)'), type: 'date', value: d.id === 'sick' ? '' : dkey(addDays(new Date(), 6)), hint: L2(MODES[d.id][3], MODES[d.id][4]) }],
    submit: L2('Turn on', 'Zapnout'),
    onSubmit: v => { rcv().mode = { type: d.id, from: dkey(), until: v.until || null }; if (state.training?.active && d.id !== 'busy') state.training.active = null; commit(); toast(L2('Mode on. The plan adjusts.', 'Režim zapnutý. Plán se přizpůsobí.')); },
  }),
  'mode-off': () => { const R = rcv(); if (R.mode?.type === 'sick') R.after = dkey(); R.mode = null; commit(); toast(R.after === dkey() ? L2('Welcome back. The next 3 days are lighter.', 'Vítej zpět. Další 3 dny budou lehčí.') : L2('Mode off', 'Režim vypnutý')); },
});
if (typeof LN === 'function' && LN()) document.addEventListener('DOMContentLoaded', () => setTimeout(() => sleepReminder(false), 3500));

/* ---------- Today, the plan card and the coach ---------- */
{
  const base = views.today;
  views.today = () => {
    const html = base(), k = todayDate;
    if (!state.trainer && !state.training?.prog) return html;
    const m = modeNow(k), banner = m && k === dkey() ? `<a href="#recovery" class="card rc-banner no-tr">${MODES[m][0]} <b>${L2(MODES[m][1], MODES[m][2])}</b><span class="small muted">${L2(MODES[m][3], MODES[m][4])}</span></a>` : '';
    const card = banner + checkinCard(k), i = html.indexOf('<div class="card tr-today');
    return i < 0 ? html : html.slice(0, i) + card + html.slice(i);
  };
  Object.assign(views.today, base);
}
{
  // Sick mode: the plan card's training row says rest.
  const base = woRow;
  woRow = function (k, s, j) {
    if (modeNow(k) === 'sick' && (s.a === 'gym' || s.a === 'run')) return { ic: '🛌', txt: L2('Rest today: get well first', 'Dnes odpočinek: nejdřív se uzdrav'), done: null, act: 'data-href="#recovery"' };
    return base(k, s, j);
  };
}
{
  const base = buildSnapshot;
  buildSnapshot = function () {
    const s = base(), R = state.recovery;
    if (!R) return s;
    const k = dkey(), c = R.checks?.[k], L = [];
    if (c) L.push(`Morning check-in today: energy ${c.energy}/5, stress ${c.stress || '?'}/5, sore: ${(c.sore || []).join(', ') || 'none'}; readiness ${readiness(k)}/100 (${readyBand(readiness(k))}).`);
    const m = modeNow(); if (m) L.push(`Life mode: ${m}${R.mode.until ? ` until ${R.mode.until}` : ''}.`);
    L.push(`Sleep coach: wake ${wakeTime()}, bedtime ${bedtime()}, last caffeine ${cutoff()}.`);
    return s + '\n\n## Recovery\n' + L.join('\n');
  };
}

// Ways in: Your plan, Training and Settings.
{
  const link = () => `<a class="card wo-link no-tr" href="#recovery"><span class="wo-ni" style="background:rgba(139,135,247,.14)">🌙</span><span style="flex:1"><b>${L2('Recovery', 'Regenerace')}</b><br><span class="small muted">${L2('Readiness, sleep coach, breathing, sick or travel mode', 'Připravenost, spánek, dýchání, nemoc nebo cestování')}</span></span>${icon('right', 'chev')}</a>`;
  for (const r of ['trainer', 'program']) {
    const base = views[r];
    views[r] = () => { const html = base(); return progEdit && r === 'program' ? html : html.replace(/<\/div>\s*$/, link() + '</div>'); };
    Object.assign(views[r], base);
  }
  const sb = views.settings;
  views.settings = () => { const html = sb(), row = setRow({ c: '#8b87f7', ic: 'moon', title: L2('Recovery', 'Regenerace'), sub: L2('Readiness, sleep coach, breathing, life modes', 'Připravenost, spánek, dýchání, režimy'), href: '#recovery' }), i = html.indexOf('<button type="button" class="set-row'); return i < 0 ? html + row : html.slice(0, i) + row + html.slice(i); };
  Object.assign(views.settings, sb);
}
