'use strict';
/* AI Coach — talks to the Claude API directly from the browser.
   The API key and AI settings are stored only in this browser (never in backups). */

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.8.0/+esm';
const KEY_STORE = 'lifeprogress.apikey';
const AI_STORE = 'lifeprogress.ai';
const CONSOLE_URL = 'https://platform.claude.com';

// Prices in USD per million tokens (input / output). Used only for the spend estimate.
const AI_MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'Smartest advice · about $0.05 per message', in: 4, out: 20, fallback: true },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'Balanced · about $0.02 per message', in: 2, out: 10, fallback: true },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Cheapest · well under $0.01 per message', in: 0.1, out: 0.5, fallback: false },
];

/* ---------- Settings & spend ---------- */
const getKey = () => { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } };
const setKey = k => { try { k ? localStorage.setItem(KEY_STORE, k) : localStorage.removeItem(KEY_STORE); } catch { toast('Could not save the key'); } };
function aiCfg() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(AI_STORE)) || {}; } catch { /* ignore */ }
  return { model: AI_MODELS[0].id, includeJournal: false, spend: {}, ...c };
}
function saveAiCfg(c) { try { localStorage.setItem(AI_STORE, JSON.stringify(c)); } catch { /* ignore */ } }
const currentModel = () => AI_MODELS.find(m => m.id === aiCfg().model) || AI_MODELS[0];
const monthKey = () => dkey().slice(0, 7);
function trackSpend(model, u) {
  if (!u) return;
  const usd = ((u.input_tokens || 0) * model.in
    + (u.cache_creation_input_tokens || 0) * model.in * 1.25
    + (u.cache_read_input_tokens || 0) * model.in * 0.1
    + (u.output_tokens || 0) * model.out) / 1e6;
  const c = aiCfg(), m = monthKey();
  const s = c.spend[m] || { usd: 0, requests: 0 };
  c.spend = { [m]: { usd: s.usd + usd, requests: s.requests + 1 } }; // keep only the current month
  saveAiCfg(c);
}
const spendThisMonth = () => aiCfg().spend[monthKey()] || { usd: 0, requests: 0 };
const fmtUsd = v => v < 0.01 ? (v === 0 ? '$0.00' : '< $0.01') : '$' + v.toFixed(2);

