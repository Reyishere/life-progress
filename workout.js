'use strict';
/* The trainer, stage 2: training. A program built from your days, place and experience (full body, upper/lower,
   push/pull/legs), workout mode (sets with kg and reps, effort per set, rest timer, automatic progression and a
   deload every 6th week), plate and warm-up calculator, "gym is busy" swaps, warm-ups and cool-downs made for each
   workout, stretching routines with a follow-along player, a beginner running plan (walk/run intervals up to 30
   minutes) and voice cues. Texts in both languages (L2). */

ICONS.play = '<path d="M7 4v16l13-8z"/>';
ICONS.pause = '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>';
ICONS.swap = '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>';

/* ---------- Exercise library ---------- */
// id: [English, Czech, muscle, equipment, kg step, how (en), how (cs), timed in seconds]
const EX = {
  bsquat: ['Barbell squat', 'Dřep s osou', 'legs', 'barbell', 2.5, 'Feet shoulder-width, chest up. Sit down between your hips until your thighs are level, then push the floor away.', 'Chodidla na šířku ramen, hrudník nahoru. Sedni si mezi boky, až budou stehna vodorovně, a odtlač podlahu.'],
  legpress: ['Leg press', 'Legpress', 'legs', 'machine', 5, 'Feet mid-platform. Lower until your knees are at about 90°, keep your lower back on the pad.', 'Chodidla doprostřed plošiny. Spouštěj do úhlu asi 90° v kolenou, bedra nech na opěrce.'],
  gsquat: ['Goblet squat', 'Goblet dřep', 'legs', 'dumbbell', 2, 'Hold a dumbbell at your chest, elbows inside the knees, sit down deep with a straight back.', 'Jednoručku drž u hrudníku, lokty uvnitř kolen, sedni si hluboko s rovnými zády.'],
  bwsquat: ['Bodyweight squat', 'Dřep s vlastní vahou', 'legs', 'none', 0, 'Arms forward, sit back and down, knees follow your toes. Slow down, fast up.', 'Ruce před sebe, sedni dozadu a dolů, kolena ve směru špiček. Dolů pomalu, nahoru rychle.'],
  rdl: ['Romanian deadlift', 'Rumunský mrtvý tah', 'hamstrings', 'barbell', 2.5, 'Soft knees, push your hips back and slide the bar down your thighs until you feel the stretch. Back stays flat.', 'Lehce pokrčená kolena, boky dozadu, osa klouže po stehnech, dokud necítíš protažení. Záda rovná.'],
  dbrdl: ['Dumbbell Romanian deadlift', 'Rumunský mrtvý tah s jednoručkami', 'hamstrings', 'dumbbell', 2, 'Dumbbells along your thighs, hips back, flat back, stand up by squeezing your glutes.', 'Jednoručky podél stehen, boky dozadu, záda rovná, vstaň zatnutím hýždí.'],
  slhinge: ['Single-leg hip hinge', 'Předklon na jedné noze', 'hamstrings', 'none', 0, 'Stand on one leg, reach forward while the other leg goes back, keep your hips level. Reps per leg.', 'Stoj na jedné noze, předkloň se a druhou nohu natáhni dozadu, boky rovně. Opakování na nohu.'],
  hipthrust: ['Hip thrust', 'Hip thrust', 'glutes', 'barbell', 2.5, 'Upper back on a bench, bar on your hips. Push through your heels until your body is straight, pause at the top.', 'Horní část zad na lavici, osa na bocích. Tlač přes paty, dokud tělo není rovné, nahoře chvíli vydrž.'],
  bridge: ['Glute bridge', 'Glute bridge', 'glutes', 'none', 0, 'Lie on your back, feet close, lift your hips by squeezing your glutes, pause 1 second.', 'Lehni na záda, chodidla blízko, zvedni boky zatnutím hýždí, 1 vteřinu vydrž.'],
  bulgarian: ['Bulgarian split squat', 'Bulharský dřep', 'legs', 'dumbbell', 2, 'Back foot on a bench, go straight down until the back knee almost touches the floor. Reps per leg.', 'Zadní noha na lavici, jdi rovně dolů, až se zadní koleno skoro dotkne země. Opakování na nohu.'],
  dblunge: ['Dumbbell lunge', 'Výpady s jednoručkami', 'legs', 'dumbbell', 2, 'Step forward, both knees to about 90°, push back up. Reps per leg.', 'Krok vpřed, obě kolena do 90°, odraz zpět. Opakování na nohu.'],
  bwlunge: ['Lunge', 'Výpady', 'legs', 'none', 0, 'Step forward, lower the back knee towards the floor, push back up. Reps per leg.', 'Krok vpřed, zadní koleno k zemi, odraz zpět. Opakování na nohu.'],
  legext: ['Leg extension', 'Předkopávání', 'quads', 'machine', 5, 'Straighten your legs fully, squeeze for a second, lower slowly.', 'Propni nohy, vteřinu zatni, pomalu spusť.'],
  wallsit: ['Wall sit', 'Sed u zdi', 'quads', 'none', 0, 'Back against the wall, thighs level, hold.', 'Záda o zeď, stehna vodorovně, vydrž.', 1],
  legcurl: ['Leg curl', 'Zakopávání', 'hamstrings', 'machine', 5, 'Curl your heels towards your glutes, lower slowly.', 'Přitáhni paty k hýždím, pomalu spusť.'],
  slidecurl: ['Towel leg curl', 'Zakopávání na ručníku', 'hamstrings', 'none', 0, 'On your back, heels on a towel on a smooth floor, lift your hips and pull your heels in.', 'Na zádech, paty na ručníku na hladké podlaze, zvedni boky a přitáhni paty.'],
  calfm: ['Calf raise', 'Výpony', 'calves', 'machine', 5, 'Full stretch at the bottom, rise as high as you can, pause at the top.', 'Dole plně protáhni, vystoupej co nejvýš, nahoře vydrž.'],
  calfbw: ['Calf raise on a step', 'Výpony na schodu', 'calves', 'none', 0, 'Balls of your feet on a step, heels low, then rise high. Slowly.', 'Špičky na schodu, paty dolů, pak vysoko nahoru. Pomalu.'],
  bench: ['Bench press', 'Bench press', 'chest', 'barbell', 2.5, 'Shoulder blades back and down, bar to the lower chest, press up and slightly back.', 'Lopatky dozadu a dolů, osa ke spodní části hrudníku, tlač nahoru a mírně dozadu.'],
  dbbench: ['Dumbbell bench press', 'Tlaky s jednoručkami na lavici', 'chest', 'dumbbell', 2, 'Dumbbells at chest level, elbows at about 45°, press up until your arms are straight.', 'Jednoručky u hrudníku, lokty asi 45°, tlač nahoru do propnutí.'],
  machpress: ['Chest press machine', 'Tlaky na hrudník na stroji', 'chest', 'machine', 5, 'Handles at chest height, press out, slow on the way back.', 'Madla ve výšce hrudníku, vytlač, zpět pomalu.'],
  pushup: ['Push-up', 'Kliky', 'chest', 'none', 0, 'Body in a straight line, chest to the floor, elbows at about 45°. Too hard: hands on a bench.', 'Tělo v rovině, hrudník k zemi, lokty asi 45°. Moc těžké: ruce na lavici.'],
  incdb: ['Incline dumbbell press', 'Šikmé tlaky s jednoručkami', 'chest', 'dumbbell', 2, 'Bench at about 30°, press the dumbbells up over your upper chest.', 'Lavice asi 30°, tlač jednoručky nad horní část hrudníku.'],
  declpush: ['Feet-up push-up', 'Kliky s nohama nahoře', 'chest', 'none', 0, 'Feet on a chair or bed, hands on the floor, chest down between your hands.', 'Nohy na židli nebo posteli, ruce na zemi, hrudník dolů mezi ruce.'],
  ohp: ['Overhead press', 'Tlak nad hlavu s osou', 'shoulders', 'barbell', 2.5, 'Squeeze glutes and core, press the bar straight up, head through at the top.', 'Zatni hýždě a břicho, tlač osu rovně nahoru, nahoře hlava mezi ruce.'],
  dbohp: ['Dumbbell shoulder press', 'Tlaky s jednoručkami nad hlavu', 'shoulders', 'dumbbell', 2, 'Seated or standing, dumbbells at ear height, press up without arching your back.', 'Vsedě nebo ve stoje, jednoručky u uší, tlač nahoru bez prohnutí zad.'],
  pikepush: ['Pike push-up', 'Pike kliky', 'shoulders', 'none', 0, 'Hips high like an upside-down V, lower your head towards the floor between your hands.', 'Boky vysoko jako obrácené V, spouštěj hlavu k zemi mezi ruce.'],
  row: ['Barbell row', 'Přítahy osy v předklonu', 'back', 'barbell', 2.5, 'Lean forward with a flat back, pull the bar to your belly, squeeze your shoulder blades.', 'Předklon s rovnými zády, přitáhni osu k břichu, stáhni lopatky.'],
  cablerow: ['Seated cable row', 'Přítahy kladky vsedě', 'back', 'cable', 5, 'Sit tall, pull the handle to your belly, elbows close, slow on the way back.', 'Seď zpříma, přitáhni madlo k břichu, lokty u těla, zpět pomalu.'],
  dbrow: ['One-arm dumbbell row', 'Přítah jednoručky', 'back', 'dumbbell', 2, 'Hand and knee on a bench, pull the dumbbell to your hip. Reps per arm.', 'Ruka a koleno na lavici, přitáhni jednoručku k boku. Opakování na ruku.'],
  invrow: ['Table row', 'Přítahy pod stolem', 'back', 'none', 0, 'Lie under a sturdy table, hold the edge, pull your chest up with a straight body.', 'Lehni pod pevný stůl, chyť hranu a přitáhni hrudník s rovným tělem.'],
  latpd: ['Lat pulldown', 'Stahování kladky', 'back', 'cable', 5, 'Pull the bar to your upper chest, elbows down and back, slow on the way up.', 'Stáhni tyč k horní části hrudníku, lokty dolů a dozadu, nahoru pomalu.'],
  pullup: ['Pull-up', 'Shyby', 'back', 'bar', 0, 'Hang with straight arms, pull until your chin is over the bar. Too hard: slow lowering only.', 'Vis s propnutýma rukama, přitáhni bradu nad hrazdu. Moc těžké: jen pomalé spouštění.'],
  lateral: ['Lateral raise', 'Upažování s jednoručkami', 'shoulders', 'dumbbell', 1, 'Raise the dumbbells to the sides to shoulder height, slightly bent elbows, slow down.', 'Zvedni jednoručky do stran do výšky ramen, lokty lehce pokrčené, dolů pomalu.'],
  ytraise: ['Prone Y raise', 'Zvedání rukou do Y vleže', 'shoulders', 'none', 0, 'Lie face down, arms in a Y, lift them with thumbs up and hold 2 seconds.', 'Lehni na břicho, ruce do Y, zvedni je palci nahoru a 2 vteřiny vydrž.'],
  curl: ['Dumbbell curl', 'Bicepsový zdvih s jednoručkami', 'biceps', 'dumbbell', 1, 'Elbows by your sides, curl up, lower slowly all the way.', 'Lokty u těla, zvedni, pomalu spusť až dolů.'],
  cablecurl: ['Cable curl', 'Bicepsový zdvih na kladce', 'biceps', 'cable', 2.5, 'Elbows still, curl the bar up, slow on the way down.', 'Lokty na místě, přitáhni tyč, dolů pomalu.'],
  pushdown: ['Triceps pushdown', 'Stahování kladky na triceps', 'triceps', 'cable', 2.5, 'Elbows by your sides, push down until your arms are straight.', 'Lokty u těla, tlač dolů do propnutí.'],
  ohext: ['Overhead triceps extension', 'Tricepsový tlak za hlavou', 'triceps', 'dumbbell', 1, 'One dumbbell in both hands behind your head, straighten your arms up.', 'Jednoručka v obou rukou za hlavou, propni ruce nahoru.'],
  benchdip: ['Bench dip', 'Dipy o lavici', 'triceps', 'none', 0, 'Hands on a bench behind you, lower until your elbows are at 90°, push up.', 'Ruce na lavici za tebou, spusť do 90° v loktech, vytlač.'],
  facepull: ['Face pull', 'Face pull', 'shoulders', 'cable', 2.5, 'Rope at face height, pull towards your forehead, elbows high, squeeze.', 'Lano ve výšce obličeje, přitáhni k čelu, lokty vysoko, zatni.'],
  revfly: ['Reverse fly', 'Rozpažování v předklonu', 'shoulders', 'dumbbell', 1, 'Lean forward, raise light dumbbells out to the sides, squeeze your upper back.', 'Předklon, zvedni lehké jednoručky do stran, stáhni horní část zad.'],
  hangleg: ['Hanging knee raise', 'Přitahování kolen ve visu', 'core', 'bar', 0, 'Hang from a bar, pull your knees up to your chest without swinging.', 'Vis na hrazdě, přitáhni kolena k hrudníku bez houpání.'],
  deadbug: ['Dead bug', 'Dead bug', 'core', 'none', 0, 'On your back, lower opposite arm and leg slowly while your lower back stays on the floor. Reps per side.', 'Na zádech pomalu spouštěj opačnou ruku a nohu, bedra zůstávají na zemi. Opakování na stranu.'],
  plank: ['Plank', 'Plank', 'core', 'none', 0, 'Elbows under shoulders, body straight, squeeze glutes and belly, hold.', 'Lokty pod rameny, tělo rovně, zatni hýždě a břicho, vydrž.', 1],
};
const MUSCLE = { legs: ['Legs', 'Nohy'], quads: ['Quads', 'Přední stehna'], hamstrings: ['Hamstrings', 'Zadní stehna'], glutes: ['Glutes', 'Hýždě'], calves: ['Calves', 'Lýtka'], chest: ['Chest', 'Hrudník'], shoulders: ['Shoulders', 'Ramena'], back: ['Back', 'Záda'], biceps: ['Biceps', 'Biceps'], triceps: ['Triceps', 'Triceps'], core: ['Core', 'Střed těla'] };
const PATTERN = {
  squat: ['bsquat', 'legpress', 'gsquat', 'bwsquat'], hinge: ['rdl', 'dbrdl', 'slhinge'], lunge: ['bulgarian', 'dblunge', 'bwlunge'], glute: ['hipthrust', 'bridge'],
  quad: ['legext', 'wallsit'], ham: ['legcurl', 'slidecurl', 'dbrdl'], calf: ['calfm', 'calfbw'], hpush: ['bench', 'dbbench', 'machpress', 'pushup'], ipush: ['incdb', 'declpush'],
  vpush: ['ohp', 'dbohp', 'pikepush'], hpull: ['row', 'cablerow', 'dbrow', 'invrow'], vpull: ['latpd', 'pullup', 'invrow'], lat: ['lateral', 'ytraise'], bi: ['curl', 'cablecurl'],
  tri: ['pushdown', 'ohext', 'benchdip'], rear: ['facepull', 'revfly', 'ytraise'], core: ['hangleg', 'deadbug', 'plank'],
};
const exName = id => EX[id] ? L2(EX[id][0], EX[id][1]) : id;
const exEq = (id, eqs) => EX[id] && eqs.includes(EX[id][3]);
const woEquip = P => P.equip === 'gym' ? ['barbell', 'dumbbell', 'machine', 'cable', 'bar', 'none'] : P.equip === 'home' ? ['dumbbell', 'none', ...(P.bar ? ['bar'] : [])] : ['none', ...(P.bar ? ['bar'] : [])];

