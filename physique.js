'use strict';
/* Physique: progress photos stored on this device only (IndexedDB), with before/after comparison.
   Photo metadata lives in state.photos; the image data lives in IndexedDB (too big for normal storage). */

const POSES = [['front', 'Front', '🧍'], ['side', 'Side', '↔'], ['back', 'Back', '🔙']];
const poseName = id => POSES.find(p => p[0] === id)?.[1] || id;

/* ---------- IndexedDB ---------- */
const PH_DB = 'lifeprogress-photos', PH_STORE = 'photos';
let phDbP = null;
function phDb() {
  if (!phDbP) phDbP = new Promise((res, rej) => {
    const r = indexedDB.open(PH_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(PH_STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => { phDbP = null; rej(r.error); };
  });
  return phDbP;
}
async function phTx(mode, fn) {
  const db = await phDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(PH_STORE, mode);
    const out = fn(tx.objectStore(PH_STORE));
    tx.oncomplete = () => res(out?.result);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('Storage aborted (is the device full?)'));
  });
}
const phPut = (id, rec) => phTx('readwrite', s => s.put(rec, id));
const phGet = id => phTx('readonly', s => s.get(id));
const phDel = id => phTx('readwrite', s => s.delete(id));
const clearAllPhotos = () => phTx('readwrite', s => s.clear()).then(() => { phUrls.forEach(p => p.then(u => u && URL.revokeObjectURL(u))); phUrls.clear(); });

const phUrls = new Map(); // `${id}:${size}` → Promise<object URL> (a promise, so parallel loads share one URL)
function photoUrl(id, size) {
  const key = `${id}:${size}`;
  if (!phUrls.has(key)) {
    phUrls.set(key, phGet(id).then(rec => rec ? URL.createObjectURL(rec[size] || rec.full) : null)
      .catch(() => { phUrls.delete(key); return null; }));
  }
  return phUrls.get(key);
}
function forgetUrls(id) {
  for (const size of ['thumb', 'full']) {
    const key = `${id}:${size}`;
    if (phUrls.has(key)) { phUrls.get(key).then(u => u && URL.revokeObjectURL(u)); phUrls.delete(key); }
  }
}
async function loadPhotoImgs(root = document) {
  for (const img of root.querySelectorAll('img[data-ph]')) {
    if (img.src) continue;
    try {
      const url = await photoUrl(img.dataset.ph, img.dataset.size || 'thumb');
      if (url) img.src = url; else img.alt = 'missing';
    } catch { img.alt = 'error'; }
  }
}

/* ---------- Image processing ---------- */
async function resizeImage(file, maxSide, quality) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not process the image');
  return { blob, w, h };
}

/* ---------- Data helpers ---------- */
function photos() { if (!Array.isArray(state.photos)) state.photos = []; return state.photos; }
const photoDates = () => [...new Set(photos().map(p => p.date))].sort();
const photoAt = (date, pose) => photos().find(p => p.date === date && p.pose === pose);
function weightNear(date) {
  const w = nut().weight;
  const ks = Object.keys(w).filter(k => k <= date).sort();
  return ks.length ? w[ks.at(-1)] : null;
}
function sessionWeight(date) { return photos().find(p => p.date === date && p.weight != null)?.weight ?? weightNear(date); }
async function deletePhoto(p) {
  await phDel(p.id).catch(() => {});
  forgetUrls(p.id);
  state.photos = photos().filter(x => x.id !== p.id);
}

