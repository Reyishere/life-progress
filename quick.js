'use strict';
/* The trainer, stage 4: faster logging. Voice logging (food goes to "Describe it", workouts like "squat 3×8 at 85"
   are filled in), the home screen widget (today's rings drawn here, buttons for water, food and voice), quick
   buttons on notifications (+250 ml on water reminders, Taken on supplements), the phone's own voice for spoken
   cues, and runs from Health Connect merged with runs from the running plan. Needs Android app 7 for the native
   parts. Texts in both languages (L2). */

const fmx = () => NATIVE && window.Capacitor?.isPluginAvailable?.('Formator');
const fcall = (m, o = {}) => nativeCall('Formator', m, o);
const qLang = () => LANG === 'cs' ? 'cs-CZ' : 'en-GB';

/* ---------- Voice input ---------- */
async function listen(prompt) {
  if (fmx()) {
    try { return (await fcall('listen', { lang: qLang(), prompt })).text || ''; }
    catch (e) { if (!/cancel/i.test(e.message)) toast(e.message); return ''; }
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(NATIVE ? L2('Voice logging needs the app update (Update available).', 'Hlasový zápis potřebuje aktualizaci aplikace (Dostupná aktualizace).') : L2('Voice input is not available in this browser.', 'Hlasové zadávání v tomto prohlížeči nefunguje.')); return ''; }
  return new Promise(res => {
    const r = new SR(); r.lang = qLang(); r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = e => res(e.results[0][0].transcript || ''); r.onerror = () => res(''); r.onend = () => res('');
    toast(L2('Listening…', 'Poslouchám…')); r.start();
  });
}

/* ---------- Voice logging: workout or food ---------- */
const EX_ALIAS = { bsquat: ['squat', 'squats', 'dřep', 'dřepy'], bench: ['bench', 'benchpress', 'bench press', 'benč'], rdl: ['rdl', 'romanian', 'rumunský'], deadlift: ['deadlift', 'mrtvý tah'],
  ohp: ['overhead press', 'military', 'tlak nad hlavu', 'tlaky nad hlavu'], row: ['row', 'rows', 'přítahy', 'přítah'], pullup: ['pull-up', 'pull up', 'pullups', 'shyby', 'shyb'], pushup: ['push-up', 'push up', 'pushups', 'kliky', 'klik'],
  latpd: ['pulldown', 'lat pulldown', 'stahování'], legpress: ['leg press', 'legpress'], curl: ['curl', 'curls', 'biceps', 'bicepsový'], pushdown: ['pushdown', 'triceps'], lateral: ['lateral', 'upažování'], hipthrust: ['hip thrust'], plank: ['plank'] };