/* ---------- Program templates ---------- */
// slot: [pattern, sets, low reps, high reps, rest seconds, use the n-th fitting exercise]
const TPL = {
  fbA: [['Full body A', 'Celé tělo A'], [['squat', 3, 6, 10, 150], ['hpush', 3, 6, 10, 150], ['hpull', 3, 8, 12, 120], ['lat', 2, 12, 15, 60], ['core', 2, 8, 12, 60]]],
  fbB: [['Full body B', 'Celé tělo B'], [['hinge', 3, 6, 10, 150], ['vpush', 3, 6, 10, 120], ['vpull', 3, 8, 12, 120], ['lunge', 2, 8, 12, 90], ['bi', 2, 10, 15, 60]]],
  fbC: [['Full body C', 'Celé tělo C'], [['squat', 3, 8, 12, 120, 1], ['ipush', 3, 8, 12, 120], ['hpull', 3, 8, 12, 120, 1], ['glute', 2, 8, 12, 90], ['tri', 2, 10, 15, 60], ['calf', 2, 10, 15, 60]]],
  upA: [['Upper A', 'Horní polovina A'], [['hpush', 3, 6, 10, 150], ['hpull', 3, 6, 10, 120], ['vpush', 2, 8, 12, 120], ['vpull', 3, 8, 12, 120], ['lat', 2, 12, 15, 60], ['tri', 2, 10, 15, 60]]],
  loA: [['Lower A', 'Dolní polovina A'], [['squat', 3, 6, 10, 150], ['hinge', 3, 8, 10, 150], ['lunge', 2, 10, 12, 90], ['ham', 2, 10, 15, 60], ['calf', 3, 10, 15, 60], ['core', 2, 8, 12, 60]]],
  upB: [['Upper B', 'Horní polovina B'], [['vpush', 3, 6, 10, 150], ['vpull', 3, 6, 10, 120], ['ipush', 3, 8, 12, 120], ['hpull', 3, 8, 12, 120, 1], ['bi', 2, 10, 15, 60], ['rear', 2, 12, 15, 60]]],
  loB: [['Lower B', 'Dolní polovina B'], [['hinge', 3, 5, 8, 150], ['squat', 3, 8, 12, 120, 1], ['glute', 3, 8, 12, 90], ['quad', 2, 10, 15, 60], ['calf', 3, 10, 15, 60], ['core', 2, 8, 12, 60]]],
  push: [['Push', 'Tlaky'], [['hpush', 3, 6, 10, 150], ['vpush', 3, 8, 10, 120], ['ipush', 2, 8, 12, 90], ['lat', 3, 12, 15, 60], ['tri', 3, 10, 15, 60]]],
  pull: [['Pull', 'Přítahy'], [['vpull', 3, 6, 10, 150], ['hpull', 3, 8, 12, 120], ['rear', 2, 12, 15, 60], ['bi', 3, 10, 15, 60], ['core', 2, 8, 12, 60]]],
  legs: [['Legs', 'Nohy'], [['squat', 3, 6, 10, 150], ['hinge', 3, 8, 10, 150], ['lunge', 2, 10, 12, 90], ['ham', 2, 10, 15, 60], ['calf', 3, 10, 15, 60]]],
};
const SPLITS = { 2: ['fbA', 'fbB'], 3: ['fbA', 'fbB', 'fbC'], 4: ['upA', 'loA', 'upB', 'loB'], 5: ['upA', 'loA', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] };
const DEFAULT_DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
function buildSession(key, P) {
  const [name, slots] = TPL[key], eqs = woEquip(P), used = new Set();
  const max = P.minutes <= 30 ? 4 : P.minutes <= 45 ? 5 : 6;
  const out = [];
  for (const [pat, sets, lo, hi, rest, nth = 0] of slots) {
    if (out.length >= max) break;
    const fit = PATTERN[pat].filter(id => exEq(id, eqs));
    if (!fit.length) continue;
    const pick = fit.filter(id => !used.has(id))[Math.min(nth, fit.filter(id => !used.has(id)).length - 1)] || fit[0];
    used.add(pick);
    const timed = EX[pick][7];
    out.push({ ex: pick, pat, sets: P.exp === 'new' ? Math.min(sets, 3) : sets, lo: timed ? 30 : lo, hi: timed ? 60 : hi, rest });
  }
  return { key, name, slots: out };
}
function buildProgram(P) {
  return { ...P, created: dkey(), sessions: SPLITS[P.days].map(k => buildSession(k, P)) };
}

// Changing the program keeps its start, the muscle/strength focus and the exercises you swapped (when they still fit your equipment).
function keepProgramChoices(old, P) {
  P.created = old.created;
  const plain = buildProgram(old), eqs = woEquip(P);
  old.sessions.forEach((s, si) => s.slots.forEach((sl, j) => {
    const first = plain.sessions[si]?.slots[j];
    if (!first || first.pat !== sl.pat || first.ex === sl.ex || !exEq(sl.ex, eqs)) return; // not swapped, or no longer possible
    P.sessions.filter(x => x.key === s.key).forEach(x => { const y = x.slots.find(z => z.pat === sl.pat && z.ex === first.ex) || x.slots.find(z => z.pat === sl.pat); if (y && !x.slots.some(z => z.ex === sl.ex)) y.ex = sl.ex; });
  }));
  if (old.focus) { P.focus = old.focus; applyFocus(P); }
}

