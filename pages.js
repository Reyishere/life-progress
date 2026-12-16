'use strict';
/* The other pages in Food's style: Habits, Goals, Sleep and activity, Journal, Physique, Insights, Weekly review.
   Calm dark cards, thin rings for "how far today", slim bars for progress, grade chips where there are grades,
   no coloured badge next to the title. The logic (forms, actions, streaks, forecasts) is reused from the older
   pages; only the layout is new. Texts in both languages (L2). */

['habits', 'goals', 'activity', 'photos', 'journal', 'review', 'insights', 'settings'].forEach(r => delete PAGE_BADGES[r]);

const P2_TONE = { good: '#a3ff5e', info: '#3dd9ff', warn: '#ffb341', bad: '#ff5c7a' };
// A thin ring with a value in the middle (the same look as the calorie ring on Food).
function p2Ring(p, col, center, sub, attrs = '') {
  const R = 34, L = 2 * Math.PI * R;
  return `<button type="button" class="fr-tap p2-r" ${attrs}>
    <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${R}" class="fr-track"/>
      ${p > 0 ? `<circle cx="42" cy="42" r="${R}" class="fr-fill" style="stroke:${col}" stroke-dasharray="${(L * Math.min(1, p)).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 42 42)"/>` : ''}</svg>
    <span class="fr-c"><b class="num">${center}</b>${sub ? `<small class="num">${sub}</small>` : ''}</span></button>`;
}
const p2Bar = (p, col) => `<div class="mc-bar p2-bar"><i style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%;background:${col}"></i></div>`;
const p2Head = (title, right = '') => `<div class="page-head p2-head"><div><h1>${title}</h1></div>${right}</div>`;
const p2Add = (action, label) => `<button type="button" class="icon-btn p2-add" data-action="${action}" aria-label="${label}">${icon('plus')}</button>`;

/* ---------- Habits ---------- */
views.habits = () => {
  const today = dkey(), days = lastNDays(7);
  if (!state.habits.length) return p2Head(L2('Habits', 'Návyky'), p2Add('add-habit', L2('New habit', 'Nový návyk')))
    + `<div class="card">${emptyState({ emoji: '🌱', title: L2('No habits yet', 'Zatím žádné návyky'), text: L2('Ideas: “Drink water” (8 glasses), “Read 20 pages”, “Gym” (3× per week), “No phone after 22:00”.', 'Nápady: „Pít vodu“ (8 sklenic), „Číst 20 stran“, „Posilovna“ (3× týdně), „Bez mobilu po 22:00“.'), action: 'add-habit', label: L2('Add your first habit', 'Přidat první návyk') })}</div>` + remindersCard();
  const due = state.habits.filter(h => hDue(h, today)), done = due.filter(h => hDone(h, today));
  const wk = weekDays(weekStart()).filter(d => d <= today);
  const rate = avg(state.habits.map(h => habitRateIn(h, wk)).filter(v => v != null));
  const best = state.habits.reduce((m, h) => streak(h) > streak(m) ? h : m, state.habits[0]), bs = streak(best);
  const row = h => {
    const t = hTarget(h), c = hCount(h, today), on = c >= t, s = streak(h), sc = hSched(h);
    const sub = [scheduleText(h), t > 1 && c ? `${c}/${t}` : '', sc.type === 'weekly' ? `${weekCount(h, today)}/${sc.times} ${L2('this week', 'tento týden')}` : '']
      .filter(Boolean).join(' · ');
    return `<div class="hb-row ${on ? 'on' : ''}">
      <button type="button" class="hb-check" data-action="toggle-habit" data-id="${h.id}" data-date="${today}" ${t > 1 && !on ? 'data-inc="1"' : ''} aria-pressed="${on}">${on ? icon('check') : t > 1 && c ? `<b class="num">${c}</b>` : ''}</button>
      <button type="button" class="hb-name" data-action="edit-habit" data-id="${h.id}"><b class="no-tr">${h.icon ? esc(h.icon) + ' ' : ''}${esc(h.name)}</b><small>${s ? `<span class="hb-fl">🔥 ${s}${sc.type === 'weekly' ? ' ' + L2('wk', 'týd.') : ''}</span> · ` : ''}${sub}</small></button>
      <div class="hb-sq">${days.map(k => {
        const cc = hCount(h, k), d = cc >= t, du = hDue(h, k) || d;
        return `<button type="button" class="${d ? 'on' : cc ? 'part' : !du ? 'rest' : ''} ${k === today ? 'today' : ''}" data-action="toggle-habit" data-id="${h.id}" data-date="${k}" title="${fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short' })}" aria-label="${fmtDate(k)}"></button>`;
      }).join('')}</div>
    </div>`;
  };
  return p2Head(L2('Habits', 'Návyky'), p2Add('add-habit', L2('New habit', 'Nový návyk'))) + `
  <div class="card p2-side">
    ${p2Ring(due.length ? done.length / due.length : 0, '#a3ff5e', `${done.length}/${due.length}`, L2('today', 'dnes'))}
    <div class="p2-st"><b>${!due.length ? L2('Nothing due today', 'Dnes nic na řadě') : done.length === due.length ? L2('All done today 🎉', 'Dnes vše hotovo 🎉') : L2(`${due.length - done.length} left today`, `Dnes zbývá ${due.length - done.length}`)}</b>
      <span class="small muted num">${rate != null ? `${Math.round(rate * 100)} % ${L2('this week', 'tento týden')}` : ''}</span>
      ${bs ? `<span class="small muted">${L2('Best streak', 'Nejdelší série')} <b class="hb-fl">🔥 ${bs}</b> · <span class="no-tr">${esc(best.name)}</span></span>` : ''}</div>
  </div>
  <div class="card hb-list">
    <div class="hb-days"><span></span><span></span><div class="hb-sq">${days.map(k => `<span>${parseKey(k).toLocaleDateString(LANG === 'cs' ? 'cs-CZ' : 'en-GB', { weekday: 'narrow' })}</span>`).join('')}</div></div>
    ${state.habits.map(row).join('')}
  </div>
  <p class="small muted p2-note">${L2('Tap the box to tick today, a square for another day, the name to edit.', 'Ťukni na políčko pro dnešek, na čtvereček pro jiný den, na název pro úpravu.')}</p>
  ${remindersCard()}`;
};

