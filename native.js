'use strict';
/* Android app (native/ folder): automatic content updates with rollback, the "Update available" button,
   saving and sharing files, the back button. In a browser or the installed web page this file does nothing.
   Loaded first, so that an error in any other file means "this update is broken" and it is undone. */

const APP_BUILD = 62; // content version; native/release.py checks that it equals the number in sw.js
const PAGES_URL = 'https://reyishere.github.io/life-progress/';
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const nativeCall = (plugin, method, options = {}) => window.Capacitor.nativePromise(plugin, method, options);

let shellCode = 0;        // version of the installed Android app
let shellUpdate = null;   // { code, url } when a newer Android app exists
const GOOD_BUNDLE = 'lifeprogress.goodBundle'; // the last downloaded content that started fine

/* ---------- Content updates ---------- */
async function nativeStart() {
  const r = await nativeCall('LiveUpdate', 'ready'); // "this version started fine": stops the rollback timer
  shellCode = Number((await nativeCall('LiveUpdate', 'getVersionCode')).versionCode) || 0;
  const good = localStorage.getItem(GOOD_BUNDLE);
  if (r.currentBundleId) localStorage.setItem(GOOD_BUNDLE, r.currentBundleId);
  else if (r.rollback && Number(good) > APP_BUILD) {
    // The new content was broken and the plugin fell back to the content inside the APK:
    // go on to the previous content that worked, when it is newer than that.
    const [have, blocked] = [await nativeIds('getBundles'), await nativeIds('getBlockedBundles')];
    if (have.includes(good) && !blocked.includes(good)) {
      await nativeCall('LiveUpdate', 'setNextBundle', { bundleId: good });
      await nativeCall('LiveUpdate', 'reload');
      return;
    }
  }
  nativeCheck();
}
const nativeIds = async method => (await nativeCall('LiveUpdate', method)).bundleIds || [];