/* ---------- State ---------- */
const tr2 = () => { state.training ||= { prog: null, next: 0, logs: {}, last: {}, best: {}, run: null, voice: true, active: null }; return state.training; };
const progWeek = () => { const p = tr2().prog; return p ? Math.floor(daysBetween(p.created, dkey()) / 7) + 1 : 0; };
const isDeload = () => progWeek() > 0 && progWeek() % 6 === 0;
const nextSession = () => { const T = tr2(); return T.prog ? T.prog.sessions[T.next % T.prog.sessions.length] : null; };
const e1rm = (kg, reps) => kg * (1 + Math.min(reps, 12) / 30);
const woNum = v => String(round(v, 2)).replace('.', LANG === 'cs' ? ',' : '.');

// Put the program's days into your usual week, so calories follow the training days. Weeks you planned yourself
// (this one and later) follow too. A session that stays on its day keeps its place, so days already ticked off stay right.
function syncWeek(P) {
  const n = nut(), p = n.profile || (n.profile = {}), w = p.week || { days: null, life: state.trainer?.life || 'light', sessions: [] }, run = tr2().run?.on ? tr2().run.days : [];
  const put = (day, mine, on, s) => { const i = day.findIndex(mine); if (on && i >= 0) Object.assign(day[i], s); else if (on) day.push(s); else if (i >= 0) day.splice(i, 1); };
  const fit = days => Array.from({ length: 7 }, (_, i) => {
    const day = (days?.[i] || []).map(s => ({ ...s }));
    put(day, s => s.a === 'gym', P.weekdays.includes(i), { a: 'gym', min: P.minutes, lv: 1 });
    put(day, s => s.a === 'run' && s.prog, run.includes(i), { a: 'run', min: runPlanMin(), lv: 0, prog: 1 });
    return day;
  });
  w.days = fit(w.days);
  p.week = w;
  for (const [wk, W] of Object.entries(state.weeks || {})) if (wk >= weekStart() && W.training) W.training = fit(W.training);
}

/* ---------- Progression ---------- */
// What to do today on an exercise, from last time: same weight and more reps, +1 step when every set hit the top
// of the range with reps to spare, back 10 % after two sessions under the range. Deload week: lighter, fewer sets.
function suggest(slot) {
  const L = tr2().last[slot.ex], step = EX[slot.ex][4], timed = EX[slot.ex][7];
  let kg = L?.kg ?? null, reps = slot.hi, note = '', dir = 0;
  if (!L) note = step ? L2(`First time: pick a weight you can lift ${slot.hi}× with 2–3 reps left.`, `Poprvé: vyber váhu, se kterou zvládneš ${slot.hi}× a 2–3 opakování ti zbydou.`) : '';
  else if (!step) {
    const min = Math.min(...L.reps);
    reps = Math.min(slot.hi, min + (min >= slot.lo ? 1 : 0));
    note = min >= slot.hi ? L2(timed ? 'You hold the full time: add 10 seconds or make it harder.' : 'You hit the top of the range: slow down the reps or try a harder version.', timed ? 'Vydržíš celou dobu: přidej 10 vteřin nebo to ztiž.' : 'Zvládáš horní hranici: zpomal opakování nebo zkus těžší variantu.') : L2(`Last time ${L.reps.join(', ')}. Beat it by one.`, `Minule ${L.reps.join(', ')}. Překonej to o jedno.`);
  } else {
    const top = L.reps.every(r => r >= slot.hi) && L.rir.every(x => x == null || x >= 1);
    const under = L.reps.some(r => r < slot.lo);
    if (top) { kg = L.kg + step; reps = slot.lo; dir = 1; note = L2(`+${woNum(step)} kg: you hit ${L.reps.length}×${slot.hi} last time.`, `+${woNum(step)} kg: minule jsi dal ${L.reps.length}×${slot.hi}.`); }
    else if (under && (L.fails || 0) >= 1) { kg = Math.max(step, Math.round(L.kg * 0.9 / step) * step); dir = -1; note = L2('Two hard sessions in a row: 10 % lighter, build back up.', 'Dva těžké tréninky za sebou: o 10 % lehčí, postupně zpět.'); }
    else { reps = Math.min(slot.hi, Math.max(...L.reps) + 1); note = L2(`Same weight, aim for ${slot.lo}–${slot.hi} reps (last ${L.reps.join(', ')}).`, `Stejná váha, cíl ${slot.lo}–${slot.hi} opakování (minule ${L.reps.join(', ')}).`); }
  }
  let sets = slot.sets;
  if (isDeload()) { sets = Math.max(1, sets - 1); if (kg) kg = Math.round(kg * 0.9 / (step || 1)) * (step || 1); note = L2('Deload week: lighter and one set less, so you recover and come back stronger.', 'Odlehčovací týden: lehčí a o sérii méně, abys zregeneroval a vrátil se silnější.'); dir = 0; }
  return easeSuggestion({ kg, reps, sets, note, dir }, slot); // readiness, sore spots, sickness (recovery.js)
}
// Plates on each side of a 20 kg bar.
function plates(kg) {
  let side = (kg - 20) / 2;
  if (side < 0) return null;
  const out = [];
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return side > 0.01 ? null : out;
}
const warmupSets = kg => kg >= 40 ? [[20, 10], [Math.round(kg * 0.5 / 2.5) * 2.5, 6], [Math.round(kg * 0.7 / 2.5) * 2.5, 4], [Math.round(kg * 0.85 / 2.5) * 2.5, 2]].filter(([w], i, a) => i === 0 || w > a[i - 1][0]) : [];

/* ---------- Voice cues and beeps ---------- */
let woAudio = null;
function beep(ms = 180, f = 880) {
  try { woAudio ||= new (window.AudioContext || window.webkitAudioContext)(); const o = woAudio.createOscillator(), g = woAudio.createGain(); o.frequency.value = f; o.connect(g); g.connect(woAudio.destination); g.gain.value = 0.15; o.start(); o.stop(woAudio.currentTime + ms / 1000); } catch {}
}
function say(text) {
  navigator.vibrate?.([120, 60, 120]);
  if (tr2().voice === false) return;
  if (fmx()) { fcall('speak', { text, lang: qLang() }).catch(() => beep()); return; } // the Android app: the phone's own voice
  try {
    if (!window.speechSynthesis) { beep(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = LANG === 'cs' ? 'cs-CZ' : 'en-GB'; u.rate = 1.02;
    speechSynthesis.speak(u);
  } catch { beep(); }
}
// The screen stays on while a workout, stretching, run or breathing page is open. Android drops the lock when you leave
// the app, so it is asked for again when you come back.
let wakeLock = null, wakeWant = false;
async function keepAwake(on) {
  wakeWant = on;
  try {
    if (!on) { const l = wakeLock; wakeLock = null; await l?.release(); return; }
    if (wakeLock) return;
    const l = await navigator.wakeLock?.request('screen');
    if (!l) return;
    if (!wakeWant || wakeLock) { l.release(); return; } // you left meanwhile
    wakeLock = l; l.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; });
  } catch { /* not allowed right now */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wakeWant) keepAwake(true); });
window.addEventListener('hashchange', () => { if (wakeWant && !['workout', 'play', 'run', 'breathe'].includes(route())) keepAwake(false); });

