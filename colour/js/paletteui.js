/* Colour Studio: the Palettes tab in Settings, and the note on a report that keeps an older palette.
   Upload a new version of a season's palette from a pasted list, a file or a picture, check it, save it.
   Saving happens at once (not with "Save settings"); the Settings draft is kept in step. */
(function(){
'use strict';
const A = window.__app, P = window.PALETTES, $ = id => document.getElementById(id);
const esc = A.esc, toast = A.toast, ST = () => window.STUDIO;
const HEX = /^#[0-9a-f]{6}$/i;
const SEC_NAME = {best: 'Best colour', light: 'Light neutral', medium: 'Medium neutral', dark: 'Dark neutral', neutral: 'Neutral (sorted by lightness)', avoid: 'Avoid', skip: 'Leave out'};
const EXAMPLE = 'Best colours\nWarm Cream #F3E3BF\nGolden Camel #B98A4E\nBrick Red #A8412B\n\nLight neutrals\nSoft Ivory #F2EAD8\n\nColours to avoid\nNeon Pink #FF2E93';

let season = null, rows = null, picUrl = null, box = null, onSaved = () => {};
const when = t => t ? new Date(t).toLocaleString([], {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'}) : '';
const count = p => `${p.best.length} best, ${p.neutrals.light.length + p.neutrals.medium.length + p.neutrals.dark.length} neutrals, ${p.avoid.length} to avoid`;
const chips = list => `<div class="palsw">${list.map(c => `<span title="${esc(c.name)} ${esc(c.hex)}"><i style="background:${esc(c.hex)}"></i>${esc(c.name)}</span>`).join('') || '<em class="muted">None</em>'}</div>`;
const seasons = () => Object.keys(typeof SEASONS !== 'undefined' ? SEASONS : {});

/* ---------- the tab ---------- */
function draw(el, saved){
  box = el; onSaved = saved || onSaved;
  if (!season) season = (A.rec && seasons().includes(A.rec.season)) ? A.rec.season : seasons()[0];
  rows ? drawEdit() : drawView();
}
function drawView(){
  const s = Settings.get(), mine = s.palettes[season], p = P.current(season), hist = s.paletteHistory[season] || [];
  box.innerHTML = `
    <p class="hint">When your palette for a season changes, upload the new version here. Every new report of that season uses it at once, and the last ${6} versions are kept so you can go back.</p>
    <div class="palhead">
      <label class="field"><span>Season</span><select id="palSeason">${seasons().map(n => `<option value="${esc(n)}" ${n === season ? 'selected' : ''}>${esc(A.disp(n))}${A.disp(n) !== n ? ` (${esc(n)})` : ''}</option>`).join('')}</select></label>
      <p class="palsrc">${mine ? `<b>Your version</b>, uploaded ${esc(when(mine.at))}${mine.note ? ` · ${esc(mine.note)}` : ''}` : '<b>Built-in palette</b>, as the app came'}<br><span class="muted">${esc(count(p))}</span></p>
    </div>
    <div class="palview">
      <h4>Best colours</h4>${chips(p.best)}
      <h4>Light neutrals</h4>${chips(p.neutrals.light)}
      <h4>Medium neutrals</h4>${chips(p.neutrals.medium)}
      <h4>Dark neutrals</h4>${chips(p.neutrals.dark)}
      <h4>Colours to avoid</h4>${chips(p.avoid)}
    </div>
    <div class="actions"><button class="btn primary" id="palNew" type="button">Upload a new version</button><button class="btn" id="palDl" type="button">Download this palette</button>${mine ? '<button class="btn ghost" id="palBuiltin" type="button">Go back to the built-in palette</button>' : ''}</div>
    ${hist.length ? `<h4 class="palhist-h">Earlier versions</h4><div class="palhist">${hist.map((h, i) => `<div><span class="strip">${h.best.slice(0, 16).map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</span><span>${h.at ? esc(when(h.at)) : 'Built-in palette'}<br><small class="muted">${esc(count(h))}</small></span><button class="btn small" data-restore="${i}" type="button">Use this version</button></div>`).join('')}</div>` : ''}`;
  $('palSeason').onchange = e => { season = e.target.value; drawView(); };
  $('palNew').onclick = () => { rows = []; picUrl = null; drawEdit(); };
  $('palDl').onclick = () => { ST().download(`${A.disp(season).replace(/\s+/g, '-').toLowerCase()}-palette.txt`, P.toText(p), 'text/plain'); toast('Palette downloaded as a text file. You can edit it and upload it again.'); };
  if (mine) $('palBuiltin').onclick = async () => { if (!(await A.ask(`Use the built-in ${A.disp(season)} palette again? Your version is kept under Earlier versions.`, {ok: 'Use built-in'}))) return; await P.useBuiltIn(season); done('The built-in palette is back.'); };
  box.querySelectorAll('[data-restore]').forEach(b => b.onclick = async () => {
    const h = (Settings.get().paletteHistory[season] || [])[+b.dataset.restore]; if (!h) return;
    await P.save(season, h, {note: `Restored from ${h.at ? when(h.at) : 'the built-in palette'}`}); done('That version is the palette again.');
  });
}
function drawEdit(){
  const sel = r => `<select data-f="section">${Object.entries(SEC_NAME).map(([k, l]) => `<option value="${k}" ${r.section === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  box.innerHTML = `
    <div class="row-between"><h4 class="palstep">New palette for ${esc(A.disp(season))}</h4><button class="btn small ghost" id="palCancel" type="button">Cancel</button></div>
    <p class="palstep"><b>1. Bring in the colours</b></p>
    <div class="actions" style="margin-top:6px"><button class="btn" id="palFile" type="button">Choose a file</button><button class="btn" id="palPic" type="button">From a picture</button><button class="btn ghost" id="palCur" type="button">Start from the current palette</button></div>
    <label class="field" style="margin-top:12px"><span>Or paste a list: one colour per line, a name and its hex code. Lines such as “Light neutrals” or “Avoid” start a new group.</span><textarea id="palText" rows="6" placeholder="${esc(EXAMPLE)}"></textarea></label>
    <div class="actions" style="margin-top:8px"><button class="btn" id="palRead" type="button">Read the list</button><span class="status" id="palReadSt"></span></div>
    <div id="palPicBox" ${picUrl ? '' : 'hidden'}><div class="palpic"><img id="palPicImg" alt="The palette picture" src="${picUrl ? esc(picUrl) : ''}"><div><p class="status" id="palPicSt"></p><p class="hint">The colours are measured from the picture. Names are guessed from the nearest known colour: ask Claude to read the real names, or type them below.</p><div class="actions"><button class="btn" id="palAsk" type="button">Ask Claude to read the names</button></div></div></div></div>
    <p class="palstep"><b>2. Check the colours</b> <span class="muted" id="palSum"></span></p>
    <div class="palrows" id="palRows">${rows.map((r, i) => `<div class="palrow" data-i="${i}"><input type="color" data-f="hex" value="${esc((HEX.test(r.hex) ? r.hex : '#cccccc').toLowerCase())}" aria-label="Colour"><input data-f="name" value="${esc(r.name)}" aria-label="Name"><input data-f="hexText" value="${esc(r.hex)}" aria-label="Hex code" maxlength="7">${sel(r)}<button class="btn small ghost x" data-del="${i}" type="button" aria-label="Remove">✕</button></div>`).join('') || '<p class="muted">No colours yet. Use one of the ways above.</p>'}</div>
    <div class="actions" style="margin-top:8px"><button class="btn small" id="palAdd" type="button">Add a colour</button></div>
    <p class="status" id="palWarn"></p>
    <p class="palstep"><b>3. Save</b></p>
    <label class="chk"><input type="checkbox" id="palKeep" checked> Clients already made keep the colours they were given (their reports stay as you sent them)</label>
    <div class="actions"><button class="btn primary" id="palSave" type="button">Save new palette</button></div>`;
  $('palCancel').onclick = () => { rows = null; drawView(); };
  $('palCur').onclick = () => { rows = P.toRows(P.current(season)); drawEdit(); };
  $('palRead').onclick = () => readList($('palText').value);
  $('palFile').onclick = () => pick('.txt,.csv,.json,text/plain,text/csv,application/json', async f => { const t = await f.text(); $('palText').value = t.slice(0, 200000); readList(t); });
  $('palPic').onclick = () => pick('image/*', fromPicture);
  if ($('palAsk')) $('palAsk').onclick = askClaude;
  $('palAdd').onclick = () => { sync(); rows.push({name: '', hex: '#CCCCCC', section: 'best'}); drawEdit(); const last = box.querySelector('.palrow:last-child [data-f="name"]'); if (last) last.focus(); };
  $('palRows').oninput = e => {
    const row = e.target.closest('.palrow'); if (!row) return; const r = rows[+row.dataset.i];
    if (e.target.dataset.f === 'hex') { r.hex = e.target.value.toUpperCase(); row.querySelector('[data-f="hexText"]').value = r.hex; }
    else if (e.target.dataset.f === 'hexText') { const v = e.target.value.trim().replace(/^([0-9a-f]{6})$/i, '#$1'); if (HEX.test(v)) { r.hex = v.toUpperCase(); row.querySelector('[data-f="hex"]').value = v.toLowerCase(); } }
    else if (e.target.dataset.f === 'name') r.name = e.target.value;
    summary();
  };
  $('palRows').onchange = e => { const row = e.target.closest('.palrow'); if (row && e.target.dataset.f === 'section') { rows[+row.dataset.i].section = e.target.value; summary(); } };
  $('palRows').onclick = e => { const d = e.target.closest('[data-del]'); if (!d) return; sync(); rows.splice(+d.dataset.del, 1); drawEdit(); };
  $('palSave').onclick = saveNew;
  summary();
}
function sync(){ box.querySelectorAll('.palrow').forEach(row => { const r = rows[+row.dataset.i]; if (!r) return; r.name = row.querySelector('[data-f="name"]').value; r.section = row.querySelector('[data-f="section"]').value; }); }
function summary(){
  const use = rows.filter(r => r.section !== 'skip'), n = s => use.filter(r => r.section === s).length, neu = n('light') + n('medium') + n('dark') + n('neutral');
  $('palSum').textContent = rows.length ? `${n('best')} best, ${neu} neutrals, ${n('avoid')} to avoid${rows.length - use.length ? `, ${rows.length - use.length} left out` : ''}` : '';
  const w = [];
  if (rows.length && n('best') < 6) w.push('A palette needs at least 6 best colours.');
  if (rows.length && !neu) w.push('No neutrals in the list: the current neutrals are kept.');
  if (rows.length && !n('avoid')) w.push('No colours to avoid in the list: the current ones are kept.');
  const seen = new Set(), dup = use.filter(r => { const k = r.hex.toUpperCase(); if (seen.has(k)) return true; seen.add(k); return false; });
  if (dup.length) w.push(`${dup.length} colour${dup.length > 1 ? 's appear' : ' appears'} twice.`);
  if (use.some(r => !r.name.trim())) w.push('Some colours have no name yet.');
  $('palWarn').className = 'status' + (rows.length && n('best') < 6 ? ' err' : ''); $('palWarn').textContent = w.join(' ');
}
function readList(text){
  const {rows: got, skipped} = P.parseText(text), st = $('palReadSt');
  if (!got.length) { st.className = 'status err'; st.textContent = 'No colours found. Each line needs a hex code such as #A8412B.'; return; }
  rows = got.map(r => ({...r, name: r.name || P.nameFor(r.hex)})); const keep = text; drawEdit(); $('palText').value = keep;
  $('palReadSt').className = 'status ok'; $('palReadSt').textContent = `${got.length} colours read.${skipped.length ? ` ${skipped.length} line${skipped.length > 1 ? 's' : ''} without a colour skipped.` : ''}`;
}
function pick(accept, cb){ const f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.onchange = () => { if (f.files[0]) cb(f.files[0]); }; f.click(); }
async function fromPicture(file){
  if (picUrl) URL.revokeObjectURL(picUrl);
  picUrl = URL.createObjectURL(file);
  const img = new Image();
  try { await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = picUrl; }); }
  catch (e) { toast('That picture could not be opened. Use a PNG or JPG.'); picUrl = null; return; }
  const found = P.detectSwatches(img);
  rows = found.map(b => ({name: P.nameFor(b.hex), hex: b.hex, section: 'best'}));
  drawEdit();
  $('palPicSt').className = found.length ? 'status ok' : 'status err';
  $('palPicSt').textContent = found.length ? `${found.length} colour blocks found. Set each one’s group below (Best, a neutral or Avoid).` : 'No colour blocks were found in that picture. Paste the list instead, or ask Claude to read it.';
}
async function askClaude(){
  const text = `I am a personal colour consultant. I have attached a picture of my updated ${A.disp(season)} palette. List every colour in the picture, one per line, in exactly this format:\nSection | Colour name | #HEX\nSection is one of: Best, Light neutral, Medium neutral, Dark neutral, Avoid. Copy the names exactly as written in the picture, and use the printed colour codes when there are any. Put all the lines in one code block and write nothing else.`;
  const copied = await ST().copyText(text);
  A.openLink(`https://claude.ai/new?q=${encodeURIComponent(text)}`, 'Open Claude');
  $('palReadSt').className = 'status'; $('palReadSt').textContent = 'In Claude, attach the palette picture and send. Then paste Claude’s reply into the box above and click Read the list.';
  if (!copied) toast('Claude is opening with the request written in.');
}
async function saveNew(){
  sync();
  const use = rows.filter(r => r.section !== 'skip' && HEX.test(r.hex));
  if (use.filter(r => r.section === 'best').length < 6) { summary(); toast('A palette needs at least 6 best colours.'); return; }
  const {pal} = P.fromRows(use.map(r => ({...r, name: r.name.trim() || P.nameFor(r.hex)})), season);
  if (!pal) { toast('That palette could not be saved.'); return; }
  const btn = $('palSave'); btn.disabled = true;
  try {
    const {kept} = await P.save(season, pal, {keepClients: $('palKeep').checked});
    rows = null; if (picUrl) { URL.revokeObjectURL(picUrl); picUrl = null; }
    done(`New ${A.disp(season)} palette saved.${kept ? ` ${kept} client${kept > 1 ? 's' : ''} made before keep${kept > 1 ? '' : 's'} the old colours.` : ''}`);
  } catch (e) { btn.disabled = false; toast(e.message || 'That palette could not be saved.'); }
}
function done(msg){ onSaved(); drawView(); A.renderSaved(false); if (!$('report').hidden && A.rec) A.openReportKeepScroll(); toast(msg); }

/* ---------- on a report that keeps an older palette ---------- */
function note(){
  const el = $('palNote'), rec = A.rec; if (!el) return;
  const key = p => { const f = P.flat(p); return [...f.best, ...f.neutrals, ...f.avoid].map(c => c.hex).join(); }, old = rec && rec.palette && rec.palette.best && rec.palette.best.length && key(P.forClient(rec)) !== key(P.current(rec.season));
  el.hidden = !old; if (!old) return;
  el.innerHTML = `This report keeps the ${esc(A.disp(rec.season))} palette ${rec.name ? esc(rec.name) + ' was given' : 'it was made with'}${rec.palette.at ? ` (${esc(when(rec.palette.at))})` : ''}. <button class="btn small" id="palNewest" type="button">Use the newest palette</button>`;
  $('palNewest').onclick = () => { delete A.rec.palette; A.touch(); A.openReportKeepScroll(); toast('This report now uses the newest palette.'); };
}

window.PALUI = {draw, note, get season(){ return season; }, set season(v){ season = v; rows = null; }};
})();
