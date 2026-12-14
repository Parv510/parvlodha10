/* Colour Season Finder: the app (client intake → analysis → tools → blueprint report). */
(function(){
'use strict';
const CS = window.CS, {lab2hex, hex2lab, textOn, describe, cap} = CS;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const disp = name => ((window.REPORT_CONTENT || {})[name] || {}).displayName || name;
const SEASON_NAMES = Object.keys(SEASONS || {});

/* ---------- state ---------- */
let rec = null;                 // the current client record (what gets saved)
const V = {photo:null, auto:null, colors:null, missing:{}, axes:null, result:null, lighting:[], faceCrop:null, cropImg:null, cmp:null, outfit:null};
const intake = {face:null, session:null};

/* ---------- small helpers ---------- */
let toastTimer;
function toast(msg){ const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(()=>t.hidden = true, 2600); }

/* ---------- in-page dialogs (stand in for confirm / prompt / window.open, which a sandboxed frame refuses) ---------- */
const nativeFn = f => /\[native code\]/.test(Function.prototype.toString.call(f));
let askEl = null, askDone = null;
function askBox(){
  if (askEl) return askEl;
  askEl = document.createElement('div'); askEl.className = 'modal ask'; askEl.id = 'askModal'; askEl.hidden = true;
  askEl.innerHTML = '<div class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="askMsg"><p id="askMsg" class="ask-msg"></p><div class="field" id="askField" hidden><input id="askInput" type="text" autocomplete="off"></div><div class="actions" id="askBtns"></div></div>';
  document.body.appendChild(askEl);
  return askEl;
}
function askClose(result){ const d = askDone; askDone = null; if (askEl) askEl.hidden = true; if (d) d(result); }
function askShow({message, ok, cancel, danger, text, placeholder, value, link}){
  return new Promise(resolve => {
    if (askDone) askClose(link ? undefined : (text ? null : false));
    const box = askBox(), back = document.activeElement, card = box.firstChild, inp = $('askInput'), btns = $('askBtns');
    $('askMsg').textContent = message; $('askField').hidden = !text; inp.value = text ? value : ''; inp.placeholder = placeholder || '';
    btns.textContent = '';
    const mk = (label, cls, onclick) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label; b.onclick = onclick; btns.appendChild(b); return b; };
    let okEl;
    if (link) { okEl = document.createElement('a'); okEl.className = 'btn primary'; okEl.href = link; okEl.target = '_blank'; okEl.rel = 'noopener'; okEl.textContent = ok; okEl.onclick = () => askClose(); btns.appendChild(okEl); }
    else okEl = mk(ok, danger ? 'primary danger' : 'primary', () => askClose(text ? inp.value : true));
    mk(cancel, '', () => askClose(link ? undefined : text ? null : false));
    askDone = r => { box.removeEventListener('keydown', onKey); if (back && back.focus && document.contains(back)) back.focus(); resolve(r); };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); askClose(link ? undefined : text ? null : false); }
      else if (e.key === 'Enter' && !e.isComposing && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); e.stopPropagation(); okEl.click(); }
      else if (e.key === 'Tab') { const f = [...card.querySelectorAll('input:not([hidden]),button,a[href]')].filter(x => !x.closest('[hidden]')); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    };
    box.addEventListener('keydown', onKey);
    box.hidden = false; (text ? inp : okEl).focus(); if (text) inp.select();
  });
}
function ask(message, {ok = 'OK', cancel = 'Cancel', danger = false} = {}){
  if (!nativeFn(window.confirm)) { try { return Promise.resolve(!!window.confirm(message)); } catch (e) { return Promise.resolve(false); } }   // a test (or host page) replaced it
  return askShow({message, ok, cancel, danger});
}
function askText(message, {value = '', ok = 'OK', cancel = 'Cancel', placeholder = ''} = {}){
  if (!nativeFn(window.prompt)) { try { const r = window.prompt(message, value); return Promise.resolve(r == null ? null : String(r)); } catch (e) { return Promise.resolve(null); } }
  return askShow({message, ok, cancel, text: true, value, placeholder});
}
function openLink(url, label){
  let u; try { u = new URL(String(url)); } catch (e) { return; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return;
  try { const w = window.open(u.href, '_blank'); if (w) { try { w.opener = null; } catch (e) {} return; } } catch (e) {}
  askShow({message: label || 'Open this link', ok: 'Open ' + u.hostname.replace(/^www\./, ''), cancel: 'Close', link: u.href});
}
function show(section){
  ['home','intake','analysis','report'].forEach(s => $(s).hidden = s !== section); window.scrollTo(0,0);
  document.body.classList.toggle('v-report', section === 'report'); document.body.dataset.view = section;
  setSig(rec && (section === 'analysis' || section === 'report') ? rec.season : null);
  $('navHome').classList.toggle('on', section === 'home'); $('navNew').classList.toggle('on', section === 'intake');
  const open = rec && (section === 'analysis' || section === 'report');
  const chosen = !!(rec && rec.chosen), tools = chosen ? 'Season' : 'Analysis';
  $('analysis').classList.toggle('chosen', chosen); $('stepTools').textContent = $('rcTools').textContent = $('backToAnalysis').textContent = tools;
  $('railClient').hidden = !open;
  if (open) { $('rcName').textContent = rec.name; $('rcSeason').textContent = disp(rec.season);
    $('rcStrip').innerHTML = stripOf(rec.season, 12); $('railClient').querySelectorAll('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === section)); }
}
/* the client's signature colour: the most colourful mid-light colour of their palette; the only colour the app itself shows */
function sigOf(season){ if (!SEASONS[season]) return null; let best = null, bs = -1;
  seasonPalette(season).best.forEach(c => { const l = hex2lab(c.hex), ch = Math.hypot(l.a, l.b), sc = ch - Math.abs(l.L - 52) * 0.8; if (sc > bs) { bs = sc; best = c.hex; } }); return best; }
function setSig(season){ const h = sigOf(season), r = document.documentElement.style;
  if (h) { r.setProperty('--sig', h); r.setProperty('--sig-ink', textOn(h) === '#ffffff' ? '#ffffff' : '#000000'); } else { r.removeProperty('--sig'); r.removeProperty('--sig-ink'); } }
/* a strip of n colours from a season's palette, spread across the whole palette */
function stripOf(season, n){ if (!SEASONS[season]) return ''; const p = seasonPalette(season).best; return Array.from({length: Math.min(n, p.length)}, (_, i) => `<i style="background:${p[Math.floor(i * p.length / n)].hex}"></i>`).join(''); }
/* read an image file into a JPEG data URL no bigger than `max` px */
async function fileToDataURL(file, max = 1400){
  if (!file || !file.type.startsWith('image/')) throw new Error('Please choose an image file (JPG or PNG).');
  const url = URL.createObjectURL(file);
  try {
    const img = await CS.loadImage(url);
    const k = Math.min(1, max/Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth*k); c.height = Math.round(img.naturalHeight*k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9);
  } finally { URL.revokeObjectURL(url); }
}
function pickFile(cb, max){
  const f = $('fileAny');
  f.onchange = async e => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; try { await cb(await fileToDataURL(file, max)); } catch (err) { toast(err.message || 'That image could not be opened.'); } };
  f.click();
}

/* ---------- camera ---------- */
let camStream = null, camCb = null, camFacing = 'user', camGen = 0;
async function startCam(){
  stopCam();
  const my = ++camGen;
  $('camErr').textContent = '';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode: camFacing, width:{ideal:1280}, height:{ideal:960}}, audio:false});
    if (my !== camGen || $('camModal').hidden) { stream.getTracks().forEach(t=>t.stop()); return; }   // closed or switched while waiting
    camStream = stream;
    const v = $('camVideo'); v.srcObject = camStream; v.classList.toggle('back', camFacing !== 'user'); await v.play().catch(()=>{});
  } catch (e) {
    if (my !== camGen) return;
    $('camErr').textContent = location.protocol === 'file:' || location.protocol === 'https:' || location.hostname === 'localhost'
      ? 'The camera could not be opened. Allow camera access in the browser, or upload a photo instead.'
      : 'The camera needs a secure page. Upload a photo instead.';
  }
}
function stopCam(){ if (camStream) { camStream.getTracks().forEach(t=>t.stop()); camStream = null; } $('camVideo').srcObject = null; }
function openCamera(titleText, cb, facing = 'user'){ camCb = cb; camFacing = facing; $('camTitle').textContent = titleText; $('camModal').hidden = false; startCam(); }
function closeCamera(){ camGen++; stopCam(); $('camModal').hidden = true; }
$('camClose').onclick = closeCamera;
$('camFlip').onclick = () => { camFacing = camFacing === 'user' ? 'environment' : 'user'; startCam(); };
$('camSnap').onclick = () => {
  const v = $('camVideo'); if (!v.videoWidth) { $('camErr').textContent = 'The camera is not ready yet.'; return; }
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  const url = c.toDataURL('image/jpeg', 0.92); const cb = camCb; closeCamera(); if (cb) Promise.resolve(cb(url)).catch(err => toast(err.message || 'That photo could not be used.'));
};