/* ---------- Goals ---------- */
const gNum = v => { const n = num(v) ?? 0; return Math.abs(n) >= 1000 ? fmtKcal(n) : String(round(n, 2)).replace('.', LANG === 'cs' ? ',' : '.'); };
const GOAL_WORDS = {
  reached: ['Target reached', 'Cíl splněn'], ontrack: ['On track', 'Podle plánu'], pace: ['Moving forward', 'Postupuje'], behind: ['A bit behind', 'Trochu pozadu'],
  stalled: ['No progress lately', 'Poslední dobou stojí'], overdue: ['Past the deadline', 'Po termínu'], early: ['Just started', 'Teprve začíná'],
};
views.goals = () => {
  const match = g => goalFilter === 'all' || g.areaId === goalFilter;
  const active = state.goals.filter(g => !g.done && match(g)), done = state.goals.filter(g => g.done && match(g));
  const w = typeof weightInfo === 'function' ? weightInfo() : null;
  const fmtW = v => String(v).replace('.', LANG === 'cs' ? ',' : '.');
  const card = g => {
    const p = goalPct(g), f = goalForecast(g), tone = g.done ? 'good' : GOAL_STATUS[f.status]?.tone || 'info', col = P2_TONE[tone];
    const u = g.unit ? ' ' + esc(g.unit) : '', log = [...(g.log || [])].reverse();
    const dl = g.deadline ? daysBetween(dkey(), g.deadline) : null;
    const when = g.deadline ? `${L2('by', 'do')} ${fmtDate(g.deadline)}${!g.done && dl >= 0 ? ` · ${dl === 0 ? L2('today', 'dnes') : L2(`${dl} days left`, `zbývá ${dl} d`)}` : ''}` : '';
    return `<div class="card g2 ${g.done ? 'done' : ''}">
      <div class="g2-top"><button type="button" class="g2-t" data-action="edit-goal" data-id="${g.id}"><b class="no-tr">${esc(g.title)}</b>${g.why ? `<small class="no-tr">${esc(g.why)}</small>` : ''}</button><b class="num g2-p" style="color:${col}">${Math.round(p * 100)} %</b></div>
      ${p2Bar(p, col)}
      <div class="small muted num g2-m"><span>${gNum(g.current)} / ${gNum(g.target)}${u}</span>${when ? `<span>${when}</span>` : ''}</div>
      <div class="g2-foot">
        ${g.done ? `<span class="g2-st" style="--c:${col}">🎉 ${L2('Achieved', 'Splněno')}${g.doneDate ? ' · ' + fmtDate(g.doneDate) : ''}</span><span class="spacer"></span><button class="btn sm ghost" data-action="toggle-goal" data-id="${g.id}">↺ ${L2('Reopen', 'Znovu otevřít')}</button>`
          : `<span class="g2-st" style="--c:${col}">${L2(...GOAL_WORDS[f.status] || GOAL_WORDS.pace)}</span><span class="spacer"></span>
             <button class="icon-btn g2-ok" data-action="toggle-goal" data-id="${g.id}" aria-label="${L2('Mark achieved', 'Označit jako splněný')}">✓</button>
             <button class="btn sm primary" data-action="log-goal" data-id="${g.id}">+ ${L2('Update', 'Zapsat')}</button>`}
      </div>
      ${log.length ? `<details class="g2-log"><summary class="small muted">${L2('History', 'Historie')} (${log.length})</summary><ul class="log">${log.slice(0, 20).map(l => `<li><span class="muted">${fmtDate(l.date)}</span><b>${round(l.value, 2)}</b><span class="no-tr">${esc(l.note || '')}</span></li>`).join('')}</ul>
        <button class="btn sm ghost danger" data-action="del-goal" data-id="${g.id}">${L2('Delete goal', 'Smazat cíl')}</button></details>` : ''}
    </div>`;
  };
  const areas = state.areas.filter(a => state.goals.some(g => g.areaId === a.id));
  return p2Head(L2('Goals', 'Cíle'), p2Add('add-goal', L2('New goal', 'Nový cíl'))) + `
  ${areas.length ? `<div class="chips p2-chips"><button class="chip-btn ${goalFilter === 'all' ? 'on' : ''}" data-action="goal-filter" data-id="all">${L2('All', 'Vše')}</button>
    ${areas.map(a => `<button class="chip-btn ${goalFilter === a.id ? 'on' : ''}" data-action="goal-filter" data-id="${a.id}"><span class="no-tr">${esc(a.name)}</span></button>`).join('')}</div>` : ''}
  ${w?.goal != null && goalFilter === 'all' ? `<button type="button" class="card g2 g2-w" data-action="you-goal">
      <div class="g2-top"><span class="g2-t"><b>${L2('Weight', 'Váha')} ${fmtW(w.goal)} kg</b><small>${L2('from You', 'z Ty')} · ${L2('now', 'teď')} ${fmtW(w.now)} kg</small></span><b class="num g2-p" style="color:var(--accent)">${Math.round(w.p * 100)} %</b></div>
      ${p2Bar(w.p, 'var(--accent)')}
      <div class="small muted num g2-m"><span>${L2('Start', 'Start')} ${fmtW(w.start)} kg</span><span>${w.reached ? L2('Goal reached 🎉', 'Cíl splněn 🎉') : w.weeks ? L2(`about ${w.weeks} weeks to go`, `zhruba ${w.weeks} týdnů`) : ''}</span></div>
    </button>` : ''}
  ${active.length ? active.map(card).join('') : `<div class="card">${emptyState({ emoji: '🎯', title: L2('No goals yet', 'Zatím žádné cíle'), text: L2('Try something like “Run 100 km this month” or “Save €5,000”.', 'Zkus třeba „Uběhnout 100 km tento měsíc“ nebo „Ušetřit 50 000 Kč“.'), action: 'add-goal', label: L2('New goal', 'Nový cíl') })}</div>`}
  ${done.length ? `<details class="p2-done"><summary class="set-h">${L2('Achieved', 'Splněné')} 🎉 (${done.length})</summary>${done.map(card).join('')}</details>` : ''}`;
};

/* ---------- Sleep and activity ---------- */
const CARDIO_CS = { run: 'Běh', walk: 'Chůze', bike: 'Kolo', swim: 'Plavání', hike: 'Turistika', gym: 'Kardio stroj', sport: 'Sport / hra', other: 'Jiné' };
views.activity = () => {
  const k = activityDate, s = act().sleep[k], h = sleepHours(k), steps = stepsOn(k), cs = cardioOn(k);
  const days14 = lastNDays(14), last7 = lastNDays(7);
  const sleepVals = days14.map(sleepHours), stepVals = days14.map(d => stepsOn(d) || null);
  const avgSleep = avg(last7.map(sleepHours).filter(v => v != null)), avgSteps = avg(last7.map(stepsOn).filter(Boolean));
  const weekMin = last7.reduce((t, d) => t + cardioMin(d), 0);
  const label = d => parseKey(d).toLocaleDateString(LANG === 'cs' ? 'cs-CZ' : 'en-GB', { weekday: 'narrow' });
  const hm = v => fmtHM(v).replace(/m$/, '').replace(' ', ' ');
  const QW = [['Terrible', 'Hrozně'], ['Poor', 'Špatně'], ['Okay', 'Ujde to'], ['Good', 'Dobře'], ['Great', 'Skvěle']];
  return p2Head(L2('Sleep and activity', 'Spánek a aktivita')) + weekStrip('activity') + `
  <div class="card food-ring p2-sleep">
    ${p2Ring(h != null ? h / sleepGoal() : 0, '#8b87f7', h != null ? hm(h) : '–', `/ ${sleepGoal()} h ${L2('sleep', 'spánku')}`, 'data-action="act-sleep"')}
    ${s ? `<div class="p2-sl num"><span>🛏 ${s.bed}</span><span>⏰ ${s.wake}</span><span>${SLEEP_Q[(s.q || 3) - 1]} ${L2(...QW[(s.q || 3) - 1])}</span></div>`
      : `<button type="button" class="btn sm primary p2-center" data-action="act-sleep">${L2('Log sleep', 'Zapsat spánek')}</button>`}
    <p class="small muted p2-center num">${L2('7-day average', 'Průměr 7 dní')} ${avgSleep ? fmtHM(avgSleep) : '–'}</p>
  </div>

  <button type="button" class="card p2-line" data-action="act-steps">
    <div class="row"><span class="yl-ic" style="--c:#3dd9ff">👟</span><span class="p2-lt"><b>${L2('Steps', 'Kroky')}</b><small class="muted">${L2('7-day average', 'Průměr 7 dní')} ${avgSteps ? fmtKcal(avgSteps) : '–'}</small></span>
      <span class="p2-lv num"><b>${steps ? fmtKcal(steps) : '–'}</b><small> / ${fmtKcal(stepsGoal())}</small></span></div>
    ${p2Bar(steps / stepsGoal(), '#3dd9ff')}
  </button>
  ${NATIVE && !hcState().on ? `<button type="button" class="chip-btn p2-hc" data-action="health-open">❤ ${L2('Fill in steps from Samsung Health', 'Doplňovat kroky ze Samsung Health')}</button>`
    : NATIVE && hcState().last ? `<p class="small muted hc-line p2-hc">❤ Samsung Health · ${L2('synced', 'načteno')} ${hcTime(new Date(hcState().last))} <button type="button" class="chip-btn" data-action="health-sync">↻ ${L2('Sync', 'Načíst')}</button></p>` : ''}

  ${trainingCard(k)}
  <div class="card p2-cardio">
    <div class="card-head"><h2>${L2('Cardio and training', 'Kardio a trénink')}</h2><button class="btn sm" data-action="act-cardio">${icon('plus')} ${L2('Add', 'Přidat')}</button></div>
    ${cs.filter(c => !c.plan).length ? cs.filter(c => !c.plan).map(c => { const t = CARDIO.find(x => x.id === c.type) || CARDIO.at(-1); return `<button class="entry-row" data-action="act-cardio-edit" data-id="${c.id}">
        <span class="er-main"><span>${t.icon} ${c.note ? `<span class="no-tr">${esc(c.note)}</span>` : `<span class="no-tr">${L2(t.name, CARDIO_CS[t.id] || t.name)}</span>`}</span><span class="small muted">${c.min} min${c.km ? ` · ${c.km} km · ${fmtPace(c)}` : ''}</span></span><span class="num er-kcal">~${c.kcal} kcal</span></button>`; }).join('')
      : `<p class="muted small" style="margin:0">${L2('Nothing else logged for this day.', 'Na tento den nic dalšího.')}</p>`}
    <div class="row small muted num" style="margin-top:10px"><span>${L2('Last 7 days', 'Posledních 7 dní')}: <b>${weekMin} min</b></span><span class="spacer"></span><span>${L2('goal', 'cíl')} 150 min</span></div>
    ${p2Bar(weekMin / 150, '#ff5c7a')}
  </div>

  ${sleepVals.some(v => v != null) ? fold(L2('Sleep, last 14 nights', 'Spánek, posledních 14 nocí'), columnChart(days14.map((d, i) => ({ name: label(d), value: sleepVals[i] != null ? r1(sleepVals[i]) : null, label: true, title: `${fmtDate(d)}: ${fmtHM(sleepVals[i])}` })), { max: Math.max(10, ...sleepVals.filter(Boolean)), fmt: v => r1(v), color: '#8b87f7' })) : ''}
  ${stepVals.some(Boolean) ? fold(L2('Steps, last 14 days', 'Kroky, posledních 14 dní'), columnChart(days14.map((d, i) => ({ name: label(d), value: stepVals[i], label: false, title: `${fmtDate(d)}: ${fmtKcal(stepVals[i] || 0)}` })), { max: Math.max(stepsGoal() * 1.25, ...stepVals.filter(Boolean)), fmt: v => Math.round(v / 1000) + 'k', color: '#3dd9ff' })) : ''}
  <div class="card link-list you-links"><a href="#activity" data-action="act-goals"><span class="yl-ic" style="--c:#8b87f7">${icon('target')}</span><span>${L2('Goals', 'Cíle')}<br><span class="small muted">${L2(`Sleep ${sleepGoal()} h · ${fmtKcal(stepsGoal())} steps`, `Spánek ${sleepGoal()} h · ${fmtKcal(stepsGoal())} kroků`)}</span></span>${icon('right', 'chev')}</a></div>
  <p class="small muted p2-note">${L2('Burned calories are estimates. Planned trainings raise that day’s calorie goal.', 'Spálené kalorie jsou odhad. Naplánované tréninky zvyšují kalorický cíl toho dne.')}</p>`;
};

