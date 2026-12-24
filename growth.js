'use strict';
/* The trainer, stage 6: progress and motivation. A Progress page with Body (measurements, body fat estimate,
   "future you"), Strength (muscle map of this week's sets, strength levels against body weight, training block with
   focus), Records (lifts, runs, steps, streaks) and Challenges; smart reminders for workouts you keep missing, a
   streak freeze (one missed day a week doesn't break a habit streak) and a Year in review. Texts in both languages. */

const gr = () => { state.progress ||= { meas: {}, challenges: [], stretch: {}, dismissed: {} }; return state.progress; };
const gNum1 = v => String(round(v, 1)).replace('.', LANG === 'cs' ? ',' : '.');
const latestW = () => latestWeight() ?? nut().profile?.weight ?? null;

/* ---------- Streak freeze ---------- */
// A daily habit's streak survives one missed day a week (the missed day doesn't count, it just doesn't break it).
{
  const base = streak;
  streak = function (h) {
    if (hSched(h).type === 'weekly') return base(h);
    let d = new Date(), n = 0, lastFreeze = null;
    if (!hDone(h, dkey(d))) d = addDays(d, -1);
    for (let guard = 0; guard < 3660; guard++) {
      const k = dkey(d);
      if (k < (h.created || '0000')) break;
      if (hDue(h, k)) {
        if (hDone(h, k)) n++;
        else if (n > 0 && (!lastFreeze || daysBetween(k, lastFreeze) >= 7)) lastFreeze = k; // frozen
        else break;
      }
      d = addDays(d, -1);
    }
    return n;
  };
}

{
  const base = bestStreak;
  bestStreak = h => Math.max(base(h), streak(h)); // the current streak (with its freeze) can be the best one
}