/* ---------- intake ---------- */
const WORDS = ['calm','warm','confident','creative','elegant','joyful','gentle','bold','classic','thoughtful','energetic','caring'];
const LIKES = [['classics','Loves classics'],['comfort','Comfort first'],['minimal','Minimal'],['trends','Follows trends'],['statement','Statement pieces'],['indian','Indian textiles'],['western','Western tailoring'],['festive','Festive dressing']];
function chipsInit(el, items){ el.innerHTML = items.map(it => { const [k, l] = Array.isArray(it) ? it : [it, cap(it)]; return `<span class="chip" data-v="${k}">${l}</span>`; }).join(''); el.onclick = e => { const c = e.target.closest('.chip'); if (c) c.classList.toggle('on'); }; }
const chipVals = el => [...el.querySelectorAll('.chip.on')].map(c => c.dataset.v);
const chipSet = (el, vals) => el.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', (vals||[]).includes(c.dataset.v)));
chipsInit($('fWords'), WORDS); chipsInit($('fLikes'), LIKES);
{ const fam = {}; SEASON_NAMES.forEach(n => (fam[SEASONS[n].family] = fam[SEASONS[n].family] || []).push(n));   // the season the consultant found with their drapes
  $('fSeason').innerHTML = '<option value="">Choose the season…</option>' + Object.keys(fam).map(f => `<optgroup label="${esc(f)}">${fam[f].map(n => `<option value="${esc(n)}">${esc(disp(n))}</option>`).join('')}</optgroup>`).join(''); }
function setThumb(id, src){ const t = $(id); t.style.backgroundImage = src ? `url(${src})` : ''; t.classList.toggle('has', !!src); }
function resetIntake(){
  intake.face = intake.session = null; setThumb('faceThumb'); setThumb('sessionThumb'); $('sessionClear').hidden = $('faceClear').hidden = true;
  ['fName','fSeason','fWork','fTextiles','fOccasions'].forEach(i => $(i).value = ''); chipSet($('fWords'), []); chipSet($('fLikes'), []); $('intakeStatus').textContent = '';
}
const setFace = u => { intake.face = u; setThumb('faceThumb', u); $('faceClear').hidden = !u; };
$('faceUpload').onclick = () => pickFile(setFace);
$('faceCamera').onclick = () => openCamera('Take the client’s photo', setFace);
$('faceClear').onclick = () => setFace(null);
$('sessionUpload').onclick = () => pickFile(u => { intake.session = u; setThumb('sessionThumb', u); $('sessionClear').hidden = false; });
$('sessionClear').onclick = () => { intake.session = null; setThumb('sessionThumb'); $('sessionClear').hidden = true; };
$('startAnalysis').onclick = async () => {
  const name = $('fName').value.trim(), season = $('fSeason').value, st = $('intakeStatus');
  st.classList.add('err');
  if (!name) { st.textContent = 'Please enter the client’s name.'; $('fName').focus(); return; }
  if (!SEASONS[season]) { st.textContent = 'Please choose the client’s colour season.'; $('fSeason').focus(); return; }
  st.textContent = '';
  st.classList.remove('err');
  $('startAnalysis').disabled = true;
  try {
  await flushSave();
  rec = {
    id: (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now() + Math.random().toString(16).slice(2)),
    name, created: Date.now(), updated: Date.now(), saved: false,
    answers: {work: $('fWork').value.trim(), words: chipVals($('fWords')), likes: chipVals($('fLikes')), textiles: $('fTextiles').value.trim(), occasions: $('fOccasions').value.trim()},
    photos: {face: intake.face, session: intake.session},
    chosen: true,   // the consultant chose the season with their own drapes: nothing is measured from the photo
    markers: null, manual: {}, season, seasonLocked: true, seed: Math.floor(Math.random()*1e9), edits: {}, images: {},
    notes: '', links: {claude: '', pinterest: ''}, hidden: {}, order: null, custom: [],
  };
  const r = rec;
  if (await openChosen(true) && await saveNow(true, r)) toast(`Report ready. ${r.name} is saved.`);
  } finally { $('startAnalysis').disabled = false; }
};