/* ---------- Program page ---------- */
let progEdit = null;
function progFresh() {
  const T = state.trainer || {}, P = tr2().prog || {}, days = P.days || T.days || 3;
  return { days, weekdays: P.weekdays || DEFAULT_DAYS[days], minutes: P.minutes || T.minutes || 60, equip: P.equip || T.equip || 'gym', exp: P.exp || T.exp || 'some', bar: !!P.bar,
    run: !!tr2().run?.on, runDays: tr2().run?.days || [] };
}
const runDefaultDays = wd => {
  const free = [0, 1, 2, 3, 4, 5, 6].filter(i => !wd.includes(i)), out = [];
  free.forEach(i => { if (out.length < 3 && (!out.length || i - out.at(-1) >= 2)) out.push(i); }); // spaced out where possible
  free.forEach(i => { if (out.length < 3 && !out.includes(i)) out.push(i); });
  return out.sort();
};
function progSetupView() {
  const e = progEdit, wkOk = e.weekdays.length === e.days;
  const chip = (k, v, label) => `<button type="button" class="tr-opt ${e[k] === v ? 'on' : ''}" data-action="pg-set" data-k="${k}" data-v="${v}"><b>${label}</b></button>`;
  const dayChips = (k, max) => `<div class="wo-days">${WKD.map((_, i) => `<button type="button" class="${e[k].includes(i) ? 'on' : ''} ${k === 'runDays' && e.weekdays.includes(i) ? 'lift' : ''}" data-action="pg-day" data-k="${k}" data-i="${i}">${wdShort(i)}</button>`).join('')}</div>`;
  return `<div class="pl no-tr">
    <div class="pl-top"><button class="icon-btn" data-action="pg-cancel" aria-label="${L2('Back', 'Zpět')}">${icon('left')}</button><span class="small muted">${L2('Training program', 'Tréninkový program')}</span></div>
    <h1 class="pl-q" style="margin-top:10px">${L2('Set up your training', 'Nastav si trénink')}</h1>
    <div class="fr-group">${L2('Days a week', 'Dní v týdnu')}</div>
    <div class="tr-opts tr-n">${[2, 3, 4, 5, 6].map(n => chip('days', n, String(n))).join('')}</div>
    <div class="fr-group">${L2('Which days', 'Které dny')} <span class="${wkOk ? 'muted' : 'tr-warn'}">· ${e.weekdays.length}/${e.days}</span></div>
    ${dayChips('weekdays')}
    <div class="fr-group">${L2('Minutes per workout', 'Minut na trénink')}</div>
    <div class="tr-opts tr-n">${[30, 45, 60, 75, 90].map(n => chip('minutes', n, String(n))).join('')}</div>
    <div class="fr-group">${L2('Where', 'Kde')}</div>
    <div class="tr-opts">${Object.entries(TR_EQUIP).map(([k, x]) => chip('equip', k, `${x[0]} ${L2(x[1], x[2])}`)).join('')}</div>
    ${e.equip !== 'gym' ? `<label class="wo-check"><input type="checkbox" data-pg="bar" ${e.bar ? 'checked' : ''}> ${L2('I have a pull-up bar', 'Mám hrazdu')}</label>` : ''}
    <div class="fr-group">${L2('Experience', 'Zkušenosti')}</div>
    <div class="tr-opts">${Object.entries(TR_EXP).map(([k, x]) => chip('exp', k, L2(x[0], x[1]))).join('')}</div>
    <div class="card wo-runset">
      <label class="wo-check"><input type="checkbox" data-pg="run" ${e.run ? 'checked' : ''}> <b>🏃 ${L2('Add a beginner running plan', 'Přidat běžecký plán pro začátečníky')}</b></label>
      <p class="small muted" style="margin:4px 0 0">${L2('3 runs a week, walk/run intervals growing to 30 minutes of running in 8 weeks.', '3 běhy týdně, intervaly chůze a běhu až k 30 minutám běhu za 8 týdnů.')}</p>
      ${e.run ? `<div class="fr-group" style="margin-top:10px">${L2('Run days (best on days without lifting)', 'Dny běhu (nejlépe bez posilování)')} · ${e.runDays.length}/3</div>${dayChips('runDays')}` : ''}
    </div>
    <button class="btn primary pl-next" data-action="pg-save" ${wkOk && (!e.run || e.runDays.length === 3) ? '' : 'disabled'}>${tr2().prog ? L2('Save program', 'Uložit program') : L2('Create my program', 'Vytvořit program')}</button>
  </div>`;
}
views.program = () => {
  const T = tr2();
  if (progEdit) return progSetupView();
  if (!T.prog) { progEdit = progFresh(); return progSetupView(); }
  const P = T.prog, ns = nextSession(), wk = progWeek();
  const sched = WKD.map((_, i) => { const lift = P.weekdays.includes(i), run = T.run?.on && T.run.days.includes(i); return `<div class="wo-sd ${lift || run ? 'on' : ''}"><span>${wdShort(i)}</span><i>${lift ? '🏋️' : run ? '🏃' : '·'}</i></div>`; }).join('');
  return `<div class="no-tr">${p2Head(L2('Training', 'Trénink'), `<button class="chip-btn" data-action="pg-edit">${icon('edit')} ${L2('Change', 'Změnit')}</button>`)}
  <div class="card wo-next">
    <div class="row" style="flex-wrap:nowrap;gap:10px">${icBubble('barbell', '#ff8a3d')}<div style="flex:1;min-width:0"><span class="small muted">${L2('Next workout', 'Další trénink')} · ${L2('week', 'týden')} ${wk}${isDeload() ? ` · <b style="color:var(--cy, #3dd9ff)">${L2('deload', 'odlehčení')}</b>` : ''}</span><b class="wo-nn">${L2(...ns.name)}</b><span class="small muted">${ns.slots.length} ${L2('exercises', 'cviků')} · ~${P.minutes} min</span></div></div>
    <button class="btn primary wo-go" data-action="wo-start">${T.active ? L2('Continue workout', 'Pokračovat v tréninku') : L2('Start workout', 'Začít trénink')}</button>
  </div>
  <div class="card wo-week"><div class="wo-sched">${sched}</div>
    <p class="small muted" style="margin:8px 0 0">${L2(`Week ${wk % 6 || 6} of 6 · every 6th week is lighter so you recover.`, `Týden ${wk % 6 || 6} ze 6 · každý 6. týden je lehčí, abys zregeneroval.`)}</p></div>
  ${T.run?.on ? runCard() : ''}
  ${smartCard()}
  <div class="set-h p2-sec">${L2('Your workouts', 'Tvoje tréninky')}</div>
  ${P.sessions.map((s, si) => `<details class="card fold wo-sess" ${si === T.next % P.sessions.length ? 'open' : ''}><summary><h2>${L2(...s.name)}</h2>${si === T.next % P.sessions.length ? `<span class="small" style="color:var(--accent)">${L2('next', 'další')}</span>` : ''}<span class="spacer"></span>${icon('right', 'chev')}</summary>
    <div class="fold-body">${s.slots.map((sl, j) => { const L = T.last[sl.ex]; return `<button type="button" class="wo-exr" data-action="ex-info" data-s="${si}" data-j="${j}"><span><b>${exName(sl.ex)}</b><small class="muted">${sl.sets}× ${sl.lo}–${sl.hi}${EX[sl.ex][7] ? ' s' : ''} · ${L2(...MUSCLE[EX[sl.ex][2]])}</small></span><span class="small muted num">${L?.kg ? woNum(L.kg) + ' kg' : ''}</span>${icon('right', 'chev')}</button>`; }).join('')}</div></details>`).join('')}
  <div class="set-h p2-sec">${L2('Stretching', 'Protažení')}</div>
  ${linkCard({ ic: 'stretch', c: '#8b87f7', title: L2('Stretching and mobility', 'Protažení a mobilita'), sub: L2('Routines for posture, hips, back and before bed', 'Sestavy na držení těla, kyčle, záda a před spaním'), href: '#stretch' })}
  <div class="card wo-set"><span style="flex:1">${L2('Voice cues', 'Hlasové pokyny')}<br><span class="small muted">${L2('Rest over, next stretch, run/walk', 'Konec pauzy, další cvik, běh/chůze')}</span></span><button class="wo-tg ${T.voice !== false ? 'on' : ''}" data-action="wo-voice" aria-label="${L2('Voice cues', 'Hlasové pokyny')}"><i></i></button></div>
  ${Object.keys(T.best).length ? `<div class="set-h p2-sec">${L2('Best lifts', 'Nejlepší výkony')}</div><div class="card wo-best">${Object.entries(T.best).sort((a, b) => b[1].e - a[1].e).slice(0, 8).map(([id, b]) => `<div class="row"><span style="flex:1">${exName(id)}</span><span class="num">${woNum(b.kg)} kg × ${b.reps}</span><span class="small muted num" style="width:62px;text-align:right">${fmtDate(b.date, { day: 'numeric', month: 'numeric' })}</span></div>`).join('')}</div>` : ''}
  ${recoveryLink()}
  </div>`;
};
views.program.after = () => {
  $$('[data-pg]').forEach(c => c.addEventListener('change', () => {
    progEdit[c.dataset.pg] = c.checked;
    if (c.dataset.pg === 'run' && c.checked && !progEdit.runDays.length) progEdit.runDays = runDefaultDays(progEdit.weekdays);
    render();
  }));
};
Object.assign(actions, {
  'wo-program': () => { location.hash = '#program'; },
  'pg-edit': () => { progEdit = progFresh(); render(); scrollTo(0, 0); },
  'pg-cancel': () => { if (tr2().prog) { progEdit = null; render(); } else { progEdit = null; history.back(); } },
  'pg-set': d => { const k = d.k; progEdit[k] = ['days', 'minutes'].includes(k) ? +d.v : d.v; if (k === 'days') progEdit.weekdays = DEFAULT_DAYS[+d.v]; render(); },
  'pg-day': d => {
    const a = progEdit[d.k], i = +d.i, max = d.k === 'weekdays' ? progEdit.days : 3;
    progEdit[d.k] = a.includes(i) ? a.filter(x => x !== i) : a.length < max ? [...a, i].sort() : a;
    render();
  },
  'pg-save': () => {
    const e = progEdit, T = tr2(), old = T.prog;
    const nextKey = old?.sessions[T.next % old.sessions.length]?.key;
    T.prog = buildProgram({ days: e.days, weekdays: e.weekdays, minutes: e.minutes, equip: e.equip, exp: e.exp, bar: e.bar });
    if (old) keepProgramChoices(old, T.prog);
    T.next = Math.max(0, T.prog.sessions.findIndex(s => s.key === nextKey));
    T.run = e.run ? { on: true, days: e.runDays, idx: T.run?.idx || 0, log: T.run?.log || [] } : (T.run ? { ...T.run, on: false } : null);
    syncWeek(T.prog);
    progEdit = null; commit(); scrollTo(0, 0);
    toast(L2('Program ready ✓', 'Program je připravený ✓'));
  },
  'wo-voice': () => { const T = tr2(); T.voice = T.voice === false; commit(); if (T.voice) say(L2('Voice cues on', 'Hlasové pokyny zapnuté')); },
  'ex-info': d => { const sl = tr2().prog.sessions[+d.s].slots[+d.j]; exSheet(sl.ex, { s: +d.s, j: +d.j }); },
});

/* ---------- How-to and swap sheet ---------- */
function exSheet(id, where) {
  const dlg = $('#modal'), X = EX[id], P = tr2().prog, eqs = woEquip(P);
  const pat = where.slot?.pat || (where.s != null ? P.sessions[where.s].slots[where.j].pat : null);
  const alts = pat ? PATTERN[pat].filter(x => x !== id && exEq(x, eqs)) : [];
  dlg.innerHTML = `<div class="form wo-sheet no-tr">
    <h2>${exName(id)}</h2><span class="small muted">${L2(...MUSCLE[X[2]])}</span>
    <p class="wo-how">${L2(X[5], X[6])}</p>
    ${alts.length ? `<div class="fr-group">${where.active != null ? L2('Gym busy or no equipment? Swap for', 'Plno nebo chybí vybavení? Vyměň za') : L2('Swap for', 'Vyměnit za')}</div>
      <div class="wo-alts">${alts.map(a => `<div class="wo-alt"><span><b>${exName(a)}</b><small class="muted">${L2(...MUSCLE[EX[a][2]])}</small></span>
        ${where.active != null ? `<button type="button" class="chip-btn" data-swap="${a}" data-perm="0">${L2('Today', 'Dnes')}</button>` : ''}<button type="button" class="chip-btn" data-swap="${a}" data-perm="1">${where.active != null ? L2('Always', 'Vždy') : L2('Use', 'Použít')}</button></div>`).join('')}</div>` : ''}
    <div class="form-actions"><button type="button" class="btn primary" data-close>${L2('Close', 'Zavřít')}</button></div></div>`;
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.querySelectorAll('[data-swap]').forEach(b => b.addEventListener('click', () => {
    const to = b.dataset.swap, perm = b.dataset.perm === '1', T = tr2();
    if (where.active != null) {
      const a = T.active.exs[where.active], sl = a.slot;
      if (perm) P.sessions.forEach(s => s.slots.forEach(x => { if (x.ex === sl.ex && x.pat === sl.pat) x.ex = to; }));
      a.slot = { ...sl, ex: to }; a.sets = freshSets(a.slot);
    } else P.sessions[where.s].slots[where.j].ex = to;
    dlg.close(); commit(); toast(`${exName(to)} ✓`);
  }));
  if (!dlg.open) dlg.showModal();
}