function findExercise(text) {
  const t = text.toLowerCase();
  let best = null;
  for (const id of Object.keys(EX)) {
    const names = [EX[id][0], EX[id][1], ...(EX_ALIAS[id] || [])].map(s => s.toLowerCase());
    for (const n of names) if (t.includes(n) && (!best || n.length > best.n.length)) best = { id, n };
  }
  return best?.id || null;
}
// "squat 3x8 at 85", "dřep 3 krát 8 85 kilo", "bench 80 kg 5 reps", "kliky 20"
function parseWorkout(text) {
  const t = text.toLowerCase().replace(',', '.'), id = findExercise(t);
  const sx = t.match(/(\d+)\s*(?:x|×|krát|times|sets? of|série po)\s*(\d+)/);
  const kg = t.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kila|kil)/) || t.match(/\b(?:at|na|s|with)\s+(\d+(?:\.\d+)?)(?!\s*(?:x|×|krát))/);
  const reps = t.match(/(\d+)\s*(?:reps?|opakování|krát)\b/);
  if (!id || (!sx && !reps && !/\d/.test(t))) return null;
  let sets = sx ? +sx[1] : 1, r = sx ? +sx[2] : reps ? +reps[1] : null;
  const w = kg ? +kg[1] : null;
  if (r == null) { const nums = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(n => n !== w); r = nums[0] || null; }
  if (!r || sets > 12 || r > 100) return null;
  return { id, sets, reps: r, kg: EX[id][4] ? w : null };
}
function logParsedWorkout(p) {
  const T = tr2(), A = T.active;
  if (A) {
    let ei = A.exs.findIndex(e => e.slot.ex === p.id);
    if (ei < 0) { A.exs.splice(A.cur + 1, 0, { slot: { ex: p.id, pat: '', sets: p.sets, lo: Math.max(1, p.reps - 2), hi: p.reps + 2, rest: 90 }, sets: [] }); ei = A.cur + 1; }
    const x = A.exs[ei];
    for (let n = 0; n < p.sets; n++) {
      const z = x.sets.find(s => !s.done) || (x.sets.push({ kg: null, reps: null, rir: null, done: false }), x.sets.at(-1));
      Object.assign(z, { kg: p.kg ?? z.kg, reps: p.reps, done: true });
    }
    A.cur = ei; save(); render();
  } else {
    const k = dkey(), step = EX[p.id][4];
    (T.logs[k] ||= []).push({ si: -1, name: ['Quick log', 'Rychlý zápis'], min: 0, sets: p.sets, vol: Math.round((p.kg || 0) * p.reps * p.sets), ex: [{ id: p.id, sets: Array.from({ length: p.sets }, () => [p.kg, p.reps, null]) }] });
    T.last[p.id] = { kg: p.kg, reps: Array(p.sets).fill(p.reps), rir: Array(p.sets).fill(null), date: k, fails: 0 };
    if (step && p.kg) { const e = e1rm(p.kg, p.reps); if (!T.best[p.id] || e > T.best[p.id].e) T.best[p.id] = { kg: p.kg, reps: p.reps, e, date: k }; }
    commit();
  }
  toast(`🏋️ ${exName(p.id)} ${p.sets}×${p.reps}${p.kg ? ` · ${String(p.kg).replace('.', LANG === 'cs' ? ',' : '.')} kg` : ''} ✓`);
}
async function voiceLog(kind = 'any') {
  const text = (await listen(kind === 'workout' ? L2('Say the exercise, e.g. squat 3 by 8 at 85 kilos', 'Řekni cvik, např. dřep 3krát 8 na 85 kilo') : L2('Say what you ate, or an exercise', 'Řekni, co jsi snědl, nebo cvik'))).trim();
  if (!text) return;
  const w = state.training ? parseWorkout(text) : null;
  if (w && kind !== 'food') { logParsedWorkout(w); return; }
  if (kind === 'workout') { toast(L2(`Didn’t catch an exercise in “${text}”`, `V „${text}“ jsem nepoznal cvik`)); return; }
  foodDate = dkey();
  openAddSheet(dkey(), defaultMeal());
  if (getKey()) { addCtx.tab = 'ai'; addCtx.aiText = text; renderAdd(); setTimeout(() => runEstimate(), 50); }
  else { addCtx.tab = 'mine'; addCtx.q = text; renderAdd(); }
}
actions['voice-log'] = d => voiceLog(d?.id || 'any');

// A 🎤 button in workout mode, on Today's quick row (5th button only in the app) and in the + menu's Describe tab.
{
  const base = views.workout;
  views.workout = () => {
    const html = base();
    if (!tr2().active || woFinish) return html;
    return html.replace('<div class="row wo-tools">', `<div class="row wo-tools"><button class="chip-btn" data-action="voice-log" data-id="workout">🎤 ${L2('Say it', 'Řekni')}</button>`);
  };
  Object.assign(views.workout, base);
}
{
  const base = tabBody;
  tabBody = function () {
    const html = base();
    if (addCtx?.tab !== 'ai' || !getKey()) return html;
    return html.replace('<div><button type="button" class="btn primary" data-fa="estimate"', `<div class="row" style="gap:8px"><button type="button" class="btn" data-action="voice-fill">🎤 ${L2('Say it', 'Řekni')}</button><button type="button" class="btn primary" data-fa="estimate"`);
  };
}
actions['voice-fill'] = async () => { const t = (await listen(L2('Say what you ate', 'Řekni, co jsi snědl'))).trim(); if (!t || !addCtx) return; addCtx.aiText = t; renderAdd(); setTimeout(() => runEstimate(), 50); };