let nativeChecked = 0, nativeChecking = false;
async function nativeCheck() {
  if (nativeChecking) return;
  nativeChecking = true;
  try {
    const res = await fetch(PAGES_URL + 'updates/app.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const info = await res.json();
    nativeChecked = Date.now();

    // A newer Android app: show the button.
    const s = info.shell;
    const before = shellUpdate;
    shellUpdate = s && Number(s.code) > shellCode && String(s.url).startsWith('https://github.com/Reyishere/life-progress/') ? s : null;
    if (!!before !== !!shellUpdate && !$('#modal').open && ['today', 'settings'].includes(route())) render();

    // Newer content: download it now, use it the next time the app is opened.
    const build = Number(info.build), id = String(build);
    if (!(build > APP_BUILD) || !(shellCode >= Number(info.minShell || 1))) return;
    if (!/^updates\/[\w.-]+\.zip$/.test(info.file) || !/^[0-9a-f]{64}$/.test(info.sha256)) return;
    if ((await nativeIds('getBlockedBundles')).includes(id)) return; // already tried, it did not start
    const have = await nativeIds('getBundles');
    if (!have.includes(id)) {
      await nativeCall('LiveUpdate', 'downloadBundle', { bundleId: id, url: PAGES_URL + info.file, checksum: info.sha256, artifactType: 'zip' });
    }
    await nativeCall('LiveUpdate', 'setNextBundle', { bundleId: id });
    const keep = [id, localStorage.getItem(GOOD_BUNDLE)];
    for (const old of have) if (!keep.includes(old)) await nativeCall('LiveUpdate', 'deleteBundle', { bundleId: old }).catch(() => {});
  } catch (e) {
    console.warn('Update check failed: ' + e.message); // offline or server trouble: tried again next time
  } finally { nativeChecking = false; }
}

/* ---------- "Update available" (a new version of the Android app itself) ---------- */
const updateButton = () => `<button type="button" class="btn primary no-tr app-update" data-action="app-update">⬇ ${L2('Update available', 'Dostupná aktualizace')}</button>`;
function nativeDecorate(r, main) { // called after a page is drawn
  if (!NATIVE) return;
  if (r === 'today' && shellUpdate) main.insertAdjacentHTML('afterbegin', updateButton());
  if (r === 'settings') main.insertAdjacentHTML('beforeend', `<div class="app-ver no-tr">${shellUpdate ? updateButton() : ''}<p class="small muted">${L2('App', 'Aplikace')} ${shellCode || '?'} · ${L2('content', 'obsah')} ${APP_BUILD}</p></div>`);
}

/* ---------- Files ---------- */
// Files cross to Android as base64 text, in pieces, so a big photo backup does not need all the memory at once.
async function nativeWrite(blob, path, directory) {
  const STEP = 3 * 256 * 1024; // a multiple of 3, so the base64 pieces join without padding
  let uri = '';
  for (let at = 0; at === 0 || at < blob.size; at += STEP) {
    const data = await blobToB64(blob.slice(at, at + STEP)) || '';
    const r = await nativeCall('Filesystem', at ? 'appendFile' : 'writeFile', { path, data, directory, ...(at ? {} : { recursive: true }) });
    if (!at) uri = r.uri;
  }
  return uri;
}
async function nativeShare(blob, name) {
  const uri = await nativeWrite(blob, name, 'CACHE');
  await nativeCall('Share', 'share', { title: name, files: [uri] });
}
// Saves into the phone's Documents folder; if that is not allowed, offers the share menu instead.
async function nativeSave(blob, name) {
  const path = 'Life Progress/' + name;
  try {
    await nativeWrite(blob, path, 'DOCUMENTS');
    toast(L2(`Saved to Documents/${path}`, `Uloženo do Documents/${path}`));
    return true;
  } catch (e) { console.warn('Save failed, sharing instead: ' + e.message); }
  try { await nativeShare(blob, name); return true; } catch (e) {
    if (!/cancel/i.test(e.message)) toast(L2('Could not save the file: ', 'Soubor se nepodařilo uložit: ') + e.message);
    return false;
  }
}

if (NATIVE) {
  let broken = null, started = false;
  window.addEventListener('error', e => { if (!started) broken ||= e.message; });
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    started = true;
    const ok = !broken && typeof estimateMicros === 'function' && $('#main').children.length;
    if (!ok) { console.error('This content did not start: ' + broken); return; } // not "ready": it gets undone
    nativeStart().catch(e => console.warn('Update setup failed: ' + e.message));
    actions['app-update'] = () => { if (shellUpdate) window.open(shellUpdate.url, '_blank'); };
    const App = window.Capacitor.Plugins.App;
    // Pages you visited in the app, so Back returns to the one you came from (not always to Today).
    const navStack = [route()]; let goingBack = false;
    window.addEventListener('hashchange', () => {
      if (goingBack) { goingBack = false; navStack.pop(); if (navStack.at(-1) !== route()) navStack.push(route()); }
      else if (navStack.at(-1) !== route()) { navStack.push(route()); if (navStack.length > 60) navStack.shift(); }
    });
    App.addListener('backButton', () => {
      if (typeof mlkCancel === 'function' && mlkCancel) { mlkCancel(); return; } // the barcode scanner screen
      const d = $('#modal');
      if (d.open) { if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close(); }
      else if (typeof coachMenu !== 'undefined' && coachMenu) { coachMenu = false; render(); } // the coach's chat list
      else if (navStack.length > 1 && history.length > 1) { goingBack = true; history.back(); }
      else if ($(`#nav-more [data-route="${route()}"]`)) location.hash = '#you';
      else if (route() !== 'today') location.hash = '#today';
      else App.minimizeApp();
    });
  }, 300));
  // Coming back to the app after a while: look for updates again.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && nativeChecked && Date.now() - nativeChecked > 3600e3) nativeCheck(); });
  // "Save to device" links: Android's WebView cannot download blob links itself.
  document.addEventListener('click', async e => {
    const a = e.target.closest?.('a[download][href^="blob:"]');
    if (!a) return;
    e.preventDefault();
    const name = a.download;
    nativeSave(await (await fetch(a.href)).blob(), name);
  }, true);
}