/* ---------- Data summary sent to the coach ---------- */
const stripHtml = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function buildSnapshot() {
  const cfg = aiCfg();
  const today = dkey();
  const L = [];
  L.push(`Today is ${parseKey(today).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} (${today}).`);

  const rs = sortedRatings();
  L.push('', '## Life areas (self-rated 1–10)');
  if (rs.length) {
    const last = rs.at(-1), prev = rs.at(-2);
    L.push(`Latest check-in ${last.date}: ` + state.areas.map(a => `${a.name} ${last.scores[a.id] ?? '–'}${prev && prev.scores[a.id] != null ? ` (prev ${prev.scores[a.id]})` : ''}`).join(', ') + '.');
    L.push('Check-in history (date: average): ' + rs.slice(-8).map(r => `${r.date}: ${round(lifeScore(r))}`).join('; '));
    rs.filter(r => r.note).slice(-3).forEach(r => L.push(`Note ${r.date}: ${r.note}`));
  } else L.push('No check-ins yet.');

  L.push('', '## Active goals');
  const active = state.goals.filter(g => !g.done);
  if (!active.length) L.push('None.');
  active.forEach(g => {
    const f = goalForecast(g), u = g.unit ? ' ' + g.unit : '';
    let s = `- "${g.title}" [${areaOf(g.areaId).name}]: ${round(num(g.current) ?? 0, 2)} of ${g.target}${u} (start ${g.start}, ${Math.round(goalPct(g) * 100)}%), created ${g.created || '?'}`;
    if (g.deadline) s += `, deadline ${g.deadline}`;
    if (f.status !== 'early') s += `, pace ${fmtNum(f.pace * 7)}${u}/week`;
    if (f.need != null && f.status !== 'reached') s += `, needed ${fmtNum(f.need * 7)}${u}/week`;
    s += `, status: ${GOAL_STATUS[f.status].label}`;
    if (f.eta) s += `, forecast finish ${f.eta}`;
    if (g.why) s += `. Why it matters: ${g.why}`;
    L.push(s);
    const log = (g.log || []).slice(-4);
    if (log.length) L.push('  Recent updates: ' + log.map(l => `${l.date} → ${l.value}${l.note ? ` (${l.note})` : ''}`).join('; '));
  });
  const doneRecent = state.goals.filter(g => g.done).slice(-5);
  if (doneRecent.length) L.push('Achieved goals: ' + doneRecent.map(g => `"${g.title}"${g.doneDate ? ` (${g.doneDate})` : ''}`).join(', '));

  const days30 = lastNDays(30), days14 = lastNDays(14), prev14 = lastNDays(28).slice(0, 14);
  L.push('', '## Habits (daily)');
  if (!state.habits.length) L.push('None.');
  state.habits.forEach(h => {
    const r30 = habitRateIn(h, days30), r14 = habitRateIn(h, days14), rp = habitRateIn(h, prev14);
    L.push(`- "${h.name}" [${areaOf(h.areaId).name}]: ${pct(r30)} of last 30 days (last 14: ${pct(r14)}, 14 before: ${pct(rp)}), current streak ${streak(h.checks)}, best ${bestStreak(h.checks)}. Last 14 days (oldest→today): ${days14.map(k => !habitExists(h, k) ? '-' : h.checks[k] ? 'Y' : 'n').join('')}`);
  });

  L.push('', '## Mood (1 = awful … 5 = great)');
  const moods = days30.map(k => state.journal[k]?.mood ? `${k.slice(5)}:${state.journal[k].mood}` : null).filter(Boolean);
  L.push(moods.length ? 'Last 30 days: ' + moods.join(', ') : 'No mood ratings in the last 30 days.');

  const A = analyze(90);
  if (A.findings.length) {
    L.push('', '## Patterns the app detected (last 90 days)');
    A.findings.forEach(f => L.push('- ' + stripHtml(f.text)));
  }

  const revs = Object.keys(state.reviews).filter(reviewHas).sort().slice(-4);
  if (revs.length) {
    L.push('', '## Recent weekly reviews');
    revs.forEach(k => {
      const r = state.reviews[k];
      L.push(`Week of ${k}${r.rating ? ` (rated ${r.rating}/10)` : ''}:`);
      REVIEW_PROMPTS.forEach(p => { if (r[p.name]) L.push(`  ${p.name}: ${r[p.name].replace(/\s+/g, ' ').slice(0, 400)}`); });
    });
  }

  if (typeof nutritionSnapshot === 'function') L.push(...nutritionSnapshot());

  if (cfg.includeJournal) {
    const js = Object.keys(state.journal).filter(k => (state.journal[k].text || '').trim()).sort().slice(-14);
    if (js.length) {
      L.push('', '## Recent journal entries');
      js.forEach(k => L.push(`${k}${state.journal[k].mood ? ` (mood ${state.journal[k].mood})` : ''}: ${state.journal[k].text.replace(/\s+/g, ' ').slice(0, 400)}`));
    }
  } else {
    L.push('', '(The user has chosen not to share journal text.)');
  }
  return L.join('\n');
}

const COACH_PERSONA = `You are a warm, practical personal life coach built into the user's "Life Progress" app, where they track goals, daily habits, mood, a journal, life-area ratings and weekly reviews. Below the instructions you get a summary of their current data.

How to coach:
- Ground everything in their actual data: cite specific goals, habits, numbers and trends rather than giving generic advice.
- Be encouraging but honest. Celebrate real progress; name problems plainly and kindly.
- Prefer small, concrete, doable next steps (what, when, how much) over broad advice. Two or three suggestions beat ten.
- If the data is thin, say what would help to track and still give your best advice.
- Keep replies short and scannable: around 150–250 words unless the user asks for more. Use short paragraphs, bullet points and **bold** for key points. No tables.
- Ask at most one follow-up question, and only when it genuinely helps.
- You are not a doctor or therapist. If the user mentions serious distress, self-harm, or a medical issue, respond with care and encourage them to reach out to a professional or someone they trust.`;