/* ---------- Workout mode ---------- */
let restEnd = 0, restTimer = null, woTick = null, woFinish = null;
function freshSets(slot) {
  const sg = suggest(slot);
  return Array.from({ length: sg.sets }, () => ({ kg: sg.kg, reps: sg.reps, rir: null, done: false }));
}
function woStart() {
  const T = tr2(), mode = modeNow();
  if (mode === 'sick') { toast(L2('Sick mode is on: rest today. Turn it off on the Recovery page when you are well.', 'Je zapnutý režim nemoci: dnes odpočívej. Vypni ho na stránce Regenerace, až budeš v pořádku.'), 5000); return; }
  if (!T.prog) { location.hash = '#program'; return; }
  if (!T.active) {
    let s = nextSession();
    if (mode === 'travel') s = buildSession(s.key, { ...T.prog, equip: 'none', bar: false }); // exercises without equipment
    if (mode === 'busy') s = { ...s, slots: s.slots.slice(0, 4) }; // the 4 main exercises, about 30 minutes
    T.active = { si: T.next % T.prog.sessions.length, date: dkey(), started: Date.now(), cur: 0, warm: false, mode, light: isDeload() || comeback() || readyBand(readiness()) === 'rest',
      exs: s.slots.map(slot => ({ slot: { ...slot }, sets: freshSets(slot) })) };
    save();
  }
  woFinish = null; location.hash = '#workout';
}
const restLeft = () => Math.max(0, Math.round((restEnd - Date.now()) / 1000));
const mmss = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
function startRest(sec, label) {
  restEnd = Date.now() + sec * 1000;
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    const el = $('#wo-rest-t'), left = restLeft();
    if (el) el.textContent = mmss(left);
    if (left <= 0) { clearInterval(restTimer); restTimer = null; say(label); $('#wo-rest')?.classList.remove('on'); }
  }, 500);
}
function warmupFor(s) {
  const lower = s.slots.some(x => ['squat', 'hinge', 'lunge', 'glute', 'quad', 'ham', 'calf'].includes(x.pat)), upper = s.slots.some(x => ['hpush', 'vpush', 'hpull', 'vpull', 'ipush'].includes(x.pat));
  return [['jacks', 60], ['armcircle', 30], ['catcow', 40], ...(lower ? [['legswing', 40], ['hipcircle', 30], ['bwsquatw', 40], ['bridgew', 40]] : []), ...(upper ? [['scappush', 30], ['inchworm', 40]] : [])];
}
function cooldownFor(s) {
  const m = new Set(s.slots.map(x => EX[x.ex][2])), lower = ['legs', 'quads', 'hamstrings', 'glutes', 'calves'].some(x => m.has(x)), upper = ['chest', 'shoulders', 'back', 'triceps', 'biceps'].some(x => m.has(x));
  return [...(lower ? [['quadst', 40], ['hamst', 40], ['hipflex', 40], ['calfst', 40]] : []), ...(upper ? [['chestst', 40], ['crossbody', 40], ['tricepsst', 40]] : []), ['child', 45]];
}
views.workout = () => {
  const T = tr2(), A = T.active;
  if (woFinish) return woSummary();
  if (!A) return `<div class="card">${emptyState({ emoji: '🏋️', title: L2('No workout running', 'Neběží žádný trénink'), action: 'wo-start', label: L2('Start the next workout', 'Začít další trénink') })}</div>`;
  const S = T.prog.sessions[A.si], x = A.exs[A.cur], sl = x.slot, X = EX[sl.ex], sg = suggest(sl), timed = X[7];
  const doneSets = A.exs.reduce((s, e) => s + e.sets.filter(z => z.done).length, 0), allSets = A.exs.reduce((s, e) => s + e.sets.length, 0);
  const first = x.sets[0]?.kg, isBar = X[3] === 'barbell', pl = isBar && first ? plates(first) : null, wu = A.cur === A.exs.findIndex(e => EX[e.slot.ex][4] && ['barbell', 'dumbbell', 'machine'].includes(EX[e.slot.ex][3])) && first ? warmupSets(first) : [];
  return `<div class="wo no-tr">
    <div class="pl-top"><button class="icon-btn" data-action="wo-leave" aria-label="${L2('Leave', 'Odejít')}">${icon('left')}</button><span class="small muted">${L2(...S.name)}</span><span class="spacer"></span><b class="num wo-el" id="wo-el">${mmss(Math.floor((Date.now() - A.started) / 1000))}</b></div>
    <div class="wo-prog">${A.exs.map((e, i) => `<button class="${e.sets.every(z => z.done) ? 'done' : ''} ${i === A.cur ? 'cur' : ''}" data-action="wo-go" data-i="${i}" aria-label="${exName(e.slot.ex)}"></button>`).join('')}</div>
    ${!A.warm ? `<div class="card wo-warm"><div class="row" style="flex-wrap:nowrap;gap:8px"><span>🔥</span><b style="flex:1">${L2('Warm-up first', 'Nejdřív rozcvička')} · ~${Math.round(warmupFor(S).reduce((s, w) => s + w[1], 0) / 60)} min</b></div>
      <div class="row" style="gap:8px;margin-top:8px;flex-wrap:nowrap"><button class="btn primary sm" style="flex:1" data-action="wo-warm">${icon('play')} ${L2('Start warm-up', 'Spustit rozcvičku')}</button><button class="btn ghost sm" data-action="wo-warm-skip">${L2('Skip', 'Přeskočit')}</button></div></div>` : ''}
    <div class="wo-exh"><span class="small muted">${A.cur + 1}/${A.exs.length} · ${L2(...MUSCLE[X[2]])}</span><h1 class="wo-exn">${exName(sl.ex)}</h1>
      <div class="row wo-tools"><button class="chip-btn" data-action="voice-log" data-id="workout">${icon('mic')} ${L2('Say it', 'Řekni')}</button><button class="chip-btn" data-action="wo-how">${L2('How to', 'Jak na to')}</button><button class="chip-btn" data-action="wo-swap">${icon('swap')} ${L2('Swap', 'Vyměnit')}</button></div></div>
    ${sg.note ? `<div class="wo-sug ${sg.dir > 0 ? 'up' : sg.dir < 0 ? 'down' : ''}">${sg.dir > 0 ? '↑ ' : sg.dir < 0 ? '↓ ' : ''}${sg.note}</div>` : ''}
    ${pl ? `<div class="wo-plates"><span class="small muted">${L2('Per side', 'Na stranu')}</span>${pl.length ? pl.map(p => `<i class="p${String(p).replace('.', '_')}">${woNum(p)}</i>`).join('') : `<span class="small">${L2('empty bar', 'prázdná osa')}</span>`}<span class="small muted">+ ${L2('20 kg bar', 'osa 20 kg')}</span></div>` : ''}
    ${wu.length ? `<details class="wo-wu"><summary class="small">${L2('Warm-up sets', 'Zahřívací série')} · ${wu.map(([w, r]) => `${woNum(w)}×${r}`).join(' · ')}</summary></details>` : ''}
    <div class="wo-sets">
      <div class="wo-sr wo-sh"><span>${L2('Set', 'Série')}</span><span>${X[4] ? 'kg' : ''}</span><span>${timed ? L2('sec', 's') : L2('Reps', 'Opak.')}</span><span></span></div>
      ${x.sets.map((z, i) => `<div class="wo-sr ${z.done ? 'done' : ''}"><span class="num">${i + 1}</span>
        ${X[4] ? `<input inputmode="decimal" data-set="${i}" data-f="kg" value="${z.kg != null ? woNum(z.kg) : ''}" placeholder="kg">` : '<span class="muted">—</span>'}
        <input inputmode="numeric" data-set="${i}" data-f="reps" value="${z.reps ?? ''}">
        <button class="wo-ck" data-action="wo-tick" data-i="${i}" aria-label="${L2('Done', 'Hotovo')}">${z.done ? icon('check') : ''}</button></div>
        ${z.done ? `<div class="wo-rir">${[[3, L2('Easy', 'Lehké')], [1.5, L2('Good', 'Akorát')], [0, L2('Max', 'Na max')]].map(([v, l]) => `<button class="${z.rir === v ? 'on' : ''}" data-action="wo-rir" data-i="${i}" data-v="${v}">${l}</button>`).join('')}</div>` : ''}`).join('')}
      <button class="wd-add" data-action="wo-addset">${icon('plus')} ${L2('Add set', 'Přidat sérii')}</button>
    </div>
    <div class="wo-nav">
      <button class="btn ghost" data-action="wo-go" data-i="${A.cur - 1}" ${A.cur ? '' : 'disabled'}>‹ ${L2('Back', 'Zpět')}</button>
      ${A.cur < A.exs.length - 1 ? `<button class="btn primary" data-action="wo-go" data-i="${A.cur + 1}">${L2('Next exercise', 'Další cvik')} ›</button>` : `<button class="btn primary" data-action="wo-finish">${L2('Finish workout', 'Dokončit trénink')}</button>`}
    </div>
    <p class="small muted" style="text-align:center">${doneSets}/${allSets} ${L2('sets done', 'sérií hotovo')}</p>
    <div class="wo-rest ${restLeft() > 0 ? 'on' : ''}" id="wo-rest"><span>${L2('Rest', 'Pauza')}</span><b class="num" id="wo-rest-t">${mmss(restLeft())}</b><button class="chip-btn" data-action="wo-rest-add">+30 s</button><button class="chip-btn" data-action="wo-rest-skip">${L2('Skip', 'Přeskočit')}</button></div>
  </div>`;
};
views.workout.after = () => {
  clearInterval(woTick);
  woTick = setInterval(() => { const el = $('#wo-el'), A = tr2().active; if (!el || !A) { clearInterval(woTick); return; } el.textContent = mmss(Math.floor((Date.now() - A.started) / 1000)); }, 1000);
  $$('.wo-sets input[data-set]').forEach(inp => inp.addEventListener('input', () => {
    const z = tr2().active.exs[tr2().active.cur].sets[+inp.dataset.set];
    z[inp.dataset.f] = num(inp.value); save();
  }));
  keepAwake(true);
};
function woSave() {
  const T = tr2(), A = T.active, S = T.prog.sessions[A.si], min = Math.max(1, Math.round((Date.now() - A.started) / 60000));
  const prs = [];
  let vol = 0, sets = 0;
  A.exs.forEach(e => {
    const done = e.sets.filter(z => z.done && z.reps > 0);
    if (!done.length) return;
    sets += done.length;
    const id = e.slot.ex, step = EX[id][4];
    if (step) {
      const kg = Math.max(...done.map(z => z.kg || 0));
      done.forEach(z => { vol += (z.kg || 0) * z.reps; });
      const work = done.filter(z => (z.kg || 0) === kg), L = T.last[id];
      const under = work.some(z => z.reps < e.slot.lo);
      // A planned lighter day doesn't lower your working weight.
      if (!(A.light && L && kg < L.kg)) T.last[id] = { kg, reps: work.map(z => z.reps), rir: work.map(z => z.rir), date: A.date, fails: under ? (L && L.kg === kg ? (L.fails || 0) + 1 : 1) : 0 };
      const best = done.reduce((b, z) => e1rm(z.kg || 0, z.reps) > e1rm(b.kg || 0, b.reps) ? z : b, done[0]), be = e1rm(best.kg || 0, best.reps);
      if (best.kg && (!T.best[id] || be > T.best[id].e + 0.01)) { if (T.best[id]) prs.push({ id, kg: best.kg, reps: best.reps }); T.best[id] = { kg: best.kg, reps: best.reps, e: be, date: A.date }; }
    } else T.last[id] = { kg: null, reps: done.map(z => z.reps), rir: done.map(z => z.rir), date: A.date };
  });
  (T.logs[A.date] ||= []).push({ si: A.si, name: S.name, min, sets, vol: Math.round(vol), ex: A.exs.map(e => ({ id: e.slot.ex, sets: e.sets.filter(z => z.done).map(z => [z.kg, z.reps, z.rir]) })) });
  // Counts as today's planned gym session (calories follow it), or as extra training if none was planned.
  const k = A.date, ss = planSessions(k), j = ss.findIndex((s, i) => s.a === 'gym' && !isSkipped(k, i) && !planDone(k, i)), kcal = Math.round(Math.min(min * 12, 4 * (latestWeight() || 75) * min / 60));
  (act().cardio[k] ||= []).push({ id: uid(), type: 'other', min, km: null, kcal: j >= 0 ? planKcal({ ...ss[j], min }) : kcal, note: L2(...S.name), ...(j >= 0 ? { plan: `${planDayIdx(k)}:${j}` } : {}) });
  T.next = (A.si + 1) % T.prog.sessions.length;
  woFinish = { name: S.name, min, sets, vol: Math.round(vol), prs, si: A.si };
  T.active = null; keepAwake(false); clearInterval(restTimer); restEnd = 0;
  commit(); scrollTo(0, 0);
}
function woSummary() {
  const f = woFinish;
  return `<div class="wo no-tr wo-sum">
    <div class="tr-done" style="--c:#ff8a3d">💪</div>
    <h1 class="pl-q" style="text-align:center">${L2('Workout done', 'Trénink hotový')}</h1>
    <p class="small muted" style="text-align:center">${L2(...f.name)}</p>
    <div class="tr-tiles" style="grid-template-columns:repeat(3,1fr)">
      <div class="card tr-tile" style="text-align:center"><b class="num">${f.min}</b><small class="muted">${L2(f.min === 1 ? 'minute' : 'minutes', plCs(f.min, 'minuta', 'minuty', 'minut'))}</small></div>
      <div class="card tr-tile" style="text-align:center"><b class="num">${f.sets}</b><small class="muted">${L2('sets', 'sérií')}</small></div>
      <div class="card tr-tile" style="text-align:center"><b class="num">${fmtKcal(f.vol)}</b><small class="muted">kg ${L2('lifted', 'zvednuto')}</small></div>
    </div>
    ${f.prs.length ? `<div class="card wo-pr"><b>🏆 ${L2('New records', 'Nové rekordy')}</b>${f.prs.map(p => `<div class="row"><span style="flex:1">${exName(p.id)}</span><b class="num">${woNum(p.kg)} kg × ${p.reps}</b></div>`).join('')}</div>` : ''}
    <button class="btn primary" style="width:100%;margin-top:8px" data-action="wo-cool">${icon('play')} ${L2('Cool-down stretch', 'Protažení po tréninku')} · ~${Math.round(cooldownFor(tr2().prog.sessions[f.si]).reduce((s, w) => s + w[1] * (STR[w[0]][3] ? 2 : 1), 0) / 60)} min</button>
    <button class="btn ghost" style="width:100%;margin-top:8px" data-action="wo-done">${L2('Done', 'Hotovo')}</button>
  </div>`;
}
Object.assign(actions, {
  'wo-start': () => woStart(),
  'wo-leave': () => { keepAwake(false); location.hash = '#program'; },
  'wo-go': d => { const A = tr2().active, i = +d.i; if (!A || i < 0 || i >= A.exs.length) return; A.cur = i; save(); render(); scrollTo(0, 0); },
  'wo-how': () => { const A = tr2().active; exSheet(A.exs[A.cur].slot.ex, { active: A.cur, slot: A.exs[A.cur].slot }); },
  'wo-swap': () => actions['wo-how'](),
  'wo-tick': d => {
    const A = tr2().active, x = A.exs[A.cur], z = x.sets[+d.i];
    z.done = !z.done;
    if (z.done) {
      navigator.vibrate?.(30);
      // Carry the weight to the next sets if they are empty.
      x.sets.forEach((y, i) => { if (i > +d.i && !y.done && y.kg == null) y.kg = z.kg; });
      const moreHere = x.sets.some(y => !y.done), nextEx = A.exs[A.cur + 1];
      const label = moreHere ? L2('Rest over. Next set.', 'Konec pauzy. Další série.') : nextEx ? L2(`Rest over. Next: ${EX[nextEx.slot.ex][0]}.`, `Konec pauzy. Další cvik: ${EX[nextEx.slot.ex][1]}.`) : L2('Rest over.', 'Konec pauzy.');
      if (moreHere || nextEx) startRest(x.slot.rest, label);
    }
    save(); render();
  },
  'wo-rir': d => { const A = tr2().active, z = A.exs[A.cur].sets[+d.i]; z.rir = z.rir === +d.v ? null : +d.v; save(); render(); },
  'wo-addset': () => { const A = tr2().active, x = A.exs[A.cur], l = x.sets.at(-1); x.sets.push({ kg: l?.kg ?? null, reps: l?.reps ?? x.slot.hi, rir: null, done: false }); save(); render(); },
  'wo-rest-add': () => { restEnd = Math.max(restEnd, Date.now()) + 30000; if (!restTimer) startRest(restLeft(), L2('Rest over.', 'Konec pauzy.')); const el = $('#wo-rest-t'); if (el) el.textContent = mmss(restLeft()); $('#wo-rest')?.classList.add('on'); },
  'wo-rest-skip': () => { restEnd = 0; clearInterval(restTimer); restTimer = null; $('#wo-rest')?.classList.remove('on'); },
  'wo-warm': () => { const A = tr2().active; A.warm = true; save(); playStart(L2('Warm-up', 'Rozcvička'), warmupFor(tr2().prog.sessions[A.si]), '#workout'); },
  'wo-warm-skip': () => { tr2().active.warm = true; save(); render(); },
  'wo-finish': () => {
    const A = tr2().active, any = A.exs.some(e => e.sets.some(z => z.done));
    if (!any) { if (confirm(L2('No sets ticked. End the workout without saving?', 'Žádná série není odškrtnutá. Ukončit trénink bez uložení?'))) { tr2().active = null; keepAwake(false); commit(); location.hash = '#program'; } return; }
    woSave();
  },
  'wo-cool': () => { const f = woFinish; woFinish = null; playStart(L2('Cool-down', 'Protažení'), cooldownFor(tr2().prog.sessions[f.si]), '#today'); },
  'wo-done': () => { woFinish = null; location.hash = '#today'; },
});