/* ---------- Spoken cues with the phone's own voice ---------- */
{
  const base = say;
  say = function (text) {
    if (!fmx() || tr2().voice === false) return base(text);
    navigator.vibrate?.([120, 60, 120]);
    fcall('speak', { text, lang: qLang() }).catch(() => base(text));
  };
}

/* ---------- Home screen widget ---------- */
function widgetPng() {
  const W = 840, H = 300, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), k = dkey(), t = dayTargets(k), tot = dayTotals(k), wt = waterTotal(k), st = stepsOn(k) || 0;
  const rings = [
    [tot.kcal, t?.kcal, fmtKcal(tot.kcal), t ? `/ ${fmtKcal(t.kcal)}` : '', 'kcal', '#ff8a3d'],
    [tot.protein, t?.protein, `${Math.round(tot.protein)} g`, t ? `/ ${t.protein} g` : '', L2('protein', 'bílkoviny'), '#a3ff5e'],
    [wt, waterGoal(), `${String(Math.round(wt / 100) / 10).replace('.', LANG === 'cs' ? ',' : '.')} l`, `/ ${String(Math.round(waterGoal() / 100) / 10).replace('.', LANG === 'cs' ? ',' : '.')} l`, L2('water', 'voda'), '#3dd9ff'],
    [st, stepsGoal(), st >= 10000 ? `${Math.round(st / 100) / 10}k` : fmtKcal(st), `/ ${fmtKcal(stepsGoal())}`, L2('steps', 'kroky'), '#8b87f7'],
  ];
  const font = w => `${w} ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
  rings.forEach(([v, max, big, sub, label, col], i) => {
    const cx = 105 + i * 210, cy = 112, r = 78, p = max ? Math.min(1, v / max) : 0;
    g.lineWidth = 14; g.lineCap = 'round';
    g.strokeStyle = '#1d2030'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    if (p > 0) { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); g.stroke(); }
    g.fillStyle = '#f2f3f8'; g.textAlign = 'center'; g.font = font('700 36px'); g.fillText(big, cx, cy + 6);
    g.fillStyle = '#8a8fb0'; g.font = font('500 22px'); g.fillText(sub, cx, cy + 36);
    g.font = font('600 22px'); g.fillText(label.toUpperCase(), cx, 232);
  });
  // One line: today's workout or what's left to eat.
  const ss = typeof planSessions === 'function' ? planSessions(k).filter((s, j) => !isSkipped(k, j) && !planDone(k, j)) : [];
  const ns = state.training?.prog && ss.some(s => s.a === 'gym') ? nextSession() : null;
  const line = ns ? `🏋️ ${L2(...ns.name)}` : ss.some(s => s.a === 'run') ? `🏃 ${L2('Run today', 'Dnes běh')}` : t ? (t.kcal - tot.kcal > 0 ? L2(`${fmtKcal(t.kcal - tot.kcal)} kcal left today`, `Dnes zbývá ${fmtKcal(t.kcal - tot.kcal)} kcal`) : L2('Food goal reached', 'Cíl jídla splněn')) : 'Formator';
  g.fillStyle = '#c9cce0'; g.font = font('600 26px'); g.textAlign = 'center'; g.fillText(line, W / 2, 284);
  return c.toDataURL('image/png').split(',')[1];
}
let widgetT = null;
function widgetSoon(ms = 1500) {
  if (!fmx()) return;
  clearTimeout(widgetT);
  widgetT = setTimeout(() => { try { fcall('updateWidget', { png: widgetPng() }).catch(() => {}); } catch (e) { console.warn('Widget update failed: ' + e.message); } }, ms);
}
{
  const base = commit;
  commit = function (...a) { const r = base.apply(this, a); widgetSoon(); return r; };
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') widgetSoon(0); else { widgetSoon(800); takeLaunch(); } });
document.addEventListener('DOMContentLoaded', () => setTimeout(() => { widgetSoon(0); takeLaunch(); }, 1500));

/* ---------- Widget buttons ---------- */
function launchAction(a) {
  if (a === 'water') { waterWithCelebration('water', 250, dkey()); toast(`💧 +250 ml · ${fmtL(waterTotal(dkey()))} ${L2('today', 'dnes')}`); }
  else if (a === 'food') { foodDate = dkey(); location.hash = '#food'; setTimeout(() => openAddSheet(dkey(), defaultMeal()), 400); }
  else if (a === 'voice') setTimeout(() => voiceLog(), 400);
}
async function takeLaunch() {
  if (!fmx()) return;
  try { const r = await fcall('takeLaunchAction'); if (r?.action && r.action !== 'open') launchAction(r.action); } catch {}
}
if (NATIVE) document.addEventListener('DOMContentLoaded', () => { try { window.Capacitor.Plugins.Formator?.addListener('launchAction', e => { fcall('takeLaunchAction').catch(() => {}); if (e?.action && e.action !== 'open') launchAction(e.action); }); } catch {} });

/* ---------- Notification buttons ---------- */
const WATER_IDS = [6200, 6201, 6202];
const waterRemindOn = () => !!state.meta?.waterRemind;
async function quickActionTypes() {
  const ln = LN();
  if (!ln?.registerActionTypes) return;
  try {
    await ln.registerActionTypes({ types: [
      { id: 'water', actions: [{ id: 'add250', title: '+250 ml' }] },
      { id: 'supp', actions: [{ id: 'taken', title: L2('Taken ✓', 'Vzato ✓') }] },
    ] });
  } catch (e) { console.warn('Notification buttons failed: ' + e.message); }
}
async function waterReminders(ask = false) {
  const ln = LN();
  if (!ln) return;
  try {
    await ln.cancel({ notifications: WATER_IDS.map(id => ({ id })) });
    if (!waterRemindOn()) return;
    let p = await ln.checkPermissions();
    if (p.display !== 'granted') { if (!ask) return; p = await ln.requestPermissions(); if (p.display !== 'granted') return; }
    await quickActionTypes();
    const times = [[10, 30], [14, 30], [18, 30]];
    await ln.schedule({ notifications: times.map(([h, m], i) => ({ id: WATER_IDS[i], title: L2('💧 Time for a glass of water', '💧 Čas na sklenici vody'), body: L2('Tap +250 ml to log it', 'Klepni na +250 ml a zapíše se'),
      schedule: { on: { hour: h, minute: m }, allowWhileIdle: true }, actionTypeId: 'water', smallIcon: 'ic_stat_logo', iconColor: '#3DD9FF', extra: { quick: 'water' } })) });
  } catch (e) { console.warn('Water reminders failed: ' + e.message); }
}
if (typeof suppReminders === 'function') {
  // Supplement reminders get a "Taken" button.
  suppReminders = async function () {
    const ln = LN();
    if (!ln) return;
    try {
      await ln.cancel({ notifications: Array.from({ length: 10 }, (_, i) => ({ id: 6100 + i })) });
      const list = mp().supps.filter(s => s.time).slice(0, 10).map((s, i) => { const [h, m] = s.time.split(':').map(Number); return { id: 6100 + i, title: `💊 ${s.name}`, body: s.dose || L2('Time for your supplement', 'Čas na doplněk'), schedule: { on: { hour: h, minute: m }, allowWhileIdle: true }, actionTypeId: 'supp', smallIcon: 'ic_stat_logo', iconColor: '#A3FF5E', extra: { supp: s.id } }; });
      if (!list.length) return;
      const p = await ln.checkPermissions();
      if (p.display !== 'granted' && (await ln.requestPermissions()).display !== 'granted') return;
      await quickActionTypes();
      await ln.schedule({ notifications: list });
    } catch (e) { console.warn('Supplement reminders failed: ' + e.message); }
  };
}
if (LN()) {
  LN().addListener('localNotificationActionPerformed', a => {
    const id = a?.actionId, ex = a?.notification?.extra || {};
    if (id === 'add250') { waterWithCelebration('water', 250, dkey()); toast(`💧 +250 ml · ${fmtL(waterTotal(dkey()))}`); }
    if (id === 'taken' && ex.supp) { const P = mp(), k = dkey(), t = P.taken[k] || []; if (!t.includes(ex.supp)) { P.taken[k] = [...t, ex.supp]; commit(); toast(L2('Supplement taken ✓', 'Doplněk vzat ✓')); } }
  });
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => { quickActionTypes(); waterReminders(false); }, 3000));
}
actions['water-remind'] = async () => {
  if (!LN()) { toast(L2('Only in the Android app', 'Jen v aplikaci pro Android')); return; }
  state.meta.waterRemind = !waterRemindOn(); commit();
  await waterReminders(true);
  toast(waterRemindOn() ? L2('Water reminders at 10:30, 14:30 and 18:30', 'Připomínky vody v 10:30, 14:30 a 18:30') : L2('Water reminders off', 'Připomínky vody vypnuté'));
};
{
  const base = views.settings;
  views.settings = () => {
    const html = base();
    const rows = (NATIVE ? setRow({ c: '#3dd9ff', ic: 'droplet', title: L2('Water reminders', 'Připomínky vody'), sub: waterRemindOn() ? L2('On · 10:30, 14:30, 18:30 with a +250 ml button', 'Zapnuto · 10:30, 14:30, 18:30 s tlačítkem +250 ml') : L2('Off', 'Vypnuto'), action: 'water-remind' }) : '')
      + setRow({ c: '#f2f3f8', ic: 'sparkles', title: L2('Voice logging', 'Hlasový zápis'), sub: L2('Say what you ate or an exercise', 'Řekni, co jsi snědl, nebo cvik'), action: 'voice-log' })
      + (NATIVE ? setRow({ c: '#a3ff5e', ic: 'chart', title: L2('Home screen widget', 'Widget na plochu'), sub: fmx() ? L2('Hold your home screen → Widgets → Formator', 'Podrž plochu → Widgety → Formator') : L2('Needs the app update', 'Potřebuje aktualizaci aplikace'), action: 'widget-help' }) : '');
    const i = html.indexOf('<button type="button" class="set-row');
    return i < 0 ? html + rows : html.slice(0, i) + rows + html.slice(i);
  };
  Object.assign(views.settings, base);
}
actions['widget-help'] = () => toast(fmx() ? L2('Hold an empty spot on your home screen, tap Widgets, find Formator and drag it there.', 'Podrž prázdné místo na ploše, klepni na Widgety, najdi Formator a přetáhni ho.') : L2('Install the app update first (Update available on Today).', 'Nejdřív nainstaluj aktualizaci aplikace (Dostupná aktualizace na Dnes).'), 6000);

// The + menu gets a "Say it" button above "Tell the coach".
{
  const base = openPlusSheet;
  openPlusSheet = function () {
    base();
    const d = $('#modal'), c = d.open && $('.qa-coach', d);
    if (c) c.insertAdjacentHTML('beforebegin', `<button type="button" class="qa-coach qa-voice" data-action="voice-log"><span class="qa-mic">🎤</span><span><b>${L2('Say it', 'Řekni to')}</b><span class="small muted">${L2('“Chicken with rice” or “squat 3×8 at 85”', '„Kuře s rýží“ nebo „dřep 3×8 na 85“')}</span></span>${icon('right', 'chev')}</button>`);
  };
}
{
  const base = voiceLog;
  voiceLog = async function (kind) { const d = $('#modal'); if (d.open && d.dataset.qa) d.close(); return base(kind); };
}