/* ---------- Calling Claude ---------- */
let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) sdkPromise = import(SDK_URL).catch(() => { sdkPromise = null; throw new Error('Could not load the AI library. Check your internet connection.'); });
  return sdkPromise;
}

function friendlyError(e, sdk) {
  if (sdk && e instanceof sdk.APIUserAbortError) return null;
  if (sdk && e instanceof sdk.AuthenticationError) return 'Your API key was rejected. Check it in Coach settings.';
  if (sdk && e instanceof sdk.PermissionDeniedError) return 'This API key does not have permission to use that model.';
  if (sdk && e instanceof sdk.RateLimitError) return 'Too many requests right now. Wait a minute and try again.';
  if (sdk && e instanceof sdk.BadRequestError) {
    const m = e.error?.error?.message || e.message || '';
    return /credit/i.test(m) ? 'Your API credit balance is too low. Add credit in the Claude Console.' : 'The request was rejected: ' + m;
  }
  if (sdk && e instanceof sdk.APIConnectionError) return 'Could not reach the AI service. Check your internet connection.';
  if (sdk && e instanceof sdk.APIError) return 'The AI service had a problem' + (e.status ? ` (${e.status})` : '') + '. Please try again.';
  return e.message || String(e);
}

// Removes thinking blocks that precede a mid-output fallback boundary, as the API requires when echoing such turns.
function cleanForReplay(content) {
  const lastFb = content.map(b => b.type).lastIndexOf('fallback');
  if (lastFb < 0) return content;
  return content.filter((b, i) => i >= lastFb || !['thinking', 'redacted_thinking', 'tool_use'].includes(b.type));
}
const textOf = content => typeof content === 'string' ? content : content.filter(b => b.type === 'text').map(b => b.text).join('');

let activeStream = null;
async function callClaude({ system, messages, onText, effort = 'medium', format = null }) {
  const key = getKey();
  if (!key) throw new Error('Add your API key in Coach settings first.');
  const sdk = await loadSdk();
  const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });
  const model = currentModel();
  const params = {
    model: model.id,
    max_tokens: 16000,
    output_config: format ? { effort, format } : { effort },
    cache_control: { type: 'ephemeral' }, // caches the data summary + conversation so follow-ups are cheaper
    system,
    messages,
  };
  try {
    // Opus/Sonnet: if a safety filter declines, the API retries on a fallback model automatically.
    activeStream = model.fallback
      ? client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : client.messages.stream(params);
    for await (const ev of activeStream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') onText(ev.delta.text);
    }
    const msg = await activeStream.finalMessage();
    trackSpend(model, msg.usage);
    return msg;
  } catch (e) {
    const friendly = friendlyError(e, sdk);
    if (friendly === null) { const err = new Error('aborted'); err.aborted = true; throw err; }
    throw new Error(friendly);
  } finally {
    activeStream = null;
  }
}

/* ---------- Markdown (safe subset) ---------- */
function renderMd(src) {
  const inline = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<i>$2</i>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const out = [];
  let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of String(src).split('\n')) {
    const line = raw.trimEnd();
    let m;
    if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^#{1,6}\s+(.*)/))) { close(); out.push(`<h4>${inline(m[1])}</h4>`); }
    else if (!line.trim()) close();
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  }
  close();
  return out.join('');
}

/* ---------- Coach state ---------- */
function coachState() {
  if (!state.coach || !Array.isArray(state.coach.messages)) state.coach = { messages: [], snapshot: '', started: '' };
  return state.coach;
}
let coachPending = null; // { text } while a reply is streaming
let coachError = '';
let coachDraft = '';

const STARTERS = [
  ['📋', 'Review my last week', 'Review my last week. What went well, what didn’t, and what should I change next week?'],
  ['🎯', 'What should I focus on?', 'Looking at all my data, what are the 2–3 most important things for me to focus on right now, and why?'],
  ['😊', 'What affects my mood?', 'What seems to affect my mood the most, based on my habits, goals and check-ins? What could I do about it?'],
  ['🧗', 'Rescue a lagging goal', 'Which of my goals is most at risk? Help me make a realistic plan to get it back on track.'],
  ['🌱', 'Suggest a new habit', 'Suggest one small new habit for my weakest life area, and explain exactly how to start it this week.'],
];