/* ---------- Add photos ---------- */
function openAddPhotos(date = dkey()) {
  const d = $('#modal');
  const files = {}, previews = {};
  d.innerHTML = `<form class="form" id="ph-form" novalidate>
    <h2>Add progress photos</h2>
    <div class="field-row">
      <label class="field"><span>Date</span>${dateInputHtml({ id: 'ph-date', name: 'date', value: date, max: dkey() })}</label>
      <label class="field"><span>Weight (kg, optional)</span><input type="text" inputmode="decimal" autocomplete="off" step="0.1" name="weight" value="${weightNear(date) ?? ''}"></label>
    </div>
    <div class="ph-slots">${POSES.map(([id, name, icon]) => `<label class="ph-slot">
        <input type="file" accept="image/*" data-pose="${id}" hidden>
        <div class="ph-prev" id="ph-prev-${id}"><span>${icon}<br>${name}</span></div>
        <span class="small muted" id="ph-lbl-${id}">Tap to add</span></label>`).join('')}</div>
    <label class="field"><span>Note (optional)</span><input name="note" placeholder="e.g. week 4 of the cut, morning, fasted"></label>
    <p class="small muted" style="margin:0">Add one, two or all three poses. Photos are stored <b>only on this device</b>: they’re not uploaded, not in normal backups and never sent to the AI.</p>
    <div class="form-actions"><button type="button" class="btn ghost" data-close>Cancel</button><button type="submit" class="btn primary" id="ph-save">Save photos</button></div>
  </form>`;
  const form = $('#ph-form', d);
  form.addEventListener('change', e => {
    const inp = e.target;
    if (inp.type === 'file') {
      const f = inp.files[0];
      if (!f) return;
      files[inp.dataset.pose] = f;
      const prev = $(`#ph-prev-${inp.dataset.pose}`, d);
      if (previews[inp.dataset.pose]) URL.revokeObjectURL(previews[inp.dataset.pose]); // free the old preview
      previews[inp.dataset.pose] = URL.createObjectURL(f);
      prev.innerHTML = `<img alt="">`;
      prev.firstChild.src = previews[inp.dataset.pose];
      $(`#ph-lbl-${inp.dataset.pose}`, d).textContent = 'Tap to change';
    } else if (inp.name === 'date' && inp.value) {
      const w = form.querySelector('[name=weight]');
      if (!w.dataset.touched) w.value = weightNear(inp.value) ?? '';
    } else if (inp.name === 'weight') inp.dataset.touched = '1';
  });
  $('[data-close]', d).addEventListener('click', () => d.close());
  d.addEventListener('close', () => Object.values(previews).forEach(u => URL.revokeObjectURL(u)), { once: true });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const poses = Object.keys(files);
    if (!poses.length) { toast('Add at least one photo'); return; }
    const fd = new FormData(form);
    const pdate = String(fd.get('date') || dkey());
    const weight = num(fd.get('weight'));
    const note = String(fd.get('note') || '').trim();
    const btn = $('#ph-save', d);
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      navigator.storage?.persist?.().catch(() => {}); // ask the browser not to auto-delete photos
      for (const pose of poses) {
        const full = await resizeImage(files[pose], 1440, 0.82);
        const thumb = await resizeImage(files[pose], 360, 0.75);
        const old = photoAt(pdate, pose);
        const id = uid();
        await phPut(id, { full: full.blob, thumb: thumb.blob }); // store the new one first…
        photos().push({ id, date: pdate, pose, weight, note, w: full.w, h: full.h, size: full.blob.size + thumb.blob.size });
        if (old) await deletePhoto(old);                         // …then remove the old one
        save();
      }
      if (weight && nut().weight[pdate] == null) nut().weight[pdate] = r1(weight);
      cmp.after = pdate;
      d.close(); commit();
      toast(`Saved ${poses.length} photo${poses.length > 1 ? 's' : ''} 📸`);
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Save photos';
      toast('Could not save: ' + (err.message || err));
    }
  });
  d.showModal();
}