/* ---------- Body: measurements and body fat ---------- */
const MEAS = [['waist', 'Waist', 'Pas'], ['hips', 'Hips', 'Boky'], ['chest', 'Chest', 'Hrudník'], ['arm', 'Arm', 'Paže'], ['thigh', 'Thigh', 'Stehno'], ['neck', 'Neck', 'Krk']];
const measKeys = () => Object.keys(gr().meas).sort();
// US Navy method from waist, neck (and hips for women) and height.
function bodyFat(m) {
  const p = nut().profile, h = p?.height;
  if (!m?.waist || !m?.neck || !h) return null;
  const v = p.sex === 'f' ? (m.hips ? 495 / (1.29579 - 0.35004 * Math.log10(m.waist + m.hips - m.neck) + 0.221 * Math.log10(h)) - 450 : null)
    : 495 / (1.0324 - 0.19077 * Math.log10(m.waist - m.neck) + 0.15456 * Math.log10(h)) - 450;
  return v && v > 2 && v < 60 ? round(v, 1) : null;
}
function measForm() {
  const last = gr().meas[measKeys().at(-1)] || {};
  openForm({
    title: L2('Measurements (cm)', 'Míry (cm)'),
    fields: [[{ name: 'waist', label: L2('Waist (at the navel)', 'Pas (v úrovni pupku)'), type: 'number', value: last.waist ?? '' }, { name: 'hips', label: L2('Hips', 'Boky'), type: 'number', value: last.hips ?? '' }],
      [{ name: 'chest', label: L2('Chest', 'Hrudník'), type: 'number', value: last.chest ?? '' }, { name: 'neck', label: L2('Neck', 'Krk'), type: 'number', value: last.neck ?? '' }],
      [{ name: 'arm', label: L2('Arm (flexed)', 'Paže (zatnutá)'), type: 'number', value: last.arm ?? '' }, { name: 'thigh', label: L2('Thigh', 'Stehno'), type: 'number', value: last.thigh ?? '' }]],
    submit: L2('Save', 'Uložit'),
    onSubmit: v => {
      const m = {}; MEAS.forEach(([k]) => { const x = num(v[k]); if (x && x > 10 && x < 250) m[k] = round(x, 1); });
      if (!Object.keys(m).length) return L2('Enter at least one measurement', 'Zadej aspoň jednu míru');
      gr().meas[dkey()] = m; commit(); toast(L2('Measurements saved ✓', 'Míry uloženy ✓'));
    },
  });
}
// Weight trend (kg a day) from the last 4 weeks.
function weightSlope() {
  const w = nut().weight, ks = Object.keys(w).filter(d => d >= dkey(addDays(new Date(), -28))).sort();
  if (ks.length < 4) return null;
  const pts = ks.map(d => [daysBetween(ks[0], d), +w[d]]), mx = avg(pts.map(p => p[0])), my = avg(pts.map(p => p[1]));
  const den = pts.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  return den ? pts.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / den : null;
}
function grBody() {
  const ks = measKeys(), first = gr().meas[ks[0]], last = gr().meas[ks.at(-1)], bf = bodyFat(last), bf0 = ks.length > 1 ? bodyFat(first) : null, w = latestW();
  const slope = weightSlope(), T = state.trainer, plan = T?.rate ?? null;
  const fut = [4, 8, 12].map(wk => ({ wk, you: w != null && slope != null ? w + slope * wk * 7 : null, plan: w != null && plan != null ? w + plan * wk : null }));
  return `<div class="card gr-bf">
      <div class="row" style="flex-wrap:nowrap;gap:12px">${p2Ring(bf != null ? Math.min(1, bf / 40) : 0, '#ffb341', bf != null ? gNum1(bf) + ' %' : '–', L2('body fat', 'tuku'))}
      <div class="p2-st"><b>${bf != null ? L2('Body fat estimate', 'Odhad tělesného tuku') : L2('Body fat', 'Tělesný tuk')}</b>
        <span class="small muted">${bf != null ? (w ? L2(`Lean mass about ${gNum1(w * (1 - bf / 100))} kg`, `Čistá hmota asi ${gNum1(w * (1 - bf / 100))} kg`) : '') + (bf0 != null ? ` · ${bf - bf0 <= 0 ? '−' : '+'}${gNum1(Math.abs(bf - bf0))} % ${L2('since start', 'od začátku')}` : '') : L2('Add your waist and neck (and hips for women) to estimate it.', 'Přidej pas a krk (ženy i boky) a odhadne se.')}</span></div></div>
      <p class="small muted" style="margin:8px 0 0">${L2('Navy tape method: a good trend, ± 3 % on the exact number.', 'Metoda metrem (US Navy): dobrý trend, přesné číslo ± 3 %.')}</p>
    </div>
    <div class="card gr-meas">
      <div class="row" style="flex-wrap:nowrap"><b style="flex:1">${L2('Measurements', 'Míry')}</b>${last ? `<span class="small muted">${fmtDate(ks.at(-1))}</span>` : ''}</div>
      ${last ? `<div class="gr-mgrid">${MEAS.filter(([k]) => last[k]).map(([k, en, cs]) => { const d = first && first[k] && ks.length > 1 ? last[k] - first[k] : null; return `<div><span class="small muted">${L2(en, cs)}</span><b class="num">${gNum1(last[k])}</b>${d != null && Math.abs(d) >= 0.1 ? `<small class="num" style="color:${(k === 'waist' || k === 'hips') === (d < 0) ? '#a3ff5e' : '#8a8fb0'}">${d > 0 ? '+' : '−'}${gNum1(Math.abs(d))}</small>` : ''}</div>`; }).join('')}</div>`
        : `<p class="small muted" style="margin:6px 0">${L2('Measure every 2–4 weeks in the morning. The waist often shrinks even when the scale doesn’t move.', 'Měř se každé 2–4 týdny ráno. Pas se často zmenšuje, i když váha stojí.')}</p>`}
      <button class="btn ${last ? 'ghost' : 'primary'}" style="width:100%;margin-top:8px" data-action="gr-meas">${icon('plus')} ${L2('Add measurements', 'Přidat míry')}</button>
    </div>
    <div class="card gr-fut"><b>🔮 ${L2('Future you', 'Budoucí ty')}</b>
      ${w != null && (slope != null || plan != null) ? `<div class="gr-ft"><span></span>${fut.map(f => `<span class="small muted">${f.wk} ${L2('wk', 'týd.')}</span>`).join('')}</div>
        ${slope != null ? `<div class="gr-ft"><span class="small">${L2('Your pace', 'Tvoje tempo')}</span>${fut.map(f => `<b class="num">${gNum1(f.you)}</b>`).join('')}</div>` : ''}
        ${plan != null ? `<div class="gr-ft"><span class="small">${L2('Plan pace', 'Tempo plánu')}</span>${fut.map(f => `<b class="num" style="color:#a3ff5e">${gNum1(f.plan)}</b>`).join('')}</div>` : ''}
        <p class="small muted" style="margin:6px 0 0">${slope != null ? L2(`Last 4 weeks: ${slope * 7 < 0 ? '−' : '+'}${gNum1(Math.abs(slope * 7))} kg a week.`, `Poslední 4 týdny: ${slope * 7 < 0 ? '−' : '+'}${gNum1(Math.abs(slope * 7))} kg týdně.`) : L2('Weigh in a few more times to see your own pace.', 'Zvaž se ještě párkrát a uvidíš své tempo.')}</p>`
        : `<p class="small muted" style="margin:6px 0 0">${L2('Log your weight a few times to see where you are heading.', 'Zapiš si váhu párkrát a uvidíš, kam směřuješ.')}</p>`}
    </div>`;
}