/* ---------- analysis ---------- */
/* a square from the middle of a photo (upper part of a tall photo, where the face usually is): the client's small picture */
function squareCrop(img){
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, size = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = 320;
  const g = c.getContext('2d'); g.fillStyle = '#e9e1d8'; g.fillRect(0, 0, 320, 320); g.drawImage(img, (w - size)/2, h > w ? (h - size)*0.2 : 0, size, size, 0, 0, 320, 320);
  return c;
}
/* Open a client whose season the consultant chose (rec.chosen): no face finding, no measuring, straight to the report */
async function openChosen(toReport = true){
  const my = ++openSeq, r = rec;
  Object.assign(V, {photo:null, auto:null, colors:null, missing:{}, axes:null, result:null, lighting:[], faceCrop:null, cropImg:null, cmp:null, outfit:null});
  if (r.photos && r.photos.face) {
    try { const img = await CS.loadImage(r.photos.face); if (my !== openSeq || rec !== r) return false; V.cropImg = squareCrop(img); V.faceCrop = V.cropImg.toDataURL('image/jpeg', 0.88); }
    catch (e) { console.warn('Client photo could not be read:', e); }
  }
  $('aName').textContent = r.name; $('intakeStatus').textContent = '';
  $('tabs').querySelector('[data-tab="season"]').click();
  renderAll(); setSavedMark();
  if (toReport) openReport(); else show('analysis');
  return true;
}
let openSeq = 0;   // only the newest run may touch the screen (a slow first run must not overwrite a later one)
async function openAnalysis(detect){
  const st = $('intakeStatus'), my = ++openSeq, r = rec;
  const stale = () => my !== openSeq || rec !== r;
  st.classList.remove('err');
  st.innerHTML = '<span class="loading"></span>Finding the face… (the first time downloads a small face model)';
  try {
    const photo = CS.makePhoto(await CS.loadImage(r.photos.face));
    if (stale()) return false;
    let found = null;
    if (detect || !r.markers) { found = await CS.detectFace(photo); if (stale()) return false; }
    V.photo = photo; if (found) { r.markers = found.markers; r.note = found.note; }
    const cv = $('cv'); cv.width = photo.w; cv.height = photo.h; cv.getContext('2d').drawImage(photo.cv, 0, 0);
    V.cmp = null; V.outfit = null;
    recompute();
    $('aName').textContent = r.name; $('detectNote').textContent = r.note || '';
    show('analysis'); renderMarkers(); renderAll(); setSavedMark();
    st.textContent = '';
    return true;
  } catch (e) {
    if (stale()) return false;
    const msg = e.message || String(e); st.classList.add('err'); st.textContent = msg; if ($('intake').hidden) toast(msg);
    return false;
  }
}
const seasonEdits = () => Object.keys(rec.edits || {}).filter(k => !k.startsWith('c_')).length;
function clearSeasonEdits(){ const keep = {}; Object.keys(rec.edits || {}).forEach(k => { if (k.startsWith('c_')) keep[k] = rec.edits[k]; }); rec.edits = keep; }
const SCORE_VER = 2;   // bump when CS.scoreAxes / CS.classify change
function recompute(){
  V.auto = CS.sampleColours(V.photo, rec.markers);
  const r = CS.resolveColours(V.auto, rec.manual); V.colors = r.colors; V.missing = r.missing;
  V.axes = CS.scoreAxes(V.colors); V.result = CS.classify(V.axes);
  const prev = rec.season;
  // A client analysed before the season scoring changed keeps the season they already have (shown as chosen by you,
  // with the new suggestion one click away), so reopening an old client never rewrites their report.
  if (rec.season && rec.scoreVer !== SCORE_VER && rec.season !== V.result.season) rec.seasonLocked = true;
  rec.scoreVer = SCORE_VER;
  if (!rec.seasonLocked || !rec.season) rec.season = V.result.season;
  if (prev && prev !== rec.season && seasonEdits()) { clearSeasonEdits(); toast(`The season is now ${disp(rec.season)}: the report text was reset to match.`); }   // text written for another season no longer fits
  V.lighting = CS.lightingCheck(V.photo, rec.markers, V.colors);
  V.faceCrop = makeFaceCrop();
}
function faceBox(){
  const sk = rec.markers.filter(m=>m.group!=='hair'), hair = rec.markers.find(m=>m.group==='hair');
  const xs = sk.map(m=>m.x), ys = sk.map(m=>m.y).concat(hair ? [hair.y] : []);
  const cx = (Math.min(...xs)+Math.max(...xs))/2, cy = (Math.min(...ys)+Math.max(...ys))/2 + (Math.max(...ys)-Math.min(...ys))*0.15;
  const size = Math.max(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys)) * 1.9;
  return {sx: cx-size/2, sy: cy-size/2, size};
}
function makeFaceCrop(){
  const {sx, sy, size} = faceBox(), c = document.createElement('canvas'); c.width = c.height = 320;
  const g = c.getContext('2d'); g.fillStyle = '#e9e1d8'; g.fillRect(0,0,320,320); g.drawImage(V.photo.cv, sx, sy, size, size, 0, 0, 320, 320);
  return c.toDataURL('image/jpeg', 0.88);
}
function renderAll(){ if (!rec.chosen) { renderDetected(); renderLighting(); renderCompare(); } renderSeason(); renderOutfit(); renderShop(); if (window.STUDIO) window.STUDIO.renderNotes(); }

/* markers */
const GROUP_COLOR = {skin:'#d1856a', eyes:'#5d7ea8', hair:'#6b4e3d'};
function place(d, m){ d.style.left = (m.x / V.photo.w * 100) + '%'; d.style.top = (m.y / V.photo.h * 100) + '%'; }
function renderMarkers(){
  const box = $('photo'); box.querySelectorAll('.mk').forEach(n=>n.remove());
  rec.markers.forEach((m,i) => { const d = document.createElement('div'); d.className = 'mk'; d.dataset.i = i; d.textContent = m.label; d.style.background = GROUP_COLOR[m.group]; d.title = {skin:'Skin sample',eyes:'Eye sample',hair:'Hair sample'}[m.group] + ': drag to move'; place(d, m); box.appendChild(d); });
}
let drag = null;
$('photo').addEventListener('pointerdown', e => { const d = e.target.closest('.mk'); if (!d || e.button !== 0) return; e.preventDefault(); drag = {d, m: rec.markers[+d.dataset.i], sx:e.clientX, sy:e.clientY, moved:false}; d.classList.add('drag'); d.setPointerCapture(e.pointerId); });
$('photo').addEventListener('pointermove', e => {
  if (!drag) return; if (!drag.moved && Math.hypot(e.clientX-drag.sx, e.clientY-drag.sy) < 3) return; drag.moved = true;
  const r = $('cv').getBoundingClientRect();
  drag.m.x = Math.max(0, Math.min(V.photo.w-1, (e.clientX - r.left) / r.width * V.photo.w));
  drag.m.y = Math.max(0, Math.min(V.photo.h-1, (e.clientY - r.top) / r.height * V.photo.h));
  place(drag.d, drag.m);
});
const endDrag = () => { if (!drag) return; const {d, m, moved} = drag; d.classList.remove('drag'); drag = null; if (!moved) return; delete rec.manual[m.group]; recompute(); renderAll(); touch(); };
$('photo').addEventListener('pointerup', endDrag); $('photo').addEventListener('pointercancel', endDrag);