/* ---------- Viewer ---------- */
async function openPhotoViewer(id) {
  const p = photos().find(x => x.id === id);
  if (!p) return;
  const d = $('#modal');
  const w = p.weight ?? weightNear(p.date);
  d.innerHTML = `<div class="form ph-viewer" data-viewing="${esc(p.id)}">
    <div class="row" style="flex-wrap:nowrap"><h2>${esc(poseName(p.pose))} · ${fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}</h2><span class="spacer"></span>
      <button type="button" class="icon-btn" data-ph-act="close" aria-label="Close">✕</button></div>
    <div class="ph-full"><img data-ph="${esc(p.id)}" data-size="full" alt="Progress photo"></div>
    <div class="small muted">${w != null ? `${esc(w)} kg` : ''}${p.note ? ` · ${esc(p.note)}` : ''}</div>
    <div class="row"><a class="btn sm" id="ph-dl" download="progress-${esc(p.date)}-${esc(p.pose)}.jpg">⬇ Save to device</a><span class="spacer"></span>
      <button type="button" class="btn sm danger" data-ph-act="delete">Delete photo</button></div>
  </div>`;
  d.onclick = async e => {
    const a = e.target.closest('[data-ph-act]')?.dataset.phAct;
    if (a === 'close') d.close();
    if (a === 'delete' && confirm('Delete this photo permanently? It can’t be recovered unless you exported it.')) {
      await deletePhoto(p); d.close(); commit(); toast('Photo deleted');
    }
  };
  d.addEventListener('close', () => { d.onclick = null; }, { once: true });
  d.showModal();
  await loadPhotoImgs(d);
  const url = await photoUrl(p.id, 'full');
  // The viewer may have been closed or replaced by another dialog meanwhile.
  const dl = $(`.ph-viewer[data-viewing="${CSS.escape(p.id)}"] #ph-dl`, d);
  if (dl && d.open && url) dl.href = url;
}