/* ---------- Strength: muscle map, levels, training block ---------- */
const MAP_MUSCLES = { chest: ['chest'], shoulders: ['shoulders'], biceps: ['biceps'], triceps: ['triceps'], core: ['core'], quads: ['quads', 'legs'], hamstrings: ['hamstrings', 'legs'], glutes: ['glutes', 'legs'], calves: ['calves'], back: ['back'] };
function weekSets() {
  const days = weekDays(weekStart()), n = {};
  days.forEach(d => (state.training?.logs?.[d] || []).forEach(l => l.ex.forEach(e => { const m = EX[e.id]?.[2]; if (m) n[m] = (n[m] || 0) + e.sets.length; })));
  const out = {}; Object.entries(MAP_MUSCLES).forEach(([k, src]) => { out[k] = src.reduce((s, m) => s + (n[m] || 0) * (m === 'legs' ? 0.5 : 1), 0); });
  return out;
}
function muscleMap() {
  const s = weekSets(), col = v => v <= 0 ? '#23263a' : v < 6 ? '#3d6b2a' : v < 12 ? '#77c23f' : '#a3ff5e';
  const p = (m, d) => `<path d="${d}" fill="${col(s[m])}"><title>${m}: ${Math.round(s[m])}</title></path>`;
  const front = `<g>${'<circle cx="50" cy="14" r="10" fill="#2e3245"/>'}${p('shoulders', 'M26 30h14v12h-16zM60 30h14l2 12h-16z')}${p('chest', 'M38 30h24v18H38z')}${p('biceps', 'M22 44h10l-1 22h-10zM68 44h10l1 22h-10z')}${p('core', 'M39 50h22v26H39z')}${p('quads', 'M38 80h11l-1 40H36zM51 80h11l2 40H52z')}${p('calves', 'M37 124h10l-1 30h-8zM53 124h10l-1 30h-8z')}</g>`;
  const back = `<g transform="translate(110 0)">${'<circle cx="50" cy="14" r="10" fill="#2e3245"/>'}${p('shoulders', 'M26 30h14v12h-16zM60 30h14l2 12h-16z')}${p('back', 'M38 30h24v40H38z')}${p('triceps', 'M22 44h10l-1 22h-10zM68 44h10l1 22h-10z')}${p('glutes', 'M38 72h24v14H38z')}${p('hamstrings', 'M38 88h11l-1 32H36zM51 88h11l2 32H52z')}${p('calves', 'M37 124h10l-1 30h-8zM53 124h10l-1 30h-8z')}</g>`;
  const low = Object.entries(s).filter(([, v]) => v < 4).map(([k]) => k);
  return `<div class="card gr-map"><div class="row" style="flex-wrap:nowrap"><b style="flex:1">${L2('Muscle map · this week', 'Mapa svalů · tento týden')}</b><span class="small muted">${L2('sets', 'série')}</span></div>
    <svg viewBox="0 0 210 160" class="gr-svg" role="img" aria-label="${L2('Muscle map', 'Mapa svalů')}">${front}${back}<text x="50" y="158" text-anchor="middle" class="tr-cl">${L2('front', 'zepředu')}</text><text x="160" y="158" text-anchor="middle" class="tr-cl">${L2('back', 'zezadu')}</text></svg>
    <div class="gr-leg small muted"><i style="background:#23263a"></i>0<i style="background:#3d6b2a"></i>1–5<i style="background:#77c23f"></i>6–11<i style="background:#a3ff5e"></i>12+</div>
    ${state.training?.prog && low.length && low.length < 10 ? `<p class="small muted" style="margin:6px 0 0">${L2('Little this week', 'Tento týden málo')}: ${low.map(k => L2(...(MUSCLE[k] || [k, k]))).join(', ')}. ${L2('10–20 sets a week per muscle is a good range for growth.', 'Pro růst je dobré 10–20 sérií týdně na sval.')}</p>` : ''}
  </div>`;
}
// Strength standards: e1RM as a multiple of body weight for novice, intermediate, advanced, elite (men; women × 0.65 upper, × 0.75 lower).
const STD = { bsquat: [0.75, 1.25, 1.75, 2.25, 0], bench: [0.5, 0.9, 1.25, 1.6, 1], rdl: [0.75, 1.25, 1.6, 2, 0], ohp: [0.35, 0.6, 0.85, 1.05, 1], row: [0.5, 0.8, 1.1, 1.4, 1], legpress: [1.5, 2.5, 3.5, 4.5, 0], hipthrust: [1, 1.5, 2.2, 3, 0], dbbench: [0.2, 0.35, 0.5, 0.65, 1], dbohp: [0.15, 0.25, 0.35, 0.45, 1], latpd: [0.5, 0.8, 1.1, 1.35, 1] };
const LEVEL = [['Beginner', 'Začátečník'], ['Novice', 'Mírně pokročilý'], ['Intermediate', 'Pokročilý'], ['Advanced', 'Velmi pokročilý'], ['Elite', 'Elita']];
function strengthLevels() {
  const B = state.training?.best || {}, w = latestW(), f = nut().profile?.sex === 'f';
  const rows = Object.entries(B).filter(([id]) => STD[id]).map(([id, b]) => {
    const st = STD[id], mult = f ? (st[4] ? 0.65 : 0.75) : 1, steps = st.slice(0, 4).map(x => x * mult * w), lvl = steps.filter(x => b.e >= x).length;
    const nextKg = lvl < 4 ? steps[lvl] : null, prev = lvl ? steps[lvl - 1] : 0, p = lvl >= 4 ? 1 : (b.e - prev) / (nextKg - prev);
    return `<div class="gr-lv"><div class="row" style="flex-wrap:nowrap"><span style="flex:1">${exName(id)}</span><b class="small" style="color:${['#8a8fb0', '#3dd9ff', '#a3ff5e', '#ffb341', '#ff5c7a'][lvl]}">${L2(...LEVEL[lvl])}</b></div>
      ${p2Bar(p, ['#8a8fb0', '#3dd9ff', '#a3ff5e', '#ffb341', '#ff5c7a'][lvl])}<span class="small muted num">${L2('Max', 'Max')} ~${gNum1(b.e)} kg (${gNum1(b.e / w)}× ${L2('body weight', 'tělesné váhy')})${nextKg ? ` · ${L2(LEVEL[lvl + 1][0], LEVEL[lvl + 1][1])} ${L2('at', 'při')} ${Math.round(nextKg)} kg` : ''}</span></div>`;
  });
  return `<div class="card gr-lvs"><b>${L2('Strength levels', 'Úroveň síly')}</b>${w && rows.length ? rows.join('') : `<p class="small muted" style="margin:6px 0 0">${L2('Log a few workouts with squat, bench, deadlift, press or row to see your level.', 'Zapiš pár tréninků s dřepem, benchem, mrtvým tahem, tlakem nebo přítahy a uvidíš svou úroveň.')}</p>`}</div>`;
}
// Training block: 6 weeks (5 building + a lighter week), with a focus: muscle (8–12 reps) or strength (4–6 reps on the big lifts).
const BIG = ['squat', 'hinge', 'hpush', 'vpush', 'hpull', 'vpull'];
function applyFocus(P) {
  P.sessions.forEach(s => s.slots.forEach(sl => {
    if (EX[sl.ex]?.[7]) return;
    if (BIG.includes(sl.pat)) Object.assign(sl, P.focus === 'strength' ? { lo: 4, hi: 6, rest: 180 } : { lo: Math.min(8, sl.lo === 4 ? 6 : sl.lo), hi: sl.hi === 6 ? 10 : sl.hi, rest: sl.rest === 180 ? 150 : sl.rest });
  }));
}
function blockCard() {
  const T = state.training, P = T?.prog;
  if (!P) return '';
  const wk = progWeek(), block = Math.floor((wk - 1) / 6) + 1, inB = (wk - 1) % 6 + 1, bStart = dkey(addDays(parseKey(P.created), (block - 1) * 42));
  // Strength change in this block: best lifts before the block vs now.
  const gains = Object.entries(T.best || {}).map(([id, b]) => { const before = Object.entries(T.logs).filter(([d]) => d < bStart).flatMap(([, l]) => l.flatMap(x => x.ex.filter(e => e.id === id).flatMap(e => e.sets.map(([kg, r]) => e1rm(kg || 0, r || 0))))); const m = before.length ? Math.max(...before) : null; return m && b.e > m ? [id, b.e - m] : null; }).filter(Boolean).slice(0, 4);
  return `<div class="card gr-block">
    <div class="row" style="flex-wrap:nowrap"><b style="flex:1">${L2('Training block', 'Tréninkový blok')} ${block}</b><span class="small muted">${L2('week', 'týden')} ${inB}/6</span></div>
    <div class="gr-bw">${[1, 2, 3, 4, 5, 6].map(i => `<i class="${i < inB ? 'done' : i === inB ? 'cur' : ''} ${i === 6 ? 'dl' : ''}"></i>`).join('')}</div>
    <p class="small muted" style="margin:6px 0 8px">${inB === 6 ? L2('Lighter week: recover, then the next block starts stronger.', 'Lehčí týden: zregeneruj, další blok začne silněji.') : L2(`Weeks 1–5 build up, week 6 is lighter.`, `Týdny 1–5 stupňují, 6. týden je lehčí.`)}</p>
    <div class="fr-group">${L2('Focus', 'Zaměření')}</div>
    <div class="tr-opts"><button class="tr-opt ${P.focus !== 'strength' ? 'on' : ''}" data-action="gr-focus" data-v="muscle"><b>💪 ${L2('Muscle', 'Svaly')}</b><small>8–12 ${L2('reps', 'opak.')}</small></button><button class="tr-opt ${P.focus === 'strength' ? 'on' : ''}" data-action="gr-focus" data-v="strength"><b>🏋️ ${L2('Strength', 'Síla')}</b><small>4–6 ${L2('reps', 'opak.')}</small></button></div>
    ${gains.length ? `<div class="small">${L2('This block', 'Tento blok')}: ${gains.map(([id, g]) => `${exName(id)} <b style="color:#a3ff5e">+${gNum1(g)} kg</b>`).join(' · ')}</div>` : ''}
  </div>`;
}
function grStrength() { return (state.training?.prog ? blockCard() : '') + muscleMap() + strengthLevels() + smartCard(); }