/* ---------- Journal ---------- */
const journalAfter = views.journal.after;
views.journal = () => {
  const saved = state.journal[journalDate] || {};
  const draft = getDraft('j:' + journalDate), moodDraft = getDraft('jm:' + journalDate);
  const e = { ...saved, ...(draft != null ? { text: draft } : {}), ...(moodDraft ? { mood: moodDraft } : {}) };
  const hasDraft = draft != null && draft !== (saved.text || '');
  const entries = Object.keys(state.journal).filter(journalHas).sort().reverse()
    .filter(k => !journalQuery || (state.journal[k].text || '').toLowerCase().includes(journalQuery.toLowerCase()));
  const st = journalStreak(), MW = [['Awful', 'Hrozně'], ['Bad', 'Špatně'], ['Okay', 'Ujde to'], ['Good', 'Dobře'], ['Great', 'Skvěle']];
  return p2Head(L2('Journal', 'Deník'), st ? `<span class="p2-pill num">🔥 ${st} ${L2(st === 1 ? 'day' : 'days', st === 1 ? 'den' : st < 5 ? 'dny' : 'dní')}</span>` : '') + `
  <form id="journal-form" class="p2-jform">
    <div class="card">
      <div class="row j2-top"><b>${journalDate === dkey() ? L2('How was today?', 'Jaký byl dnešek?') : `<span class="no-tr">${dayLabel(journalDate)}</span>`}</b><span class="spacer"></span>
        <span class="j2-date">${dateInputHtml({ id: 'j-date', value: journalDate, max: dkey() })}</span></div>
      <div class="moods j2-moods">${MOODS.map(m => `<label><input type="radio" name="mood" value="${m.v}" ${e.mood === m.v ? 'checked' : ''}><span class="mood ${e.mood === m.v ? 'on' : ''}" title="${L2(...MW[m.v - 1])}">${m.e}<small>${L2(...MW[m.v - 1])}</small></span></label>`).join('')}</div>
    </div>
    <div class="card">
      <textarea name="text" rows="6" class="j2-text" placeholder="${L2('What happened? What are you grateful for? What did you learn?', 'Co se stalo? Za co jsi vděčný? Co ses naučil?')}">${esc(e.text || '')}</textarea>
      ${hasDraft ? `<p class="small draft-note" style="margin:6px 0 0">✎ ${L2('Draft restored. Tap Save to keep it.', 'Obnovený koncept. Ulož ho tlačítkem Uložit.')}</p>` : ''}
      <div class="row" style="margin-top:10px"><button class="btn primary" type="submit">${L2('Save', 'Uložit')}</button><span class="spacer"></span>
        ${journalHas(journalDate) ? `<button type="button" class="btn ghost danger sm" data-action="del-entry">${L2('Delete', 'Smazat')}</button>` : ''}</div>
    </div>
  </form>
  <div class="set-h p2-sec">${L2('Earlier', 'Dřívější')} <span class="num">(${entries.length})</span></div>
  <input type="search" id="j-search" class="p2-search" placeholder="${L2('Search entries…', 'Hledat v zápisech…')}" value="${esc(journalQuery)}">
  ${entries.length ? entries.slice(0, 60).map(k => {
    const j = state.journal[k], m = MOODS.find(x => x.v === j.mood);
    return `<a href="#journal" class="card j2-entry" data-action="open-entry" data-date="${k}">
      <div class="row"><b class="no-tr">${dayLabel(k)}</b><span class="spacer"></span>${m ? `<span class="j2-m">${m.e}</span>` : ''}</div>
      ${j.text ? `<p class="small muted no-tr">${esc(j.text.length > 160 ? j.text.slice(0, 160) + '…' : j.text)}</p>` : ''}</a>`;
  }).join('') : `<p class="muted small">${L2('No entries yet.', 'Zatím žádné zápisy.')}</p>`}`;
};
views.journal.after = journalAfter;

/* ---------- Physique: the weight goal next to the photos ---------- */
const photosBase = views.photos;
views.photos = () => {
  const html = photosBase(), w = typeof weightInfo === 'function' ? weightInfo() : null;
  const fmtW = v => String(v).replace('.', LANG === 'cs' ? ',' : '.');
  const n = photoDates().length;
  const card = `<div class="card p2-phw">
    ${w ? `<div class="row num"><span class="p2-lt"><b>${fmtW(w.now)} kg</b><small class="muted">${L2('now', 'teď')}${n ? ` · ${n} ${L2(n === 1 ? 'photo day' : 'photo days', n === 1 ? 'den s fotkami' : 'dnů s fotkami')}` : ''}</small></span><span class="spacer"></span>
      ${w.goal != null ? `<b style="color:var(--accent)">${Math.round(w.p * 100)} %</b>` : ''}</div>
      ${w.goal != null ? `${p2Bar(w.p, 'var(--accent)')}<div class="row small muted num"><span>${L2('Start', 'Start')} ${fmtW(w.start)}</span><span class="spacer"></span><span>${L2('Goal', 'Cíl')} ${fmtW(w.goal)} kg</span></div>`
        : `<button type="button" class="btn sm" data-action="you-goal" style="margin-top:8px">${icon('target')} ${L2('Set your goal weight', 'Nastav cílovou váhu')}</button>`}`
      : `<p class="small muted" style="margin:0">${L2('Log your weight to see it next to your photos.', 'Zapiš si váhu a uvidíš ji vedle fotek.')}</p>`}
  </div>`;
  const i = html.indexOf('<div class="card');
  if (!w && !n) return html;
  return i < 0 ? html : html.slice(0, i) + card + html.slice(i);
};
views.photos.after = photosBase.after;

