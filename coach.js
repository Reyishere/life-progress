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
  L.push(`Today is ${parseKey(today).toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} (${today}).`);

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
    L.push(`- "${h.name}" [${areaOf(h.areaId).name}, ${scheduleText(h)}]: ${pct(r30)} completion last 30 days (last 14: ${pct(r14)}, 14 before: ${pct(rp)}), current streak ${streakText(h)}, best ${bestStreak(h)}. Last 14 days (oldest→today; Y done, n missed, - not scheduled): ${days14.map(k => !habitExists(h, k) ? '-' : hDone(h, k) ? 'Y' : hDue(h, k) && hSched(h).type !== 'weekly' ? 'n' : '-').join('')}`);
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
  if (typeof activitySnapshot === 'function') L.push(...activitySnapshot());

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

// Each feature passes its own AbortSignal, so a Stop button only stops its own request.
const abortedError = () => { const err = new Error('aborted'); err.aborted = true; return err; };
async function callClaude({ system, messages, onText, effort = 'medium', format = null, signal = null }) {
  const key = getKey();
  if (!key) throw new Error('Add your API key in Coach settings first.');
  const sdk = await loadSdk();
  if (signal?.aborted) throw abortedError(); // Stop pressed while the AI library was loading
  const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });
  const model = currentModel();
  if (LANG === 'cs') { // answer in the app's language
    const extra = 'Write all user-facing text (answers, notes, names of foods) in natural, friendly Czech (čeština).';
    system = Array.isArray(system) ? [...system, { type: 'text', text: extra }] : `${system}\n\n${extra}`;
  }
  const params = {
    model: model.id,
    max_tokens: 16000,
    output_config: format ? { effort, format } : { effort },
    cache_control: { type: 'ephemeral' }, // caches the data summary + conversation so follow-ups are cheaper
    system,
    messages,
  };
  let stream = null, usage = null, servedBy = model;
  const onAbort = () => stream?.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    // Opus/Sonnet: if a safety filter declines, the API retries on a fallback model automatically.
    stream = model.fallback
      ? client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : client.messages.stream(params);
    for await (const ev of stream) {
      if (ev.type === 'message_start') {
        usage = { ...ev.message.usage };
        servedBy = AI_MODELS.find(m => m.id === ev.message.model) || model;
      } else if (ev.type === 'message_delta' && ev.usage) usage = { ...usage, ...ev.usage };
      else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') onText(ev.delta.text);
    }
    return await stream.finalMessage();
  } catch (e) {
    if (signal?.aborted) throw abortedError();
    const friendly = friendlyError(e, sdk);
    if (friendly === null) throw abortedError();
    throw new Error(friendly);
  } finally {
    signal?.removeEventListener('abort', onAbort);
    if (usage) trackSpend(servedBy, usage); // also counts stopped/failed answers, which are billed too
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
let coachPending = null; // { text } while a reply is streaming
let coachError = '';
let coachDraft = '';
let coachCtl = null, reviewCtl = null; // AbortControllers for the chat and for weekly feedback
function coachState() {
  if (!state.coach || !Array.isArray(state.coach.messages)) state.coach = { messages: [], snapshot: '', started: '' };
  const m = state.coach.messages;
  // The app was closed mid-answer: put the unanswered question back in the input box.
  if (!coachPending && m.length && m.at(-1).role === 'user') { coachDraft ||= m.pop().content; }
  return state.coach;
}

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
  let c = coachState();
  const ctl = coachCtl = new AbortController();
  // A chat from an earlier day: remember its key points, then start fresh with today's data.
  if (c.messages.length && c.started && c.started < dkey()) {
    const old = c.messages;
    state.coach = { messages: [], snapshot: '', started: '' };
    c = coachState();
    coachPending = { text: '' }; render();
    await rememberChat(old, ctl.signal); // so the new chat already knows yesterday's key points
    coachPending = null;
    if (ctl.signal.aborted) { coachDraft = text; render(); return; }
  }
  if (!c.messages.length) { c.snapshot = buildSnapshot(); c.memory = memoryText(); c.started = dkey(); }
  c.messages.push({ role: 'user', content: text, date: dkey() });
  coachPending = { text: '' };
  coachError = '';
  coachFollow = true; save(); render();
  let raf = 0;
  try {
    const msg = await callClaude({
      system: [
        { type: 'text', text: COACH_PERSONA },
        { type: 'text', text: '# The user’s data\n\n' + c.snapshot },
        ...(c.memory ? [{ type: 'text', text: c.memory }] : []),
      ],
      messages: c.messages.map(m => ({ role: m.role, content: m.role === 'assistant' ? cleanForReplay(m.content) : m.content })),
      signal: ctl.signal,
      onText: t => {
        coachPending.text += t;
        if (!raf) raf = setTimeout(() => {
          raf = 0;
          const el = $('#coach-pending');
          if (el && coachPending) { el.innerHTML = renderMd(coachPending.text) || '<span class="typing-dots"><i></i><i></i><i></i></span>'; chatFollow(); }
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
}
// After sending, stay at the end of the chat while the reply is written (and while the keyboard closes),
// until you scroll yourself. Scroll back to the end to follow again. Leaving the page ends it.
let coachFollow = false;
const chatFollow = () => { if (coachFollow) scrollChat(); };
(() => {
  const atEnd = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
  let y0 = 0, touching = false, lastY = 0;
  const on = (ev, fn) => window.addEventListener(ev, fn, { passive: true });
  // Listen on the touched element itself: the reply's text is replaced while it is written, and once the touched
  // piece is gone its events no longer reach the window.
  on('touchstart', e => {
    const el = e.target;
    touching = true; y0 = e.touches[0].clientY;
    const move = m => { if (Math.abs(m.touches[0].clientY - y0) > 8) coachFollow = false; }; // a real drag, not a trembling tap
    const end = m => {
      if (m.touches.length) return;
      touching = false;
      el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
    };
    el.addEventListener('touchmove', move, { passive: true }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  });
  on('wheel', e => { if (e.deltaY < 0) coachFollow = false; });
  on('keydown', e => { if (['ArrowUp', 'PageUp', 'Home'].includes(e.key) && e.target === document.body) coachFollow = false; });
  on('scroll', () => {
    const y = window.scrollY;
    if (coachPending && !coachFollow && !touching && y > lastY && atEnd()) coachFollow = true; // you scrolled back down to the end
    lastY = y;
  });
  on('resize', chatFollow); // the keyboard closed or opened
  on('hashchange', () => { coachFollow = false; });
})();
function scrollChat() { if ($('#chat')) window.scrollTo(0, document.documentElement.scrollHeight); }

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
  form.insertAdjacentHTML('beforeend', `<p class="small muted" style="margin:0">Estimated spend this month: <b>${fmtUsd(sp.usd)}</b> over ${sp.requests} request${sp.requests === 1 ? '' : 's'}. Set a hard monthly limit in the <a href="${CONSOLE_URL}" target="_blank" rel="noopener">Claude Console</a> so you never pay more than you want.</p>
    <div class="mem-box"><div class="row"><b>🧠 Coach memory</b><span class="small muted">${state.coachMemory.length} note${state.coachMemory.length === 1 ? '' : 's'}</span><span class="spacer"></span>
      ${state.coachMemory.length ? '<button type="button" class="btn sm ghost danger" data-mem-clear>Clear all</button>' : ''}</div>
      ${state.coachMemory.length ? `<ul class="mem-list">${[...state.coachMemory].reverse().map(m => `<li><span><span class="muted small">${fmtDate(m.date)}</span> ${esc(m.text)}</span><button type="button" class="icon-btn" data-mem-del="${esc(m.id)}" aria-label="Forget">✕</button></li>`).join('')}</ul>`
        : '<p class="small muted" style="margin:0">When a chat ends, the coach saves its key advice and your plans here, so it can follow up later.</p>'}</div>`);
  form.appendChild($('.form-actions', form)); // keep buttons last
  form.addEventListener('click', e => {
    const del = e.target.closest('[data-mem-del]');
    if (del) { state.coachMemory = state.coachMemory.filter(m => m.id !== del.dataset.memDel); save(); del.closest('li').remove(); }
    if (e.target.closest('[data-mem-clear]') && confirm('Forget everything the coach remembers?')) { state.coachMemory = []; save(); $('.mem-list', form)?.remove(); }
  });
}

/* ---------- Coach memory ---------- */
function memoryText() {
  const m = state.coachMemory || [];
  if (!m.length) return '';
  return '# What you remember from earlier conversations\n' + m.slice(-20).map(x => `- (${x.date}) ${x.text}`).join('\n')
    + '\nUse this naturally: follow up on advice and commitments (did they try it, did it work?), don’t repeat the same advice, and build on what worked.';
}
const MEMORY_SCHEMA = { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } } }, required: ['items'], additionalProperties: false };
async function rememberChat(messages, signal = null) {
  if (!getKey() || !messages.some(m => m.role === 'assistant')) return;
  const transcript = messages.map(m => `${m.role === 'user' ? 'User' : 'Coach'}: ${textOf(m.content)}`).join('\n\n').slice(-12000);
  try {
    const msg = await callClaude({
      system: 'You maintain a personal life coach’s memory. From this conversation, extract 1–4 short notes worth remembering for future sessions: specific advice the coach gave, plans or commitments the user made, and important personal context or preferences. One sentence each, max 25 words, written about “the user”. If nothing is worth remembering, return an empty list.',
      messages: [{ role: 'user', content: transcript }],
      onText: () => {}, effort: 'low', signal,
      format: { type: 'json_schema', schema: MEMORY_SCHEMA },
    });
    const items = JSON.parse(textOf(msg.content)).items || [];
    const day = messages[0]?.date || dkey();
    items.slice(0, 4).forEach(t => state.coachMemory.push({ id: uid(), date: day, text: String(t).slice(0, 300) }));
    state.coachMemory = state.coachMemory.slice(-40);
    save();
    if (items.length && route() === 'coach') render();
  } catch { /* memory is best-effort */ }
}

/* ---------- Monthly report ---------- */
let reportMonth = null;
let reportBusy = null, reportText = '';
const ymOf = k => k.slice(0, 7);
function monthLabel(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); }
function prevYm(ym) { const [y, m] = ym.split('-').map(Number); return dkey(new Date(y, m - 2, 1)).slice(0, 7); }
function monthDaysList(ym) {
  const [y, m] = ym.split('-').map(Number), out = [];
  for (let d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d = addDays(d, 1)) { const k = dkey(d); if (k > dkey()) break; out.push(k); }
  return out;
}
function monthStats(ym) {
  const days = monthDaysList(ym);
  if (!days.length) return null;
  const n = nut(), food = days.filter(d => dayTotals(d).kcal > 0), moods = days.map(d => state.journal[d]?.mood).filter(Boolean);
  const ws = Object.keys(n.weight).filter(d => ymOf(d) === ym).sort();
  return {
    days: days.length,
    habitRate: avg(state.habits.map(h => habitRateIn(h, days)).filter(v => v != null)),
    habits: state.habits.map(h => ({ name: h.name, rate: habitRateIn(h, days) })).filter(x => x.rate != null),
    mood: avg(moods), moodN: moods.length,
    journal: days.filter(journalHas).length,
    kcal: avg(food.map(d => dayTotals(d).kcal)), protein: avg(food.map(d => dayTotals(d).protein)), foodDays: food.length,
    water: avg(days.filter(d => waterTotal(d) > 0).map(waterTotal)),
    sleep: avg(days.map(sleepHours).filter(v => v != null)),
    steps: avg(days.map(stepsOn).filter(Boolean)),
    cardioMin: days.reduce((t, d) => t + cardioMin(d), 0),
    cardioKm: days.reduce((t, d) => t + cardioOn(d).reduce((x, c) => x + (c.km || 0), 0), 0),
    weightStart: ws.length ? n.weight[ws[0]] : null, weightEnd: ws.length ? n.weight[ws.at(-1)] : null,
    goals: state.goals.map(g => { const l = (g.log || []).filter(x => ymOf(x.date) === ym); return l.length ? `${g.title}: ${l.length} updates, now ${l.at(-1).value}${g.unit ? ' ' + g.unit : ''} of ${g.target}` : null; }).filter(Boolean),
    achieved: state.goals.filter(g => g.done && g.doneDate && ymOf(g.doneDate) === ym).map(g => g.title),
    reviews: Object.keys(state.reviews).filter(k => ymOf(k) === ym && reviewHas(k)).map(k => { const r = state.reviews[k]; return `week of ${k}${r.rating ? ` (${r.rating}/10)` : ''}${r.wins ? `: wins: ${r.wins.slice(0, 200)}` : ''}${r.challenges ? `; challenges: ${r.challenges.slice(0, 200)}` : ''}`; }),
    photos: (state.photos || []).filter(p => ymOf(p.date) === ym).length,
  };
}
function statsLines(s) {
  const f = (v, d = 1) => v == null ? 'n/a' : round(v, d);
  return [
    `Days covered: ${s.days}`,
    `Habit completion: ${s.habitRate != null ? Math.round(s.habitRate * 100) + '%' : 'n/a'} (${s.habits.map(h => `${h.name} ${Math.round(h.rate * 100)}%`).join(', ') || 'no habits'})`,
    `Mood: average ${f(s.mood)} from ${s.moodN} ratings; journal entries on ${s.journal} days`,
    `Food: logged on ${s.foodDays} days, average ${s.kcal ? Math.round(s.kcal) : 'n/a'} kcal and ${s.protein ? Math.round(s.protein) : 'n/a'} g protein`,
    `Water: average ${s.water ? Math.round(s.water) + ' ml' : 'n/a'}; sleep ${s.sleep ? fmtHM(s.sleep) : 'n/a'}; steps ${s.steps ? Math.round(s.steps) : 'n/a'}; cardio ${s.cardioMin} min${s.cardioKm ? `, ${r1(s.cardioKm)} km` : ''}`,
    `Weight: ${s.weightStart != null ? `${s.weightStart} → ${s.weightEnd} kg` : 'n/a'}; progress photo sessions: ${s.photos}`,
    `Goal progress: ${s.goals.join('; ') || 'none logged'}${s.achieved.length ? `; achieved: ${s.achieved.join(', ')}` : ''}`,
    `Weekly reviews: ${s.reviews.join(' | ') || 'none'}`,
  ];
}
async function generateReport(ym) {
  if (!getKey()) { location.hash = '#coach'; return; }
  if (reportBusy) return;
  const s = monthStats(ym), p = monthStats(prevYm(ym));
  if (!s) return;
  reportBusy = ym; reportText = ''; render();
  let raf = 0;
  try {
    const msg = await callClaude({
      system: [{ type: 'text', text: COACH_PERSONA }, { type: 'text', text: '# The user’s data\n\n' + buildSnapshot() }, ...(memoryText() ? [{ type: 'text', text: memoryText() }] : [])],
      messages: [{ role: 'user', content: `Write my monthly report for ${monthLabel(ym)}${ym === ymOf(dkey()) ? ' (month so far)' : ''}.

This month:
${statsLines(s).join('\n')}

${p ? `Previous month (${monthLabel(prevYm(ym))}) for comparison:\n${statsLines(p).join('\n')}` : 'No data for the previous month.'}

Format: up to 350 words, with these ### headings: Highlights · What went well · What to work on · Patterns I noticed · Focus for next month (exactly 3 concrete, measurable actions). Compare with the previous month where it's meaningful. Be specific and warm.` }],
      onText: t => {
        reportText += t;
        if (!raf) raf = setTimeout(() => { raf = 0; const el = $('#report-live'); if (el) el.innerHTML = renderMd(reportText); }, 50);
      },
    });
    if (msg.stop_reason === 'refusal') toast('The AI declined to write this report.');
    else { state.reports[ym] = { text: textOf(msg.content), date: dkey(), model: msg.model }; }
  } catch (e) { if (!e.aborted) toast(e.message); }
  reportBusy = null; commit();
}
function reportMonths() {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const ym = dkey(d).slice(0, 7), s = monthStats(ym);
    if (s && (s.habitRate != null || s.moodN || s.foodDays || state.reports[ym])) out.push(ym);
  }
  return out;
}
// Shown on Today during the first week of a month if last month's report isn't written yet.
function reportDue() {
  if (!getKey() || new Date().getDate() > 7) return null;
  const ym = prevYm(ymOf(dkey())), s = monthStats(ym);
  return !state.reports[ym] && s && (s.moodN >= 5 || s.foodDays >= 5 || s.habitRate != null) ? ym : null;
}
views.report = () => {
  const months = reportMonths();
  if (!reportMonth || !months.includes(reportMonth)) reportMonth = months.find(m => state.reports[m]) || (new Date().getDate() <= 7 && months[1]) || months[0] || ymOf(dkey());
  const ym = reportMonth, r = state.reports[ym], s = monthStats(ym), busy = reportBusy === ym;
  const tile = (label, value) => `<div class="tile"><span class="tile-label">${label}</span><span class="tile-value">${value}</span></div>`;
  return `
  <div class="page-head">
    <div><h1>Monthly report</h1><p>Your month in review, written by your AI coach.</p></div>
    <select id="report-month" style="width:auto">${(months.length ? months : [ym]).map(m => `<option value="${m}" ${m === ym ? 'selected' : ''}>${monthLabel(m)}${state.reports[m] ? ' ✓' : ''}</option>`).join('')}</select>
  </div>
  ${s ? `<div class="tiles">
    ${tile('Habits', s.habitRate != null ? Math.round(s.habitRate * 100) + '%' : '–')}
    ${tile('Mood', s.mood ? round(s.mood) : '–')}
    ${tile('Sleep', s.sleep ? fmtHM(s.sleep) : '–')}
    ${tile('Calories', s.kcal ? fmtKcal(s.kcal) : '–')}
  </div>` : ''}
  <div class="card">
    ${busy ? `<div class="md" id="report-live">${renderMd(reportText) || skeletonBlock(4)}</div>`
      : r ? `<div class="md">${renderMd(r.text)}</div>
          <div class="row" style="margin-top:12px"><span class="small muted">Written ${fmtDate(r.date)}</span><span class="spacer"></span><button class="btn sm" data-action="report-gen" data-id="${ym}">↻ Rewrite</button></div>`
      : getKey() ? `<div class="empty">No report for ${monthLabel(ym)} yet.<br><button class="btn primary" data-action="report-gen" data-id="${ym}" style="margin-top:10px">✦ Write my report</button><p class="small muted">Costs about as much as one or two coach messages.</p></div>`
      : `<div class="empty">Monthly reports use the AI Coach. <a href="#coach">Set it up</a> first.</div>`}
  </div>`;
};
views.report.after = () => {
  $('#report-month')?.addEventListener('change', e => { reportMonth = e.target.value; render(); });
};

/* ---------- Coach page ---------- */
views.coach = () => {
  const hasKey = !!getKey();
  const c = coachState();
  const model = currentModel(), sp = spendThisMonth(), cfg = aiCfg();
  const head = `<div class="page-head">
    <div><h1>AI Coach</h1><p>Personal advice based on your goals, habits, moods and reviews.</p></div>
    <div class="row">
      ${c.messages.length ? '<button class="btn sm" data-action="coach-new">＋ New chat</button>' : ''}
      <a class="btn sm" href="#report">📅 Report</a>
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

  const av = '<span class="ai-av" aria-hidden="true">✦</span>';
  const bubbles = c.messages.map(m => m.role === 'user'
    ? `<div class="msg-row me"><div class="msg user">${esc(m.content).replace(/\n/g, '<br>')}</div></div>`
    : `<div class="msg-row ai">${av}<div class="msg assistant md">${renderMd(textOf(m.content))}</div></div>`).join('');
  const pending = coachPending ? `<div class="msg-row ai">${av}<div class="msg assistant md" id="coach-pending">${renderMd(coachPending.text) || '<span class="typing-dots"><i></i><i></i><i></i></span>'}</div></div>` : '';
  const empty = !c.messages.length && !coachPending ? `<div class="chat-hello">
      <div class="hello-av">✦</div>
      <h2>Hi! I’m your coach.</h2>
      <p class="muted">I can see your goals, habits, moods, food and sleep. Ask me anything, or start here:</p>
      <div class="starter-grid"><button class="starter no-tr" data-action="week-plan"><span class="st-e">🔥</span><span>${L2('Work out my calories from my week', 'Spočítej mi kalorie podle mého týdne')}</span></button>${STARTERS.map(([i, l], idx) => `<button class="starter" data-action="coach-starter" data-id="${idx}"><span class="st-e">${i}</span><span>${esc(l)}</span></button>`).join('')}</div>
    </div>` : '';

  return head + `
  <div class="chat-meta small muted"><span>✦ ${esc(model.name)}</span><span>${fmtUsd(sp.usd)} this month</span><span>🧠 ${state.coachMemory.length} memories</span><span>journal ${cfg.includeJournal ? 'shared' : 'not shared'}</span></div>
  <div class="coach-tools no-tr"><button type="button" class="chip-btn" data-action="week-plan">🔥 ${L2('Calories from my week', 'Kalorie podle mého týdne')}</button><button type="button" class="chip-btn" data-action="kcal-goal">🎯 ${L2('Calorie goal', 'Cíl kalorií')}</button></div>
  <div class="chat" id="chat">${empty}${bubbles}${pending}
    ${coachError ? `<div class="msg error">⚠ ${esc(coachError)}</div>` : ''}
  </div>
  <form id="coach-form" class="chat-bar ${coachPending ? 'busy' : ''}">
    <textarea id="coach-input" rows="1" placeholder="Message your coach…" ${coachPending ? 'disabled' : ''}>${esc(coachDraft)}</textarea>
    ${coachPending ? `<button type="button" class="send-btn stop" data-action="coach-stop" aria-label="Stop"><i class="stop-sq"></i></button>`
      : `<button type="submit" class="send-btn" aria-label="Send" ${coachDraft.trim() ? '' : 'disabled'}>${icon('send')}</button>`}
  </form>`;
};
views.coach.after = () => {
  const form = $('#coach-form');
  if (!form) return;
  const input = $('#coach-input');
  const send = form.querySelector('.send-btn:not(.stop)');
  // The box grows with the text (up to ~6 lines), and Send lights up only when there's something to send.
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 150) + 'px'; if (send) send.disabled = !input.value.trim(); document.documentElement.style.setProperty('--bar-h', form.offsetHeight + 'px'); };
  form.addEventListener('submit', e => { e.preventDefault(); const t = input.value; if (!t.trim()) return; input.value = ''; coachDraft = ''; grow(); input.blur(); sendToCoach(t); });
  input.addEventListener('input', () => { coachDraft = input.value; grow(); });
  grow();
  // Tapping Send/Stop must not take focus from the text box: otherwise the keyboard starts closing, the
  // menu comes back, the bar jumps up and the tap misses the button.
  form.querySelectorAll('.send-btn').forEach(b => ['pointerdown', 'mousedown'].forEach(ev => b.addEventListener(ev, e => e.preventDefault())));
  // Enter sends only with a real keyboard; on phones Enter makes a new line and you tap Send.
  // Never send mid-composition (Czech diacritics, Gboard word suggestions).
  const hardKeyboard = matchMedia('(pointer: fine)').matches;
  input.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (hardKeyboard && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  if (coachFollow) setTimeout(chatFollow, 0); // after render() restores the old scroll position
  if (!coachPending) autoFocus(input); // on phones the keyboard opens only when you tap the box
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
  const ctl = reviewCtl = new AbortController();
  let raf = 0;
  try {
    const msg = await callClaude({
      signal: ctl.signal,
      system: [{ type: 'text', text: COACH_PERSONA }, { type: 'text', text: '# The user’s data\n\n' + buildSnapshot() }],
      messages: [{ role: 'user', content: `Here is my weekly review.\n\n${summary}\n\nGive me feedback on this week: (1) what I should be proud of, (2) any pattern or problem you notice, (3) 2–3 concrete suggestions for next week that build on my "focus" answer. Keep it under 200 words.` }],
      onText: t => {
        reviewAiText += t;
        if (!raf) raf = setTimeout(() => { raf = 0; const el = $('#review-ai'); if (el) el.innerHTML = renderMd(reviewAiText); }, 50);
      },
    });
    if (msg.stop_reason === 'refusal') toast('The AI declined to give feedback on this review.');
    else if (state.reviews[wk]) state.reviews[wk].ai = { text: textOf(msg.content), model: msg.model, date: dkey() }; // review may have been deleted meanwhile
  } catch (e) {
    if (!e.aborted) toast(e.message);
  }
  reviewAiBusy = null;
  commit();
}

function reviewAiCard(wk) {
  const r = state.reviews[wk] || {};
  if (reviewAiBusy === wk) return `<div class="card coach-card"><div class="card-head"><h2>✦ Coach feedback</h2><button class="btn sm" data-action="review-stop">■ Stop</button></div><div class="md" id="review-ai">${renderMd(reviewAiText) || '<span class="typing">Reading your week…</span>'}</div></div>`;
  if (r.ai) return `<div class="card coach-card"><div class="card-head"><h2>✦ Coach feedback</h2><button class="btn sm" data-action="review-ai" data-date="${wk}">↻ Regenerate</button></div><div class="md">${renderMd(r.ai.text)}</div><p class="small muted" style="margin:8px 0 0">Generated ${fmtDate(r.ai.date)}</p></div>`;
  if (!reviewHas(wk)) return '';
  return `<div class="card coach-card row"><span>✦ <b>Want a second opinion?</b> <span class="muted">Your AI coach can give feedback on this week.</span></span><span class="spacer"></span>
    <button class="btn sm primary" data-action="review-ai" data-date="${wk}" ${reviewAiBusy ? 'disabled' : ''}>Get coach feedback</button></div>`;
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'coach-settings': () => coachSettings(),
  'coach-starter': d => sendToCoach(tr(STARTERS[+d.id][2])),
  'coach-stop': () => coachCtl?.abort(),
  'review-stop': () => reviewCtl?.abort(),
  'coach-new': async () => {
    if (coachPending) return;
    if (!confirm('Start a new chat? The coach will remember the key points of this one, and the new chat uses your latest data.')) return;
    const old = coachState().messages;
    state.coach = { messages: [], snapshot: '', started: '' }; coachError = '';
    coachPending = { text: '' }; commit();
    coachCtl = new AbortController();
    await rememberChat(old, coachCtl.signal);
    coachPending = null; render();
  },
  'report-open': d => { reportMonth = d.id; location.hash = '#report'; },
  'report-gen': d => generateReport(d.id),
  'review-ai': d => { if (!reviewAiBusy) reviewFeedback(d.date); },
});