async function sendToCoach(text) {
  text = text.trim();
  if (!text || coachPending) return;
  if (!getKey()) { coachSettings(); return; }
  const c = coachState();
  if (!c.messages.length) { c.snapshot = buildSnapshot(); c.started = dkey(); }
  c.messages.push({ role: 'user', content: text, date: dkey() });
  coachPending = { text: '' };
  coachError = '';
  save(); render(); scrollChat();
  let raf = 0;
  try {
    const msg = await callClaude({
      system: [{ type: 'text', text: COACH_PERSONA }, { type: 'text', text: '# The user’s data\n\n' + c.snapshot }],
      messages: c.messages.map(m => ({ role: m.role, content: m.role === 'assistant' ? cleanForReplay(m.content) : m.content })),
      onText: t => {
        coachPending.text += t;
        if (!raf) raf = setTimeout(() => {
          raf = 0;
          const el = $('#coach-pending');
          if (el && coachPending) { el.innerHTML = renderMd(coachPending.text) || '<span class="typing">Thinking…</span>'; scrollChat(); }
        }, 50);
      },
    });
    if (msg.stop_reason === 'refusal') {
      c.messages.pop();
      coachError = 'The AI declined to answer that message. Try rephrasing it.';
    } else {
      c.messages.push({ role: 'assistant', content: msg.content, model: msg.model, date: dkey() });
    }
  } catch (e) {
    c.messages.pop(); // drop the unanswered message so the conversation stays valid
    if (!e.aborted) coachError = e.message;
    coachDraft = text; // put the text back in the input box
    coachPending = null;
    commit();
    return;
  }
  coachPending = null;
  commit();
  scrollChat();
}
function scrollChat() { const el = $('#chat'); if (el) el.scrollTop = el.scrollHeight; }

function coachSettings() {
  const cfg = aiCfg(), sp = spendThisMonth();
  openForm({
    title: 'Coach settings',
    fields: [
      { name: 'key', label: 'Anthropic API key (stored only in this browser)', type: 'password', value: getKey(), placeholder: 'sk-ant-…' },
      { name: 'model', label: 'Model', type: 'select', options: AI_MODELS.map(m => ({ value: m.id, label: `${m.name} — ${m.note}`, selected: m.id === cfg.model })) },
      { name: 'includeJournal', label: 'Share journal text with the coach?', type: 'select', options: [
        { value: 'no', label: 'No — only moods, goals, habits, check-ins and reviews', selected: !cfg.includeJournal },
        { value: 'yes', label: 'Yes — also send my last 14 journal entries (better advice)', selected: cfg.includeJournal },
      ] },
    ],
    submit: 'Save',
    onSubmit: v => {
      if (v.key && !/^sk-ant-/.test(v.key)) return 'That doesn’t look like an Anthropic API key (it should start with sk-ant-)';
      setKey(v.key);
      saveAiCfg({ ...aiCfg(), model: v.model, includeJournal: v.includeJournal === 'yes' });
      render(); toast(v.key ? 'Coach settings saved ✓' : 'API key removed');
    },
  });
  const form = $('#modal form');
  form.insertAdjacentHTML('beforeend', `<p class="small muted" style="margin:0">Estimated spend this month: <b>${fmtUsd(sp.usd)}</b> over ${sp.requests} request${sp.requests === 1 ? '' : 's'}. Set a hard monthly limit in the <a href="${CONSOLE_URL}" target="_blank" rel="noopener">Claude Console</a> so you never pay more than you want.</p>`);
  form.appendChild($('.form-actions', form)); // keep buttons last
}