/* ---------- Insights ---------- */
// One meal's score on day k (its foods weighted by calories), or null.
function mealScore(k, id) {
  let w = 0, sum = 0;
  for (const e of dayEntries(k)) if (e.meal === id) { const r = rateFood(e, k); if (r) { w += e.kcal; sum += r.s * e.kcal; } }
  return w ? sum / w : null;
}
function foodFindings(days, add) {
  if (typeof rateFood !== 'function') return;
  const ms = MEALS.filter(([id]) => id !== 'drinks').map(([id, en]) => ({ id, en, v: days.map(d => mealScore(d, id)).filter(v => v != null) })).filter(m => m.v.length >= 5);
  const MCS = { breakfast: 'snídaně', lunch: 'oběd', dinner: 'večeře', snack: 'svačiny' };
  if (ms.length >= 2) {
    const lo = ms.reduce((a, b) => avg(b.v) < avg(a.v) ? b : a), hi = ms.reduce((a, b) => avg(b.v) > avg(a.v) ? b : a);
    if (avg(hi.v) - avg(lo.v) >= 1) add(gradeOf(avg(lo.v)) >= 'C' ? 'warn' : 'info', '🍽', `<span class="no-tr">${L2(`${lo.en} are your weakest meal: <b>${gradeOf(avg(lo.v))}</b> on average (${hi.en.toLowerCase()} ${gradeOf(avg(hi.v))}).`, `Nejslabší jídlo jsou ${MCS[lo.id]}: v průměru <b>${gradeOf(avg(lo.v))}</b> (${MCS[hi.id]} ${gradeOf(avg(hi.v))}).`)}</span>`, 4);
  }
  const tr = days.filter(d => cardioOn(d).length && dayEntries(d).length), t = nut().targets;
  if (tr.length >= 3 && t) {
    const hit = tr.filter(d => dayTotals(d).protein >= (dayTargets(d)?.protein || t.protein)).length / tr.length;
    add(hit >= 0.7 ? 'good' : 'info', '🏋', `<span class="no-tr">${L2(`On training days you reach your protein goal ${Math.round(hit * 100)} % of the time.`, `Ve dny s tréninkem splníš cíl bílkovin v ${Math.round(hit * 100)} % případů.`)}</span>`, 3);
  }
}
views.insights = () => {
  const A = analyze(insightsPeriod), days = lastNDays(insightsPeriod);
  const per = `<div class="you-per p2-per">${[[30, L2('30 days', '30 dní')], [90, L2('90 days', '90 dní')], [365, L2('Year', 'Rok')]].map(([v, l]) => `<button class="${insightsPeriod === v ? 'on' : ''}" data-action="insights-period" data-id="${v}">${l}</button>`).join('')}</div>`;
  const scores = days.map(d => typeof dayScore === 'function' ? dayScore(d) : null).filter(v => v != null);
  const ga = scores.length ? avg(scores) : null, t = nut().targets;
  const logged = days.filter(d => dayTotals(d).kcal > 0), ak = logged.length ? avg(logged.map(d => dayTotals(d).kcal)) : null;
  const hr = avg(days.map(habitRateOn).filter(v => v != null)), md = avg(days.map(k => state.journal[k]?.mood).filter(Boolean));
  const tile = (label, value, sub, col) => `<div class="card in2-t"><span class="small muted">${label}</span><b class="num" style="color:${col}">${value}</b><span class="small muted num">${sub}</span></div>`;
  const F = [...A.findings]; foodFindings(days, (tone, ic, text, weight) => F.push({ tone, icon: ic, text, weight }));
  F.sort((a, b) => b.weight - a.weight);
  const fCard = f => `<div class="card in2-f"><span class="yl-ic" style="--c:${P2_TONE[f.tone] || P2_TONE.info}">${f.icon}</span><span class="small">${f.text}</span></div>`;
  const ringSvg = (p, tone) => { const r = 20, c = 2 * Math.PI * r; return `<svg viewBox="0 0 48 48" class="fc-ring tone-${tone}" aria-hidden="true"><circle cx="24" cy="24" r="${r}" class="ring-bg"/><circle cx="24" cy="24" r="${r}" class="ring-fg" stroke-dasharray="${c.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - Math.min(1, p))).toFixed(1)}" transform="rotate(-90 24 24)"/></svg>`; };

  const moodHabit = A.moodHabit.length
    ? divergingBars(A.moodHabit.map(x => ({ label: x.h.name, value: x.diff, title: `${x.h.name}: ${round(x.on)} / ${round(x.off)}` })), { fmt: v => (v >= 0 ? '+' : '') + round(v), extent: 2 })
    : `<p class="muted small">${L2('Needs at least 3 days with and 3 without each habit on which you also rated your mood.', 'Potřebuje aspoň 3 dny s návykem a 3 bez něj, kdy jsi zapsal i náladu.')}</p>`;
  const wk = A.weeks.filter(w => w.rate != null || w.mood != null);
  return p2Head(L2('Insights', 'Postřehy')) + per + `
  <div class="in2-tiles">
    ${tile(L2('Average day', 'Průměrný den'), ga != null ? `<span class="gr gr-${gradeOf(ga)} in2-gr">${gradeOf(ga)}</span>` : '–', scores.length ? L2(`${scores.length} days graded`, `${scores.length} dní se známkou`) : L2('no grades yet', 'zatím bez známek'), 'inherit')}
    ${tile(L2('Average kcal', 'Průměr kcal'), ak ? fmtKcal(ak) : '–', t ? `${L2('goal', 'cíl')} ${fmtKcal(t.kcal)}` : L2(`${logged.length} days logged`, `${logged.length} dní zapsáno`), '#ff8a3d')}
    ${tile(L2('Habits done', 'Splněné návyky'), hr != null ? Math.round(hr * 100) + ' %' : '–', L2(`last ${insightsPeriod} days`, `posledních ${insightsPeriod} dní`), '#a3ff5e')}
    ${tile(L2('Average mood', 'Průměrná nálada'), md != null ? `${MOODS[Math.round(md) - 1].e} ${String(round(md)).replace('.', LANG === 'cs' ? ',' : '.')}` : '–', L2(`${A.moodDays.length} days rated`, `${A.moodDays.length} dní hodnoceno`), '#ffb341')}
  </div>
  <div class="set-h p2-sec">${L2('What we found', 'Co jsme našli')}</div>
  ${F.length ? F.slice(0, 5).map(fCard).join('') + (F.length > 5 ? `<details class="p2-done"><summary class="small muted">${L2(`Show ${F.length - 5} more`, `Ukázat dalších ${F.length - 5}`)}</summary>${F.slice(5).map(fCard).join('')}</details>` : '')
    : `<div class="card"><p class="muted small" style="margin:0">${L2('No strong patterns yet. Keep logging food, habits and mood and they will appear here.', 'Zatím žádné výrazné vzorce. Zapisuj jídlo, návyky a náladu a objeví se tady.')}</p></div>`}

  ${A.goals.length ? `<div class="card" style="margin-top:12px"><div class="card-head"><h2>${L2('Goal forecasts', 'Předpověď cílů')}</h2></div><div class="forecasts">${A.goals.map(({ g, f }) => {
      const u = g.unit ? ' ' + esc(g.unit) : '', p = goalPct(g), tone = GOAL_STATUS[f.status]?.tone || 'info';
      const parts = [f.status !== 'early' ? `${L2('pace', 'tempo')} ${fmtNum(f.pace * 7)}${u}/${L2('wk', 'týd.')}` : L2('log progress for a few days', 'pár dní zapisuj pokrok'),
        f.eta ? `${L2('done', 'hotovo')} ≈ ${fmtDate(f.eta, { month: 'short', day: 'numeric' })}` : '', g.deadline ? `${L2('deadline', 'termín')} ${fmtDate(g.deadline)}` : ''].filter(Boolean);
      return `<div class="forecast fc-${tone}"><div class="fc-ringwrap">${ringSvg(p, tone)}<span class="num">${Math.round(p * 100)}%</span></div>
        <div class="fc-body"><div class="row" style="flex-wrap:nowrap"><b class="ellipsis no-tr">${esc(g.title)}</b><span class="spacer"></span><span class="small" style="color:${P2_TONE[tone]}">${L2(...GOAL_WORDS[f.status] || GOAL_WORDS.pace)}</span></div>
        <div class="small muted">${parts.join(' · ')}</div></div></div>`;
    }).join('')}</div></div>` : ''}

  <div class="set-h p2-sec">${L2('Charts', 'Grafy')}</div>
  ${fold(L2('What lifts your mood', 'Co ti zvedá náladu'), moodHabit)}
  ${fold(L2('Habit calendar', 'Kalendář návyků'), heatmap(A.days))}
  ${fold(L2('Mood by weekday', 'Nálada podle dne'), A.weekday.some(w => w.mood != null) ? columnChart(A.weekday.map(w => ({ name: wdShort(w.i), value: w.mood, label: true, title: '' })), { max: 5, fmt: v => round(v), color: '#ffb341' }) : `<p class="muted small">${L2('Rate your mood on a few more days.', 'Ohodnoť náladu ještě pár dní.')}</p>`)}
  ${fold(L2('Habits by weekday', 'Návyky podle dne'), A.weekday.some(w => w.habit != null) ? columnChart(A.weekday.map(w => ({ name: wdShort(w.i), value: w.habit, label: true, title: '' })), { max: 1, fmt: v => Math.round(v * 100) }) : `<p class="muted small">${L2('Track some habits first.', 'Nejdřív sleduj nějaké návyky.')}</p>`)}
  ${wk.length >= 2 ? fold(L2('Habits by week', 'Návyky po týdnech'), lineChart([{ name: L2('Habits done', 'Splněné návyky'), color: 'var(--accent)', values: wk.map(w => w.rate != null ? Math.round(w.rate * 100) : null) }], wk.map(w => fmtDate(w.wk)), { min: 0, max: 100, ticks: 4 })) : ''}
  ${A.habits.length ? fold(L2('Habit scorecard', 'Přehled návyků'), `<div class="table-wrap"><table class="table"><thead><tr><th>${L2('Habit', 'Návyk')}</th><th class="r">%</th><th class="r">${L2('Streak', 'Série')}</th><th class="r">${L2('Best', 'Max')}</th></tr></thead>
      <tbody>${A.habits.map(x => `<tr><td class="no-tr">${esc(x.h.name)}</td><td class="r num">${pct(x.rate)}</td><td class="r num">${x.streak}</td><td class="r num">${x.best}</td></tr>`).join('')}</tbody></table></div>`) : ''}`;
};

