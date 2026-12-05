'use strict';
/* Samsung Health, Google Fit, watches… through Android's Health Connect (Android app only).
   Reads steps, sleep, workouts and weight of the last 14 days and fills them in here. Read only:
   nothing is written back and nothing leaves the phone. Texts in both languages (L2). */

const HC_KEY = 'lifeprogress.health'; // { on, last, counts } — this phone only, not part of backups
const HC_READ = ['steps', 'sleep', 'workouts', 'weight', 'distance', 'calories'];
const HC_STORE = 'market://details?id=com.google.android.apps.healthdata';
// Older installs of the Android app don't have the Health Connect part yet: they need the new APK.
const hcPlugin = () => NATIVE && !!window.Capacitor?.isPluginAvailable?.('Health');
const hcState = () => { try { return JSON.parse(localStorage.getItem(HC_KEY)) || {}; } catch { return {}; } };
const hcSave = s => localStorage.setItem(HC_KEY, JSON.stringify(s));
let hcBusy = false;

// Health Connect workout types → the cardio types of this app
const HC_CARDIO = {
  run: ['running', 'runningTreadmill', 'trackAndField', 'wheelchairRunPace'],
  walk: ['walking', 'wheelchairWalkPace', 'wheelchair'],
  bike: ['cycling', 'bikingStationary', 'handCycling'],
  swim: ['swimming', 'swimmingPool', 'swimmingOpenWater', 'waterFitness'],
  hike: ['hiking', 'snowshoeing'],
  gym: ['elliptical', 'rowing', 'rowingMachine', 'stairClimbing', 'stairClimbingMachine', 'stairs', 'stepTraining', 'mixedCardio', 'highIntensityIntervalTraining', 'jumpRope', 'crossTraining', 'bootCamp'],
  sport: ['soccer', 'basketball', 'tennis', 'badminton', 'volleyball', 'handball', 'hockey', 'iceHockey', 'squash', 'tableTennis', 'baseball', 'softball', 'rugby', 'americanFootball', 'australianFootball', 'cricket', 'golf', 'pickleball', 'racquetball', 'lacrosse', 'waterPolo', 'boxing', 'kickboxing', 'martialArts', 'skiing', 'downhillSkiing', 'crossCountrySkiing', 'snowboarding', 'skating', 'iceSkating', 'dance', 'dancing', 'cardioDance', 'socialDance', 'climbing', 'rockClimbing'],
};
const hcCardioType = w => Object.keys(HC_CARDIO).find(k => HC_CARDIO[k].includes(w)) || 'other';
const hcTime = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

async function hcAvailable() {
  try { return await nativeCall('Health', 'isAvailable'); } catch (e) { return { available: false, reason: e.message }; }
}
async function hcConnect() {
  if (hcBusy) return;
  const av = await hcAvailable();
  if (!av.available) { hcOpen(L2('Health Connect is not installed on this phone.', 'Health Connect v tomto telefonu není nainstalované.'), true); return; }
  try {
    const r = await nativeCall('Health', 'requestAuthorization', { read: HC_READ });
    if (!r.readAuthorized?.length) { hcOpen(L2('No access was allowed. Tap Connect and allow at least steps.', 'Nepovolil jsi žádný přístup. Klepni na Připojit a povol aspoň kroky.')); return; }
    hcSave({ ...hcState(), on: true, lost: false });
    await hcSync(true);
  } catch (e) { hcOpen(L2('Could not connect: ', 'Nepodařilo se připojit: ') + e.message); }
}