/* ---------- Smart reminders: a workout day you keep missing ---------- */
function missedDay() {
  const P = state.training?.prog;
  if (!P) return null;
  const today = dkey();
  for (const wd of P.weekdays) {
    const occ = [1, 2, 3, 4].map(n => { const d = addDays(parseKey(weekStart()), wd - 7 * n); return dkey(d); }).filter(d => d >= P.created && d < today).slice(0, 3);
    if (occ.length < 3) continue;
    const missed = occ.filter(d => !(state.training.logs[d] || []).length && !cardioOn(d).some(c => c.plan));
    if (missed.length >= 2) {
      const free = [1, 2, -1, 3, -2].map(o => wd + o).find(x => x >= 0 && x <= 6 && !P.weekdays.includes(x));
      if (free != null && !gr().dismissed[`${wd}>${free}`]) return { wd, to: free, n: missed.length };
    }
  }
  return null;
}
function smartCard() {
  const m = missedDay();
  if (!m) return '';
  return `<div class="card gr-smart"><b>💡 ${L2(`You often skip ${WKD[m.wd][2]}`, `Často vynecháš ${WKD[m.wd][3].toLowerCase()}`)}</b>
    <p class="small muted" style="margin:4px 0 8px">${L2(`${m.n} of the last 3. Move that workout to ${WKD[m.to][2]}?`, `${m.n} z posledních 3. Přesunout trénink na ${WKD[m.to][3].toLowerCase()}?`)}</p>
    <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn sm primary" style="flex:1" data-action="gr-move" data-from="${m.wd}" data-to="${m.to}">${L2('Move it', 'Přesunout')}</button><button class="btn sm ghost" data-action="gr-keep" data-k="${m.wd}>${m.to}">${L2('Keep', 'Ponechat')}</button></div></div>`;
}