/* ---------- Weekly review: the week's grade first ---------- */
const reviewBase = views.review;
views.review = () => {
  const html = reviewBase(), today = dkey(), days = weekDays(reviewWeek);
  const cells = days.map((d, i) => ({ d, l: wdShort(i), s: d <= today && typeof dayScore === 'function' ? dayScore(d) : null, future: d > today }));
  const ss = cells.map(c => c.s).filter(v => v != null), total = ss.length ? avg(ss) : null;
  const card = `<div class="card y-report p2-wk">
    <div class="row" style="flex-wrap:nowrap"><div><span class="small muted">${L2('Week grade', 'Známka týdne')}</span><b class="y-head">${total != null ? scoreHead(total, 7) : L2('No grades yet', 'Zatím bez známek')}</b></div><span class="spacer"></span>
      ${total != null ? `<span class="gr gr-${gradeOf(total)} y-big">${gradeOf(total)}</span>` : ''}</div>
    <div class="y-cells y-c7">${cells.map(c => `<div class="y-cell"><span>${c.l}</span>${c.s != null ? `<button class="gr gr-${gradeOf(c.s)}" data-action="you-day" data-date="${c.d}">${gradeOf(c.s)}</button>` : `<span class="gr gr-empty${c.future ? ' fut' : ''}">–</span>`}</div>`).join('')}</div>
  </div>`;
  const i = html.indexOf('<div class="grid stats">');
  return `<div class="rv2">${i < 0 ? html : html.slice(0, i) + card + html.slice(i)}</div>`;
};
views.review.after = reviewBase.after;

/* ---------- Life areas (L1): score ring, one row per area, check-in with tap buttons, wheel and trend folded ---------- */
delete PAGE_BADGES.areas;
const AREA_IC = { health: 'activity', career: 'target', finance: 'chart', relationships: 'smile', learning: 'book', mind: 'sparkles' };
let areasCheck = false, areasPick = {};
const areaIc = a => AREA_IC[a.id] ? icon(AREA_IC[a.id]) : `<b>${esc((a.name || '?').trim().charAt(0).toUpperCase())}</b>`;
const areaDelta = d => d == null || Math.abs(d) < 0.05 ? '<span class="la-d muted">–</span>'
  : `<span class="la-d num" style="color:${d > 0 ? '#a3ff5e' : '#ff5c7a'}">${d > 0 ? '▲' : '▼'}${Math.abs(round(d, 1))}</span>`;