// Reads the last 14 days (a quick sync: today and yesterday). Manual entries stay, except steps.
async function hcSync(loud = false, quick = false) {
  const st = hcState();
  if (!hcPlugin() || !st.on || hcBusy) return;
  // Access removed in Health Connect: say so instead of syncing nothing.
  const au = await nativeCall('Health', 'checkAuthorization', { read: HC_READ }).catch(() => null);
  if (au && !au.readAuthorized?.length) {
    hcSave({ ...st, on: false, lost: true });
    if (loud || ($('#modal').open && $('#modal').dataset.hc)) hcOpen(L2('Access to Health Connect was removed. Tap Connect to allow it again.', 'Přístup k Health Connect byl odebrán. Klepni na Připojit a povol ho znovu.'));
    if (route() === 'settings' && !$('#modal').open) render();
    return;
  }
  hcBusy = true;
  if (loud &&$('#modal').open && $('#modal').dataset.hc) hcOpen(L2('Syncing…', 'Synchronizuji…'));
  const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - (quick ? 1 : 13));
  const range = { startDate: from.toISOString(), endDate: new Date().toISOString() };
  const got = { steps: 0, sleep: 0, workouts: 0, weight: 0 }, a = act(), n = nut();
  const read = async (name, fn) => { try { await fn(); } catch (e) { console.warn(`Health Connect ${name}: ${e.message}`); } };

  await read('steps', async () => {
    // Daily totals from Health Connect (it merges phone and watch without counting twice).
    const r = await nativeCall('Health', 'queryAggregated', { dataType: 'steps', ...range, bucket: 'day', aggregation: 'sum' });
    const day = {};
    for (const s of r.samples || []) day[dkey(new Date(s.startDate))] = s.value;
    // Days without a total (the app isn't in Health Connect's source list): add up the records,
    // taking only the source with the most steps that day, so two sources are not added together.
    const raw = await nativeCall('Health', 'readSamples', { dataType: 'steps', ...range, limit: 10000 }).catch(() => ({ samples: [] }));
    const bySrc = {};
    for (const s of raw.samples || []) {
      const k = dkey(new Date(s.startDate)), src = s.sourceId || '?';
      ((bySrc[k] ||= {})[src] = (bySrc[k][src] || 0) + s.value);
    }
    // Health Connect's total can miss steps when another app is first in its source list, so a day
    // gets whichever is higher: the total, or the one source with the most steps (never two added up).
    for (const [k, m] of Object.entries(bySrc)) day[k] = Math.max(day[k] || 0, ...Object.values(m));
    const t = dkey();
    hcSave({ ...hcState(), today: { date: t, total: Math.round(r.samples?.find(x => dkey(new Date(x.startDate)) === t)?.value || 0), src: bySrc[t] || {} } });
    for (const [k, val] of Object.entries(day)) {
      const v = Math.round(val);
      if (v > 0 && a.steps[k] !== v) { a.steps[k] = v; got.steps++; }
    }
  });
  await read('sleep', async () => {
    const r = await nativeCall('Health', 'readSamples', { dataType: 'sleep', startDate: new Date(from - 864e5).toISOString(), endDate: range.endDate, limit: 200 });
    const best = {}; // the longest sleep that ended on each morning (naps don't replace the night)
    for (const s of r.samples || []) {
      const end = new Date(s.endDate), k = dkey(end);
      if (k < dkey(from) || s.value < 60) continue;
      if (!best[k] || s.value > best[k].value) best[k] = s;
    }
    for (const [k, s] of Object.entries(best)) {
      const old = a.sleep[k];
      if (old && !old.hc) continue; // logged by hand: keep it
      const e = { bed: hcTime(new Date(s.startDate)), wake: hcTime(new Date(s.endDate)), q: old?.q || 3, hc: true };
      if (old?.bed !== e.bed || old?.wake !== e.wake) { a.sleep[k] = e; got.sleep++; }
    }
  });
  await read('workouts', async () => {
    const r = await nativeCall('Health', 'queryWorkouts', { ...range, limit: 200 });
    // Each workout is taken once: one you deleted here does not come back.
    const seen = new Set(hcState().seen || []), have = new Set(Object.values(a.cardio).flat().map(c => c.id));
    for (const w of r.workouts || []) {
      const id = 'hc-' + (w.platformId || w.startDate), min = Math.round(w.duration / 60);
      if (have.has(id) || seen.has(id) || min < 3) continue;
      seen.add(id);
      const type = hcCardioType(w.workoutType), t = CARDIO.find(c => c.id === type);
      const km = w.totalDistance > 50 ? r1(w.totalDistance / 1000) : null;
      const kcal = w.totalEnergyBurned > 0 ? Math.round(w.totalEnergyBurned) : Math.round(t.met * (latestWeight() || 75) * min / 60);
      (a.cardio[dkey(new Date(w.startDate))] ||= []).push({ id, type, min, km, kcal, hc: true });
      got.workouts++;
    }
    hcSave({ ...hcState(), seen: [...seen].slice(-500) });
  });
  await read('weight', async () => {
    const r = await nativeCall('Health', 'readSamples', { dataType: 'weight', ...range, limit: 200 });
    const day = {};
    for (const s of r.samples || []) day[dkey(new Date(s.startDate))] = s; // the last weigh-in of each day
    for (const [k, s] of Object.entries(day)) if (n.weight[k] == null && s.value > 20) { n.weight[k] = r1(s.value); got.weight++; }
  });

  hcBusy = false;
  hcSave({ ...hcState(), last: Date.now(), ...(quick ? {} : { full: Date.now() }), counts: got });
  if (got.steps + got.sleep + got.workouts + got.weight) commit();
  else if (route() === 'activity' && !$('#modal').open) render(); // the new "synced" time
  if (loud) {
    const parts = [got.steps && L2(`${got.steps} days of steps`, `kroky za ${got.steps} dní`), got.sleep && L2(`${got.sleep} nights`, `${got.sleep} nocí`),
      got.workouts && L2(`${got.workouts} workouts`, `${got.workouts} tréninků`), got.weight && L2(`${got.weight} weigh-ins`, `${got.weight} vážení`)].filter(Boolean);
    toast(parts.length ? L2('Synced: ', 'Načteno: ') + parts.join(', ') : L2('Synced, nothing new', 'Synchronizováno, nic nového'), 4000);
    if ($('#modal').open && $('#modal').dataset.hc) hcOpen();
  }
}