/* ---------- Records ---------- */
function grRecords() {
  const T = state.training || {}, a = act(), rows = [];
  Object.entries(T.best || {}).sort((x, y) => y[1].e - x[1].e).forEach(([id, b]) => rows.push(['🏋️', exName(id), `${gNum1(b.kg)} kg × ${b.reps}`, b.date]));
  const runs = Object.entries(a.cardio || {}).flatMap(([d, l]) => l.filter(c => c.type === 'run').map(c => ({ d, ...c })));
  const far = runs.filter(r => r.km).sort((x, y) => y.km - x.km)[0]; if (far) rows.push(['🏃', L2('Longest run', 'Nejdelší běh'), `${gNum1(far.km)} km`, far.d]);
  const longest = runs.sort((x, y) => y.min - x.min)[0]; if (longest) rows.push(['⏱️', L2('Longest run time', 'Nejdelší běh časem'), `${longest.min} min`, longest.d]);
  const fast = runs.filter(r => r.km >= 1).map(r => ({ ...r, pace: r.min / r.km })).sort((x, y) => x.pace - y.pace)[0]; if (fast) rows.push(['⚡', L2('Fastest pace', 'Nejrychlejší tempo'), `${Math.floor(fast.pace)}:${pad(Math.round(fast.pace % 1 * 60))} /km`, fast.d]);
  const st = Object.entries(a.steps || {}).sort((x, y) => y[1] - x[1])[0]; if (st && st[1]) rows.push(['👟', L2('Most steps', 'Nejvíc kroků'), fmtKcal(st[1]), st[0]]);
  const vol = Object.entries(T.logs || {}).flatMap(([d, l]) => l.map(x => ({ d, v: x.vol }))).sort((x, y) => y.v - x.v)[0]; if (vol?.v) rows.push(['📦', L2('Biggest workout', 'Největší trénink'), `${fmtKcal(vol.v)} kg`, vol.d]);
  const hs = state.habits.map(h => ({ h, b: bestStreak(h) })).sort((x, y) => y.b - x.b)[0]; if (hs?.b) rows.push(['🔥', `${L2('Best streak', 'Nejdelší série')} · <span class="no-tr">${esc(hs.h.name)}</span>`, `${hs.b} ${hSched(hs.h).type === 'weekly' ? L2('wk', 'týd.') : L2('days', 'dní')}`, null]);
  return `<div class="card gr-rec">${rows.length ? rows.map(([e, n, v, d]) => `<div class="gr-r"><span class="gr-re">${e}</span><span class="gr-rn">${n}</span><b class="num">${v}</b><small class="muted num">${d ? fmtDate(d, { day: 'numeric', month: 'numeric', year: '2-digit' }) : ''}</small></div>`).join('')
    : `<p class="small muted" style="margin:0">${L2('Your records show up here as you train, run and walk.', 'Tvoje rekordy se tu objeví, jak budeš trénovat, běhat a chodit.')}</p>`}</div>
    <p class="small muted p2-note">${L2('Streak freeze: one missed day a week doesn’t break a daily habit streak.', 'Zmrazení série: jeden vynechaný den za týden denní sérii návyku nepřeruší.')}</p>`;
}