/* ---------- Coach page ---------- */
views.coach = () => {
  const hasKey = !!getKey();
  const c = coachState();
  const model = currentModel(), sp = spendThisMonth(), cfg = aiCfg();
  const head = `<div class="page-head">
    <div><h1>AI Coach</h1><p>Personal advice based on your goals, habits, moods and reviews.</p></div>
    <div class="row">
      ${c.messages.length ? '<button class="btn sm" data-action="coach-new">＋ New chat</button>' : ''}
      <button class="btn sm" data-action="coach-settings">⚙ Settings</button>
    </div>
  </div>`;

  if (!hasKey) return head + `
  <div class="card stack" style="max-width:720px">
    <h2>Set up your coach</h2>
    <p style="margin:0">The coach uses Claude, Anthropic’s AI, through your own API key. You pay Anthropic directly per message, usually a few cents, and you control the limit.</p>
    <ol class="steps">
      <li>Go to the <a href="${CONSOLE_URL}" target="_blank" rel="noopener">Claude Console</a> and create an account.</li>
      <li>Under <b>Billing</b>, buy a small amount of credit (e.g. $5) and set a <b>monthly spend limit</b>.</li>
      <li>Under <b>API keys</b>, create a key and copy it (it starts with <code>sk-ant-</code>).</li>
      <li>Click the button below and paste it.</li>
    </ol>
    <div><button class="btn primary" data-action="coach-settings">Add API key</button></div>
    <p class="small muted" style="margin:0">Your key is saved only in this browser and is never included in backups. Each time you ask the coach something, a summary of your data is sent to Anthropic to generate the answer. Journal text is only included if you turn it on.</p>
  </div>`;

  const bubbles = c.messages.map(m => m.role === 'user'
    ? `<div class="msg user">${esc(m.content).replace(/\n/g, '<br>')}</div>`
    : `<div class="msg assistant md">${renderMd(textOf(m.content))}</div>`).join('');
  const pending = coachPending ? `<div class="msg assistant md" id="coach-pending">${renderMd(coachPending.text) || '<span class="typing">Thinking…</span>'}</div>` : '';
  const empty = !c.messages.length && !coachPending ? `<div class="chat-empty">
      <div style="font-size:2rem">✦</div>
      <p><b>Hi! I’m your coach.</b> I can see your goals, habits, moods and reviews. Ask me anything, or pick a starting point:</p>
      <div class="starters">${STARTERS.map(([i, l], idx) => `<button class="btn" data-action="coach-starter" data-id="${idx}">${i} ${esc(l)}</button>`).join('')}</div>
    </div>` : '';

  return head + `
  <div class="card chat-card">
    <div class="chat" id="chat">${empty}${bubbles}${pending}
      ${coachError ? `<div class="msg error">⚠ ${esc(coachError)}</div>` : ''}
    </div>
    <form id="coach-form" class="chat-input">
      <textarea id="coach-input" rows="2" placeholder="Ask your coach…  (Enter to send, Shift+Enter for a new line)" ${coachPending ? 'disabled' : ''}>${esc(coachDraft)}</textarea>
      ${coachPending ? '<button type="button" class="btn" data-action="coach-stop">■ Stop</button>' : '<button type="submit" class="btn primary">Send</button>'}
    </form>
    <div class="row small muted" style="margin-top:8px">
      <span>${esc(model.name)} · ${fmtUsd(sp.usd)} this month</span><span class="spacer"></span>
      <span>Journal text ${cfg.includeJournal ? '<b>shared</b>' : 'not shared'}${c.started ? ` · data as of ${fmtDate(c.started)}` : ''}</span>
    </div>
  </div>`;
};
views.coach.after = () => {
  const form = $('#coach-form');
  if (!form) return;
  const input = $('#coach-input');
  form.addEventListener('submit', e => { e.preventDefault(); const t = input.value; input.value = ''; coachDraft = ''; sendToCoach(t); });
  input.addEventListener('input', () => { coachDraft = input.value; });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  scrollChat();
  if (!coachPending) input.focus({ preventScroll: true });
};