/* ---------- Stretching: moves, routines and the follow-along player ---------- */
// id: [English, Czech, emoji, both sides, how (en), how (cs)]
const STR = {
  jacks: ['Jumping jacks', 'Skákací panák', '⭐', 0, 'Light and steady. Or march on the spot.', 'Lehce a plynule. Nebo pochod na místě.'],
  armcircle: ['Arm circles', 'Kroužení pažemi', '🔄', 0, 'Big slow circles, forwards then backwards.', 'Velké pomalé kruhy, dopředu a pak dozadu.'],
  catcow: ['Cat-cow', 'Kočka a kráva', '🐈', 0, 'On all fours, round your back up, then let it sag. Slowly with your breath.', 'Na všech čtyřech vyhrb záda a pak je prohni. Pomalu s dechem.'],
  legswing: ['Leg swings', 'Švihy nohou', '🦵', 1, 'Hold a wall, swing one leg forward and back, relaxed.', 'Drž se zdi, švihej nohou dopředu a dozadu, uvolněně.'],
  hipcircle: ['Hip circles', 'Kroužení boky', '⭕', 0, 'Hands on hips, big circles both ways.', 'Ruce v bok, velké kruhy na obě strany.'],
  bwsquatw: ['Slow squats', 'Pomalé dřepy', '🧎', 0, 'Easy bodyweight squats, as deep as feels good.', 'Lehké dřepy s vlastní vahou, jak hluboko je příjemné.'],
  bridgew: ['Glute bridges', 'Zvedání pánve', '🌉', 0, 'On your back, lift your hips, squeeze, lower.', 'Na zádech zvedni pánev, zatni, spusť.'],
  scappush: ['Scapula push-ups', 'Kliky lopatkami', '🫸', 0, 'Plank position, arms straight, move only your shoulder blades together and apart.', 'Pozice kliku, ruce propnuté, pohybuj jen lopatkami k sobě a od sebe.'],
  inchworm: ['Inchworm', 'Píďalka', '🐛', 0, 'Bend down, walk your hands out to a plank, walk back, stand up.', 'Předkloň se, dojdi rukama do kliku, zpět a vstaň.'],
  quadst: ['Quad stretch', 'Protažení předních stehen', '🦵', 1, 'Standing, pull your heel to your glute, knees together.', 'Ve stoje přitáhni patu k hýždi, kolena u sebe.'],
  hamst: ['Hamstring stretch', 'Protažení zadních stehen', '🙇', 1, 'Heel forward on the floor, straight leg, lean forward from the hips.', 'Pata vpředu na zemi, noha rovně, předkloň se z boků.'],
  hipflex: ['Hip flexor stretch', 'Protažení flexorů kyčle', '🧎', 1, 'Half-kneeling, squeeze the glute of the back leg and shift forward.', 'V kleku na jednom koleni zatni hýždi zadní nohy a posuň se dopředu.'],
  calfst: ['Calf stretch', 'Protažení lýtek', '🦶', 1, 'Hands on a wall, back leg straight, heel down.', 'Ruce na zdi, zadní noha rovně, pata na zemi.'],
  chestst: ['Doorway chest stretch', 'Protažení hrudníku ve dveřích', '🚪', 0, 'Forearms on a door frame, step through until you feel the chest open.', 'Předloktí na zárubni, nakroč vpřed, dokud necítíš otevření hrudníku.'],
  crossbody: ['Cross-body shoulder stretch', 'Protažení ramene přes tělo', '🤗', 1, 'Pull one arm across your chest with the other.', 'Přitáhni jednu paži přes hrudník druhou rukou.'],
  tricepsst: ['Triceps stretch', 'Protažení tricepsu', '💪', 1, 'Hand behind your head, gently push the elbow down.', 'Ruka za hlavou, druhou jemně tlač loket dolů.'],
  child: ['Child’s pose', 'Pozice dítěte', '🧒', 0, 'Kneel, sit back on your heels, arms long, breathe into your back.', 'Klekni, sedni na paty, ruce daleko, dýchej do zad.'],
  neck: ['Neck side stretch', 'Úklon hlavy', '🙆', 1, 'Ear towards shoulder, the other shoulder low. Gentle.', 'Ucho k rameni, druhé rameno dole. Jemně.'],
  openbook: ['Open book', 'Otevřená kniha', '📖', 1, 'On your side, knees bent, open the top arm to the other side and follow it with your eyes.', 'Na boku, kolena pokrčená, otevři horní paži na druhou stranu a sleduj ji očima.'],
  pigeon: ['Pigeon stretch', 'Holub', '🕊️', 1, 'Front shin across, back leg long, lean forward over the front leg.', 'Přední holeň napříč, zadní noha natažená, předkloň se nad přední nohu.'],
  ninety: ['90/90 hip stretch', 'Kyčle 90/90', '📐', 1, 'Sit with both knees at 90°, lean over the front shin with a tall back.', 'Seď s oběma koleny v 90°, předkloň se nad přední holeň s rovnými zády.'],
  butterfly: ['Butterfly stretch', 'Motýlek', '🦋', 0, 'Soles together, let your knees fall out, sit tall.', 'Chodidla k sobě, kolena nech padnout do stran, seď zpříma.'],
  figure4: ['Figure-4 stretch', 'Čtyřka', '4️⃣', 1, 'On your back, ankle on the other knee, pull the leg towards you.', 'Na zádech kotník na druhém koleni, přitáhni nohu k sobě.'],
  cobra: ['Cobra', 'Kobra', '🐍', 0, 'Face down, hands under shoulders, gently lift your chest, hips stay down.', 'Na břiše, ruce pod rameny, jemně zvedni hrudník, boky zůstanou dole.'],
  twist: ['Seated twist', 'Vsedě rotace', '🌀', 1, 'Sit tall, one knee up, turn towards it with the opposite elbow outside the knee.', 'Seď zpříma, jedno koleno nahoře, otoč se k němu, opačný loket z vnější strany kolena.'],
  kneechest: ['Knees to chest', 'Kolena k hrudníku', '🤲', 0, 'On your back, hug both knees, rock gently.', 'Na zádech obejmi obě kolena a jemně se houpej.'],
  legswall: ['Legs up the wall', 'Nohy na zeď', '🧱', 0, 'Lie with your legs up a wall, arms relaxed, slow breathing.', 'Lehni s nohama na zdi, ruce uvolněné, pomalý dech.'],
};
const ROUTINES = {
  desk: ['person', 'Desk posture', 'Držení těla u stolu', [['neck', 30], ['chestst', 45], ['openbook', 30], ['catcow', 40], ['hipflex', 40], ['child', 45]]],
  hips: ['stretch', 'Hips and hamstrings', 'Kyčle a zadní stehna', [['ninety', 40], ['pigeon', 45], ['hipflex', 40], ['butterfly', 45], ['figure4', 40], ['hamst', 40]]],
  back: ['heart', 'Lower back relief', 'Úleva pro záda', [['catcow', 45], ['child', 45], ['kneechest', 40], ['cobra', 30], ['twist', 30], ['figure4', 40]]],
  full: ['stretch', 'Full body', 'Celé tělo', [['catcow', 40], ['inchworm', 40], ['hipflex', 35], ['hamst', 35], ['quadst', 30], ['chestst', 40], ['crossbody', 30], ['openbook', 30], ['child', 45]]],
  bed: ['bed', 'Before bed', 'Před spaním', [['child', 60], ['butterfly', 45], ['figure4', 40], ['twist', 30], ['neck', 30], ['legswall', 90]]],
};
const routineSec = items => items.reduce((s, [id, sec]) => s + sec * (STR[id][3] ? 2 : 1), 0);
views.stretch = () => `<div class="no-tr">${p2Head(L2('Stretching', 'Protažení'))}
  <p class="small muted p2-note" style="margin:0 0 10px">${L2('Follow along: the app shows each move, counts down and tells you when to switch sides.', 'Cvič s aplikací: ukáže každý cvik, odpočítá čas a řekne, kdy vyměnit stranu.')}</p>
  ${Object.entries(ROUTINES).map(([k, r]) => `${linkCard({ ic: r[0], c: '#8b87f7', title: L2(r[1], r[2]), sub: `${Math.round(routineSec(r[3]) / 60)} min, ${r[3].length} ${L2('moves', plCs(r[3].length, 'cvik', 'cviky', 'cviků'))}`, attrs: `data-action="st-play" data-id="${k}"` })}`).join('')}
</div>`;
actions['st-play'] = d => { const r = ROUTINES[d.id]; playStart(L2(r[1], r[2]), r[3], '#stretch'); };