/* ---------- Challenges ---------- */
const CHAL = {
  steps: ['👟', '10 000 steps for a week', '10 000 kroků celý týden', 7, d => (stepsOn(d) || 0) >= 10000],
  water: ['💧', 'Water goal for a week', 'Cíl vody celý týden', 7, d => waterTotal(d) >= waterGoal()],
  protein: ['🥩', 'Protein goal for a week', 'Cíl bílkovin celý týden', 7, d => { const t = dayTargets(d); return !!t && dayTotals(d).protein >= t.protein; }],
  mobility: ['🧘', '30 days of stretching', '30 dní protahování', 30, d => (gr().stretch[d] || 0) > 0],
  pushups: ['💥', '50 push-ups a day for 2 weeks', '50 kliků denně 2 týdny', 14, d => (gr().challenges.find(c => c.id === 'pushups')?.count?.[d] || 0) >= 50],
  nosugar: ['🍬', 'No added sugar for 2 weeks', '2 týdny bez přidaného cukru', 14, d => !!gr().challenges.find(c => c.id === 'nosugar')?.count?.[d]],
};
function chalState(c) {
  const C = CHAL[c.id], today = dkey(), days = Array.from({ length: C[3] }, (_, i) => dkey(addDays(parseKey(c.start), i)));
  const st = days.map(d => d > today ? 'future' : C[4](d) ? 'ok' : d === today ? 'open' : 'miss');
  return { days, st, done: st.every(s => s === 'ok'), failed: st.includes('miss'), n: st.filter(s => s === 'ok').length };
}
function grChallenges() {
  const mine = gr().challenges, act0 = mine.filter(c => !c.end);
  return `${act0.map(c => { const C = CHAL[c.id], s = chalState(c); return `<div class="card gr-ch ${s.failed ? 'failed' : s.done ? 'won' : ''}">
      <div class="row" style="flex-wrap:nowrap;gap:8px"><span class="gr-ce">${C[0]}</span><b style="flex:1">${L2(C[1], C[2])}</b><span class="small muted num">${s.n}/${C[3]}</span></div>
      <div class="gr-cd" style="grid-template-columns:repeat(${Math.min(C[3], 15)},1fr)">${s.st.map(x => `<i class="${x}"></i>`).join('')}</div>
      ${c.id === 'pushups' && !s.failed && !s.done ? `<div class="row" style="gap:6px;margin-top:8px"><span class="small" style="flex:1">${L2('Today', 'Dnes')}: <b class="num">${c.count?.[dkey()] || 0}</b>/50</span><button class="chip-btn" data-action="gr-cnt" data-id="pushups" data-n="10">+10</button><button class="chip-btn" data-action="gr-cnt" data-id="pushups" data-n="25">+25</button></div>` : ''}
      ${c.id === 'nosugar' && !s.failed && !s.done ? `<button class="chip-btn" style="margin-top:8px" data-action="gr-cnt" data-id="nosugar" data-n="1">${c.count?.[dkey()] ? '✓ ' + L2('Done today', 'Dnes splněno') : L2('No sugar today ✓', 'Dnes bez cukru ✓')}</button>` : ''}
      ${s.failed ? `<p class="small" style="margin:8px 0 0">${L2('A day was missed. No problem — start again.', 'Jeden den vypadl. Nevadí, začni znovu.')}</p><button class="btn sm" style="margin-top:6px" data-action="gr-join" data-id="${c.id}">${L2('Restart', 'Začít znovu')}</button>` : s.done ? `<p class="small" style="margin:8px 0 0;color:#a3ff5e">🏆 ${L2('Challenge complete!', 'Výzva splněna!')}</p><button class="btn sm ghost" style="margin-top:6px" data-action="gr-end" data-id="${c.id}">${L2('Archive', 'Archivovat')}</button>` : ''}
    </div>`; }).join('')}
    <div class="set-h p2-sec">${L2('Start a challenge', 'Začni výzvu')}</div>
    <div class="gr-chs">${Object.entries(CHAL).filter(([id]) => !act0.some(c => c.id === id)).map(([id, C]) => `<button class="card gr-chb" data-action="gr-join" data-id="${id}"><span class="gr-ce">${C[0]}</span><b>${L2(C[1], C[2])}</b><small class="muted">${C[3]} ${L2('days', 'dní')}</small></button>`).join('')}</div>
    ${mine.filter(c => c.end).length ? `<p class="small muted p2-note">🏆 ${L2('Completed', 'Splněno')}: ${mine.filter(c => c.end).map(c => L2(CHAL[c.id][1], CHAL[c.id][2])).join(' · ')}</p>` : ''}`;
}
// A finished stretching routine counts for the stretching challenge.
{
  const base = psNext;
  psNext = function (dir) { const r = base(dir); if (PS?.done && !PS.logged) { PS.logged = true; const k = dkey(); gr().stretch[k] = (gr().stretch[k] || 0) + 1; save(); } return r; };
}