function renderDetected(){
  $('detected').innerHTML = ['skin','eyes','hair'].map(k => { const hex = lab2hex(V.colors[k]);
    return `<div class="sw"><div class="chipc" style="background:${hex}"><input type="color" data-k="${k}" value="${hex.toLowerCase()}" aria-label="Choose the ${k} colour"></div>
      <div class="meta"><b>${{skin:'Skin',eyes:'Eyes',hair:'Hair'}[k]}${rec.manual[k] ? ' ✎' : ''}</b>${V.missing[k] ? '<span class="err">Not detected. Move the dot or tap to pick</span>' : esc(describe(k, V.colors[k]))}<br><span class="muted">${hex}</span></div></div>`; }).join('');
}
let pickTimer;
$('detected').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  rec.manual[k] = e.target.value.toUpperCase(); recompute();
  const sw = e.target.closest('.sw'); sw.querySelector('.chipc').style.background = e.target.value;
  sw.querySelector('.meta').innerHTML = `<b>${{skin:'Skin',eyes:'Eyes',hair:'Hair'}[k]} ✎</b>${esc(describe(k, V.colors[k]))}<br><span class="muted">${rec.manual[k]}</span>`;
  clearTimeout(pickTimer); pickTimer = setTimeout(() => { renderSeason(); renderOutfit(); renderShop(); touch(); }, 150);
});
function renderLighting(){ $('lighting').innerHTML = V.lighting.map(l => `<div class="${l.level}">${l.level === 'ok' ? '✓' : l.level === 'warn' ? '⚠️' : 'ℹ️'} ${esc(l.text)}</div>`).join(''); }

/* Season tab */
function axisRow(label, left, right, v, grad){ return `<div class="axis"><div class="lab"><span>${left}</span><b style="color:var(--ink)">${label}</b><span>${right}</span></div><div class="bar" style="background:${grad}"><div class="pin" style="left:${(v+2)/4*100}%"></div></div></div>`; }
function seasonPalette(name, r = rec && rec.season === name ? rec : null){ return window.PALETTES.flat(r ? window.PALETTES.forClient(r) : window.PALETTES.current(name)); }   // the open client's own palette, or the season's newest
function renderSeason(){
  const r = V.result, name = rec.season, s = SEASONS[name];
  if (!s) { $('tab-season').innerHTML = '<p class="err">Palette data is missing (seasons.js).</p>'; return; }
  const top3 = r ? r.ranked.slice(0,3) : [], face = window.REPORT.safeSrc(V.faceCrop) ? V.faceCrop : '';
  const mini = (arr, cls='') => `<div class="mini">${arr.map(c=>`<span class="d ${cls}"><i style="background:${c.hex}"></i>${esc(c.name)}</span>`).join('')}</div>`;
  $('tab-season').innerHTML = `
    <div class="eyebrow">${r && name === r.season ? 'Detected colour season' : 'Season chosen by you'} · ${esc(s.family)}</div>
    <div class="season-name">${esc(disp(name))}</div>
    <p class="tagline">${esc(s.tagline)}</p><p>${esc(s.description)}</p>
    ${!r ? '' : `<div class="axes">${axisRow('Temperature','Cool','Warm', V.axes.temperature, 'linear-gradient(90deg,#7da3d6,#e6e1dc,#e8a25a)')}${axisRow('Value','Deep','Light', V.axes.value, 'linear-gradient(90deg,#3b2f2c,#a99a90,#f4ece4)')}${axisRow('Clarity','Soft','Bright', V.axes.clarity, 'linear-gradient(90deg,#b7aca5,#c98d8d,#e8326a)')}</div>
    <div class="eyebrow">Closest matches${r.close ? ': a close call, compare both' : ''}</div>
    <div class="closeRow">${top3.map(x=>`<button class="pill ${x.name===name?'on':''}" data-season="${esc(x.name)}">${esc(disp(x.name))} · ${x.match}%</button>`).join('')}</div>`}
    <div class="chooser"><b>Season for this client’s report:</b>
      <select id="seasonPick">${SEASON_NAMES.map(n=>`<option value="${esc(n)}" ${n===name?'selected':''}>${esc(disp(n))}</option>`).join('')}</select>
      ${!r ? '<span class="muted">Chosen with your drapes. Changing it starts the report text again for the new season.</span>' : name !== r.season ? `<button class="btn small" id="seasonReset">Use detected (${esc(disp(r.season))})</button>` : '<span class="muted">You can overrule the detection: you are the expert.</span>'}</div>
    <h3>Best colours</h3><div class="pal">${s.best.map(c=>`<div class="pc"><i style="background:${c.hex}"></i><span>${esc(c.name)}<br><em>${c.hex}</em></span></div>`).join('')}</div>
    ${!face ? '' : `<h3>Next to the face</h3>
    <div class="drape">${[s.best[3], s.best[9], s.best[13]].filter(Boolean).map(c=>({...c, bad:false})).concat(s.avoid.slice(0,1).map(c=>({...c, bad:true}))).map(c=>`<div style="background:${c.hex}"><img src="${esc(face)}" alt="" style="width:100%;aspect-ratio:1;border-radius:50%;object-fit:cover;display:block"><small style="color:${textOn(c.hex)}">${c.bad?'✗ Avoid: ':'✓ '}${esc(c.name)}</small></div>`).join('')}</div>`}
    <div class="two"><div><h3>Best neutrals</h3>${mini(s.neutrals)}</div><div><h3>Colours to avoid</h3>${mini(s.avoid,'x')}</div>
      <div><h3>Lips &amp; blush</h3>${mini([...s.makeup.lips, ...s.makeup.blush])}</div><div><h3>Metals</h3><p style="margin:0">${esc(s.metals)}</p></div></div>
    ${!r ? '' : '<p class="note">The detection is a starting point. Lighting, camera colour, makeup and hair dye all change the result, so check the lighting notes under the photo and overrule the season when your trained eye disagrees.</p>'}`;
  const setSeason = n => { if (n === rec.season) return; rec.season = n; rec.seasonLocked = !V.result || n !== V.result.season; if (seasonEdits()) { clearSeasonEdits(); toast('Season changed: the report text was reset for the new season.'); } renderSeason(); renderOutfit(); renderShop(); setSig(n); $('rcSeason').textContent = disp(n); $('rcStrip').innerHTML = stripOf(n, 12); touch(); };
  $('tab-season').querySelectorAll('[data-season]').forEach(b => b.onclick = () => setSeason(b.dataset.season));
  $('seasonPick').onchange = e => setSeason(e.target.value);
  if ($('seasonReset')) $('seasonReset').onclick = () => setSeason(V.result.season);
}