views.areas = () => {
  const ratings = sortedRatings(), latest = ratings.at(-1), prev = ratings.at(-2), today = dkey();
  const todays = state.ratings.find(r => r.date === today);
  const head = p2Head(L2('Life areas', 'Oblasti života'), p2Add('add-area', L2('Add area', 'Přidat oblast')));
  if (areasCheck) {
    const base = todays || latest;
    state.areas.forEach(a => { if (areasPick[a.id] == null) areasPick[a.id] = base?.scores[a.id] ?? 5; });
    return head + `<div class="card la-check">
      <div class="la-ch-head"><b>${todays ? L2('Today’s check-in', 'Dnešní hodnocení') : L2('New check-in', 'Nové hodnocení')}</b>
        <span class="small muted">${L2('1 struggling · 10 thriving', '1 trápím se · 10 daří se mi')}</span></div>
      ${state.areas.map(a => `<div class="la-q" style="--c:${esc(a.color)}">
        <div class="row"><span class="la-ic">${areaIc(a)}</span><span class="la-n">${esc(a.name)}</span><b class="num la-v">${areasPick[a.id]}</b></div>
        <div class="la-pills">${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<button type="button" class="${v < areasPick[a.id] ? 'on' : v === areasPick[a.id] ? 'on sel' : ''}" data-action="area-pick" data-id="${a.id}" data-v="${v}" aria-label="${esc(a.name)} ${v}">${v}</button>`).join('')}</div>
      </div>`).join('')}
      <input id="rating-note" class="la-note" placeholder="${L2('Note: what’s driving these scores?', 'Poznámka: co ovlivňuje tato hodnocení?')}" value="${esc(todays?.note || '')}">
      <div class="row la-btns"><button type="button" class="btn ghost" data-action="area-cancel">${L2('Cancel', 'Zrušit')}</button>
        <button type="button" class="btn primary" data-action="area-save">${L2('Save check-in', 'Uložit hodnocení')}</button></div>
    </div>`;
  }
  if (!latest) return head + `<div class="card">${emptyState({ emoji: '🧭', title: L2('How is your life going?', 'Jak se ti v životě daří?'), text: L2('Rate each area of your life from 1 to 10. Check in every week or month and see what is getting better.', 'Ohodnoť každou oblast života od 1 do 10. Hodnoť každý týden nebo měsíc a uvidíš, co se zlepšuje.'), action: 'area-check', label: L2('Do your first check-in', 'Udělat první hodnocení') })}</div>`;
  const score = lifeScore(latest), ago = daysBetween(latest.date, today), ds = prev ? score - lifeScore(prev) : null;
  const hist = ratings.slice(-24);
  return head + `
  <div class="card p2-side">
    ${p2Ring(score / 10, '#a3ff5e', String(round(score, 1)).replace('.', LANG === 'cs' ? ',' : '.'), L2('of 10', 'z 10'))}
    <div class="p2-st"><b>${L2('Life score', 'Životní skóre')}</b>
      ${ds != null ? `<span class="small num" style="color:${ds > 0.05 ? '#a3ff5e' : ds < -0.05 ? '#ff5c7a' : 'var(--muted)'}">${Math.abs(ds) < 0.05 ? L2('Same as last time', 'Stejně jako minule') : (ds > 0 ? '+' : '−') + String(Math.abs(round(ds, 1))).replace('.', LANG === 'cs' ? ',' : '.') + ' ' + L2('since last', 'od minula')}</span>` : ''}
      <span class="small muted">${ago === 0 ? L2('Checked in today', 'Hodnoceno dnes') : ago === 1 ? L2('Check-in yesterday', 'Hodnoceno včera') : L2(`Check-in ${ago} days ago`, `Hodnoceno před ${ago} dny`)}</span></div>
  </div>
  <div class="card la-list">
    ${state.areas.map(a => {
      const v = latest.scores[a.id], pv = prev?.scores[a.id];
      return `<button type="button" class="la-row" style="--c:${esc(a.color)}" data-action="edit-area" data-id="${a.id}">
        <span class="la-ic">${areaIc(a)}</span><span class="la-n">${esc(a.name)}</span><b class="num">${v ?? '–'}</b>${areaDelta(v != null && pv != null ? v - pv : null)}
        ${p2Bar((v || 0) / 10, a.color)}</button>`;
    }).join('')}
  </div>
  <button type="button" class="btn primary la-go" data-action="area-check">${todays ? L2('Edit today’s check-in', 'Upravit dnešní hodnocení') : L2('Check in now', 'Ohodnotit teď')}</button>
  ${fold(L2('Wheel of life', 'Kolo života'), radarChart(state.areas, [
      ...(prev ? [{ scores: prev.scores, color: 'var(--muted)', fill: 0, dash: true }] : []),
      { scores: latest.scores, color: 'var(--accent)', fill: 0.18 },
    ]) + (prev ? `<div class="legend" style="justify-content:center;margin-top:8px"><span><i class="dot" style="background:var(--accent)"></i>${fmtDate(latest.date)}</span><span><i class="dot" style="background:var(--muted)"></i>${fmtDate(prev.date)}</span></div>` : ''))}
  ${hist.length >= 2 ? fold(L2('Trend over time', 'Vývoj v čase'), lineChart(
      state.areas.map(a => ({ name: a.name, color: a.color, values: hist.map(r => r.scores[a.id] ?? null) })),
      hist.map(r => fmtDate(r.date)), { min: 0, max: 10, ticks: 5, h: 260, w: 820 })
      + `<div class="legend" style="margin-top:8px">${state.areas.map(a => `<span><i class="dot" style="background:${esc(a.color)}"></i>${esc(a.name)}</span>`).join('')}</div>`, { sub: L2(`${hist.length} check-ins`, `${hist.length} hodnocení`) }) : ''}
  ${ratings.some(r => r.note) ? fold(L2('Check-in notes', 'Poznámky k hodnocení'), [...ratings].reverse().filter(r => r.note).slice(0, 10).map(r => `<div class="small la-nt"><span class="muted">${fmtDate(r.date)}</span> · <span class="no-tr">${esc(r.note)}</span></div>`).join('')) : ''}
  <p class="small muted p2-note">${L2('Tap an area to rename it, change its colour or delete it.', 'Ťukni na oblast pro přejmenování, změnu barvy nebo smazání.')}</p>`;
};
views.areas.after = () => {};
Object.assign(actions, {
  'area-check': () => { areasCheck = true; areasPick = {}; render(); scrollTo(0, 0); },
  'area-cancel': () => { areasCheck = false; render(); },
  'area-pick': (d, el) => {
    const v = +d.v; areasPick[d.id] = v;
    const q = el.closest('.la-q');
    q.querySelector('.la-v').textContent = v;
    q.querySelectorAll('.la-pills button').forEach(b => { b.classList.toggle('on', +b.dataset.v <= v); b.classList.toggle('sel', +b.dataset.v === v); });
  },
  'area-save': () => {
    const scores = {}; state.areas.forEach(a => { scores[a.id] = areasPick[a.id] ?? 5; });
    const note = ($('#rating-note')?.value || '').trim(), today = dkey();
    state.ratings = state.ratings.filter(r => r.date !== today);
    state.ratings.push({ date: today, scores, note });
    areasCheck = false; commit(); toast(L2('Check-in saved ✓', 'Hodnocení uloženo ✓'));
  },
});
addEventListener('hashchange', () => { areasCheck = false; }); // leaving the page closes an unfinished check-in

/* ---------- This week (W1): a ring for the week's plan, the day strip, the chosen day, goals with bars ---------- */
['week', 'report', 'plan'].forEach(r => delete PAGE_BADGES[r]);
const GRADE_COL = { A: '#a3ff5e', B: '#d6ff5e', C: '#ffb341', D: '#ff8a3d', E: '#ff5c7a' };
let wkSel = null; // { wk, i }: the day shown under the strip
views.week = () => {
  const wk = weekView || weekStart(), W = weekData(wk), cur = weekStart(), today = dkey(), days = weekDays(wk);
  if (weekScrollTo != null) { wkSel = { wk, i: weekScrollTo }; weekScrollTo = null; }
  if (!wkSel || wkSel.wk !== wk) wkSel = { wk, i: wk === cur ? planDayIdx(today) : 0 };
  const sel = wkSel.i, c = weekCounts(wk);
  const label = wk === cur ? L2('This week', 'Tento týden') : wk === nextWeekKey(cur) ? L2('Next week', 'Příští týden') : wk < cur ? L2('Past week', 'Minulý týden') : L2('Later', 'Později');
  let trAll = 0, trDone = 0;
  days.forEach(d => planSessions(d).forEach((s, j) => { if (!isSkipped(d, j)) { trAll++; if (planDone(d, j)) trDone++; } }));
  const ss = days.filter(d => d <= today).map(dayScore).filter(v => v != null), wg = ss.length ? avg(ss) : null;
  const left = c.all - c.done, idx = planDayIdx(today);
  const when = wk === cur ? L2(`${7 - idx} days left`, `${7 - idx} ${plCs(7 - idx, 'den', 'dny', 'dní')} do konce`) : wk < cur ? L2('Week is over', 'Týden skončil') : L2('Starts on Monday', 'Začíná v pondělí');
  const elapsed = wk === cur ? (idx + 1) / 7 : wk < cur ? 1 : 0;
  const strip = days.map((d, i) => {
    const tr = planSessions(d).filter((_, j) => !isSkipped(d, j)).length, tk = W.tasks.filter(t => t.day === i).length;
    return `<button class="w1-d ${i === sel ? 'sel' : ''} ${d === today ? 'today' : ''} ${d < today ? 'past' : ''}" data-action="wk-goto" data-i="${i}"><span>${wdShort(i)}</span><small class="num">${parseKey(d).getDate()}</small><span class="wds-dots">${'<i class="o"></i>'.repeat(Math.min(tr, 3))}${'<i></i>'.repeat(Math.min(tk, 3))}</span></button>`;
  }).join('');
  const any = W.tasks.filter(t => t.day == null);
  const goalRow = (g, i) => {
    const p = goalProgress(g, wk), col = p.done ? '#a3ff5e' : !g.kind ? 'var(--muted)' : p.p >= elapsed - 0.15 ? '#a3ff5e' : '#ffb341';
    return `<div class="w1-g ${p.done ? 'done' : ''}">
      <div class="row">${g.kind ? '' : `<button class="wt-chk ${p.done ? 'on' : ''}" data-action="wk-goal-tick" data-wk="${wk}" data-i="${i}" aria-label="${L2('Done', 'Hotovo')}">${p.done ? icon('check') : ''}</button>`}
        <span class="w1-gt">${esc(g.text)}</span>${p.txt ? `<b class="num" style="color:${col}">${p.txt}</b>` : p.done ? `<b style="color:#a3ff5e">✓</b>` : ''}</div>
      ${g.kind ? p2Bar(p.p, col) : ''}</div>`;
  };
  return `<div class="no-tr w1">
  ${p2Head(label, `<div class="row w1-nav"><button class="icon-btn" data-action="wk-week" data-dir="-1" aria-label="${L2('Previous week', 'Předchozí týden')}">${icon('left')}</button>
    <span class="small muted num">${weekRange(wk)}</span>
    <button class="icon-btn" data-action="wk-week" data-dir="1" aria-label="${L2('Next week', 'Další týden')}">${icon('right')}</button></div>`)}
  <div class="card p2-side">
    ${p2Ring(c.all ? c.done / c.all : 0, '#a3ff5e', c.all ? `${c.done}/${c.all}` : '–', L2('done', 'hotovo'))}
    <div class="p2-st"><b>${!c.all ? L2('Nothing planned yet', 'Zatím nic naplánováno') : !left ? L2('All done 🎉', 'Vše hotovo 🎉') : L2(`${left} to do`, `${left} zbývá`)} · ${when}</b>
      ${trAll ? `<span class="small muted num">${L2(`${trDone} of ${trAll} trainings`, `${trDone} z ${trAll} tréninků`)}</span>` : ''}
      ${wg != null ? `<span class="small muted">${L2('Week grade so far', 'Známka týdne zatím')} <span class="gr gr-${gradeOf(wg)}">${gradeOf(wg)}</span></span>` : ''}</div>
  </div>
  <div class="w1-strip">${strip}</div>
  <div class="w1-day">${dayCard(wk, sel)}</div>
  <div class="card w1-card">
    <div class="w1-h"><span>${L2('Goals', 'Cíle')}</span><button class="chip-btn" data-action="wk-plan" data-wk="${wk}" data-step="0">${icon(W.goals.length ? 'edit' : 'plus')} ${W.goals.length ? L2('Edit', 'Upravit') : L2('Add', 'Přidat')}</button></div>
    ${W.goals.length ? W.goals.map(goalRow).join('') : `<p class="small muted" style="margin:0">${L2('Up to 3 goals for the week. Sleep, protein, training and weight track themselves.', 'Až 3 cíle na týden. Spánek, bílkoviny, trénink a váha se počítají samy.')}</p>`}
  </div>
  <div class="card w1-card">
    <div class="w1-h"><span>${L2('Any day', 'Kdykoli v týdnu')}${any.length ? ` · <span class="num">${any.filter(t => t.done).length}/${any.length}</span>` : ''}</span><button class="chip-btn" data-action="wk-task-add" data-wk="${wk}" data-day="">${icon('plus')} ${L2('Add', 'Přidat')}</button></div>
    ${any.length ? any.map(t => taskRow(t, wk)).join('') : `<p class="small muted" style="margin:0">${L2('Things to do this week without a set day.', 'Věci na tento týden bez pevného dne.')}</p>`}
  </div>
  ${!W.planned && wk >= cur ? `<button class="btn primary wk-next" data-action="wk-plan" data-wk="${wk}" data-step="0">${L2('Plan this week', 'Naplánovat tento týden')}</button>` : ''}
  ${wk <= cur ? `<button class="btn wk-next" data-action="wk-plan" data-wk="${nextWeekKey(cur)}" data-step="0">${weekData(nextWeekKey(cur)).planned ? L2('Change next week', 'Upravit příští týden') : L2('Plan next week', 'Naplánovat příští týden')}</button>` : ''}
  </div>`;
};
views.week.after = () => {};
actions['wk-goto'] = d => { wkSel = { wk: weekView || weekStart(), i: +d.i }; render(); };

/* ---------- Monthly report (R1): the month's grade, four numbers, best and weakest day, the coach's summary ---------- */
let reportOpen = false;
views.report = () => {
  const months = reportMonths();
  if (!reportMonth || !months.includes(reportMonth)) reportMonth = months.find(m => state.reports[m]) || (new Date().getDate() <= 7 && months[1]) || months[0] || ymOf(dkey());
  const ym = reportMonth, r = state.reports[ym], s = monthStats(ym), busy = reportBusy === ym;
  const list = months.length ? months : [ym], mi = list.indexOf(ym);
  const graded = ym => monthDaysList(ym).map(d => ({ d, s: dayScore(d) })).filter(x => x.s != null);
  const g = graded(ym), mg = g.length ? avg(g.map(x => x.s)) : null;
  const pg = graded(prevYm(ym)), pmg = pg.length >= 5 ? avg(pg.map(x => x.s)) : null;
  const best = g.length >= 3 ? g.reduce((a, b) => b.s > a.s ? b : a) : null, worst = g.length >= 3 ? g.reduce((a, b) => b.s < a.s ? b : a) : null;
  const wd = s?.weightStart != null && s.weightEnd != null ? r1(s.weightEnd - s.weightStart) : null;
  const dec = v => String(v).replace('.', LANG === 'cs' ? ',' : '.');
  const mname = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LANG === 'cs' ? 'cs-CZ' : 'en-GB', { month: 'long', year: 'numeric' }); };
  const tile = (v, l) => `<div class="card r1-t"><b class="num">${v}</b><span class="small muted">${l}</span></div>`;
  const dayBtn = (x, l) => `<button class="r1-day" data-action="you-day" data-date="${x.d}"><span class="gr gr-${gradeOf(x.s)}">${gradeOf(x.s)}</span><span>${l} · ${fmtDate(x.d, { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>${icon('right', 'chev')}</button>`;
  const head = p2Head(L2('Monthly report', 'Měsíční zpráva'), `<div class="row w1-nav">
    <button class="icon-btn" data-action="rp-month" data-ym="${list[mi + 1] || ''}" ${list[mi + 1] ? '' : 'disabled'} aria-label="${L2('Earlier month', 'Dřívější měsíc')}">${icon('left')}</button>
    <span class="small muted r1-m">${mname(ym)}</span>
    <button class="icon-btn" data-action="rp-month" data-ym="${list[mi - 1] || ''}" ${mi > 0 ? '' : 'disabled'} aria-label="${L2('Later month', 'Pozdější měsíc')}">${icon('right')}</button></div>`);
  return `<div class="no-tr">${head}
  <div class="card p2-side">
    ${p2Ring(mg != null ? mg / 10 : 0, mg != null ? GRADE_COL[gradeOf(mg)] : '#a3ff5e', mg != null ? gradeOf(mg) : '–', L2('month', 'měsíc'))}
    <div class="p2-st"><b>${mg != null ? scoreHead(mg, 30) : L2('No grades yet', 'Zatím bez známek')}</b>
      <span class="small muted num">${[wd != null ? `${wd > 0 ? '+' : wd < 0 ? '−' : ''}${dec(Math.abs(wd))} kg` : '', g.length ? L2(`${g.length} ${g.length === 1 ? 'day' : 'days'} graded`, `${g.length} ${plCs(g.length, 'den', 'dny', 'dní')} se známkou`) : ''].filter(Boolean).join(' · ') || L2('Log food or plan your week to get day grades.', 'Zapisuj jídlo nebo plánuj týden a dny dostanou známku.')}</span>
      ${mg != null && pmg != null ? `<span class="small" style="color:${mg >= pmg + 0.2 ? '#a3ff5e' : mg <= pmg - 0.2 ? '#ff8a3d' : 'var(--muted)'}">${mg >= pmg + 0.2 ? L2('Better than last month', 'Lepší než minulý měsíc') : mg <= pmg - 0.2 ? L2('Weaker than last month', 'Slabší než minulý měsíc') : L2('About the same as last month', 'Podobně jako minulý měsíc')}</span>` : ''}</div>
  </div>
  ${s ? `<div class="r1-tiles">
    ${tile(s.habitRate != null ? Math.round(s.habitRate * 100) + ' %' : '–', L2('habits', 'návyky'))}
    ${tile(s.kcal ? fmtKcal(s.kcal) : '–', 'kcal')}
    ${tile(s.sleep ? fmtHM(s.sleep) : '–', L2('sleep', 'spánek'))}
    ${tile(s.mood ? dec(round(s.mood, 1)) : '–', L2('mood', 'nálada'))}
  </div>` : ''}
  ${best && worst && best.d !== worst.d ? `<div class="card r1-days">${dayBtn(best, L2('Best day', 'Nejlepší den'))}${dayBtn(worst, L2('Weakest day', 'Nejslabší den'))}</div>` : ''}
  <div class="card r1-coach">
    <div class="row r1-ch">${icon('sparkles')}<b>${L2('Coach’s summary', 'Shrnutí od kouče')}</b></div>
    ${busy ? `<div class="md" id="report-live">${renderMd(reportText) || skeletonBlock(4)}</div>`
      : r ? `<div class="md r1-txt ${reportOpen ? 'open' : ''}">${renderMd(r.text)}</div>
          <div class="row r1-act"><button class="chip-btn" data-action="rp-more">${reportOpen ? L2('Show less', 'Méně') : L2('Read all', 'Číst vše')}</button>
            <span class="small muted">${L2('Written', 'Napsáno')} ${fmtDate(r.date)}</span><span class="spacer"></span>
            <button class="chip-btn" data-action="report-gen" data-id="${ym}">↻ ${L2('Rewrite', 'Přepsat')}</button></div>`
      : getKey() ? `<p class="small muted" style="margin:0 0 10px">${L2('The coach reads your month and writes what went well, what to work on and 3 things to focus on next month.', 'Kouč projde tvůj měsíc a napíše, co se povedlo, na čem zapracovat a 3 věci na příští měsíc.')}</p>
          <button class="btn primary" data-action="report-gen" data-id="${ym}" style="width:100%">✦ ${L2('Write my report', 'Napsat moji zprávu')}</button>`
      : `<p class="small muted" style="margin:0">${L2('The coach can write a summary of your month.', 'Kouč ti může napsat shrnutí měsíce.')} <a href="#coach">${L2('Set it up', 'Nastavit')}</a></p>`}
  </div></div>`;
};
views.report.after = () => {};
Object.assign(actions, {
  'rp-month': d => { if (d.ym) { reportMonth = d.ym; reportOpen = false; render(); } },
  'rp-more': () => { reportOpen = !reportOpen; render(); },
});

/* ---------- Edit forms (F1): short lists become chips, numbers get − / + buttons, colours become swatches ---------- */
const openFormBase = openForm;
openForm = function (opts) {
  openFormBase(opts);
  const form = $('#modal form');
  if (!form) return;
  form.classList.add('f1');
  form.querySelectorAll('label.field > select').forEach(sel => {
    const opts = [...sel.options];
    if (opts.length < 2 || opts.length > 8) return;
    const area = sel.name === 'areaId', seg = !area && opts.length <= 3 && opts.every(o => o.text.length <= 14);
    const box = document.createElement('div');
    box.className = seg ? 'f1-seg' : 'f1-chips';
    box.innerHTML = opts.map(o => {
      const a = area ? state.areas.find(x => x.id === o.value) : null;
      return `<button type="button" class="${o.value === sel.value ? 'on' : ''}" data-v="${esc(o.value)}" ${a ? `style="--c:${esc(a.color)}"` : ''}>${a ? '<i></i>' : ''}${esc(o.text)}</button>`;
    }).join('');
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      e.preventDefault();
      sel.value = b.dataset.v; sel.dispatchEvent(new Event('change', { bubbles: true }));
      box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    });
    sel.hidden = true; sel.after(box);
  });
  form.querySelectorAll('label.field > input[inputmode=decimal]').forEach(inp => {
    const wrap = document.createElement('span');
    wrap.className = 'f1-step';
    inp.before(wrap);
    wrap.innerHTML = `<button type="button" data-d="-1" aria-label="−">−</button>`;
    wrap.append(inp);
    wrap.insertAdjacentHTML('beforeend', `<button type="button" data-d="1" aria-label="+">+</button>`);
    wrap.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      e.preventDefault();
      const v = (num(inp.value) ?? 0) + +b.dataset.d;
      inp.value = String(round(v, 2)).replace('.', LANG === 'cs' ? ',' : '.');
    });
  });
  form.querySelectorAll('label.field > input[type=color]').forEach(inp => {
    const box = document.createElement('div');
    box.className = 'f1-sw';
    const v0 = inp.value.toLowerCase(), cols = PALETTE.includes(v0) ? PALETTE : [v0, ...PALETTE];
    box.innerHTML = cols.map(c => `<button type="button" class="${c === inp.value.toLowerCase() ? 'on' : ''}" style="--c:${c}" data-c="${c}" aria-label="${c}"></button>`).join('');
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      e.preventDefault(); inp.value = b.dataset.c;
      box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    });
    inp.hidden = true; inp.after(box);
  });
};

/* ---------- Drinks and water (D1 + L1): a bottle that fills, drink chips, + buttons, one summary line, Edit sheet ---------- */
const dwL = ml => String(Math.round(ml / 10) / 100).replace('.', LANG === 'cs' ? ',' : '.');
const dwKcal = e => { const d = DRINKS.find(x => x.id === e.kind); return d && d.per.kcal > 0 ? macrosFor(d.per, e.ml).kcal : 0; };
function dwGroups(k) {
  const g = new Map();
  waterEntries(k).forEach(e => { const id = DRINKS.some(x => x.id === e.kind) ? e.kind : 'water'; if (!g.has(id)) g.set(id, []); g.get(id).push(e); });
  return [...g].map(([id, list]) => ({ d: DRINKS.find(x => x.id === id), list, ml: list.reduce((s, e) => s + e.ml, 0), kcal: list.reduce((s, e) => s + dwKcal(e), 0) }));
}
function dwBottle(p) {
  const h = 96, y = 4 + h * (1 - Math.max(0, Math.min(1, p)));
  const path = 'M19 2h16v10l7 9v76a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5V21l7-9z';
  return `<svg class="dw-bottle" viewBox="0 0 54 104" aria-hidden="true"><defs><clipPath id="dw-clip"><path d="${path}"/></clipPath></defs>
    <path d="${path}" class="dw-b-bg"/>${p > 0 ? `<rect x="0" y="${y.toFixed(1)}" width="54" height="${(104 - y).toFixed(1)}" fill="#3dd9ff" opacity=".85" clip-path="url(#dw-clip)"/>` : ''}
    <path d="${path}" class="dw-b-line"/></svg>`;
}
waterCard = function (k) {
  const total = waterTotal(k), goal = waterGoal(), sel = DRINKS.find(d => d.id === drinkKind) || DRINKS[0], groups = dwGroups(k);
  let status;
  if (total >= goal) status = `<span style="color:#a3ff5e">${L2('Goal reached 🎉', 'Cíl splněn 🎉')}</span>`;
  else {
    const left = `${dwL(goal - total)} l ${L2('to go', 'zbývá')}`;
    if (k === dkey()) {
      const now = new Date(), hr = now.getHours() + now.getMinutes() / 60, exp = goal * Math.max(0, Math.min(1, (hr - 7) / 14));
      status = `<span class="muted">${left}</span><span style="color:${total >= exp - 250 ? '#3dd9ff' : '#ffb341'}">${total >= exp - 250 ? L2('On track for now', 'Zatím v plánu') : L2('A bit behind: have a glass', 'Trochu pozadu: dej si sklenici')}</span>`;
    } else status = `<span class="muted">${left}</span>`;
  }
  const kcal = groups.reduce((s, g) => s + g.kcal, 0);
  return `<div class="card dw1 no-tr">
    <div class="dw-top">${dwBottle(total / goal)}
      <div class="dw-st"><span class="small muted">${L2('Drinks and water', 'Pití a voda')}</span>
        <button type="button" class="dw-num" data-action="water-goal" aria-label="${L2('Change daily water goal', 'Změnit denní cíl vody')}"><b class="num">${dwL(total)}</b> <span class="muted num">/ ${dwL(goal)} l</span> ${icon('edit')}</button>
        ${status}</div></div>
    <div class="dw-kinds">${DRINKS.map(d => `<button class="chip-btn ${d.id === sel.id ? 'on' : ''}" data-action="drink-kind" data-id="${d.id}">${d.icon} ${tr(d.name)}</button>`).join('')}</div>
    <div class="dw-add"><button class="btn dw-main" data-action="drink-add" data-id="250">+ 250 ml</button>
      <button class="chip-btn num" data-action="drink-add" data-id="330">330</button><button class="chip-btn num" data-action="drink-add" data-id="500">500</button>
      <button class="chip-btn" data-action="drink-custom" aria-label="${L2('Other amount', 'Jiné množství')}">…</button></div>
    ${sel.per.kcal > 0 || !sel.hydrates ? `<p class="small muted dw-note">${sel.icon} ${tr(sel.name)}: ${sel.per.kcal} kcal / 100 ml${sel.hydrates ? '' : ' · ' + L2('doesn’t count toward water', 'nepočítá se do vody')}</p>` : ''}
    <div class="dw-sum">${groups.length ? `<div class="dw-pills">${groups.map(g => `<span class="dw-pill">${g.d.icon}${groups.some(x => x !== g && x.d.icon === g.d.icon) ? ' ' + tr(g.d.name) : ''} <span class="num">×${g.list.length}</span></span>`).join('')}</div>
      <button class="chip-btn dw-edit" data-action="dw-edit">${L2('Edit', 'Upravit')}</button>` : `<span class="small muted">${L2('No drinks yet', 'Zatím nic vypito')}</span>`}</div>
    ${kcal ? `<p class="small muted dw-note"><span style="color:#ff8a3d" class="num">${fmtKcal(kcal)} kcal</span> ${L2('from drinks', 'z pití')}</p>` : ''}
  </div>`;
};
function dwSheet(k) {
  const dlg = $('#modal'), groups = dwGroups(k);
  if (!groups.length) { if (dlg.open) dlg.close(); return; }
  const all = waterEntries(k).reduce((s, e) => s + e.ml, 0);
  dlg.innerHTML = `<div class="form dw-sheet no-tr">
    <div class="row dw-sh-h"><h2>${L2('Today’s drinks', 'Dnešní pití')}</h2><span class="spacer"></span><span><b class="num">${dwL(all)}</b> <span class="muted">l</span></span></div>
    <p class="small muted" style="margin:0">${L2('Tap × to delete, tap a drink to change it.', 'Ťukni na × pro smazání, na pití pro úpravu.')}</p>
    ${groups.map(g => `<div class="dw-grp">
      <div class="row dw-gh"><span class="dw-ic">${g.d.icon}</span><b>${tr(g.d.name)} <span class="muted num">×${g.list.length}</span></b><span class="spacer"></span>
        <span class="small num"><span class="muted">${g.ml >= 1000 ? dwL(g.ml) + ' l' : g.ml + ' ml'}</span>${g.kcal ? ` · <span style="color:#ff8a3d">${fmtKcal(g.kcal)} kcal</span>` : ''}</span></div>
      <div class="dw-chips">${g.list.map(e => `<span class="dw-tc"><button type="button" data-dw-ed="${e.id}"><span class="num">${e.t ? esc(e.t) + ' · ' : ''}${e.ml}</span></button><button type="button" class="dw-x" data-dw-del="${e.id}" aria-label="${L2('Delete', 'Smazat')}">×</button></span>`).join('')}</div>
      ${g.d.hydrates ? '' : `<span class="small muted">${L2('Doesn’t count toward water', 'Nepočítá se do vody')}</span>`}
    </div>`).join('')}
    <div class="form-actions"><button type="button" class="btn primary dw-done" data-close>${L2('Done', 'Hotovo')}</button></div>
  </div>`;
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.querySelectorAll('[data-dw-del]').forEach(b => b.addEventListener('click', () => { removeDrink(k, b.dataset.dwDel); commit(); dwSheet(k); }));
  dlg.querySelectorAll('[data-dw-ed]').forEach(b => b.addEventListener('click', () => dwEditOne(k, b.dataset.dwEd)));
  if (!dlg.open) dlg.showModal();
}
function dwEditOne(k, id) {
  const we = waterEntries(k).find(e => e.id === id);
  if (!we) return;
  const d = DRINKS.find(x => x.id === we.kind) || DRINKS[0];
  openForm({
    title: `${d.icon} ${tr(d.name)}`,
    fields: [[{ name: 'ml', label: L2('Amount (ml)', 'Množství (ml)'), type: 'number', value: we.ml }, { name: 't', label: L2('Time', 'Čas'), type: 'time', value: we.t || '' }]],
    submit: L2('Save', 'Uložit'),
    onSubmit: v => {
      const ml = Math.round(num(v.ml) || 0), t = normTime(v.t);
      if (!ml || ml <= 0 || ml > 5000) return L2('Enter an amount in ml', 'Zadej množství v ml');
      if (t === null) return L2('Enter the time as HH:MM', 'Zadej čas jako HH:MM');
      we.ml = ml; we.t = t || '';
      const fe = we.foodId && (nut().log[k] || []).find(x => x.id === we.foodId);
      if (fe) Object.assign(fe, { name: `${tr(d.name)} ${ml} ml`, grams: ml, t: we.t, ...macrosFor(d.per, ml) });
      commit(); setTimeout(() => dwSheet(k), 60);
    },
    onDelete: () => { removeDrink(k, id); commit(); setTimeout(() => dwSheet(k), 60); },
    deleteLabel: L2('Delete', 'Smazat'),
  });
}
actions['dw-edit'] = () => dwSheet(foodDate);