/* ---------- The Health Connect pop-up (Settings → Samsung Health) ---------- */
function hcOpen(msg = '', install = false) {
  const st = hcState(), d = $('#modal');
  const last = st.last ? new Date(st.last).toLocaleString(LANG === 'cs' ? 'cs-CZ' : undefined, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  d.dataset.hc = '1';
  d.innerHTML = `<div class="form no-tr hc-sheet">
    <h2>❤ Samsung Health</h2>
    <p class="small muted" style="margin:0">${L2('Fills in your steps, sleep, workouts and weight from Samsung Health (or Google Fit, a watch, a smart scale) through Android’s Health Connect. Only reads, nothing leaves your phone.', 'Doplní kroky, spánek, tréninky a váhu ze Samsung Health (nebo Google Fit, hodinek, chytré váhy) přes Health Connect v Androidu. Jen čte, nic neopouští tvůj telefon.')}</p>
    ${msg ? `<p class="small hc-msg">${esc(msg)}</p>` : ''}
    ${st.on ? `<p class="small" style="margin:0">✓ ${L2('Connected', 'Připojeno')}${last ? ` · ${L2('last sync', 'naposledy')} ${last}` : ''}</p>` : ''}
    ${st.on && st.today?.date === dkey() ? hcTodayHtml(st.today) : ''}
    <div class="hc-steps small muted"><b>${L2('In Samsung Health, once:', 'Jednou v Samsung Health:')}</b>
      <span>${L2('Settings → Health Connect → allow Samsung Health to share steps, sleep, exercise and weight.', 'Nastavení → Health Connect → povol Samsung Health sdílet kroky, spánek, cvičení a váhu.')}</span></div>
    <div class="form-actions hc-actions">
      ${install ? `<button type="button" class="btn primary" data-hc="install">${L2('Install Health Connect', 'Nainstalovat Health Connect')}</button>` : ''}
      ${st.on ? `<button type="button" class="btn primary" data-hc="sync" ${hcBusy ? 'disabled' : ''}>↻ ${L2('Sync now', 'Synchronizovat')}</button>
        <button type="button" class="btn" data-hc="manage">${L2('Permissions', 'Oprávnění')}</button>
        <button type="button" class="btn ghost danger" data-hc="off">${L2('Disconnect', 'Odpojit')}</button>`
      : `<button type="button" class="btn primary" data-hc="connect">${L2('Connect', 'Připojit')}</button>`}
      <button type="button" class="btn ghost" data-hc="close">${L2('Close', 'Zavřít')}</button>
    </div></div>`;
  if (!d.open) d.showModal();
}
$('#modal').addEventListener('click', e => {
  const el = e.target.closest('[data-hc]'), d = $('#modal');
  if (!el || !d.dataset.hc) return;
  const a = el.dataset.hc;
  if (a === 'close') d.close();
  else if (a === 'connect') hcConnect();
  else if (a === 'sync') hcSync(true);
  else if (a === 'manage') nativeCall('Health', 'openHealthConnectSettings').catch(err => toast(err.message));
  else if (a === 'install') window.open(HC_STORE, '_system');
  else if (a === 'off') { hcSave({ seen: hcState().seen }); hcOpen(L2('Disconnected. What was already filled in stays. To remove the access completely, use Permissions in Health Connect.', 'Odpojeno. Co už bylo doplněno, zůstává. Přístup úplně odebereš v oprávněních Health Connect.')); render(); }
});
$('#modal').addEventListener('close', () => {
  if (!$('#modal').dataset.hc) return;
  delete $('#modal').dataset.hc;
  if (['settings', 'activity'].includes(route())) render(); // show the new status
});
actions['health-sync'] = () => hcSync(true, true);
actions['health-open'] = () => {
  if (!NATIVE) toast(L2('Samsung Health works only in the Android app.', 'Samsung Health funguje jen v aplikaci pro Android.'));
  else if (!hcPlugin()) toast(L2('Install the new app version first: Update available on the Today page.', 'Nejdřív si nainstaluj novou verzi aplikace: Dostupná aktualizace na stránce Dnes.'), 5000);
  else hcOpen();
};

// Today's steps as each app gave them to Health Connect, so a difference can be explained.
const HC_APPS = { 'com.sec.android.app.shealth': 'Samsung Health', 'com.google.android.apps.fitness': 'Google Fit', 'com.google.android.apps.healthdata': 'Health Connect', 'android': L2('Phone', 'Telefon'), 'com.fitbit.FitbitMobile': 'Fitbit', 'com.garmin.android.apps.connectmobile': 'Garmin', 'com.xiaomi.wearable': 'Mi Fitness', 'com.huawei.health': 'Huawei Health' };
const hcAppName = id => HC_APPS[id] || id.split('.').slice(-2).join('.');
function hcTodayHtml(t) {
  const src = Object.entries(t.src || {}).sort((a, b) => b[1] - a[1]);
  const used = Math.max(t.total || 0, ...src.map(x => x[1]), 0);
  return `<div class="hc-steps small"><b>${L2('Steps today, as Health Connect has them', 'Kroky dnes, jak je má Health Connect')}</b>
    ${src.map(([id, v]) => `<span class="row" style="gap:8px"><span>${esc(hcAppName(id))}</span><span class="spacer"></span><b class="num">${Math.round(v).toLocaleString()}</b></span>`).join('') || `<span class="muted">${L2('No step records yet today.', 'Dnes zatím žádné záznamy kroků.')}</span>`}
    ${t.total ? `<span class="row muted" style="gap:8px"><span>${L2('Health Connect total', 'Součet Health Connect')}</span><span class="spacer"></span><span class="num">${t.total.toLocaleString()}</span></span>` : ''}
    <span class="muted">${L2(`Used here: ${used.toLocaleString()}. Samsung Health passes new steps on every so often, so open Samsung Health, then Sync now, to get the latest.`, `Použito tady: ${used.toLocaleString()}. Samsung Health předává nové kroky jen občas: otevři Samsung Health a pak dej Synchronizovat.`)}</span></div>`;
}
const hcSub = () => {
  if (!NATIVE) return L2('Only in the Android app', 'Jen v aplikaci pro Android');
  if (!hcPlugin()) return L2('Needs the new app version: tap Update available', 'Potřebuje novou verzi aplikace: klepni na Dostupná aktualizace');
  const st = hcState();
  if (st.lost) return L2('Access removed: tap to connect again', 'Přístup odebrán: klepni a připoj znovu');
  return st.on ? L2('Connected ✓ · steps, sleep, workouts, weight', 'Připojeno ✓ · kroky, spánek, tréninky, váha') : L2('Fill in steps, sleep and workouts automatically', 'Doplňuj kroky, spánek a tréninky automaticky');
};

// Sync when the app starts and when you come back to it (at most every 15 minutes).
if (NATIVE) {
  const auto = () => { const st = hcState(); if (st.on && Date.now() - (st.last || 0) > 60e3) hcSync(false, Date.now() - (st.full || 0) < 6 * 3600e3); };
  document.addEventListener('DOMContentLoaded', () => setTimeout(auto, 1500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) auto(); });
  window.addEventListener('hashchange', () => { if (['today', 'activity'].includes(route())) auto(); });
}