/* Compare photos tab */
function renderCompare(){
  const el = $('tab-compare'), c = V.cmp;
  const side = (ttl, src, colors, result, lighting) => `<div class="side"><div class="eyebrow">${ttl}</div><img src="${src}" alt="">
    <div class="chips3">${['skin','eyes','hair'].map(k=>`<i style="background:${lab2hex(colors[k])}" title="${k}"></i>`).join('')}</div>
    <div class="sname">${esc(disp(result.season))}</div><div class="muted">${result.ranked[0].match}% match · next: ${esc(disp(result.ranked[1].name))}</div>
    <div class="lighting">${lighting.map(l=>`<div class="${l.level}">${l.level==='ok'?'✓':l.level==='warn'?'⚠️':'ℹ️'} ${esc(l.text)}</div>`).join('')}</div></div>`;
  let html = `<p>Analyse a second photo of the same client (for example daylight vs indoors, or with and without makeup) to see how stable the result is.</p>
    <div class="actions" style="margin:0 0 14px"><button class="btn" id="cmpUpload">Upload second photo</button><button class="btn" id="cmpCamera">Take second photo</button><span class="status" id="cmpStatus"></span></div>`;
  if (c) {
    const same = c.result.season === V.result.season;
    html += `<div class="cmp">${side('Photo A (main)', V.faceCrop, V.colors, V.result, V.lighting)}${side('Photo B', c.crop, c.colors, c.result, c.lighting)}</div>
      <p style="margin-top:14px" class="${same?'ok':''}"><b>${same ? `Both photos agree: ${esc(disp(V.result.season))}.` : `The photos disagree: ${esc(disp(V.result.season))} vs ${esc(disp(c.result.season))}.`}</b> ${same ? 'That is a good sign the result is reliable.' : 'Lighting is the usual reason. Trust the photo with the better lighting notes, or compare both palettes in person.'}</p>
      <div class="actions"><button class="btn" id="cmpUse">Use photo B as the main photo</button></div>`;
  }
  el.innerHTML = html;
  const run = async src => {
    $('cmpStatus').innerHTML = '<span class="loading"></span>Analysing…';
    try {
      const photo = CS.makePhoto(await CS.loadImage(src)), d = await CS.detectFace(photo);
      const colors = CS.resolveColours(CS.sampleColours(photo, d.markers), {}).colors, axes = CS.scoreAxes(colors);
      const keep = {photo: V.photo, markers: rec.markers}; V.photo = photo; rec.markers = d.markers; const crop = makeFaceCrop(); V.photo = keep.photo; rec.markers = keep.markers;
      V.cmp = {src, colors, axes, result: CS.classify(axes), lighting: CS.lightingCheck(photo, d.markers, colors), crop, guessed: d.guessed};
      renderCompare(); if (d.guessed) toast('No face was found in photo B, so its colours are rough guesses.');
    } catch (e) { $('cmpStatus').textContent = e.message || 'That photo could not be analysed.'; }
  };
  $('cmpUpload').onclick = () => pickFile(run);
  $('cmpCamera').onclick = () => openCamera('Take a second photo', run);
  if ($('cmpUse')) $('cmpUse').onclick = () => swapFace(V.cmp.src, 'Photo B is now the main photo.');
}

/* Outfit checker tab */
function renderOutfit(){
  const el = $('tab-outfit'), o = V.outfit, P = seasonPalette(rec.season), palAll = [...P.best, ...P.neutrals];
  let html = `<p>Upload a photo of a garment, fabric or accessory to see whether its colours suit <b>${esc(disp(rec.season))}</b>.</p>
    <div class="actions" style="margin:0 0 14px"><button class="btn" id="outUpload">Upload clothing photo</button><button class="btn" id="outCamera">Take photo</button></div>`;
  if (o) {
    const rows = o.colours.map(c => ({...c, fit: CS.colourFit(c.hex, palAll, P.avoid)}));
    const score = rows.reduce((s,r)=>s + r.share*(r.fit.verdict==='great'?1:r.fit.verdict==='ok'?0.5:0),0) / rows.reduce((s,r)=>s+r.share,0);
    const verdict = score >= 0.7 ? ['✓ A great match', 'ok'] : score >= 0.4 ? ['~ Works with care', ''] : ['✗ Not their best', 'err'];
    const fitRow = (hex, fit, extra='') => `<div class="fit"><i style="background:${hex}"></i><div><b>${hex}</b> ${extra}<br><span class="muted">${fit.verdict === 'poor' && fit.nearestAvoid && fit.avoidDist < fit.dist ? `close to “${esc(fit.nearestAvoid.name)}” (a colour to avoid)` : `nearest palette colour: ${esc(fit.nearest.name)}`}</span></div><i style="background:${fit.nearest.hex}" title="${esc(fit.nearest.name)}"></i><span class="tag ${fit.verdict}">${{great:'In palette',ok:'Close',poor:'Outside palette'}[fit.verdict]}</span></div>`;
    html += `<div class="outfit"><div><div class="ophoto" id="ophoto"><canvas id="ocv"></canvas>${o.pt ? `<div class="pt" style="left:${o.pt.x*100}%;top:${o.pt.y*100}%;background:${o.pt.hex}"></div>` : ''}</div><p class="hint">Tap anywhere on the photo to check that exact colour.</p></div>
      <div><p class="verdict ${verdict[1]}">${verdict[0]}</p><p class="muted" style="margin:0 0 6px">Main colours found in the middle of the photo:</p>
      ${o.pt ? fitRow(o.pt.hex, CS.colourFit(o.pt.hex, palAll, P.avoid), '<span class="muted">(tapped)</span>') : ''}
      ${rows.map(r => fitRow(r.hex, r.fit, `<span class="muted">${Math.round(r.share*100)}%</span>`)).join('')}
      <p class="note">Tip: fill the frame with the garment so the background is not counted. Colours near the face matter most; skirts, trousers, bags and shoes are more forgiving.</p></div></div>`;
  }
  el.innerHTML = html;
  const run = async src => { const photo = CS.makePhoto(await CS.loadImage(src), 600), colours = CS.dominantColours(photo, 5); if (!colours.length) { toast('No colours could be read from that photo. Try another one.'); return; } V.outfit = {src, photo, colours, pt: null}; renderOutfit(); };
  $('outUpload').onclick = () => pickFile(run, 1000);
  $('outCamera').onclick = () => openCamera('Take a photo of the clothing', run, 'environment');
  if (o) {
    const cv = $('ocv'); cv.width = o.photo.w; cv.height = o.photo.h; cv.getContext('2d').drawImage(o.photo.cv, 0, 0);
    $('ophoto').onclick = e => { const r = cv.getBoundingClientRect(), x = (e.clientX-r.left)/r.width, y = (e.clientY-r.top)/r.height;
      const px = CS.pixelsInDisc(o.photo, {x: x*o.photo.w, y: y*o.photo.h, r: Math.max(3, o.photo.w*0.012)}); if (!px.length) return;
      const m = {L: CS.median(px.map(p=>p.L)), a: CS.median(px.map(p=>p.a)), b: CS.median(px.map(p=>p.b))}; o.pt = {x, y, hex: lab2hex(m)}; renderOutfit(); };
  }
}