/* ---------- The Progress page ---------- */
let grTab = 'body';
views.growth = () => {
  const tabs = [['body', L2('Body', 'Tělo')], ['strength', L2('Strength', 'Síla')], ['records', L2('Records', 'Rekordy')], ['challenges', L2('Challenges', 'Výzvy')]];
  const body = grTab === 'strength' ? grStrength() : grTab === 'records' ? grRecords() : grTab === 'challenges' ? grChallenges() : grBody();
  return `<div class="no-tr">${p2Head(L2('Progress', 'Pokrok'), `<a class="chip-btn" href="#year">✨ ${new Date().getFullYear()}</a>`)}
    <div class="mp-tabs" style="grid-template-columns:repeat(4,minmax(0,1fr))">${tabs.map(([k, l]) => `<button class="${grTab === k ? 'on' : ''}" data-action="gr-tab" data-id="${k}">${l}</button>`).join('')}</div>${body}</div>`;
};
Object.assign(actions, {
  'gr-tab': d => { grTab = d.id; render(); },
  'gr-open': d => { grTab = d?.id || 'body'; location.hash = '#growth'; },
  'gr-meas': () => measForm(),
  'gr-focus': d => { const P = state.training.prog; P.focus = d.v; applyFocus(P); commit(); toast(d.v === 'strength' ? L2('Strength focus: 4–6 reps on the big lifts', 'Zaměření na sílu: 4–6 opakování u hlavních cviků') : L2('Muscle focus: 8–12 reps', 'Zaměření na svaly: 8–12 opakování')); },
  'gr-move': d => { const P = state.training.prog; P.weekdays = P.weekdays.map(x => x === +d.from ? +d.to : x).sort(); syncWeek(P); commit(); toast(L2(`Moved to ${WKD[+d.to][2]} ✓`, `Přesunuto na ${WKD[+d.to][3].toLowerCase()} ✓`)); },
  'gr-keep': d => { gr().dismissed[d.k] = true; commit(); },
  'gr-join': d => { const P = gr(); P.challenges = P.challenges.filter(c => !(c.id === d.id && !c.end)); P.challenges.push({ id: d.id, start: dkey(), count: {} }); commit(); toast(L2('Challenge started 💪', 'Výzva začala 💪')); },
  'gr-end': d => { const c = gr().challenges.find(x => x.id === d.id && !x.end); if (c) c.end = dkey(); commit(); },
  'gr-cnt': d => { const c = gr().challenges.find(x => x.id === d.id && !x.end), k = dkey(); if (!c) return; c.count ||= {}; c.count[k] = d.id === 'nosugar' ? (c.count[k] ? 0 : 1) : (c.count[k] || 0) + +d.n; navigator.vibrate?.(20); commit(); },
});