// Player: each move counts down from real time (so a locked screen does not slow it), sides switch halfway.
let PS = null, psTimer = null;
function playStart(title, items, back) {
  const list = [];
  items.forEach(([id, sec]) => { if (STR[id][3]) { list.push({ id, sec, side: 1 }); list.push({ id, sec, side: 2 }); } else list.push({ id, sec }); });
  PS = { title, list, i: 0, t0: Date.now(), paused: 0, pausedAt: null, back, done: false };
  location.hash = '#play';
  setTimeout(() => psCue(), 300);
}
const psLeft = () => { const it = PS.list[PS.i], now = PS.pausedAt || Date.now(); return Math.max(0, Math.ceil(it.sec - (now - PS.t0 - PS.paused) / 1000)); };
function psCue() {
  const it = PS?.list[PS.i];
  if (!it) return;
  const nm = L2(STR[it.id][0], STR[it.id][1]);
  say(it.side === 2 ? L2('Switch sides', 'Vyměň stranu') : it.side === 1 ? `${nm}. ${L2('Right side', 'Pravá strana')}` : nm);
}
function psNext(dir = 1) {
  const n = PS.i + dir;
  if (n < 0) return;
  if (n >= PS.list.length) {
    if (!PS.done) { const k = dkey(), S = gr().stretch; S[k] = (S[k] || 0) + 1; save(); } // counts for the stretching challenge
    PS.done = true; clearInterval(psTimer); say(L2('Done. Well done.', 'Hotovo. Dobrá práce.')); keepAwake(false); render(); return;
  }
  PS.i = n; PS.t0 = Date.now(); PS.paused = 0; if (PS.pausedAt) PS.pausedAt = Date.now();
  render(); psCue();
}
views.play = () => {
  if (!PS) return `<div class="card">${emptyState({ emoji: '🧘', title: L2('Nothing playing', 'Nic nehraje'), action: 'st-back', label: L2('Stretching', 'Protažení') })}</div>`;
  if (PS.done) return `<div class="wo no-tr wo-sum"><div class="tr-done" style="--c:#8b87f7">🧘</div><h1 class="pl-q" style="text-align:center">${L2('Done', 'Hotovo')}</h1><p class="small muted" style="text-align:center">${esc(PS.title)}</p><button class="btn primary" style="width:100%" data-action="st-back">${L2('Back', 'Zpět')}</button></div>`;
  const it = PS.list[PS.i], S = STR[it.id], nx = PS.list[PS.i + 1], left = psLeft();
  return `<div class="wo no-tr ps">
    <div class="pl-top"><button class="icon-btn" data-action="st-back" aria-label="${L2('Close', 'Zavřít')}">✕</button><span class="small muted">${esc(PS.title)}</span><span class="spacer"></span><span class="small muted num">${PS.i + 1}/${PS.list.length}</span></div>
    <div class="wo-prog">${PS.list.map((_, i) => `<button class="${i < PS.i ? 'done' : i === PS.i ? 'cur' : ''}" tabindex="-1"></button>`).join('')}</div>
    <div class="ps-main"><div class="ps-e">${S[2]}</div><h1 class="wo-exn">${L2(S[0], S[1])}</h1>${it.side ? `<span class="ps-side">${it.side === 1 ? L2('Right side', 'Pravá strana') : L2('Left side', 'Levá strana')}</span>` : ''}
      <p class="small muted ps-how">${L2(S[4], S[5])}</p>
      <div class="ps-t num" id="ps-t">${mmss(left)}</div>
      ${p2Bar(1 - left / it.sec, '#8b87f7')}</div>
    <div class="ps-ctrl"><button class="ps-b" data-action="ps-prev" aria-label="${L2('Back', 'Zpět')}">‹</button><button class="ps-b big" data-action="ps-pause" aria-label="${L2('Pause', 'Pauza')}">${icon(PS.pausedAt ? 'play' : 'pause')}</button><button class="ps-b" data-action="ps-next" aria-label="${L2('Next', 'Další')}">›</button></div>
    ${nx ? `<p class="small muted" style="text-align:center">${L2('Next', 'Další')}: ${L2(STR[nx.id][0], STR[nx.id][1])}${nx.side === 2 ? ` · ${L2('other side', 'druhá strana')}` : ''}</p>` : ''}
  </div>`;
};
views.play.after = () => {
  clearInterval(psTimer);
  if (!PS || PS.done) return;
  keepAwake(true);
  psTimer = setInterval(() => {
    if (!PS || route() !== 'play') { clearInterval(psTimer); return; }
    if (PS.pausedAt) return;
    const left = psLeft(), el = $('#ps-t');
    if (el) el.textContent = mmss(left);
    const bar = $('.ps-main .p2-bar i'); if (bar) bar.style.width = ((1 - left / PS.list[PS.i].sec) * 100).toFixed(1) + '%';
    if (left === 3) beep(90, 660);
    if (left <= 0) psNext(1);
  }, 250);
};
Object.assign(actions, {
  'st-back': () => { const b = PS?.back || '#stretch'; PS = null; clearInterval(psTimer); keepAwake(false); window.speechSynthesis?.cancel?.(); location.hash = b; },
  'ps-next': () => psNext(1), 'ps-prev': () => psNext(-1),
  'ps-pause': () => { if (PS.pausedAt) { PS.paused += Date.now() - PS.pausedAt; PS.pausedAt = null; } else PS.pausedAt = Date.now(); render(); },
});

