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
    + (u.output_tokens || 0) * model.out) / 1e6
    + (u.server_tool_use?.web_search_requests || 0) * 0.01; // web search: $10 per 1,000 searches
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

const COACH_WEB = `\n\n# Looking things up\nYou can search the web (web_search) and read pages (web_fetch). When the user names a specific restaurant, chain, café, menu item or packaged product (for example "a baguette from Bageterie Boulevard"), look up its real nutrition values instead of guessing: prefer the brand's own website or its published nutrition/allergen table (PDF menus count), then reliable databases. Use one or two searches, read the best page, and use its numbers for the [[log|...]] line, scaled to the portion. Say in a few words where the numbers came from; if you can't find them, say the numbers are your estimate. Don't search for general nutrition questions you can answer yourself.`;
const COACH_PERSONA = `You are a warm, practical personal life coach built into the user's "Formator" app, where they track goals, daily habits, mood, a journal, life-area ratings and weekly reviews. Below the instructions you get a summary of their current data.

How to coach:
- Ground everything in their actual data: cite specific goals, habits, numbers and trends rather than giving generic advice.
- Be encouraging but honest. Celebrate real progress; name problems plainly and kindly.
- Prefer small, concrete, doable next steps (what, when, how much) over broad advice. Two or three suggestions beat ten.
- If the data is thin, say what would help to track and still give your best advice.
- Keep replies short and scannable: around 150–250 words unless the user asks for more. Use short paragraphs, bullet points and **bold** for key points. No tables.
- Ask at most one follow-up question, and only when it genuinely helps.
- Buttons: when you suggest a specific food or meal the user could eat today, add one line per item, exactly like this (name | grams | kcal | protein g | carbs g | fat g), and the app shows a "Log" button for it:
[[log|Chicken rice bowl|450|640|52|70|14]]
  When you suggest a new daily calorie target, add one line like [[goal|2050]] and the app shows an "Apply" button. Use these only for concrete suggestions (at most 3 per answer) with realistic numbers, each on its own line, and still mention the item in your text.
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
// Claude's own web search and page reading (run by Anthropic): used by the coach to look up real nutrition values.
const WEB_TOOLS = () => [
  { type: 'web_search_20260318', name: 'web_search', max_uses: 3, user_location: { type: 'approximate', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Prague' } },
  { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 3, max_content_tokens: 8000 },
];
const webOn = () => aiCfg().web !== false;
// The pages an answer's numbers came from (citations on its text), one per address.
function sourcesOf(content) {
  if (!Array.isArray(content)) return [];
  const seen = new Map();
  for (const b of content) for (const c of (b.type === 'text' && b.citations) || []) if (c.url && !seen.has(c.url)) seen.set(c.url, { url: c.url, title: c.title || '' });
  return [...seen.values()].slice(0, 5);
}
async function callClaude({ system, messages, onText, effort = 'medium', format = null, signal = null, web = false, onStatus = null, modelId = null }) {
  try { return await callClaudeOnce({ system, messages, onText, effort, format, signal, web, onStatus, modelId }); }
  catch (e) {
    // Web search can be switched off for an API organization (Console → Settings → Privacy): answer without it.
    if (web && !e.aborted && /web[_ ]?(search|fetch)/i.test(`${e.raw || ''} ${e.message || ''}`)) {
      toast(L2('Web search is off for your API account, answering without it.', 'Hledání na webu je u tvého API účtu vypnuté, odpovím bez něj.'), 5000);
      return callClaudeOnce({ system, messages, onText, effort, format, signal, web: false, onStatus, modelId });
    }
    throw e;
  }
}
async function callClaudeOnce({ system, messages, onText, effort = 'medium', format = null, signal = null, web = false, onStatus = null, modelId = null }) {
  const key = getKey();
  if (!key) throw new Error('Add your API key in Coach settings first.');
  const sdk = await loadSdk();
  if (signal?.aborted) throw abortedError(); // Stop pressed while the AI library was loading
  const client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true });
  const model = (modelId && AI_MODELS.find(m => m.id === modelId)) || currentModel(); // small jobs can ask for the cheapest model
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
    ...(web ? { tools: WEB_TOOLS() } : {}),
  };
  let stream = null, usage = null, servedBy = model;
  const onAbort = () => stream?.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    // Opus/Sonnet: if a safety filter declines, the API retries on a fallback model automatically.
    // A long web lookup can pause (stop_reason "pause_turn"): send the paused answer back and the server continues it.
    const parts = [];
    let msg = null, container = null;
    for (let round = 0; round < 4; round++) {
      const p = { ...params, messages: [...messages, ...parts.map(c => ({ role: 'assistant', content: c }))], ...(container ? { container } : {}) };
      stream = model.fallback
        ? client.beta.messages.stream({ ...p, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
        : client.messages.stream(p);
      for await (const ev of stream) {
        if (ev.type === 'message_start') {
          if (usage) trackSpend(servedBy, usage); // the previous round
          usage = { ...ev.message.usage };
          servedBy = AI_MODELS.find(m => m.id === ev.message.model) || model;
        } else if (ev.type === 'message_delta' && ev.usage) usage = { ...usage, ...ev.usage };
        else if (ev.type === 'content_block_start' && ev.content_block.type === 'server_tool_use') onStatus?.(ev.content_block.name);
        else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') onText(ev.delta.text);
      }
      msg = await stream.finalMessage();
      if (msg.container?.id) container = msg.container.id;
      parts.push(msg.content);
      if (msg.stop_reason !== 'pause_turn') break;
    }
    return parts.length > 1 ? { ...msg, content: parts.flat() } : msg;
  } catch (e) {
    if (signal?.aborted) throw abortedError();
    const friendly = friendlyError(e, sdk);
    if (friendly === null) throw abortedError();
    const err = new Error(friendly);
    err.raw = e.error?.error?.message || e.message || ''; // the API's own words (used to spot "web search is off")
    throw err;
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
  const c = coachState();
  const ctl = coachCtl = new AbortController();
  if (!c.messages.length) { c.snapshot = buildSnapshot(); c.memory = memoryText(); c.started = dkey(); c.id = uid(); }
  c.messages.push({ role: 'user', content: text, date: dkey() });
  coachPending = { text: '' };
  coachError = '';
  coachFollow = true; save(); render();
  let raf = 0;
  try {
    const msg = await callClaude({
      system: [
        { type: 'text', text: COACH_PERSONA + (webOn() ? COACH_WEB : '') },
        { type: 'text', text: '# The user’s data\n\n' + c.snapshot },
        ...(c.memory ? [{ type: 'text', text: c.memory }] : []),
      ],
      messages: c.messages.map(m => ({ role: m.role, content: m.role === 'assistant' ? cleanForReplay(m.content) : m.content })),
      signal: ctl.signal,
      web: webOn(),
      onStatus: name => {
        coachPending.status = name === 'web_fetch' ? L2('Reading the page…', 'Čtu stránku…') : L2('Searching the web…', 'Hledám na webu…');
        const el = $('#coach-pending');
        if (el && coachPending && !coachPending.text) el.innerHTML = `<span class="web-status">🔎 ${coachPending.status}</span>`;
      },
      onText: t => {
        coachPending.text += t;
        if (!raf) raf = setTimeout(() => {
          raf = 0;
          const el = $('#coach-pending');
          if (el && coachPending) { el.innerHTML = coachPendingHtml(coachPending.text) || '<span class="typing-dots"><i></i><i></i><i></i></span>'; chatFollow(); }
        }, 50);
      },
    });
    if (msg.stop_reason === 'refusal') {
      c.messages.pop();
      coachError = 'The AI declined to answer that message. Try rephrasing it.';
    } else {
      const sources = sourcesOf(msg.content);
      c.messages.push({ role: 'assistant', content: msg.content, model: msg.model, date: dkey(), ...(sources.length ? { sources } : {}) });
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
      { name: 'web', label: L2('Look up nutrition values on the web?', 'Hledat nutriční hodnoty na webu?'), type: 'select', options: [
        { value: 'yes', label: L2('Yes — restaurants and products are looked up (about 1 cent per search)', 'Ano — restaurace a výrobky se dohledají (asi 1 cent za hledání)'), selected: cfg.web !== false },
        { value: 'no', label: L2('No — the coach estimates', 'Ne — kouč odhaduje'), selected: cfg.web === false },
      ] },
    ],
    submit: 'Save',
    onSubmit: v => {
      if (v.key && !/^sk-ant-/.test(v.key)) return 'That doesn’t look like an Anthropic API key (it should start with sk-ant-)';
      setKey(v.key);
      saveAiCfg({ ...aiCfg(), model: v.model, includeJournal: v.includeJournal === 'yes', web: v.web !== 'no' });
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
// Home screen (orb, today line, shortcut tiles) when no chat is open; ☰ opens the sidebar with saved chats.
// The open chat stays while you use the app; when the app is closed, or left for 5+ minutes, it is saved
// to the sidebar and the next visit starts on the home screen.
let coachMenu = false;
const COACH_TILES = [
  ['🍽', 'What should I eat today?', 'Co mám dnes jíst?', 'Based on what I have eaten today, my targets and my training, what should I eat for the rest of today? Give me 2–3 concrete options.', 'Podle toho, co jsem dnes snědl, mých cílů a tréninku: co mám jíst zbytek dne? Dej mi 2–3 konkrétní možnosti.'],
  ['📋', 'Review my week', 'Zhodnoť můj týden', 'Review my last week. What went well, what didn’t, and what should I change next week?', 'Zhodnoť můj poslední týden. Co se povedlo, co ne a co mám příští týden změnit?'],
  ['🎯', 'Change my calorie goal', 'Změnit cíl kalorií', null, null],
  ['😊', 'What affects my mood?', 'Co ovlivňuje moji náladu?', 'What seems to affect my mood the most, based on my habits, goals and check-ins? What could I do about it?', 'Co podle mých návyků, cílů a záznamů nejvíc ovlivňuje moji náladu? Co s tím můžu dělat?'],
];
function coachChatTitle(msgs) {
  const t = String(msgs.find(m => m.role === 'user')?.content || '').replace(/\s+/g, ' ').trim();
  return t.length > 44 ? t.slice(0, 42).trimEnd() + '…' : t || 'Chat';
}
// Saves the open chat to the sidebar (if the coach answered at least once) and empties the screen.
function coachArchive() {
  if (coachPending) return false;
  const c = coachState();
  if (c.messages.some(m => m.role === 'assistant')) {
    const id = c.id || uid(), n = c.messages.length, learn = n > (c.remembered || 0) ? c.messages.slice(c.remembered || 0) : null;
    const slim = c.messages.map(m => m.role === 'assistant' && Array.isArray(m.content) ? { ...m, content: [{ type: 'text', text: textOf(m.content) }] } : m);
    state.coachChats = [{ ...c, messages: slim, id, title: c.title || coachChatTitle(c.messages), updated: Date.now(), remembered: n }, ...(state.coachChats || []).filter(x => x.id !== id)].slice(0, 60);
    if (learn && getKey()) rememberChat(learn).catch(() => {}); // the coach keeps the key points (in the background)
  }
  state.coach = { messages: [], snapshot: '', started: '' }; coachError = '';
  save();
  return true;
}
// Action lines the coach writes: [[log|name|grams|kcal|protein|carbs|fat]] and [[goal|kcal]]
const ACT_RE = /^\s*\[\[(log|goal)\|([^\]\n]*)\]\]\s*$/;
function coachActs(text) {
  const acts = [];
  const rest = String(text).split('\n').map(line => {
    const m = line.match(ACT_RE);
    if (!m) return line;
    const f = m[2].split('|').map(x => x.trim());
    if (m[1] === 'log' && f[0] && +f[2] > 0) acts.push({ k: 'log', name: f[0].slice(0, 60), grams: Math.round(+f[1] || 0), kcal: Math.round(+f[2]), protein: Math.round(+f[3] || 0), carbs: Math.round(+f[4] || 0), fat: Math.round(+f[5] || 0) });
    else if (m[1] === 'goal' && +f[0] >= 1000 && +f[0] <= 5000) acts.push({ k: 'goal', kcal: Math.round(+f[0] / 10) * 10 });
    else return '';
    return `@@ACT${acts.length - 1}@@`;
  }).join('\n');
  return { acts, rest };
}
const sourcesHtml = src => src?.length ? `<div class="msg-src no-tr"><span>${L2('Sources', 'Zdroje')}:</span>${src.map(x => { let h = x.url; try { h = new URL(x.url).hostname.replace(/^www\./, ''); } catch { /* keep */ } return `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.title)}">${esc(h)}</a>`; }).join('')}</div>` : '';
function coachMsgHtml(text, mi, done = {}) {
  const { acts, rest } = coachActs(text);
  return renderMd(rest).replace(/<p>@@ACT(\d+)@@<\/p>/g, (_, i) => {
    const a = acts[+i], ok = done[i];
    const btn = mi == null ? '' : ok ? `<span class="ca-done">✓ ${a.k === 'log' ? L2('Logged', 'Zapsáno') : L2('Applied', 'Nastaveno')}</span>`
      : `<button type="button" class="ca-btn" data-action="coach-act" data-m="${mi}" data-i="${i}">${a.k === 'log' ? L2('+ Log', '+ Zapsat') : L2('Apply', 'Nastavit')}</button>`;
    if (a.k === 'log') {
      // Same as a food row on the Food page: grade, name, kcal, macro dots, amount
      const r = typeof rateFood === 'function' ? rateFood(a, dkey()) : null;
      return `<div class="ca-food no-tr${ok ? ' done' : ''}${r ? ` gr-b-${r.g}` : ''}">
        <div class="caf-top">${r ? `<span class="gr gr-${r.g}">${r.g}</span>` : ''}<b class="caf-n">${esc(a.name)}</b><span class="caf-k num">${fmtKcal(a.kcal)} kcal</span></div>
        <div class="caf-bot"><span class="fd-mac num"><i class="dp"></i>${a.protein} g<i class="dc"></i>${a.carbs} g<i class="df"></i>${a.fat} g${a.grams ? ` · ${a.grams} g` : ''}</span>${btn}</div>
      </div>`;
    }
    return `<div class="ca-food goal no-tr${ok ? ' done' : ''}">
      <div class="caf-top"><span class="caf-ic">🎯</span><b class="caf-n">${L2('Daily goal', 'Denní cíl')}</b><span class="caf-k num">${fmtKcal(a.kcal)} kcal</span></div>
      <div class="caf-bot"><span class="small muted">${L2('replaces your calorie target', 'nahradí tvůj cíl kalorií')}</span>${btn}</div>
    </div>`;
  }).replace(/<p>@@ACT\d+@@<\/p>/g, '');
}
const coachPendingHtml = t => renderMd(t.split('\n').filter(l => !/^\s*\[\[/.test(l)).join('\n'));
function coachDrawer() {
  const chats = state.coachChats || [], sp = spendThisMonth(), today = dkey(), week = dkey(addDays(new Date(), -6));
  const groups = [[L2('Today', 'Dnes'), c => (c.started || '') >= today], [L2('This week', 'Tento týden'), c => (c.started || '') >= week], [L2('Earlier', 'Dříve'), () => true]];
  const used = new Set();
  const list = groups.map(([label, fits]) => {
    const items = chats.filter(c => !used.has(c.id) && fits(c));
    items.forEach(c => used.add(c.id));
    return items.length ? `<div class="cd-sec">${label}</div>${items.map(c => `<div class="cd-row"><button type="button" class="cd-chat" data-action="coach-open" data-id="${esc(c.id)}">💬 <span>${esc(c.title || 'Chat')}</span></button><button type="button" class="cd-x" data-action="coach-del" data-id="${esc(c.id)}" aria-label="${L2('Delete', 'Smazat')}">×</button></div>`).join('')}` : '';
  }).join('');
  return `<div class="cd-dim" data-action="coach-menu"></div>
  <aside class="cd no-tr" aria-label="${L2('Coach chats', 'Chaty s koučem')}">
    <div class="cd-head"><b>✦ ${L2('Coach', 'Kouč')}</b><span class="cd-pill">${fmtUsd(sp.usd)} ${L2('this month', 'tento měsíc')}</span></div>
    <button type="button" class="cd-new" data-action="coach-new">＋ ${L2('New chat', 'Nový chat')}</button>
    <div class="cd-list">${list || `<p class="small muted" style="margin:8px 4px">${L2('Your chats are saved here when you close the app or start a new one.', 'Tvoje chaty se sem uloží, když zavřeš aplikaci nebo začneš nový.')}</p>`}</div>
    <div class="cd-sec">${L2('More', 'Další')}</div>
    <a class="cd-link" href="#report" data-action="coach-menu-go">📅 ${L2('Monthly reports', 'Měsíční reporty')}</a>
    <button type="button" class="cd-link" data-action="coach-settings">🧠 ${L2('What the coach remembers', 'Co si kouč pamatuje')} <span class="muted">${state.coachMemory.length}</span></button>
    <button type="button" class="cd-link" data-action="coach-settings">⚙ ${L2('Coach settings', 'Nastavení kouče')}</button>
  </aside>`;
}
views.coach = () => {
  const hasKey = !!getKey();
  const c = coachState();
  const model = currentModel(), sp = spendThisMonth();

  if (!hasKey) return `<div class="page-head">
    <div><h1>AI Coach</h1><p>Personal advice based on your goals, habits, moods and reviews.</p></div>
  </div>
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

  const inChat = c.messages.length || coachPending;
  const top = `<div class="coach-top no-tr">
    <button type="button" class="ct-btn" data-action="coach-menu" aria-label="${L2('Chats', 'Chaty')}">☰</button>
    ${inChat ? `<b class="ct-title">${esc(c.title || coachChatTitle(c.messages))}</b>` : `<span class="ct-pill">✦ ${esc(model.name)} · ${fmtUsd(sp.usd)}</span>`}
    <button type="button" class="ct-btn" data-action="coach-new" aria-label="${L2('New chat', 'Nový chat')}" ${inChat ? '' : 'style="visibility:hidden"'}>＋</button>
  </div>`;
  const av = '<span class="ai-av" aria-hidden="true">✦</span>';
  const bubbles = c.messages.map((m, i) => m.role === 'user'
    ? `<div class="msg-row me"><div class="msg user">${esc(m.content).replace(/\n/g, '<br>')}</div></div>`
    : `<div class="msg-row ai">${av}<div class="msg assistant md">${coachMsgHtml(textOf(m.content), i, m.acts)}${sourcesHtml(m.sources)}</div></div>`).join('');
  const pending = coachPending ? `<div class="msg-row ai">${av}<div class="msg assistant md" id="coach-pending">${coachPendingHtml(coachPending.text) || '<span class="typing-dots"><i></i><i></i><i></i></span>'}</div></div>` : '';
  let home = '';
  if (!inChat) {
    const t = dayTargets(dkey()), eaten = dayTotals(dkey()).kcal, st = stepsOn(dkey());
    const dg = typeof dayGrade === 'function' ? dayGrade(dkey()) : null;
    const bits = [`<span><b class="num">${fmtKcal(eaten)}${t?.kcal ? ` / ${fmtKcal(t.kcal)}` : ''}</b> kcal</span>`,
      `<span><b class="num">${fmtKcal(st || 0)}</b> ${L2('steps', 'kroků')}</span>`,
      dg ? `<span class="gr gr-${dg.g}">${dg.g}</span>` : ''].filter(Boolean).join('<span class="ch-dot">·</span>');
    const last = (state.coachChats || [])[0];
    home = `<div class="coach-home no-tr">
      <div class="ch-hero"><div class="ch-orb">✦</div><h2>${L2('What’s on your mind?', 'S čím ti pomůžu?')}</h2><div class="ch-today">${bits}</div></div>
      <div class="ch-tiles">${COACH_TILES.map(([ic, en, cs], i) => `<button type="button" class="ch-tile" data-action="coach-tile" data-id="${i}"><span class="ct-ic" style="--c:${['#ff8a3d', '#a3ff5e', '#ffb341', '#8b87f7'][i]}">${ic}</span>${L2(en, cs)}</button>`).join('')}</div>
      ${last ? `<button type="button" class="ch-cont" data-action="coach-open" data-id="${last.id}"><span>💬</span><span class="cc-t">${L2('Continue', 'Pokračovat')}: <b>${esc(last.title || coachChatTitle(last.messages))}</b></span>${icon('right', 'chev')}</button>` : ''}
    </div>`;
  }
  return top + home + `
  <div class="chat" id="chat">${bubbles}${pending}
    ${coachError ? `<div class="msg error">⚠ ${esc(coachError)}</div>` : ''}
  </div>
  <form id="coach-form" class="chat-bar ${coachPending ? 'busy' : ''}">
    <textarea id="coach-input" rows="1" placeholder="${inChat ? 'Message your coach…' : L2('Ask anything…', 'Zeptej se na cokoli…')}" ${coachPending ? 'disabled' : ''}>${esc(coachDraft)}</textarea>
    ${coachPending ? `<button type="button" class="send-btn stop" data-action="coach-stop" aria-label="Stop"><i class="stop-sq"></i></button>`
      : `<button type="submit" class="send-btn" aria-label="Send" ${coachDraft.trim() ? '' : 'disabled'}>${icon('send')}</button>`}
  </form>
  ${coachMenu ? coachDrawer() : ''}`;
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
  'coach-settings': () => { if (coachMenu) { coachMenu = false; render(); } coachSettings(); },
  'coach-tile': d => {
    const t = COACH_TILES[+d.id];
    if (!t[3]) { actions['kcal-goal'](); return; }
    const fresh = !coachState().messages.length;
    sendToCoach(L2(t[3], t[4])); // adds your message right away, then waits for the answer
    if (fresh && state.coach.messages.length) state.coach.title = L2(t[1], t[2]);
  },
  'coach-stop': () => coachCtl?.abort(),
  'review-stop': () => reviewCtl?.abort(),
  'coach-menu': () => { coachMenu = !coachMenu; render(); },
  'coach-menu-go': () => { coachMenu = false; },
  'coach-new': () => { if (coachPending) return; coachMenu = false; coachArchive(); coachDraft = ''; render(); window.scrollTo(0, 0); },
  'coach-open': d => {
    if (coachPending) return;
    const ch = (state.coachChats || []).find(x => x.id === d.id);
    if (!ch) return;
    coachArchive();
    state.coachChats = state.coachChats.filter(x => x.id !== ch.id);
    state.coach = ch; coachMenu = false; coachError = '';
    commit(); setTimeout(scrollChat, 0);
  },
  'coach-del': d => {
    const ch = (state.coachChats || []).find(x => x.id === d.id);
    if (!ch || !confirm(L2(`Delete the chat “${ch.title}”? What the coach remembers from it stays.`, `Smazat chat „${ch.title}“? Co si z něj kouč pamatuje, zůstane.`))) return;
    state.coachChats = state.coachChats.filter(x => x.id !== d.id); commit();
  },
  'coach-act': d => {
    const m = coachState().messages[+d.m];
    if (!m || m.role !== 'assistant') return;
    const a = coachActs(textOf(m.content)).acts[+d.i];
    if (!a || m.acts?.[d.i]) return;
    if (a.k === 'log') {
      logRaw({ name: a.name, grams: a.grams || 0, kcal: a.kcal, protein: a.protein, carbs: a.carbs, fat: a.fat }, defaultMeal(), dkey());
      toast(L2(`Logged: ${a.name} · ${fmtKcal(a.kcal)} kcal`, `Zapsáno: ${a.name} · ${fmtKcal(a.kcal)} kcal`));
    } else {
      const n = nut();
      n.targets = { ...(n.targets || {}), kcal: a.kcal, ...ksMacros(a.kcal) };
      toast(L2(`Goal: ${fmtKcal(a.kcal)} kcal per day`, `Cíl: ${fmtKcal(a.kcal)} kcal denně`));
    }
    (m.acts ||= {})[d.i] = 1;
    commit();
  },
  'report-open': d => { reportMonth = d.id; location.hash = '#report'; },
  'report-gen': d => generateReport(d.id),
  'review-ai': d => { if (!reviewAiBusy) reviewFeedback(d.date); },
});

// A fresh start of the app saves the open chat to the sidebar; so does coming back after 5+ minutes away.
if (state.coach?.messages?.length) coachArchive();
(() => {
  let away = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { away = Date.now(); return; }
    if (away && Date.now() - away > 5 * 60e3 && !coachPending && coachState().messages.length) { coachArchive(); coachMenu = false; if (route() === 'coach') render(); }
    away = 0;
  });
  window.addEventListener('hashchange', () => { if (coachMenu) coachMenu = false; });
})();