/* ---------- Weekly review feedback ---------- */
let reviewAiBusy = null; // week key being generated
let reviewAiText = '';
async function reviewFeedback(wk) {
  if (!getKey()) { location.hash = '#coach'; return; }
  const r = state.reviews[wk];
  if (!reviewHas(wk)) { toast('Save your review first'); return; }
  const s = weekSummary(wk);
  const days = weekDays(wk);
  const summary = [
    `Week: ${days[0]} to ${days[6]}.`,
    `Habit completion this week: ${s.hDone} of ${s.hPossible} check-offs.`,
    ...s.habits.map(x => `- ${x.h.name}: ${x.done}/${x.possible} days`),
    `Average mood: ${s.moodAvg != null ? round(s.moodAvg) : 'not rated'}. Journal entries: ${s.entries}.`,
    ...s.goals.map(x => `- Goal "${x.g.title}": ${x.from} → ${x.to}${x.g.unit ? ' ' + x.g.unit : ''} this week (${Math.round(x.pctTo * 100)}% of target)`),
    ...s.achieved.map(g => `- Achieved goal "${g.title}"`),
    '', 'My reflection:',
    r.rating ? `Rating: ${r.rating}/10` : '',
    ...REVIEW_PROMPTS.map(p => r[p.name] ? `${p.name}: ${r[p.name]}` : '').filter(Boolean),
  ].filter(x => x !== '').join('\n');
  reviewAiBusy = wk; reviewAiText = ''; render();
  let raf = 0;
  try {
    const msg = await callClaude({
      system: [{ type: 'text', text: COACH_PERSONA }, { type: 'text', text: '# The user’s data\n\n' + buildSnapshot() }],
      messages: [{ role: 'user', content: `Here is my weekly review.\n\n${summary}\n\nGive me feedback on this week: (1) what I should be proud of, (2) any pattern or problem you notice, (3) 2–3 concrete suggestions for next week that build on my "focus" answer. Keep it under 200 words.` }],
      onText: t => {
        reviewAiText += t;
        if (!raf) raf = setTimeout(() => { raf = 0; const el = $('#review-ai'); if (el) el.innerHTML = renderMd(reviewAiText); }, 50);
      },
    });
    if (msg.stop_reason === 'refusal') toast('The AI declined to give feedback on this review.');
    else state.reviews[wk].ai = { text: textOf(msg.content), model: msg.model, date: dkey() };
  } catch (e) {
    if (!e.aborted) toast(e.message);
  }
  reviewAiBusy = null;
  commit();
}

function reviewAiCard(wk) {
  const r = state.reviews[wk] || {};
  if (reviewAiBusy === wk) return `<div class="card coach-card"><div class="card-head"><h2>✦ Coach feedback</h2><button class="btn sm" data-action="coach-stop">■ Stop</button></div><div class="md" id="review-ai">${renderMd(reviewAiText) || '<span class="typing">Reading your week…</span>'}</div></div>`;
  if (r.ai) return `<div class="card coach-card"><div class="card-head"><h2>✦ Coach feedback</h2><button class="btn sm" data-action="review-ai" data-date="${wk}">↻ Regenerate</button></div><div class="md">${renderMd(r.ai.text)}</div><p class="small muted" style="margin:8px 0 0">Generated ${fmtDate(r.ai.date)}</p></div>`;
  if (!reviewHas(wk)) return '';
  return `<div class="card coach-card row"><span>✦ <b>Want a second opinion?</b> <span class="muted">Your AI coach can give feedback on this week.</span></span><span class="spacer"></span>
    <button class="btn sm primary" data-action="review-ai" data-date="${wk}" ${reviewAiBusy ? 'disabled' : ''}>Get coach feedback</button></div>`;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'coach-settings': () => coachSettings(),
  'coach-starter': d => sendToCoach(STARTERS[+d.id][2]),
  'coach-stop': () => { if (activeStream) activeStream.abort(); },
  'coach-new': () => {
    if (coachPending) return;
    if (!confirm('Start a new chat? The current conversation will be cleared. (A new chat also uses your latest data.)')) return;
    state.coach = { messages: [], snapshot: '', started: '' }; coachError = ''; commit();
  },
  'review-ai': d => { if (!reviewAiBusy) reviewFeedback(d.date); },
});