/* ---------- Beginner running plan: 8 weeks × 3 runs, walk/run intervals growing to 30 minutes of running ---------- */
const RUN_WEEKS = [[60, 90, 8], [90, 120, 6], [120, 90, 6], [180, 90, 5], [300, 120, 3], [480, 120, 2], [720, 120, 2], [1800, 0, 1]];
const runWeek = () => Math.min(RUN_WEEKS.length - 1, Math.floor((tr2().run?.idx || 0) / 3));
function runIntervals(w = runWeek()) {
  const [r, wk, n] = RUN_WEEKS[w], out = [['walk', 300]];
  for (let i = 0; i < n; i++) { out.push(['run', r]); if (wk && i < n - 1) out.push(['walk', wk]); }
  out.push(['walk', 300]);
  return out;
}
const runPlanMin = () => Math.round(runIntervals().reduce((s, x) => s + x[1], 0) / 60);
function runCard() {
  const R = tr2().run, w = runWeek(), [r, wk, n] = RUN_WEEKS[w], doneThisWeek = (R.idx || 0) % 3, finished = (R.idx || 0) >= RUN_WEEKS.length * 3;
  const desc = n === 1 ? L2(`Run ${r / 60} minutes without stopping`, `Běž ${r / 60} minut bez zastavení`) : L2(`${n}× run ${r >= 60 ? woNum(r / 60) + ' min' : r + ' s'}, walk ${wk >= 60 ? woNum(wk / 60) + ' min' : wk + ' s'}`, `${n}× běh ${r >= 60 ? woNum(r / 60) + ' min' : r + ' s'}, chůze ${wk >= 60 ? woNum(wk / 60) + ' min' : wk + ' s'}`);
  return `<div class="card wo-run">
    <div class="row" style="flex-wrap:nowrap;gap:10px">${icBubble('run', '#3dd9ff')}<div style="flex:1;min-width:0"><span class="small muted">${L2('Running plan', 'Běžecký plán')} · ${L2('week', 'týden')} ${w + 1}/8 · ${L2('run', 'běh')} ${doneThisWeek + 1}/3</span>
      <b style="display:block">${finished ? L2('Plan finished: you can run 30 minutes! 🎉', 'Plán dokončen: uběhneš 30 minut! 🎉') : desc}</b><span class="small muted">${L2('5 min walk before and after', '5 min chůze před a po')} · ${runPlanMin()} min</span></div></div>
    <div class="wo-ivl">${runIntervals().map(([t, s]) => `<i class="${t}" style="flex:${s}"></i>`).join('')}</div>
    <button class="btn wo-go" style="color:#3dd9ff" data-action="run-start">${icon('play')} ${L2('Start run', 'Spustit běh')}</button>
    <p class="small muted" style="margin:8px 0 0">${L2('Tip: record the run in Samsung Health or Strava too; Health Connect then adds the distance here.', 'Tip: běh si nahraj i v Samsung Health nebo Stravě; vzdálenost se sem doplní přes Health Connect.')}</p>
  </div>`;
}
let RS = null, rsTimer = null;
function runStart() {
  const ivs = runIntervals();
  RS = { ivs, t0: Date.now(), paused: 0, pausedAt: null, last: -1, done: false, feel: null };
  location.hash = '#run'; keepAwake(true);
}
function rsState() {
  const el = ((RS.pausedAt || Date.now()) - RS.t0 - RS.paused) / 1000;
  let acc = 0;
  for (let i = 0; i < RS.ivs.length; i++) { const [, s] = RS.ivs[i]; if (el < acc + s) return { i, left: Math.ceil(acc + s - el), el }; acc += s; }
  return { i: RS.ivs.length, left: 0, el: acc };
}
const RS_WORD = { run: ['Run', 'Běž'], walk: ['Walk', 'Choď'] };
views.run = () => {
  if (!RS) return `<div class="card">${emptyState({ emoji: '🏃', title: L2('No run going', 'Neběží žádný běh'), action: 'wo-program', label: L2('Training', 'Trénink') })}</div>`;
  if (RS.done) return `<div class="wo no-tr wo-sum"><div class="tr-done" style="--c:#3dd9ff">🏃</div><h1 class="pl-q" style="text-align:center">${L2('Run done', 'Běh hotový')}</h1>
    <p class="small muted" style="text-align:center">${L2('How did it feel?', 'Jak to šlo?')}</p>
    <div class="tr-opts">${[['easy', L2('Easy', 'Lehce')], ['ok', L2('OK', 'Akorát')], ['hard', L2('Too hard', 'Moc těžké')]].map(([k, l]) => `<button class="tr-opt" data-action="run-feel" data-v="${k}"><b>${l}</b></button>`).join('')}</div>
    <p class="small muted">${L2('Too hard repeats this week, so you build up safely.', '"Moc těžké" zopakuje tento týden, abys postupoval bezpečně.')}</p></div>`;
  const s = rsState(), cur = RS.ivs[s.i] || ['walk', 0], total = RS.ivs.reduce((a, x) => a + x[1], 0), nx = RS.ivs[s.i + 1];
  return `<div class="wo no-tr rs rs-${cur[0]}">
    <div class="pl-top"><button class="icon-btn" data-action="run-stop" aria-label="${L2('Stop', 'Stop')}">✕</button><span class="small muted">${L2('Running plan', 'Běžecký plán')} · ${L2('week', 'týden')} ${runWeek() + 1}</span><span class="spacer"></span><span class="small muted num" id="rs-tot">${mmss(Math.max(0, Math.round(total - s.el)))}</span></div>
    <div class="wo-ivl big">${RS.ivs.map(([t, sec], i) => `<i class="${t} ${i < s.i ? 'past' : i === s.i ? 'cur' : ''}" style="flex:${sec}"></i>`).join('')}</div>
    <div class="rs-main"><div class="rs-w">${L2(...RS_WORD[cur[0]])}</div><div class="ps-t num" id="rs-t">${mmss(s.left)}</div>
      ${nx ? `<p class="small muted">${L2('Then', 'Potom')}: ${L2(...RS_WORD[nx[0]]).toLowerCase()} ${mmss(nx[1])}</p>` : ''}</div>
    <div class="ps-ctrl"><button class="ps-b big" data-action="run-pause" aria-label="${L2('Pause', 'Pauza')}">${icon(RS.pausedAt ? 'play' : 'pause')}</button></div>
    <p class="small muted" style="text-align:center">${L2('Keep the screen on for the voice cues.', 'Nech displej zapnutý kvůli hlasovým pokynům.')}</p>
  </div>`;
};
views.run.after = () => {
  clearInterval(rsTimer);
  if (!RS || RS.done) return;
  const cue = i => { const x = RS.ivs[i]; if (!x) return; say(x[0] === 'run' ? L2(`Run for ${x[1] >= 60 ? woNum(x[1] / 60) + ' minutes' : x[1] + ' seconds'}`, `Běž ${x[1] >= 60 ? woNum(x[1] / 60) + ' minut' : x[1] + ' vteřin'}`) : i === RS.ivs.length - 1 ? L2('Cool down. Walk for 5 minutes.', 'Vydýchej se. 5 minut chůze.') : i === 0 ? L2('Warm up. Walk briskly for 5 minutes.', 'Zahřátí. 5 minut svižné chůze.') : L2('Walk', 'Choď')); };
  rsTimer = setInterval(() => {
    if (!RS || route() !== 'run') { clearInterval(rsTimer); return; }
    if (RS.pausedAt) return;
    const s = rsState();
    if (s.i !== RS.last) { const was = RS.last; RS.last = s.i; if (s.i >= RS.ivs.length) { clearInterval(rsTimer); runDone(); return; } cue(s.i); if (was !== -1) render(); return; }
    const el = $('#rs-t'); if (el) el.textContent = mmss(s.left);
    const tot = $('#rs-tot'); if (tot) tot.textContent = mmss(Math.max(0, Math.round(RS.ivs.reduce((a, x) => a + x[1], 0) - s.el)));
    if (s.left === 3) beep(90, 660);
  }, 250);
};
function runDone() {
  const min = Math.round(RS.ivs.reduce((a, x) => a + x[1], 0) / 60), k = dkey(), ss = planSessions(k), j = ss.findIndex((s, i) => s.a === 'run' && !isSkipped(k, i) && !planDone(k, i));
  const runMin = RS.ivs.filter(x => x[0] === 'run').reduce((a, x) => a + x[1], 0) / 60, kcal = Math.round((runMin * 9 + (min - runMin) * 3.5 - min) * (latestWeight() || 75) / 60);
  (act().cardio[k] ||= []).push({ id: uid(), type: 'run', min, km: null, kcal, note: L2('Running plan', 'Běžecký plán') + ` ${runWeek() + 1}`, ...(j >= 0 ? { plan: `${planDayIdx(k)}:${j}` } : {}) });
  RS.done = true; keepAwake(false); say(L2('Run done. Great job.', 'Běh hotový. Skvělá práce.'));
  commit();
}
Object.assign(actions, {
  'run-start': () => runStart(),
  'run-pause': () => { if (RS.pausedAt) { RS.paused += Date.now() - RS.pausedAt; RS.pausedAt = null; } else RS.pausedAt = Date.now(); render(); },
  'run-stop': () => { if (RS && !RS.done && !confirm(L2('Stop the run? It will not be saved.', 'Ukončit běh? Neuloží se.'))) return; RS = null; clearInterval(rsTimer); keepAwake(false); location.hash = '#program'; },
  'run-feel': d => {
    const R = tr2().run, start = Math.floor((R.idx || 0) / 3) * 3;
    R.log = [...(R.log || []), { date: dkey(), week: runWeek() + 1, feel: d.v }].slice(-40);
    R.idx = d.v === 'hard' ? start : (R.idx || 0) + 1;
    syncWeek(tr2().prog);
    RS = null; commit(); location.hash = '#program';
    toast(d.v === 'hard' ? L2('This week repeats. No rush.', 'Tento týden zopakuješ. Žádný spěch.') : L2('Run saved ✓', 'Běh uložen ✓'));
  },
});

/* ---------- What the coach knows ---------- */
SNAPSHOT_PARTS.push(() => {
  const T = state.training;
  if (!T?.prog) return null;
  const recent = Object.entries(T.logs).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5).map(([d, l]) => `${d}: ${l.map(x => `${x.name[0]} ${x.min} min, ${x.sets} sets, ${x.vol} kg`).join('; ')}`);
  return ['## Training program', `${T.prog.days} days a week (${T.prog.weekdays.map(i => WKD[i][0]).join(', ')}), ${T.prog.minutes} min, ${T.prog.equip}; week ${progWeek()}${isDeload() ? ' (deload)' : ''}. Workouts: ${T.prog.sessions.map(x => `${x.name[0]}: ${x.slots.map(y => EX[y.ex][0]).join(', ')}`).join(' | ')}.`,
    Object.keys(T.best).length ? `Best lifts: ${Object.entries(T.best).map(([id, b]) => `${EX[id]?.[0]} ${b.kg} kg × ${b.reps}`).join('; ')}.` : '',
    recent.length ? `Recent workouts: ${recent.join(' | ')}.` : '',
    T.run?.on ? `Running plan: week ${runWeek() + 1} of 8 (${(T.run.idx || 0) % 3} of 3 runs done this week).` : ''].filter(Boolean);
});
