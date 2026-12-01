'use strict';
/* Mobile-first UI: line icons, the Today screen and the Progress hub. */

/* ---------- Line icons (24×24, stroke) ---------- */
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  trend: '<path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 3v4M17 5h4M5 17v4M3 19h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10.5 8v8M14 8v8M17 8v8"/>',
  scale: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7.5 9.5a6 6 0 0 1 9 0"/><path d="M12 9l1.5 2.5"/>',
  label: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 7h7M8.5 11h7M8.5 15h4"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  person: '<circle cx="12" cy="4.5" r="2.5"/><path d="M12 8v7M7 10.5h10M9.5 22l2.5-7 2.5 7"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
  listcheck: '<path d="M3 17l2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  steps: '<path d="M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 1 1-4 0z"/><path d="M20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 1 0 4 0z"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.2.5 1.2 1.4 2.2 2.5 2.7z"/>',
};
const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
$$('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

const isWide = () => matchMedia('(min-width: 761px)').matches;
// A card that folds closed on phones (open on wide screens) to keep pages short.
function fold(title, body, { sub = '', open = false } = {}) {
  return `<details class="card fold" ${open || isWide() ? 'open' : ''}>
    <summary><h2>${title}</h2>${sub ? `<span class="small muted">${sub}</span>` : ''}<span class="spacer"></span>${icon('right', 'chev')}</summary>
    <div class="fold-body">${body}</div></details>`;
}

/* ---------- Progress ring ---------- */
function ring({ value, max, label, center, sub, grad, glow, href }) {
  const r = 34, c = 2 * Math.PI * r, p = max ? Math.min(1, value / max) : 0;
  const id = 'rg-' + label.toLowerCase().replace(/\W/g, '');
  const off = (c * (1 - p)).toFixed(1);
  return `<a class="ring" href="${href}">
    <svg viewBox="0 0 84 84" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${grad[0]}"/><stop offset="1" stop-color="${grad[1]}"/></linearGradient></defs>
      <circle cx="42" cy="42" r="${r}" class="ring-bg"/>
      <circle cx="42" cy="42" r="${r}" class="ring-fg" stroke="url(#${id})" style="--c:${c.toFixed(1)};${p > 0 && glow ? `filter:drop-shadow(0 0 4px ${glow})` : ''}"
        stroke-dasharray="${c.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${off}" transform="rotate(-90 42 42)"/>
    </svg>
    <span class="ring-center"><span>${center}</span></span>
    <span class="ring-label">${label}</span>
    <span class="ring-sub">${sub}</span>
  </a>`;
}

/* ---------- Today ---------- */
let todayDate = dkey();
views.today = () => {
  const k = todayDate, today = dkey(), isToday = k === today;
  const hour = new Date().getHours();
  const greet = isToday ? (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') : `<span class="no-tr">${dayLabel(k)}</span>`;
  const n = nut(), t = n.targets, kcal = dayTotals(k).kcal, water = waterTotal(k), wGoal = waterGoal();
  // Habits shown today: scheduled ones, plus weekly ones (they can be done any day)
  const habits = state.habits.filter(h => hDue(h, k));
  const counted = habits.filter(h => hSched(h).type !== 'weekly' || hDone(h, k));
  const doneN = counted.filter(h => hDone(h, k)).length;
  const mood = state.journal[k]?.mood;
  const prev = dkey(addDays(parseKey(k), -1)), next = dkey(addDays(parseKey(k), 1));

  const rings = [
    ring({ value: kcal, max: t?.kcal, label: 'Calories', center: fmtKcal(kcal), sub: t ? (kcal <= t.kcal ? `${fmtKcal(t.kcal - kcal)} left` : `${fmtKcal(kcal - t.kcal)} over`) : 'set a target', grad: ['#ff6b3d', '#ffb341'], href: '#food' }),
    ring({ value: water, max: wGoal, label: 'Water', center: fmtL(water).replace(' l', '<small>l</small>'), sub: `of ${fmtL(wGoal)}`, grad: ['#3dd9ff', '#7b61ff'], href: '#food' }),
    ring({ value: doneN, max: counted.length, label: 'Habits', center: `${doneN}<small>/${counted.length}</small>`, sub: counted.length ? (doneN === counted.length ? 'all done 🎉' : `${counted.length - doneN} to go`) : 'none today', grad: ['#a3ff5e', '#5effc4'], glow: '#a3ff5e', href: '#habits' }),
  ].join('');

  const quick = [
    canScan() ? ['today-scan', 'scan', 'Scan'] : null,
    ['today-foodphoto', 'camera', 'Photo AI'],
    ['today-label', 'label', 'Label'],
    ['today-food', 'utensils', 'Food'],
    ['today-water', 'droplet', '+250 ml'],
    ['today-sleep', 'moon', 'Sleep'],
    ['today-steps', 'steps', 'Steps'],
    ['today-cardio', 'activity', 'Cardio'],
    ['today-weight', 'scale', 'Weight'],
    ['today-photo', 'person', 'Physique'],
    ['today-journal', 'book', 'Journal'],
  ].filter(Boolean).map(([a, ic, l]) => `<button class="quick" data-action="${a}"><span class="quick-ic">${icon(ic)}</span><span>${l}</span></button>`).join('');

  // Weekly review nudge: Fri–Sun for this week, Monday for last week
  const dow = new Date().getDay(), thisWk = weekStart(), lastWk = dkey(addDays(parseKey(thisWk), -7));
  const nudgeWk = !isToday ? null : [5, 6, 0].includes(dow) && !reviewHas(thisWk) ? thisWk : dow === 1 && !reviewHas(lastWk) ? lastWk : null;
  const insight = analyze(90).findings[0];
  const goals = state.goals.filter(g => !g.done).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, 2);

  return `
  <div class="today-head">
    <div><div class="small muted">${isToday ? `Today · <span class="no-tr">${dayLabel(k)}</span>` : `${k === dkey(addDays(new Date(), -1)) ? 'Yesterday' : 'Looking back'} · <button class="linkbtn" data-action="today-day" data-date="${today}">Back to today</button>`}</div>
      <h1>${greet}</h1></div>
    <div class="day-nav">
      ${langSwitch()}
      <button class="icon-btn" data-action="today-day" data-date="${prev}" aria-label="Previous day">${icon('left')}</button>
      <button class="icon-btn" data-action="today-day" data-date="${next}" aria-label="Next day" ${isToday ? 'disabled' : ''}>${icon('right')}</button>
    </div>
  </div>

  <div class="card rings">${rings}</div>
  ${activityStrip(k)}

  <div class="quick-row">${quick}</div>

  ${(() => {
    const bd = isToday ? backupDue() : null;
    if (bd == null) return '';
    return `<div class="card nudge backup-nudge">${icon('database')}<span><b>Time for a backup</b><br><span class="small muted">${state.meta.lastBackup ? `Last one was ${bd} days ago` : 'You haven’t backed up yet'}. Takes 5 seconds.</span></span>
      <button class="btn sm primary" data-action="${canShareFiles() ? 'export-share' : 'export'}">Back up</button></div>`;
  })()}

  ${(() => { const ym = isToday ? reportDue() : null; return ym ? `<button class="card nudge" data-action="report-open" data-id="${ym}">${icon('sparkles')}<span><b>Your ${monthLabel(ym).split(' ')[0]} report</b><br><span class="small muted">Let your coach review last month</span></span>${icon('right', 'chev')}</button>` : ''; })()}

  ${nudgeWk ? `<button class="card nudge" data-action="review-week" data-date="${nudgeWk}">${icon('calendar')}<span><b>Weekly review</b><br><span class="small muted">Take 10 minutes to look back at ${nudgeWk === thisWk ? 'this' : 'last'} week</span></span>${icon('right', 'chev')}</button>` : ''}

  <div class="card">
    <div class="card-head"><h2>Habits</h2><a href="#habits" class="small">Manage</a></div>
    ${habits.length ? `<div class="habit-list">${habits.map(h => habitTodayRow(h, k)).join('')}</div>`
      : state.habits.length ? '<p class="muted small" style="margin:0">No habits scheduled for this day. Enjoy the rest! 🌿</p>'
      : `<button class="empty-btn" data-action="add-habit">${icon('plus')} Add your first habit</button>`}
  </div>

  <div class="card">
    <div class="card-head"><h2>How do you feel?</h2>${mood ? `<a href="#journal" class="small" data-action="open-entry" data-date="${k}">Add a note</a>` : ''}</div>
    <div class="moods mood-row">${MOODS.map(m => `<button class="mood ${mood === m.v ? 'on' : ''}${mood === m.v && justMood === m.v ? ' pop' : ''}" title="${m.l}" aria-label="${m.l}" data-action="quick-mood" data-mood="${m.v}" data-date="${k}">${m.e}</button>`).join('')}</div>
  </div>

  ${insight ? `<a class="card insight-card tone-${insight.tone}" href="#insights"><span class="f-icon">${insight.icon}</span><span>${insight.text.replace(/<a [^>]*>|<\/a>/g, '')}</span>${icon('right', 'chev')}</a>` : ''}

  ${goals.length ? `<div class="card"><div class="card-head"><h2>Goals in focus</h2><a href="#goals" class="small">All goals</a></div><div class="stack">${goals.map(goalMini).join('')}</div></div>` : ''}`;
};

/* ---------- Progress hub ---------- */
views.progress = () => {
  const ratings = sortedRatings(), latest = ratings.at(-1), prev = ratings.at(-2);
  const score = lifeScore(latest), prevScore = lifeScore(prev);
  const active = state.goals.filter(g => !g.done);
  const avgGoal = active.length ? active.reduce((s, g) => s + goalPct(g), 0) / active.length : null;
  const n = nut(), wk = Object.keys(n.weight).sort(), w90 = wk.filter(d => d >= dkey(addDays(new Date(), -90)));
  const wNow = wk.length ? n.weight[wk.at(-1)] : null;
  const w30 = wk.filter(d => d <= dkey(addDays(new Date(), -30))).at(-1);
  const wDelta = wNow != null && w30 ? r1(wNow - n.weight[w30]) : null;
  const photoDays = typeof photoDates === 'function' ? photoDates() : [];
  const last14 = lastNDays(14);
  const habitRate = avg(state.habits.map(h => habitRateIn(h, last14)).filter(v => v != null));
  const days30 = lastNDays(30), moods = days30.map(k => state.journal[k]?.mood ?? null);
  const findings = analyze(90).findings.slice(0, 3);
  const lastReview = Object.keys(state.reviews).filter(reviewHas).sort().at(-1);

  const tile = (href, ic, label, value, sub) => `<a class="tile" href="${href}"><span class="tile-ic">${icon(ic)}</span><span class="tile-label">${label}</span><span class="tile-value">${value}</span><span class="tile-sub">${sub}</span></a>`;

  return `
  <div class="page-head"><div><h1>Progress</h1><p>Your goals, body, habits and life balance over time.</p></div></div>

  <div class="tiles">
    ${tile('#goals', 'target', 'Goals', avgGoal != null ? Math.round(avgGoal * 100) + '%' : '–', `${active.length} active`)}
    ${tile('#habits', 'listcheck', 'Habits', habitRate != null ? Math.round(habitRate * 100) + '%' : '–', 'last 14 days')}
    ${tile('#photos', 'person', 'Body', wNow != null ? `${wNow}<small> kg</small>` : '–', wDelta != null ? `${wDelta > 0 ? '+' : ''}${wDelta} kg / 30 d` : photoDays.length ? `${photoDays.length} photo sessions` : 'log weight')}
    ${tile('#areas', 'compass', 'Life score', score != null ? `${round(score)}<small>/10</small>` : '–', score != null && prevScore != null ? `${score - prevScore >= 0 ? '▲' : '▼'} ${Math.abs(round(score - prevScore))} vs last` : 'do a check-in')}
  </div>

  ${findings.length ? `<div class="card"><div class="card-head"><h2>Insights</h2><a href="#insights" class="small">All insights</a></div>
    <ul class="findings">${findings.map(f => `<li class="tone-${f.tone}"><span class="f-icon">${f.icon}</span><span>${f.text}</span></li>`).join('')}</ul></div>` : ''}

  <div class="grid cols-2" style="margin-top:16px">
    <div class="card">
      <div class="card-head"><h2>Goals</h2><button class="btn sm" data-action="add-goal">${icon('plus')} New</button></div>
      ${active.length ? `<div class="stack">${active.slice(0, 4).map(goalMini).join('')}</div>${active.length > 4 ? `<a href="#goals" class="small" style="display:inline-block;margin-top:10px">+ ${active.length - 4} more</a>` : ''}` : '<p class="muted small" style="margin:0">No active goals yet.</p>'}
    </div>

    <div class="card">
      <div class="card-head"><h2>Body</h2><a href="#photos" class="small">Photos${photoDays.length ? ` (${photoDays.length})` : ''}</a></div>
      ${w90.length >= 2 ? (() => {
        const vals = w90.map(d => n.weight[d]);
        return lineChart([{ name: 'Weight', color: 'var(--accent)', values: vals }], w90.map(d => fmtDate(d)), { min: Math.floor(Math.min(...vals) - 1), max: Math.ceil(Math.max(...vals) + 1), ticks: 4 });
      })() : '<p class="muted small" style="margin:0">Log your weight a few times a week to see the trend.</p>'}
      ${weightHistoryHtml(4)}
      <div class="row" style="margin-top:10px"><button class="btn sm" data-action="today-weight">${icon('scale')} Log weight</button><button class="btn sm" data-action="ph-add">${icon('camera')} Add photos</button></div>
    </div>

    ${fold('Mood · 30 days', moods.some(v => v != null)
      ? lineChart([{ name: 'Mood', color: 'var(--accent)', values: moods }], days30.map(k => fmtDate(k)), { min: 1, max: 5 })
      : '<p class="muted small" style="margin:0">Rate your mood on the Today screen to see the trend.</p>')}

    ${fold('Life balance', (latest ? radarChart(state.areas, [
        ...(prev ? [{ scores: prev.scores, color: 'var(--muted)', fill: 0, dash: true }] : []),
        { scores: latest.scores, color: 'var(--accent)', fill: 0.18 },
      ]) : '<p class="muted small">Rate each area of your life from 1–10 to see your balance.</p>')
      + `<a class="btn sm" href="#areas" style="margin-top:8px;display:inline-flex">Check in</a>`, { sub: latest ? `last ${fmtDate(latest.date)}` : '' })}
  </div>

  <div class="link-list card" style="margin-top:16px">
    <a href="#review">${icon('calendar')}<span>Weekly review<br><span class="small muted">${lastReview ? `Last: week of ${fmtDate(lastReview)}${state.reviews[lastReview].rating ? ` · ${state.reviews[lastReview].rating}/10` : ''}` : 'Look back at your week'}</span></span>${icon('right', 'chev')}</a>
    <a href="#report">${icon('sparkles')}<span>Monthly report<br><span class="small muted">${Object.keys(state.reports).length ? `${Object.keys(state.reports).length} written · latest ${monthLabel(Object.keys(state.reports).sort().at(-1))}` : 'Your month reviewed by the AI coach'}</span></span>${icon('right', 'chev')}</a>
    <a href="#activity">${icon('moon')}<span>Sleep & activity<br><span class="small muted">${(() => { const a = avg(lastNDays(7).map(sleepHours).filter(v => v != null)); return a ? `Sleep ${fmtHM(a)} avg · ` : ''; })()}${lastNDays(7).reduce((t, d) => t + cardioMin(d), 0)} min cardio this week</span></span>${icon('right', 'chev')}</a>
    <a href="#insights">${icon('chart')}<span>All insights & charts<br><span class="small muted">Patterns, forecasts, weekday trends</span></span>${icon('right', 'chev')}</a>
    <a href="#journal">${icon('book')}<span>Journal<br><span class="small muted">${journalStreak()} day streak</span></span>${icon('right', 'chev')}</a>
  </div>`;
};

/* ---------- Celebrations ---------- */
// A short confetti burst (and a vibration) for real wins: all habits done, a goal reached, water goal hit.
function celebrate(big = true) {
  navigator.vibrate?.(big ? [20, 40, 30] : 18);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.getElementById('confetti')?.remove();
  const cv = document.createElement('canvas');
  cv.id = 'confetti';
  document.body.appendChild(cv);
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#a3ff5e', '#3dd9ff', '#ff8a3d', '#ff5c7a', '#7b61ff', '#ffffff'];
  const parts = Array.from({ length: big ? 150 : 60 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 90, y: H * 0.38,
    vx: (Math.random() - 0.5) * (big ? 14 : 9), vy: -Math.random() * (big ? 14 : 10) - 4,
    s: 4 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    c: colors[Math.floor(Math.random() * colors.length)], round: Math.random() < 0.3,
  }));
  const t0 = performance.now();
  const frame = t => {
    const el = (t - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - el / 2.2); ctx.fillStyle = p.c;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 7); ctx.fill(); } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    if (el < 2.3) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}