/* Shopping colours tab */
function renderShop(){
  const P = seasonPalette(rec.season);
  const codes = `${rec.name}: ${disp(rec.season)}\n\nBEST COLOURS\n${P.best.map(c=>`${c.name}  ${c.hex}`).join('\n')}\n\nNEUTRALS\n${P.neutrals.map(c=>`${c.name}  ${c.hex}`).join('\n')}\n\nAVOID\n${P.avoid.map(c=>`${c.name}  ${c.hex}`).join('\n')}`;
  $('tab-shop').innerHTML = `<p>Take the palette shopping: copy the colour codes, print a pocket card, or download a palette image for the client’s phone.</p>
    <div class="actions" style="margin:0 0 14px"><button class="btn primary" id="shopCopy">Copy colour codes</button><button class="btn" id="shopPocket">Print pocket palette</button><button class="btn" id="shopCard">Download palette card</button>
    <label class="chk"><input type="checkbox" id="withPhoto" ${V.withPhoto?'checked':''}> photo on card</label></div>
    <div class="pal">${P.best.map(c=>`<div class="pc"><i style="background:${c.hex}"></i><span>${esc(c.name)}<br><em>${c.hex}</em></span></div>`).join('')}</div>
    <h3>Colour codes</h3><div class="codes">${esc(codes)}</div>`;
  $('shopCopy').onclick = async () => { try { await navigator.clipboard.writeText(codes); toast('Colour codes copied.'); } catch (e) { const r = document.createRange(); r.selectNodeContents($('tab-shop').querySelector('.codes')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Select and copy the codes below.'); } };
  $('withPhoto').onchange = e => V.withPhoto = e.target.checked;
  $('shopCard').onclick = downloadCard;
  $('shopPocket').onclick = () => {
    const P = seasonPalette(rec.season);
    $('pocket').innerHTML = `<h2>${esc(rec.name)}</h2><div>${esc(disp(rec.season))} · pocket palette</div>
      <h4>Best colours</h4><div class="pk-grid">${P.best.map(c=>`<div style="background:${c.hex}"><span style="color:${textOn(c.hex)}">${esc(c.name)}</span></div>`).join('')}</div>
      <h4>Neutrals</h4><div class="pk-grid">${P.neutrals.map(c=>`<div style="background:${c.hex}"><span style="color:${textOn(c.hex)}">${esc(c.name)}</span></div>`).join('')}</div>
      <h4>Keep away from the face</h4><div class="pk-grid">${P.avoid.map(c=>`<div style="background:${c.hex}"><span style="color:${textOn(c.hex)}">${esc(c.name)}</span></div>`).join('')}</div>
      <p style="font-size:11px;color:#7a706b;margin-top:14px">${esc(Settings.get().by)} · ${esc(Settings.get().tagline)}</p>`;
    printWith('print-pocket', 'A5 portrait', '10mm');
  };
}

/* Palette card (PNG, 1080 × 1350) */
function wrapText(ctx, text, maxW){ const words = text.split(' '), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
function roundRect(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function downloadCard(){
  const name = rec.season, s = SEASONS[name], withPhoto = $('withPhoto').checked;
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), F = '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif';
  g.fillStyle = '#FBF8F4'; g.fillRect(0,0,W,H); g.fillStyle = s.best[Math.min(4, s.best.length-1)].hex; g.fillRect(0,0,W,14);
  let x0 = 70;
  if (withPhoto && !V.photo && V.cropImg) { g.fillStyle = '#fff'; g.beginPath(); g.arc(155, 175, 92, 0, Math.PI*2); g.fill(); g.save(); g.beginPath(); g.arc(155, 175, 85, 0, Math.PI*2); g.clip(); g.drawImage(V.cropImg, 70, 90, 170, 170); g.restore(); x0 = 280; }
  if (withPhoto && V.photo) { const {sx, sy, size} = faceBox(); g.fillStyle = '#fff'; g.beginPath(); g.arc(155, 175, 92, 0, Math.PI*2); g.fill(); g.save(); g.beginPath(); g.arc(155, 175, 85, 0, Math.PI*2); g.clip(); g.drawImage(V.photo.cv, sx, sy, size, size, 70, 90, 170, 170); g.restore(); x0 = 280; }
  g.fillStyle = '#7A706B'; g.font = `600 26px ${F}`; g.fillText(`${rec.name.toUpperCase()} · COLOUR SEASON`, x0, 118, W - x0 - 70);
  g.fillStyle = '#2A2422'; g.font = `800 76px ${F}`; g.fillText(disp(name), x0, 200);
  g.font = `400 30px ${F}`; g.fillStyle = '#4a403c'; wrapText(g, s.tagline, W - x0 - 70).slice(0,2).forEach((l,i) => g.fillText(l, x0, 250 + i*38));
  let y = 330; const tx = V.colors ? 680 : 70, tw = V.colors ? 330 : 900;   // no measured colouring for a chosen season: the traits take the full width
  if (V.colors) { g.fillStyle = '#7A706B'; g.font = `600 22px ${F}`; g.fillText('COLOURING', 70, y); }
  if (V.colors) ['skin','eyes','hair'].forEach((k,i) => { const hex = lab2hex(V.colors[k]), x = 70 + i*190; g.fillStyle = hex; g.beginPath(); g.arc(x+30, y+52, 30, 0, Math.PI*2); g.fill(); g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#2A2422'; g.font = `700 22px ${F}`; g.fillText(cap(k), x+72, y+46); g.fillStyle = '#7A706B'; g.font = `400 18px ${F}`; g.fillText(hex, x+72, y+72); });
  g.fillStyle = '#7A706B'; g.font = `600 22px ${F}`; g.fillText('TRAITS', tx, y); g.fillStyle = '#2A2422'; g.font = `400 22px ${F}`;
  [`${s.traits.temperature} · ${s.traits.value} · ${s.traits.clarity}`, `Metals: ${s.metals}`].forEach((t,i) => wrapText(g, t, tw).slice(0,2).forEach((l,j)=>g.fillText(l, tx, y + 44 + i*56 + j*26)));
  y = 470; g.fillStyle = '#7A706B'; g.font = `600 22px ${F}`; g.fillText('BEST COLOURS', 70, y);
  const cols = 4, gap = 18, cw = (W - 140 - gap*(cols-1))/cols, ch = 132;
  s.best.slice(0,16).forEach((col, i) => { const cx = 70 + (i%cols)*(cw+gap), cy = y + 24 + Math.floor(i/cols)*(ch+gap); g.save(); roundRect(g, cx, cy, cw, ch, 18); g.fillStyle = col.hex; g.fill(); g.restore();
    let fs = 21; g.font = `700 ${fs}px ${F}`; while (fs > 14 && g.measureText(col.name).width > cw-28) { fs--; g.font = `700 ${fs}px ${F}`; }
    g.fillStyle = textOn(col.hex); g.fillText(col.name, cx+16, cy+ch-42, cw-28); g.font = `400 17px ${F}`; g.globalAlpha = .85; g.fillText(col.hex, cx+16, cy+ch-18); g.globalAlpha = 1; });
  y = 470 + 24 + 4*(ch+gap) + 30;
  const row = (ttl, list, x, cross) => { g.fillStyle = '#7A706B'; g.font = `600 22px ${F}`; g.fillText(ttl, x, y); list.slice(0,5).forEach((col,i) => { const cx = x + 30 + i*76, cy = y + 52; g.fillStyle = col.hex; g.beginPath(); g.arc(cx, cy, 28, 0, Math.PI*2); g.fill(); g.strokeStyle='rgba(0,0,0,.1)'; g.lineWidth=2; g.stroke(); if (cross) { g.strokeStyle = '#B42318'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx-22, cy+22); g.lineTo(cx+22, cy-22); g.stroke(); } }); };
  row('BEST NEUTRALS', s.neutrals, 70, false); row('AVOID', s.avoid, 560, true);
  const S = Settings.get(); g.fillStyle = '#A39891'; g.font = `400 18px ${F}`; g.fillText(`${S.by} · ${S.tagline}`, 70, H - 40, W-140);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${rec.name.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"") || "client"}-${disp(name).toLowerCase().replace(/\s+/g,"-")}-palette.png`; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000); }, 'image/png');
}

/* tabs */
$('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('tabs').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('tabs').querySelectorAll('button').forEach(x => $('tab-'+x.dataset.tab).hidden = x !== b); };
/* change the main face photo; if the new one cannot be analysed, keep the old one */
async function swapFace(u, doneMsg){
  const r = rec, old = {face: r.photos.face, manual: r.manual, markers: r.markers};
  r.photos.face = u; r.manual = {}; r.markers = null;
  if (await openAnalysis(true)) { touch(); if (doneMsg) toast(doneMsg); }
  else if (rec === r) { r.photos.face = old.face; r.manual = old.manual; r.markers = old.markers; await openAnalysis(false); toast('That photo could not be analysed, so the previous photo was kept.'); }
}
$('newPhoto').onclick = () => pickFile(swapFace);
$('newCamera').onclick = () => openCamera('Retake the face photo', swapFace);

/* ---------- saving ---------- */
function setSavedMark(){ $('savedMark').textContent = rec && rec.saved ? `Saved ${new Date(rec.updated).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}` : 'Not saved yet'; }
const lastSavedKey = {};   // what each client said when it was last saved, without the time stamp
async function saveNow(quiet, r = rec){
  if (!r) return false;
  if (r === saveFor) { clearTimeout(saveTimer); saveFor = null; }
  if (r === rec) { r.thumb = V.faceCrop; r.detected = V.result ? V.result.season : r.season; }   // the screen only describes the open client
  const key = JSON.stringify({...r, updated: 0, saved: 0});
  if (r.saved && lastSavedKey[r.id] === key) { if (r === rec) setSavedMark(); if (!quiet) toast(`${r.name} saved.`); return true; }   // nothing changed: no new save, no new time stamp
  r.updated = Date.now(); r.saved = true;
  try { await Store.save(JSON.parse(JSON.stringify(r))); lastSavedKey[r.id] = key; if (r === rec) setSavedMark(); if (!quiet) toast(`${r.name} saved.`); renderSaved(); return true; }
  catch (e) { console.warn(e); delete lastSavedKey[r.id]; r.saved = false; if (r === rec) setSavedMark(); toast('Could not save in this browser (storage is blocked or full).'); return false; }
}
/* autosave: always saves the client that was edited, even if another one has been opened since */
let saveTimer, saveFor = null;
function touch(){ if (rec && rec.saved) { clearTimeout(saveTimer); const r = rec; saveFor = r; saveTimer = setTimeout(() => saveNow(true, r), 900); } }
function flushSave(){ if (!saveFor) return Promise.resolve(); const r = saveFor; return saveNow(true, r); }
window.addEventListener('pagehide', () => { flushSave(); });
$('saveClient').onclick = () => saveNow(false);
$('saveReport').onclick = () => saveNow(false);

let savedCache = null;
async function renderSaved(reload = true){
  let all = savedCache;
  if (reload || !all) { try { all = savedCache = await Store.all(); } catch (e) { $('savedList').innerHTML = '<div class="empty">Saving is not available in this browser.</div>'; return; } }
  const q = $('savedSearch').value.trim().toLowerCase();
  const list = all.filter(r => !q || String(r.name || '').toLowerCase().includes(q) || String(disp(r.season) || '').toLowerCase().includes(q));
  $('homeCount').textContent = all.length ? `${all.length} ${all.length === 1 ? 'client' : 'clients'}, each hung in their own colours` : 'Every client you analyse hangs here, in their own colours.';
  $('savedSearch').hidden = all.length < 2;
  const cloth = r => { const p = SEASONS[r.season] ? seasonPalette(r.season, r).best : []; const n = Math.min(7, p.length);
    return n ? Array.from({length: n}, (_, i) => `<i style="background:${p[Math.floor(i * p.length / n)].hex}"></i>`).join('') : '<i style="background:#c9cbcf"></i>'; };
  const add = q ? '' : '<div class="hang add"><button class="cloth" data-new>Add a client</button></div>';
  $('savedList').innerHTML = list.length ? add + list.map(r => { const t = window.REPORT.safeSrc(r.thumb);
    return `<div class="hang"><div class="cloth" data-open="${esc(r.id)}" title="Open ${esc(r.name)}">${cloth(r)}${t ? `<span class="face" style="background-image:url(&quot;${esc(r.thumb)}&quot;)"></span>` : ''}</div>
    <div class="tagcard"><b>${esc(r.name)}</b><small>${esc(SEASONS[r.season] ? disp(r.season) : 'Season not found yet')}</small><small>Changed ${new Date(r.updated).toLocaleDateString()}</small>
    <div class="sbtn"><button class="btn small" data-open="${esc(r.id)}">Open</button><button class="btn small" data-report="${esc(r.id)}">Report</button><button class="btn small ghost danger" data-del="${esc(r.id)}" aria-label="Delete ${esc(r.name)}">Delete</button></div></div></div>`; }).join('')
    : all.length ? '<div class="empty"><b>No client matches that search</b>Try part of the name, or a season such as “autumn”.</div>'
    : add + '<div class="empty" style="grid-column:span 2;align-self:center"><b>Your clients will hang here</b>Add a client, choose their colour season, and build their blueprint report.</div>';
}
$('savedSearch').oninput = () => renderSaved(false);
$('savedList').onclick = async e => {
  if (e.target.closest('[data-new]')) { $('navNew').click(); return; }
  const o = e.target.closest('[data-open]'), r = e.target.closest('[data-report]'), d = e.target.closest('[data-del]');
  if (d) { const all = await Store.all(), it = all.find(x => x.id === d.dataset.del); if (it && await ask(`Delete ${it.name}’s saved analysis and report? This cannot be undone.`, {ok: 'Delete', danger: true})) {
      if (saveFor && saveFor.id === it.id) { clearTimeout(saveTimer); saveFor = null; }   // a waiting autosave must not bring it back
      if (rec && rec.id === it.id) rec.saved = false;
      await Store.remove(it.id); renderSaved(); } return; }
  const id = (o || r) && (o || r).dataset[o ? 'open' : 'report']; if (!id) return;
  await flushSave();
  const got = await Store.get(id); if (!got) { toast('That client could not be opened.'); renderSaved(); return; }
  got.saved = true; got.edits = got.edits || {}; got.images = got.images || {}; got.manual = got.manual || {};
  got.links = got.links || {}; got.hidden = got.hidden || {}; got.custom = got.custom || []; got.notes = got.notes || ''; rec = got;
  if (rec.chosen) await openChosen(true);   // their file is the point: straight to the report
  else if (await openAnalysis(false) && r) openReport();
};

/* ---------- report ---------- */
function reportCtx(){ return {settings: Settings.get(), colors: V.colors, axes: V.axes, result: V.result, face: rec.photos.face, session: rec.photos.session, faceCrop: V.faceCrop}; }
function fitSlides(){ const box = $('slides'); box.style.setProperty('--s', Math.min(1, (box.clientWidth - 2) / 1080)); }
function openReport(){
  show('report');
  $('rName').textContent = rec.name; $('rSeason').textContent = disp(rec.season);
  const box = $('slides'); box.innerHTML = window.REPORT.build(rec, reportCtx());
  [...box.querySelectorAll(':scope > .slide')].forEach((s, i) => { const w = document.createElement('div'); w.className = 'slide-wrap'; s.replaceWith(w); w.appendChild(s); const n = document.createElement('span'); n.className = 'num'; n.textContent = i+1; w.appendChild(n); });
  if (window.STUDIO) window.STUDIO.decorate();
  if (window.PALUI) window.PALUI.note();
  applyEditMode(); fitSlides(); fitText();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!$('report').hidden) fitText(); });
}
/* a slide whose text runs past the bottom gets tighter spacing, then slightly smaller text */
function fitText(){ $('slides').querySelectorAll('.slide').forEach(s => { s.classList.remove('tight', 'tighter'); if (s.scrollHeight > 769) s.classList.add('tight'); if (s.scrollHeight > 769) s.classList.add('tighter'); }); }
function applyEditMode(){ const on = $('editMode').checked; $('slides').classList.toggle('editing', on); $('slides').querySelectorAll('[data-k]').forEach(el => el.contentEditable = on ? 'true' : 'false'); $('reportHint').hidden = !on; }
$('editMode').onchange = applyEditMode;
window.addEventListener('resize', () => { if (!$('report').hidden) fitSlides(); });
$('toReport').onclick = async () => { const r = rec; openReport(); if (await saveNow(true)) toast(`Report ready. ${r.name} is saved.`); };
$('backToAnalysis').onclick = () => show('analysis');
$('slides').addEventListener('input', e => { const el = e.target.closest('[data-k]'); if (!el) return; rec.edits[el.dataset.k] = el.innerHTML; touch(); });
$('slides').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('[data-k]')) { e.preventDefault(); document.execCommand('insertLineBreak'); } });
$('slides').addEventListener('drop', e => { if (e.target.closest('[data-k]')) e.preventDefault(); });
$('slides').addEventListener('paste', e => { if (!e.target.closest('[data-k]')) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
function openReportKeepScroll(){ const y = window.scrollY; openReport(); window.scrollTo(0, y); }
$('shuffle').onclick = async () => {
  if (seasonEdits() && !(await ask('A new variation rewrites the wording, outfits and pairings, and clears your text edits on the standard slides (slides you added keep their text). Continue?', {ok: 'New variation'}))) return;
  rec.seed = Math.floor(Math.random()*1e9); clearSeasonEdits(); openReportKeepScroll(); touch();
};
function printWith(cls, size, margin){
  let st = $('pageStyle'); if (!st) { st = document.createElement('style'); st.id = 'pageStyle'; document.head.appendChild(st); }
  st.textContent = `@page{size:${size};margin:${margin}}`;
  document.body.classList.add(cls); $('pocket').hidden = cls !== 'print-pocket';
  const done = () => { document.body.classList.remove(cls); $('pocket').hidden = true; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 60);
}
$('printReport').onclick = () => { document.activeElement && document.activeElement.blur(); document.title = `${rec.name} - Colour Blueprint`; printWith('print-report', '1080px 768px', '0'); toast('In the print window choose “Save as PDF”.'); };
$('editMode').addEventListener('change', () => { if (window.STUDIO) window.STUDIO.decorate(); });
window.addEventListener('afterprint', () => { document.title = Settings.get().appName || 'Version 2.0 Colour Studio'; });
window.addEventListener('beforeprint', () => {
  if ($('report').hidden || document.body.classList.contains('print-report') || document.body.classList.contains('print-pocket')) return;
  let st = $('pageStyle'); if (!st) { st = document.createElement('style'); st.id = 'pageStyle'; document.head.appendChild(st); }
  st.textContent = '@page{size:1080px 768px;margin:0}'; document.body.classList.add('print-report');
  window.addEventListener('afterprint', () => document.body.classList.remove('print-report'), {once: true});
});

/* ---------- navigation ---------- */
$('navNew').onclick = () => { openSeq++; $('intakeStatus').textContent = ''; resetIntake(); show('intake'); $('fName').focus(); };
$('navHome').onclick = () => { openSeq++; $('intakeStatus').textContent = ''; show('home'); renderSaved(); };
$('homeNew').onclick = () => $('navNew').click();
document.querySelectorAll('.modal').forEach(m => { let downOn = null; m.addEventListener('mousedown', e => downOn = e.target); m.addEventListener('click', e => { if (e.target === m && downOn === m) { if (m.id === 'camModal') closeCamera(); else m.hidden = true; } }); });

renderSaved();
show('home');
/* shared with studio.js (Claude, Pinterest, slide tools, settings) and used for testing */
window.__app = {ask, askText, openLink, get rec(){ return rec; }, set rec(v){ rec = v; }, V, reportHTML: () => window.REPORT.build(rec, reportCtx()), openAnalysis, openChosen, openReport, openReportKeepScroll, saveNow, flushSave, touch, toast, show, esc, disp, seasonPalette, pickFile, fileToDataURL, renderSaved, Store, intake, setThumb};
})();