/* ---------- Year in review ---------- */
views.year = () => {
  const y = String(new Date().getFullYear()), inY = d => d.startsWith(y), T = state.training || {}, a = act(), n = nut();
  const foodDays = Object.keys(n.log).filter(d => inY(d) && dayTotals(d).kcal > 0).length;
  const logs = Object.entries(T.logs || {}).filter(([d]) => inY(d)).flatMap(([, l]) => l), kg = logs.reduce((s, l) => s + (l.vol || 0), 0);
  const cardio = Object.entries(a.cardio || {}).filter(([d]) => inY(d)).flatMap(([, l]) => l), runs = cardio.filter(c => c.type === 'run'), km = runs.reduce((s, c) => s + (c.km || 0), 0);
  const ws = Object.keys(n.weight).filter(inY).sort(), wDiff = ws.length > 1 ? n.weight[ws.at(-1)] - n.weight[ws[0]] : null;
  const sl = Object.keys(a.sleep || {}).filter(inY).map(sleepHours).filter(v => v != null), steps = Object.entries(a.steps || {}).filter(([d]) => inY(d)).reduce((s, [, v]) => s + v, 0);
  const prs = Object.values(T.best || {}).filter(b => inY(b.date)).length, journal = Object.keys(state.journal).filter(inY).length;
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).map(m => { const ss = Object.keys(n.log).filter(d => d.startsWith(m)).map(d => typeof dayScore === 'function' ? dayScore(d) : null).filter(v => v != null); return { m, s: ss.length >= 5 ? avg(ss) : null }; });
  const best = months.filter(x => x.s != null).sort((p, q) => q.s - p.s)[0];
  const hs = state.habits.map(h => ({ h, b: bestStreak(h) })).sort((p, q) => q.b - p.b)[0];
  const tile = (e, big, label) => `<div class="card yr-t"><span class="yr-e">${e}</span><b class="num">${big}</b><span class="small muted">${label}</span></div>`;
  const mname = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString(LANG === 'cs' ? 'cs-CZ' : 'en-GB', { month: 'long' });
  return `<div class="no-tr yr">${p2Head(`✨ ${L2('Your', 'Tvůj')} ${y}`)}
    <p class="small muted" style="margin:-4px 0 12px">${L2('Everything you did this year, in one place.', 'Všechno, co jsi letos udělal, na jednom místě.')}</p>
    ${wDiff != null ? `<div class="card yr-hero"><span class="small muted">${L2('Weight', 'Váha')}</span><b class="num">${wDiff <= 0 ? '−' : '+'}${gNum1(Math.abs(wDiff))} kg</b><span class="small muted num">${gNum1(n.weight[ws[0]])} → ${gNum1(n.weight[ws.at(-1)])} kg</span></div>` : ''}
    <div class="yr-grid">
      ${tile('🏋️', logs.length, L2('workouts', 'tréninků'))}${tile('📦', kg >= 1000 ? gNum1(kg / 1000) + ' t' : fmtKcal(kg) + ' kg', L2('lifted', 'zvednuto'))}
      ${tile('🏃', runs.length, L2('runs', 'běhů') + (km ? ` · ${gNum1(km)} km` : ''))}${tile('🏆', prs, L2('records', 'rekordů'))}
      ${tile('🍽', foodDays, L2('days of food logged', 'dní se zapsaným jídlem'))}${tile('😴', sl.length ? fmtHM(avg(sl)) : '–', L2('average sleep', 'průměrný spánek'))}
      ${tile('👟', steps >= 1e6 ? gNum1(steps / 1e6) + ' M' : fmtKcal(steps), L2('steps', 'kroků'))}${tile('📓', journal, L2('journal days', 'dní v deníku'))}
    </div>
    ${best ? `<div class="card yr-row">🌟 ${L2('Best month', 'Nejlepší měsíc')}: <b>${mname(best.m)}</b> <span class="gr gr-${gradeOf(best.s)}">${gradeOf(best.s)}</span></div>` : ''}
    ${hs?.b ? `<div class="card yr-row">🔥 ${L2('Longest streak', 'Nejdelší série')}: <b class="no-tr">${esc(hs.h.name)}</b> · ${hs.b} ${L2('days', 'dní')}</div>` : ''}
    <div class="card yr-bars"><div class="small muted" style="margin-bottom:6px">${L2('Month grades', 'Známky měsíců')}</div><div class="yr-m">${months.map(x => `<span><i style="height:${x.s != null ? x.s * 10 : 4}%;background:${x.s != null ? GRADE_COL[gradeOf(x.s)] : 'rgba(255,255,255,.08)'}"></i><small>${mname(x.m).slice(0, 1).toUpperCase()}</small></span>`).join('')}</div></div>
  </div>`;
};

/* ---------- Ways in ---------- */
{
  const base = views.you;
  views.you = () => {
    const html = base(), card = `<button class="card wo-link no-tr" data-action="gr-open"><span class="wo-ni" style="background:rgba(163,255,94,.12)">📈</span><span style="flex:1;text-align:left"><b>${L2('Progress', 'Pokrok')}</b><br><span class="small muted">${L2('Measurements, muscle map, records, challenges', 'Míry, mapa svalů, rekordy, výzvy')}</span></span>${icon('right', 'chev')}</button>`;
    const i = html.lastIndexOf('</div>');
    return i < 0 ? html + card : html.slice(0, i) + card + html.slice(i);
  };
  Object.assign(views.you, base);
}
{
  const base = views.program;
  views.program = () => { const html = base(); return progEdit || !state.training?.prog ? html : html.replace('<div class="set-h p2-sec">', smartCard() + '<div class="set-h p2-sec">'); };
  Object.assign(views.program, base);
}
{
  const base = buildSnapshot;
  buildSnapshot = function () {
    const s = base(), L = [], ks = measKeys(), last = gr().meas[ks.at(-1)];
    if (last) L.push(`Latest measurements (${ks.at(-1)}): ${MEAS.filter(([k]) => last[k]).map(([k, en]) => `${en} ${last[k]} cm`).join(', ')}${bodyFat(last) != null ? `; body fat estimate ${bodyFat(last)} %` : ''}.`);
    const ch = gr().challenges.filter(c => !c.end); if (ch.length) L.push(`Active challenges: ${ch.map(c => `${CHAL[c.id][1]} (day ${chalState(c).n}/${CHAL[c.id][3]})`).join('; ')}.`);
    const m = missedDay(); if (m) L.push(`Often skips the ${WKD[m.wd][2]} workout (${m.n} of the last 3).`);
    return L.length ? s + '\n\n## Progress\n' + L.join('\n') : s;
  };
}