/* ---------- Backup (photos only) ---------- */
const blobToB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
const b64ToBlob = (b64, type = 'image/jpeg') => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); };
async function exportPhotos() {
  if (!photos().length) { toast('No photos to export'); return; }
  toast('Preparing photo backup…');
  const out = [];
  for (const p of photos()) {
    const rec = await phGet(p.id);
    if (rec) out.push({ ...p, full: await blobToB64(rec.full), thumb: await blobToB64(rec.thumb) });
  }
  const blob = new Blob([JSON.stringify({ app: 'life-progress-photos', exported: new Date().toISOString(), photos: out })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `life-progress-photos-${dkey()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  state.meta.lastPhotoBackup = dkey(); save();
}
async function importPhotos(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data?.app !== 'life-progress-photos' || !Array.isArray(data.photos)) throw new Error('Not a Life Progress photo backup');
    let added = 0;
    try {
      for (const p of data.photos) {
        // Only accept well-formed entries (a crafted file can't inject anything).
        const ok = p && typeof p.id === 'string' && /^[\w-]{1,40}$/.test(p.id) && /^\d{4}-\d{2}-\d{2}$/.test(p.date)
          && POSES.some(x => x[0] === p.pose) && typeof p.full === 'string' && typeof p.thumb === 'string';
        if (!ok || photos().some(x => x.id === p.id)) continue;
        let full, thumb;
        try { full = b64ToBlob(p.full); thumb = b64ToBlob(p.thumb); } catch { continue; }
        const old = photoAt(p.date, p.pose);
        await phPut(p.id, { full, thumb }); // store first, then replace
        photos().push({ id: p.id, date: p.date, pose: p.pose, weight: num(p.weight), note: String(p.note || '').slice(0, 300),
          w: num(p.w), h: num(p.h), size: num(p.size) || full.size + thumb.size });
        if (old) await deletePhoto(old);
        added++;
      }
    } finally { commit(); } // keep whatever was imported even if a later photo fails
    toast(`Imported ${added} photo${added === 1 ? '' : 's'} ✓`);
  } catch (e) { toast('Import failed: ' + e.message); }
}

/* ---------- Page ---------- */
const cmp = { pose: 'front', before: null, after: null, mode: 'side' };
function poseDates(pose) { return photoDates().filter(d => photoAt(d, pose)); }

views.photos = () => {
  const ps = photos();
  const head = `<div class="page-head">
    <div><h1>Physique</h1><p>Progress photos show changes the scale can’t. They stay on this device only.</p></div>
    <button class="btn primary" data-action="ph-add">📸 Add photos</button>
  </div>`;
  const tips = `<div class="card"><div class="card-head"><h2>Tips for comparable photos</h2></div>
    <ul class="tips small">
      <li><b>Same conditions:</b> same place, same light, same time of day (best: morning, before eating).</li>
      <li><b>Same setup:</b> phone at chest height, same distance (2–3 m), or use a timer or tripod.</li>
      <li><b>Same pose:</b> relaxed, arms slightly away from your body; then the same with flexed muscles if you like.</li>
      <li><b>Every 2–4 weeks</b> is enough: changes are hard to see day to day.</li>
    </ul></div>`;
  if (!ps.length) return head + `<div class="card" style="margin-bottom:16px">${emptyState({ emoji: '📸', title: 'No photos yet', text: 'No photos yet. Take your first front, side and back photos today. In a few weeks you’ll be glad you did.', action: 'ph-add', label: 'Take photos' })}</div>` + tips;

  // comparison defaults
  const posesWith = POSES.filter(([id]) => poseDates(id).length);
  if (!poseDates(cmp.pose).length) cmp.pose = posesWith[0][0];
  const ds = poseDates(cmp.pose);
  if (!ds.includes(cmp.before)) cmp.before = ds[0];
  if (!ds.includes(cmp.after)) cmp.after = ds.at(-1);
  const pb = photoAt(cmp.before, cmp.pose), pa = photoAt(cmp.after, cmp.pose);
  const wb = sessionWeight(cmp.before), wa = sessionWeight(cmp.after);
  const days = daysBetween(cmp.before, cmp.after);
  const dateOpts = sel => ds.map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' })}</option>`).join('');
  const label = (txt, d) => `<span class="ph-tag">${txt} · ${fmtDate(d)}</span>`;

  const compare = ds.length < 2
    ? `<p class="muted small" style="margin:0">Add photos on another day to compare. Your first ${poseName(cmp.pose).toLowerCase()} photo is from ${fmtDate(ds[0])}.</p>
       <div class="ph-pair" style="grid-template-columns:minmax(0,320px)"><div class="ph-frame" data-action="ph-view" data-id="${pb.id}"><img data-ph="${pb.id}" data-size="full" alt="">${label('First', cmp.before)}</div></div>`
    : `<div class="row">
        <label class="field" style="flex:1;min-width:130px"><span>Before</span><select id="ph-before">${dateOpts(cmp.before)}</select></label>
        <label class="field" style="flex:1;min-width:130px"><span>After</span><select id="ph-after">${dateOpts(cmp.after)}</select></label>
      </div>
      ${cmp.mode === 'side'
        ? `<div class="ph-pair">
            <div class="ph-frame" data-action="ph-view" data-id="${pb.id}"><img data-ph="${pb.id}" data-size="full" alt="Before">${label('Before', cmp.before)}</div>
            <div class="ph-frame" data-action="ph-view" data-id="${pa.id}"><img data-ph="${pa.id}" data-size="full" alt="After">${label('After', cmp.after)}</div>
          </div>`
        : `<div class="ph-slider" id="ph-slider" style="--pos:50%">
            <img data-ph="${pa.id}" data-size="full" alt="After">
            <img class="ph-top" data-ph="${pb.id}" data-size="full" alt="Before">
            <div class="ph-divider"></div>
            ${label('Before', cmp.before).replace('ph-tag', 'ph-tag left')}${label('After', cmp.after).replace('ph-tag', 'ph-tag right')}
            <input type="range" min="0" max="100" value="50" id="ph-range" aria-label="Drag to compare">
          </div>`}
      <div class="ph-stats">
        <span><b>${days}</b> days apart</span>
        ${wb != null && wa != null ? `<span><b>${wb} → ${wa} kg</b> <span class="${wa - wb <= 0 ? 'up' : 'muted'}">(${wa - wb > 0 ? '+' : ''}${r1(wa - wb)} kg)</span></span>` : ''}
      </div>`;

  const sessions = photoDates().reverse();
  return head + `
  <div class="card stack" style="margin-bottom:16px">
    <div class="card-head" style="margin:0"><h2>Compare</h2>
      ${ds.length >= 2 ? `<div class="tabs" style="margin:0"><button class="tab ${cmp.mode === 'side' ? 'active' : ''}" data-action="ph-mode" data-id="side">Side by side</button><button class="tab ${cmp.mode === 'slider' ? 'active' : ''}" data-action="ph-mode" data-id="slider">Slider</button></div>` : ''}</div>
    <div class="tabs" style="margin:0">${POSES.map(([id, name, icon]) => `<button class="tab ${cmp.pose === id ? 'active' : ''}" data-action="ph-pose" data-id="${id}" ${poseDates(id).length ? '' : 'disabled'}>${icon} ${name}</button>`).join('')}</div>
    ${compare}
  </div>

  <div class="grid cols-2" style="align-items:start">
    <div class="card">
      <div class="card-head"><h2>Timeline</h2><span class="small muted">${sessions.length} session${sessions.length === 1 ? '' : 's'}</span></div>
      ${sessions.map(d => {
        const w = sessionWeight(d), note = photos().find(p => p.date === d && p.note)?.note;
        return `<div class="ph-session">
          <div class="row"><b>${fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</b>${w != null ? `<span class="chip">${w} kg</span>` : ''}<span class="spacer"></span>
            <button class="icon-btn" title="Add or replace photos for this day" data-action="ph-add" data-date="${d}">＋</button>
            <button class="icon-btn" title="Delete this session" data-action="ph-del-session" data-date="${d}">🗑</button></div>
          ${note ? `<div class="small muted">${esc(note)}</div>` : ''}
          <div class="ph-thumbs">${POSES.map(([id, name]) => { const p = photoAt(d, id); return p
            ? `<button class="ph-thumb" data-action="ph-view" data-id="${p.id}" title="${name}"><img data-ph="${p.id}" data-size="thumb" alt="${name}"><span>${name}</span></button>`
            : `<span class="ph-thumb empty"><span>${name}</span></span>`; }).join('')}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="stack">
      ${tips}
      <div class="card stack">
        <h2>Photo backup</h2>
        <p class="small" style="margin:0">${ps.length} photo${ps.length === 1 ? '' : 's'} · about ${(ps.reduce((s, p) => s + (p.size || 0), 0) / 1048576).toFixed(1)} MB on this device. Photos aren’t in the normal data backup, and uninstalling the app or clearing site data deletes them. Export them now and then.</p>
        <div class="row">
          <button class="btn" data-action="ph-export">⬇ Export photos</button>
          <label class="btn" style="cursor:pointer">⬆ Import photos<input type="file" id="ph-import" accept="application/json,.json" hidden></label>
        </div>
      </div>
    </div>
  </div>`;
};
views.photos.after = () => {
  loadPhotoImgs($('#main'));
  $('#ph-before')?.addEventListener('change', e => { cmp.before = e.target.value; render(); });
  $('#ph-after')?.addEventListener('change', e => { cmp.after = e.target.value; render(); });
  $('#ph-range')?.addEventListener('input', e => { $('#ph-slider').style.setProperty('--pos', e.target.value + '%'); });
  $('#ph-import')?.addEventListener('change', e => { if (e.target.files[0]) importPhotos(e.target.files[0]); e.target.value = ''; });
};

Object.assign(actions, {
  'ph-add': d => openAddPhotos(d.date || dkey()),
  'ph-view': d => openPhotoViewer(d.id),
  'ph-pose': d => { cmp.pose = d.id; cmp.before = cmp.after = null; render(); },
  'ph-mode': d => { cmp.mode = d.id; render(); },
  'ph-export': () => exportPhotos(),
  'ph-del-session': async d => {
    const list = photos().filter(p => p.date === d.date);
    if (!confirm(`Delete all ${list.length} photo${list.length > 1 ? 's' : ''} from ${fmtDate(d.date)} permanently?`)) return;
    for (const p of list) await deletePhoto(p);
    commit(); toast('Session deleted');
  },
});

/* ---------- Insights hook ---------- */
function photoFindings(days, add) {
  const ds = photoDates();
  if (!ds.length) return;
  const since = daysBetween(ds.at(-1), dkey());
  if (since >= 21) add('info', '📸', `Your last progress photos are from ${since} days ago. <a href="#photos">Take new ones</a> to see how your body has changed.`, 2);
  else if (ds.length >= 2) {
    const a = sessionWeight(ds[0]), b = sessionWeight(ds.at(-1));
    if (a != null && b != null && daysBetween(ds[0], ds.at(-1)) >= 14)
      add('info', '📸', `You have progress photos from ${fmtDate(ds[0])} to ${fmtDate(ds.at(-1))} (${a} → ${b} kg). <a href="#photos">Compare them</a>.`, 1);
  }
}