// Adding water: celebrate when this drink reaches the daily goal.
function waterWithCelebration(kind, ml, date) {
  const before = waterTotal(date);
  addDrink(kind, ml, date);
  commit();
  if (before < waterGoal() && waterTotal(date) >= waterGoal()) celebrate(false);
}

/* ---------- New day while the app stays open ---------- */
// An installed app can sit in the background overnight. When it comes back on a new day,
// pages that were showing "today" move to the new today instead of writing to yesterday.
let lastToday = dkey();
function checkNewDay() {
  const now = dkey();
  if (now === lastToday) return;
  const prev = lastToday;
  lastToday = now;
  if (todayDate === prev) todayDate = now;
  if (foodDate === prev) foodDate = now;
  if (activityDate === prev) activityDate = now;
  if (journalDate === prev) journalDate = now;
  if (!$('#modal').open) render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewDay(); });
setInterval(checkNewDay, 60000);

/* ---------- Actions ---------- */
function weightForm(date = dkey()) {
  const w = nut().weight, had = w[date] != null;
  openForm({
    title: had ? 'Edit weight' : 'Log weight',
    fields: [
      { name: 'date', label: 'Date', type: 'date', value: date, max: dkey() },
      { name: 'kg', label: 'Weight (kg) — decimals like 82.4 are fine', type: 'number', value: w[date] ?? latestWeight() ?? '' },
    ],
    submit: 'Save',
    onSubmit: v => {
      const kg = num(v.kg), d = v.date || date;
      if (!kg || kg < 20 || kg > 400) return 'Enter your weight in kg, e.g. 82.4';
      if (d > dkey()) return 'The date can’t be in the future';
      if (had && d !== date) delete w[date]; // moved to another day
      w[d] = r1(kg); commit(); toast('Weight saved ✓');
    },
    onDelete: had ? () => { delete w[date]; commit(); toast('Weight entry deleted'); } : null,
  });
}
// Recent weigh-ins: tap one to fix the number or the date, or delete it.
function weightHistoryHtml(limit = 6) {
  const w = nut().weight, ks = Object.keys(w).sort().reverse().slice(0, limit);
  if (!ks.length) return '';
  return `<div class="weigh-list">${ks.map((d, i) => {
    const prev = Object.keys(w).sort().reverse()[i + 1], diff = prev != null ? r1(w[d] - w[prev]) : null;
    return `<button type="button" class="weigh-row" data-action="weight-edit" data-date="${d}">
      <span class="no-tr">${dayLabel(d, true)}</span>
      <b class="num">${String(w[d]).replace('.', LANG === 'cs' ? ',' : '.')} kg</b>
      <span class="small ${diff == null ? 'muted' : diff <= 0 ? 'up' : 'muted'}">${diff == null || diff === 0 ? '' : (diff > 0 ? '+' : '') + diff}</span>
      ${icon('edit')}</button>`;
  }).join('')}</div>`;
}
Object.assign(actions, {
  'set-lang': d => { if (d.id !== LANG) setLang(d.id); },
  'today-day': d => { todayDate = d.date > dkey() ? dkey() : d.date; render(); },
  'today-foodphoto': () => { foodDate = todayDate; startPhotoAdd(todayDate); },
  'today-label': () => { foodDate = todayDate; startPhotoAdd(todayDate, 'label'); },
  'today-scan': () => { foodDate = todayDate; openAddFood(todayDate); startScan(); },
  'today-food': () => { foodDate = todayDate; openAddFood(todayDate); },
  'today-water': () => { navigator.vibrate?.(15); waterWithCelebration('water', 250, todayDate); toast(`💧 +250 ml · ${fmtL(waterTotal(todayDate))}`); },
  'today-weight': () => weightForm(location.hash === '#progress' ? dkey() : todayDate),
  'weight-edit': d => weightForm(d.date),
  'today-photo': () => openAddPhotos(todayDate),
  'today-journal': () => { journalDate = todayDate; location.hash = '#journal'; },
});
