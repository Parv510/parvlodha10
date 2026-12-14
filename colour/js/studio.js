/* Colour Studio: the studio tools around the report.
   Ask Claude, Pinterest pictures, slide tools (move, hide, add), notes and links, settings, backup, help. */
(function(){
'use strict';
const A = window.__app, CS = window.CS;
const $ = id => document.getElementById(id);
const esc = A.esc, toast = A.toast;
const HEX = /^#[0-9a-f]{6}$/i;
const hexOr = (v, d) => HEX.test(v || '') ? v : d;
const isWeb = u => { if (typeof u !== 'string' || /[\s"'<>]/.test(u)) return false; try { return new URL(u).protocol === 'https:'; } catch (e) { return false; } };
const openTab = (u, label) => A.openLink(u, label);
const slug = t => (t || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'client';
function download(name, text, type){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

/* ---------- names of the report's slides (for the Slides lists) ---------- */
const SLIDES = [['cover','Cover'],['logo','Logo page'],['system','System and season'],['welcome','Welcome'],['inside','Inside your blueprint'],['season','Your season'],['colouring','Your colouring'],['drapes','Your colours on you'],['story','Colour story'],['palette','Colour palette'],['neutrals','Neutrals'],['avoid','Colours to avoid'],['prints1','Prints and patterns'],['prints2','Prints and patterns: examples'],['prints3','Prints to avoid'],['combos','Colour combinations'],['mono','Monochromes: outfits'],['hue','Hue contrast'],['darkn','Dark neutrals'],['lightn','Light neutrals'],['accents','Neutrals and accents'],['nsets0','Neutrals with accent colours 1'],['nsets1','Neutrals with accent colours 2'],['monop','Monochromes: colour pairs'],['comp1','Complementary pairs 1'],['comp2','Complementary pairs 2'],['contrast','Wearing contrast'],['div-tex','Section page: Textures and fabrics'],['fabrics','Textures and fabrics'],['denim','Denim'],['div-hair','Section page: Hair and eye colour'],['hair','Hair colour'],['hair2','Hair colour advice'],['eyewear','Eyewear and lenses'],['div-makeup','Section page: Makeup'],['foundation','Foundation'],['bronzer','Bronzer'],['blush','Blusher'],['mascara','Mascara and liners'],['eyeshadow','Eyeshadow'],['lipsticks','Lipsticks'],['natural','Natural look'],['evening','Evening look'],['pblush','Your blush edit'],['peyes','Your eyeshadow edit'],['plips','Your lipstick edit'],['plips2','Your lips, day to evening'],['div-acc','Section page: Accessories'],['metals','Metals and gemstones'],['jewellery','Metals in jewellery'],['bands','Metal finishes'],['rare1','Rare gemstones: diamond colours'],['rare2','Rare gemstones: yellow and green diamonds'],['rare3','Rare gemstones: champagne and orange diamonds'],['precious','Precious gemstones: emeralds'],['precious2','Precious gemstones: rubies'],['gems','Gemstones'],['gems2','Pearls and moissanite'],['othermetals','Other metals'],['metalcol1','Metal colours 1'],['metalcol2','Metal colours 2'],['metalcol3','Metal colours 3'],['universal','Universal colours'],['beyond','Beyond your palette'],['closing','Closing page'],['end','Back cover']];
const SLIDE_NAME = Object.fromEntries(SLIDES);
const CUSTOM_NAME = {board: 'Inspiration board', pic: 'Picture and text', text: 'Text only'};
function slideName(id){
  if (SLIDE_NAME[id]) return SLIDE_NAME[id];
  const c = (A.rec.custom || []).find(x => x.id === id), el = $('slides').querySelector(`.slide[data-id="${id}"] h1`);
  return (el && el.textContent.trim()) || (c && CUSTOM_NAME[c.type]) || 'Slide';
}

/* ---------- look: app colours and names, report fonts and colours ---------- */
const HEAD_FONTS = {'Baskerville': 'Baskervville,Baskerville,"Libre Baskerville",Georgia,serif', 'Playfair Display': '"Playfair Display",Georgia,serif', 'Cormorant Garamond': '"Cormorant Garamond",Georgia,serif', 'DM Serif Display': '"DM Serif Display",Georgia,serif', 'Marcellus': 'Marcellus,Georgia,serif', 'Jost': '"Jost",Futura,sans-serif'};
const BODY_FONTS = {'Jost': '"Jost",Futura,"Century Gothic","Avenir Next",sans-serif', 'Poppins': 'Poppins,"Avenir Next",sans-serif', 'Lato': 'Lato,"Avenir Next",sans-serif', 'Montserrat': 'Montserrat,"Avenir Next",sans-serif', 'Nunito Sans': '"Nunito Sans","Avenir Next",sans-serif', 'Libre Baskerville': '"Libre Baskerville",Georgia,serif'};
const WEB_FONT = {'Playfair Display': 'Playfair+Display:ital,wght@0,400;0,600;1,400', 'Cormorant Garamond': 'Cormorant+Garamond:ital,wght@0,400;0,600;1,400', 'DM Serif Display': 'DM+Serif+Display:ital@0;1', 'Marcellus': 'Marcellus', 'Poppins': 'Poppins:wght@300;400;500;600', 'Lato': 'Lato:wght@300;400;700', 'Montserrat': 'Montserrat:wght@300;400;500;600', 'Nunito Sans': 'Nunito+Sans:wght@300;400;600'};
function loadFont(name){
  if (!WEB_FONT[name] || document.querySelector(`link[data-font="${name}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.font = name; l.href = `https://fonts.googleapis.com/css2?family=${WEB_FONT[name]}&display=swap`; document.head.appendChild(l);
}
/* the text colour (white or deep ink) that reads best on a colour, by WCAG contrast */
function lum(hex){ return [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0); }
function inkOn(hex, light = '#ffffff', dark = '#241338'){ const L = lum(hex); return (1.05 / (L + 0.05)) >= ((L + 0.05) / (lum(dark) + 0.05)) ? light : dark; }
function applyLook(){
  const s = Settings.get(), root = document.documentElement.style;
  const accent = hexOr(s.accent, '#E8508A'), rail = hexOr(s.railColor, '#4B2A7B');
  root.setProperty('--accent', accent); root.setProperty('--accent-ink', inkOn(accent));
  root.setProperty('--paper', hexOr(s.paper, '#FFFFFF'));
  root.setProperty('--rail', rail); root.setProperty('--rail-ink', inkOn(rail, '#ffffff'));
  root.setProperty('--fs', ({small: '14px', medium: '15.5px', large: '17px'})[s.textSize] || '15.5px');
  $('appName').textContent = s.appName || 'Version 2.0 Colour Studio'; $('appTag').textContent = s.appTagline || '';
  document.title = s.appName || 'Version 2.0 Colour Studio';
  $('appLogo').src = window.REPORT.safeSrc(s.logo) && /^data:/.test(s.logo) ? s.logo : 'assets/logo.png';
  $('madeBy').textContent = s.madeBy ? `Made by ${s.madeBy}` : ''; $('madeBy').hidden = !s.madeBy;
  const f = $('featureLink'), mail = (s.featureEmail || '').trim();
  f.hidden = !/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(mail);
  if (!f.hidden) f.href = `mailto:${mail}?subject=${encodeURIComponent('Feature idea for ' + (s.appName || 'Version 2.0 Colour Studio'))}`;
  /* report style */
  loadFont(s.headFont); loadFont(s.bodyFont);
  root.setProperty('--rh', HEAD_FONTS[s.headFont] || HEAD_FONTS.Baskerville);
  root.setProperty('--rb', BODY_FONTS[s.bodyFont] || BODY_FONTS.Jost);
  root.setProperty('--rt', hexOr(s.titleColor, '#5B4033'));
}

/* ---------- the open client's steps and menu shortcuts ---------- */
function go(where){ if (!A.rec) return; if (where === 'report') { A.openReport(); A.saveNow(true); } else A.show('analysis'); }
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });
document.querySelectorAll('.modal [data-close]').forEach(b => b.onclick = () => b.closest('.modal').hidden = true);
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; hideMenus(); document.querySelectorAll('.modal:not([hidden])').forEach(m => { if (m.id === 'camModal') $('camClose').click(); else m.hidden = true; }); });

/* ---------- Notes & links tab ---------- */
function renderNotes(){
  const rec = A.rec, el = $('tab-notes'); if (!rec || !el) return;
  rec.links = rec.links || {};
  el.innerHTML = `<div class="form" style="margin-top:0">
    <label class="field"><span>Private notes about this client</span><textarea id="nNotes" rows="6" placeholder="Anything you want to remember: what they liked, what to bring next time. Notes are not printed in the report.">${esc(rec.notes || '')}</textarea></label>
    <label class="field"><span>Pinterest board for this client</span><div class="inline"><input id="nPin" placeholder="Paste the board's web address" value="${esc(rec.links.pinterest || '')}"><button class="btn" id="nPinOpen">Open board</button></div></label>
    <label class="field"><span>Claude chat link for this client</span><div class="inline"><input id="nClaude" placeholder="Paste the chat's web address" value="${esc(rec.links.claude || '')}"><button class="btn" id="nClaudeOpen">Open saved chat</button></div></label>
    <div class="actions" style="margin-top:0"><button class="btn primary" id="nAsk">Ask Claude</button><button class="btn" id="nPinFind">Find ideas on Pinterest</button></div></div>`;
  $('nNotes').oninput = e => { rec.notes = e.target.value; A.touch(); };
  $('nPin').oninput = e => { rec.links.pinterest = e.target.value.trim(); A.touch(); };
  $('nClaude').oninput = e => { rec.links.claude = e.target.value.trim(); A.touch(); };
  $('nPinOpen').onclick = () => isWeb(rec.links.pinterest) ? openTab(rec.links.pinterest) : toast('Paste the board’s web address first (it starts with https://).');
  $('nClaudeOpen').onclick = openSavedChat;
  $('nAsk').onclick = openClaude;
  $('nPinFind').onclick = () => openTab(pinUrl(`${rec.season} outfit colour palette`));
}
function openSavedChat(){ const u = A.rec.links && A.rec.links.claude; isWeb(u) ? openTab(u) : toast('Paste the chat’s web address first (it starts with https://).'); }

/* ---------- Ask Claude ---------- */
const sign = v => (v >= 0 ? '+' : '') + v.toFixed(1);
function clientBrief(task){
  const rec = A.rec, V = A.V, s = Settings.get(), P = A.seasonPalette(rec.season), a = rec.answers || {};
  const list = arr => arr.map(c => `${c.name} ${c.hex}`).join(', ');
  const L = [];
  L.push(`Context: I am a personal colour consultant (${s.by}; ${s.tagline}). I use the 12-season colour system. In my reports I call the Soft seasons “Toned”.`);
  L.push('', `Client: ${rec.name}`);
  const others = V.result ? V.result.ranked.filter(x => x.name !== rec.season).slice(0, 2).map(x => `${A.disp(x.name)} ${x.match}%`).join(', ') : '';
  L.push(`Season: ${A.disp(rec.season)}${A.disp(rec.season) !== rec.season ? ` (${rec.season})` : ''}, ${V.result && V.result.season === rec.season ? 'suggested by my photo analysis' : 'chosen by me'}${others ? `. Next closest: ${others}` : ''}.`);
  if (V.colors) L.push(`Colouring measured from the photo: ${['skin','eyes','hair'].map(k => `${k} ${CS.lab2hex(V.colors[k])} (${CS.describe(k, V.colors[k])})`).join('; ')}.`);
  if (V.axes) L.push(`Scores from -2 to +2: temperature ${sign(V.axes.temperature)} (cool to warm), value ${sign(V.axes.value)} (deep to light), clarity ${sign(V.axes.clarity)} (soft to bright).`);
  const about = [a.work && `work: ${a.work}`, (a.words || []).length && `personality: ${a.words.join(', ')}`, (a.likes || []).length && `style: ${a.likes.join(', ')}`, a.textiles && `favourite fabrics: ${a.textiles}`, a.occasions && `dresses for: ${a.occasions}`].filter(Boolean);
  if (about.length) L.push(`About the client: ${about.join('; ')}.`);
  if ((rec.notes || '').trim()) L.push(`My notes: ${rec.notes.trim()}`);
  L.push('', `Best colours: ${list(P.best)}`, `Neutrals: ${list(P.neutrals)}`, `Colours to avoid: ${list(P.avoid)}`);
  if (isWeb(rec.links && rec.links.pinterest)) L.push(`Pinterest board: ${rec.links.pinterest}`);
  if (task) L.push('', `What I need: ${task}`);
  return L.join('\n');
}
function openClaude(){
  const rec = A.rec; if (!rec) return;
  $('clName').textContent = rec.name; $('clQuestion').value = ''; $('clLink').value = (rec.links && rec.links.claude) || ''; $('clBack').value = ''; $('clApplied').textContent = '';
  const tasks = Settings.get().claudeTasks || [];
  $('clTasks').innerHTML = tasks.map((t, i) => `<button data-i="${i}">${esc(t.label)}</button>`).join('');
  $('clTasks').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('clTasks').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('clQuestion').value = tasks[+b.dataset.i].text; $('clQuestion').focus(); };
  $('claudeModal').hidden = false;
}
async function copyText(t){ try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } }
$('clOpen').onclick = async () => {
  const brief = clientBrief($('clQuestion').value.trim() || 'Help me with this client. Start by asking me what I would like to work on.');
  const copied = await copyText(brief), q = encodeURIComponent(brief), fits = q.length < 7000;
  openTab(fits ? `https://claude.ai/new?q=${q}` : 'https://claude.ai/new');
  toast(fits ? (copied ? 'Claude is opening. If the message box is empty, press ⌘V to paste the client brief.' : 'Claude is opening with the client brief.')
    : copied ? 'The brief is long, so it was copied instead: press ⌘V in Claude’s message box.' : 'The brief is too long to send this way. Use “Download client file” and attach it in Claude.');
};
$('clCopy').onclick = async () => toast(await copyText(clientBrief($('clQuestion').value.trim())) ? 'Client brief copied.' : 'Copying is blocked in this browser. Use “Download client file” instead.');
$('clFile').onclick = () => {
  const rec = A.rec, plain = h => String(h).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
  const edits = Object.entries(rec.edits || {}).map(([k, v]) => `- ${k}: ${plain(v)}`).join('\n');
  const data = {name: rec.name, season: rec.season, seasonChosenByConsultant: !!rec.seasonLocked, answers: rec.answers, notes: rec.notes || '', links: rec.links || {}, hiddenSlides: Object.keys(rec.hidden || {}).filter(k => rec.hidden[k]), addedSlides: (rec.custom || []).map(c => c.type), created: new Date(rec.created).toISOString(), updated: new Date(rec.updated).toISOString()};
  const md = `# ${rec.name}: colour brief\n\n${clientBrief($('clQuestion').value.trim())}\n\n## Report text I rewrote\n\n${edits || 'None yet.'}\n\n## Data\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\`\n`;
  download(`${slug(rec.name)}-colour-brief.md`, md, 'text/markdown');
  toast('Client file downloaded. Photos are not included.');
};
$('clLink').oninput = e => { const rec = A.rec; rec.links = rec.links || {}; rec.links.claude = e.target.value.trim(); A.touch(); if ($('nClaude')) $('nClaude').value = rec.links.claude; };
$('clSaved').onclick = openSavedChat;
$('askClaudeA').onclick = openClaude; $('askClaudeR').onclick = openClaude;

/* ---------- the whole report to Claude, and Claude's changes back ---------- */
/* every editable piece of report text as "[code] text"; only <b>, <i> and <br> are kept */
function reportTexts(){
  const t = document.createElement('template'); t.innerHTML = A.reportHTML();
  const out = [];
  t.content.querySelectorAll('section.slide').forEach(sl => sl.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k; if (!/^[\w.-]{1,60}$/.test(k) || out.some(o => o.k === k)) return;
    const h = R().cleanEdit(el.innerHTML).replace(/<(\/?)(strong)>/g, '<$1b>').replace(/<(\/?)(em)>/g, '<$1i>').replace(/<\/?u>/g, '').replace(/\s*\n\s*/g, ' ').trim();
    const plain = h.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');   // Claude reads plain characters, not codes
    if (plain.replace(/<[^>]+>/g, '').trim()) out.push({k, slide: sl.dataset.id, h: plain});
  }));
  return out;
}
function wholeReportPrompt(ask){
  const rec = A.rec, texts = reportTexts();
  return [
    `I am preparing a personal colour analysis report for my client ${rec.name}. Below are the client's details, then every piece of text in the report.`,
    `Each line starts with a code in square brackets, such as [welcome.p1]. Text may use <b>bold</b>, <i>italic</i> and <br> for a line break.`,
    '',
    'How to reply when I ask for changes:',
    '- Write ONLY the lines you changed, one per line, each starting with its exact code in square brackets, then the full new text.',
    '- Keep every code exactly as it is. Do not add new codes. Do not number the lines or put them in a table.',
    '- Use only <b>, <i> and <br> for formatting. Keep each piece about as long as the original so it still fits on its slide.',
    '- Write in British English, warm and polished, in my voice as the consultant.',
    '- Put the changed lines inside one code block so I can copy them in one go.',
    '',
    ask ? `What I want changed: ${ask}` : 'First, ask me what I would like to change.',
    '',
    '=== CLIENT ===',
    clientBrief(''),
    '',
    `=== REPORT TEXT (${texts.length} pieces) ===`,
    ...texts.map(t => `[${t.k}] ${t.h}`),
  ].join('\n');
}
$('clWhole').onclick = async () => {
  const rec = A.rec; if (!rec) return;
  const text = wholeReportPrompt($('clQuestion').value.trim());
  const copied = await copyText(text);
  download(`${slug(rec.name)}-report-for-claude.txt`, text, 'text/plain');
  openTab('https://claude.ai/new');
  toast(copied ? 'Report copied. In Claude, press ⌘V (Ctrl+V on Windows) and send. A copy was also downloaded.' : 'Copying is blocked here: attach the downloaded “report for Claude” file in Claude instead.');
};
/* read Claude's reply: lines that start with [code], and the lines straight after one belong to it.
   When the paste has a code block, only the lines inside it count (Claude's remarks around it are left out),
   and a blank line inside it starts a new paragraph of the same piece. Without a code block (for example
   when only the block's contents were copied), a blank line ends the piece. */
function parseClaudeReply(raw){
  const lines = String(raw || '').replace(/\r/g, '').split('\n'), out = [], fenced = lines.some(l => /^\s*```/.test(l));
  let cur = null, inside = !fenced, gap = false;
  for (let line of lines) {
    if (/^\s*```/.test(line)) { inside = !inside; cur = null; gap = false; continue; }
    if (!inside) { cur = null; continue; }
    line = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+(?=\*{0,2}\[)/, '');           // "- [code]" or "1. [code]"
    const m = /^\s*\*\*\[([\w.-]{1,60})\](?:\s*\*\*\s*[:\-–]?|\s*[:\-–]\s*\*\*)\s*(.*)$/.exec(line)   // **[code]** text, **[code]:** text
      || /^\s*\[([\w.-]{1,60})\]\s*[:\-–]?\s*(.*)$/.exec(line);                                       // [code] text
    if (m) { cur = {k: m[1], t: m[2]}; out.push(cur); gap = false; }
    else if (cur && line.trim()) { cur.t += (gap ? '<br><br>' : '<br>') + line.trim(); gap = false; }
    else if (cur && fenced) gap = true;
    else cur = null;
  }
  return out.map(o => ({k: o.k, h: R().cleanEdit(o.t.trim()
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\n]+)\*(?=[^*\w]|$)/g, '$1<i>$2</i>'))
    .replace(/^(?:\s|<br>)+|(?:\s|<br>)+$/g, '')})).filter(o => o.h.replace(/<[^>]+>/g, '').trim());
}
let lastApply = null;
$('clApply').onclick = () => {
  const rec = A.rec, st = $('clApplied'); if (!rec) return;
  const got = parseClaudeReply($('clBack').value);
  if (!got.length) { st.className = 'status err'; st.textContent = 'No changes found. Paste the lines that start with a code such as [welcome.p1].'; return; }
  const known = new Set(reportTexts().map(t => t.k)), before = {}, after = {}, skipped = [];
  let n = 0;
  got.forEach(({k, h}) => {
    if (!known.has(k)) { skipped.push(k); return; }
    if (!(k in before)) before[k] = Object.prototype.hasOwnProperty.call(rec.edits, k) ? rec.edits[k] : undefined;
    rec.edits[k] = h; after[k] = h; n++;
  });
  if (!n) { st.className = 'status err'; st.textContent = `None of those codes are in this report (${skipped.slice(0, 4).map(k => '[' + k + ']').join(', ')}). Check that the reply is for ${rec.name}.`; return; }
  lastApply = {id: rec.id, name: rec.name, before, after};
  if (!$('report').hidden) A.openReportKeepScroll(); A.touch();
  st.className = 'status ok';
  st.innerHTML = `Changed ${n} piece${n > 1 ? 's' : ''} of text${skipped.length ? `; skipped ${skipped.length} code${skipped.length > 1 ? 's' : ''} not in this report` : ''}. <button class="btn small" id="clUndo" type="button">Undo</button>`;
  $('clUndo').onclick = () => {
    if (!lastApply) return;
    if (!A.rec || lastApply.id !== A.rec.id) { st.className = 'status err'; st.textContent = `Open ${lastApply.name} again to undo these changes.`; return; }
    let kept = 0;   // a piece rewritten by hand since then keeps the hand edit
    Object.entries(lastApply.before).forEach(([k, v]) => {
      if (A.rec.edits[k] !== lastApply.after[k]) { kept++; return; }
      if (v === undefined) delete A.rec.edits[k]; else A.rec.edits[k] = v;
    });
    lastApply = null; if (!$('report').hidden) A.openReportKeepScroll(); A.touch();
    st.className = 'status'; st.textContent = 'Claude’s changes were undone.' + (kept ? ` ${kept} piece${kept > 1 ? 's' : ''} you changed by hand afterwards ${kept > 1 ? 'were' : 'was'} kept.` : '');
  };
};

/* ---------- Pinterest ---------- */
function pinUrl(q){ const extra = (Settings.get().pinWords || '').trim(); return 'https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(`${q} ${extra}`.trim()); }
function pinQuery(key){
  const rec = A.rec, season = rec.season, best = A.seasonPalette(season).best;
  let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const two = `${best[h % best.length].name} ${best[(h >>> 5) % best.length].name}`.toLowerCase();
  if (/^(welcome|story|season|inside)\./.test(key)) return `${season} colour palette aesthetic`;
  if (/^pr\d\./.test(key)) return `${two} print fabric`;
  if (/^fab\./.test(key)) return `${two} fabric texture`;
  if (/^acc\./.test(key)) return `${two} jewellery accessories`;
  if (/^(natural|evening)\./.test(key)) return `${season} makeup look`;
  if (/^c_/.test(key)) return `${season} outfit inspiration`;
  return `${two} outfit`;
}

/* ---------- pictures in the report: upload, paste, link, Pinterest, drag and drop ---------- */
let addAfter = null;   // the slide a new slide goes after
let cur = null;   // the picture slot the menu is open for; ⌘V goes here
function hideMenus(){ $('slotMenu').hidden = true; $('addMenu').hidden = true; addAfter = null; }
function placeMenu(menu, x, y){ menu.hidden = false; const w = menu.offsetWidth, h = menu.offsetHeight; menu.style.left = Math.max(8, Math.min(x, window.scrollX + document.documentElement.clientWidth - w - 8)) + 'px'; menu.style.top = Math.max(8, Math.min(y, window.scrollY + window.innerHeight - h - 8)) + 'px'; }
function setPicture(rec, key, src, msg){
  rec.images[key] = src;
  if (A.rec === rec) { if (!$('report').hidden) A.openReportKeepScroll(); A.touch(); toast(msg || 'Picture changed.'); }
  else { A.saveNow(true, rec); toast(`Picture saved to ${rec.name}’s report.`); }
}
const loadImg = (url, cors) => new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('load')); i.src = url; });
async function useLink(key, url){
  const rec = A.rec; url = (url || '').trim();
  if (!isWeb(url)) { toast('That is not a picture link. It should start with https://'); return; }
  if (/pinterest\.[a-z.]+\/pin\//i.test(url) || /pin\.it\//i.test(url)) {   // a pin's address: look up its picture
    const L = window.PINFIND && window.PINFIND.parseLink(url);
    if (L && L.type === 'pin') { try { const r = await fetch(`https://widgets.pinterest.com/v3/pidgets/pins/info/?pin_ids=${L.id}`, {credentials: 'omit'}), d = await r.json(), p = d && d.status === 'success' && window.PINFIND.toPin((d.data || [])[0]); if (p) { url = p.big.replace('/564x/', '/736x/'); } else throw new Error('pin'); } catch (e) { toast('That pin could not be opened. On Pinterest, right-click the picture, choose “Copy image”, then paste it here.'); return; } }
    else { toast('That is a short Pinterest link. Open it, copy the full address from the browser bar, and paste that here.'); return; }
  }
  try {   // keep a copy inside the client's file when the website allows it; otherwise show it from the web (Pinterest never allows it)
    if (/^https:\/\/i\.pinimg\.com\//.test(url)) throw new Error('no copy');
    const img = await loadImg(url, true), k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    setPicture(rec, key, c.toDataURL('image/jpeg', 0.9));
  } catch (e) {
    try { await loadImg(url, false); setPicture(rec, key, new URL(url).href, 'Picture added from the web. It needs the internet to show, so copy and paste the picture instead if you want to keep it for good.'); }
    catch (e2) { toast('That link did not open as a picture. Try “Copy image” and paste instead.'); }
  }
}
async function useBlob(key, blob){ const rec = A.rec; try { setPicture(rec, key, await A.fileToDataURL(new File([blob], 'picture', {type: blob.type || 'image/png'}), 1400)); } catch (e) { toast(e.message || 'That picture could not be used.'); } }
/* ticks on the consultant's own pictures: click to change them while editing */
$('slides').addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.badge[data-mark]'); if (!b || !$('editMode').checked) return;
  e.stopPropagation(); e.preventDefault();
  const order = ['great', 'ok', 'poor', ''], next = order[(order.indexOf(b.dataset.m || '') + 1) % order.length], rec = A.rec;
  rec.marks = rec.marks || {}; rec.marks[b.dataset.mark] = next;
  b.dataset.m = next; b.classList.toggle('none', !next); b.innerHTML = next ? window.ART.ICON[next] : '';
  A.touch(); toast({great: 'Tick: harmonious', ok: 'Pink tick: good with care', poor: 'Cross: less harmonious', '': 'Tick removed'}[next]);
}, true);
$('slides').addEventListener('click', e => {
  const slot = e.target.closest('.slot'); if (!slot || !$('editMode').checked) return;
  hideMenus(); cur = slot.dataset.slot;
  $('slotMenu').querySelector('[data-act="restore"]').hidden = !A.rec.images[cur];
  placeMenu($('slotMenu'), e.clientX + window.scrollX + 6, e.clientY + window.scrollY + 6); e.stopPropagation();
});
$('slotMenu').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const key = cur, act = b.dataset.act; $('slotMenu').hidden = true;
  const rec = A.rec;
  if (act === 'upload') A.pickFile(u => setPicture(rec, key, u), 1400);
  else if (act === 'pin') { if (window.PINFIND) window.PINFIND.open(key); else { openTab(pinUrl(pinQuery(key))); toast('On Pinterest, right-click a picture and choose “Copy image”. Then come back and press ⌘V.'); } }
  else if (act === 'link') { const u = await A.askText('Paste the picture’s web address (right-click a picture and choose “Copy image address”):', {ok: 'Use picture', placeholder: 'https://'}); if (u) useLink(key, u); }
  else if (act === 'restore') { delete A.rec.images[key]; A.openReportKeepScroll(); A.touch(); toast('The original picture is back.'); }
  else if (act === 'paste') {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const t = it.types.find(x => x.startsWith('image/')); if (t) { await useBlob(key, await it.getType(t)); return; } }
      const text = await navigator.clipboard.readText().catch(() => '');
      if (isWeb(text.trim())) useLink(key, text); else toast('There is no picture on the clipboard yet. Copy one first, then try again.');
    } catch (err) { toast('Press ⌘V now to paste the picture you copied.'); }
  }
};
document.addEventListener('paste', e => {
  const finder = window.PINFIND && window.PINFIND.key, key = finder || cur;   // the Pinterest finder's picture while it is open
  if (!key || $('report').hidden || !$('editMode').checked) return;
  if (e.target.closest && e.target.closest('[data-k], input, textarea')) return;   // ordinary text pasting
  const cd = e.clipboardData; if (!cd) return;
  const file = [...cd.files].find(f => f.type.startsWith('image/'));
  if (file) { e.preventDefault(); if (finder) $('pinModal').hidden = true; useBlob(key, file); return; }
  const text = (cd.getData('text/plain') || '').trim();
  if (finder && window.PINFIND.parseLink(text)) { e.preventDefault(); $('pfLink').value = text; $('pfShow').click(); return; }
  if (isWeb(text)) { e.preventDefault(); if (finder) $('pinModal').hidden = true; useLink(key, text); }
});
document.addEventListener('click', e => { if (!e.target.closest('.menu')) hideMenus(); if (!e.target.closest('.slot, .menu')) cur = null; });
const slotAt = e => $('editMode').checked ? e.target.closest && e.target.closest('.slot') : null;
$('slides').addEventListener('dragover', e => { const s = slotAt(e); if (!s) return; e.preventDefault(); s.classList.add('drop'); });
$('slides').addEventListener('dragleave', e => { const s = e.target.closest && e.target.closest('.slot'); if (s) s.classList.remove('drop'); });
['dragover', 'drop'].forEach(t => document.addEventListener(t, e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); }));
$('slides').addEventListener('drop', e => {
  const s = slotAt(e); if (!s) return; e.preventDefault(); s.classList.remove('drop');
  const key = s.dataset.slot, dt = e.dataTransfer, file = [...dt.files].find(f => f.type.startsWith('image/'));
  if (file) { useBlob(key, file); return; }
  const m = /<img[^>]+src="([^"]+)"/i.exec(dt.getData('text/html') || ''), url = (m && m[1].replace(/&amp;/g, '&')) || (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split('\n')[0];
  if (url) useLink(key, url); else toast('That could not be used as a picture.');
});

/* ---------- slide tools: move, hide, add, delete ---------- */
function wraps(){ return [...$('slides').querySelectorAll('.slide-wrap')]; }
function decorate(){
  const rec = A.rec; if (!rec) return;
  const all = wraps(); let n = 0, last = null;
  all.forEach((w, i) => {
    const s = w.querySelector('.slide'), id = s.dataset.id, hidden = s.classList.contains('is-hidden'), custom = id.startsWith('c_');
    w.dataset.id = id; w.classList.toggle('is-hidden', hidden); w.classList.remove('last-vis');
    const num = w.querySelector('.num'); if (num) num.textContent = hidden ? '' : ++n;
    if (!hidden) last = w;
    let t = w.querySelector('.stools'); if (!t) { t = document.createElement('div'); t.className = 'stools'; w.appendChild(t); }
    t.innerHTML = `<button data-act="up" ${i === 0 ? 'disabled' : ''}>Move up</button><button data-act="down" ${i === all.length - 1 ? 'disabled' : ''}>Move down</button><button data-act="hide">${hidden ? 'Show' : 'Hide'}</button><button data-act="add">Add slide</button>${custom ? '<button data-act="del">Delete</button>' : ''}`;
  });
  if (last) last.classList.add('last-vis');
}
$('slides').addEventListener('click', async e => {
  const b = e.target.closest('.stools button'); if (!b) return; e.stopPropagation(); hideMenus();
  const rec = A.rec, w = b.closest('.slide-wrap'), id = w.dataset.id, ids = wraps().map(x => x.dataset.id), i = ids.indexOf(id), act = b.dataset.act;
  if (act === 'up' || act === 'down') {
    const j = act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]]; rec.order = ids;
    const top = w.getBoundingClientRect().top; A.openReport(); A.touch();
    const nw = $('slides').querySelector(`.slide-wrap[data-id="${id}"]`); if (nw) window.scrollTo(0, window.scrollY + nw.getBoundingClientRect().top - top);
  } else if (act === 'hide') {
    rec.hidden = rec.hidden || {}; rec.hidden[id] = !w.classList.contains('is-hidden'); A.openReportKeepScroll(); A.touch();
  } else if (act === 'add') {
    addAfter = id; const r = b.getBoundingClientRect(); placeMenu($('addMenu'), window.scrollX + r.left - 120, window.scrollY + r.bottom + 6);
  } else if (act === 'del') {
    if (!(await A.ask('Delete this slide and its pictures and text?', {ok: 'Delete', danger: true}))) return;
    rec.custom = (rec.custom || []).filter(c => c.id !== id); if (rec.order) rec.order = rec.order.filter(x => x !== id); if (rec.hidden) delete rec.hidden[id];
    [rec.edits, rec.images].forEach(o => Object.keys(o).forEach(k => { if (k.startsWith(id + '.')) delete o[k]; }));
    A.openReportKeepScroll(); A.touch();
  }
});
$('addMenu').onclick = e => {
  const b = e.target.closest('button'), after = addAfter; if (!b || !after) return; hideMenus();
  const rec = A.rec, id = 'c_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), ids = wraps().map(x => x.dataset.id);
  if (!ids.includes(after)) return;
  rec.custom = rec.custom || []; rec.custom.push({id, type: b.dataset.type});
  ids.splice(ids.indexOf(after) + 1, 0, id); rec.order = ids;
  A.openReport(); A.touch();
  const nw = $('slides').querySelector(`.slide-wrap[data-id="${id}"]`); if (nw) nw.scrollIntoView({block: 'center'});
  toast('Slide added. Click its title, text or pictures to fill it in.');
};

/* the list of all slides for this client */
function renderSlidesList(){
  let n = 0;
  $('slidesList').innerHTML = wraps().map(w => { const off = w.classList.contains('is-hidden'); return `<div class="row ${off ? 'off' : ''}"><input type="checkbox" data-id="${w.dataset.id}" ${off ? '' : 'checked'} aria-label="Include ${esc(slideName(w.dataset.id))}"><button data-jump="${w.dataset.id}">${esc(slideName(w.dataset.id))}</button><small>${off ? '' : ++n}</small></div>`; }).join('');
}
$('slidesBtn').onclick = () => { renderSlidesList(); $('slidesModal').hidden = false; };
$('slidesList').onchange = e => { const c = e.target.closest('input[data-id]'); if (!c) return; const rec = A.rec; rec.hidden = rec.hidden || {}; rec.hidden[c.dataset.id] = !c.checked; A.openReportKeepScroll(); A.touch(); renderSlidesList(); };
$('slidesList').onclick = e => { const j = e.target.closest('[data-jump]'); if (!j) return; $('slidesModal').hidden = true; if (!$('editMode').checked) { $('editMode').checked = true; $('editMode').dispatchEvent(new Event('change')); } const w = $('slides').querySelector(`.slide-wrap[data-id="${j.dataset.jump}"]`); if (w) w.scrollIntoView({block: 'center'}); };

/* ---------- Settings ---------- */
const TABS = [['brand','Branding'],['style','Report style'],['slides','Slides'],['look','App look'],['ai','Claude & Pinterest'],['palettes','Palettes'],['backup','Backup']];
let draft = null, tab = 'brand';
const field = (k, label, o = {}) => `<label class="field ${o.full ? 'full' : ''}"><span>${label}</span>${
  o.options ? `<select data-set="${k}">${o.options.map(([v, l]) => `<option value="${esc(v)}" ${draft[k] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
  : `<input data-set="${k}" ${o.color ? 'type="color"' : ''} value="${esc(o.color ? hexOr(draft[k], o.color).toLowerCase() : draft[k] == null ? '' : draft[k])}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}>`}</label>`;
const fontOpts = o => Object.keys(o).map(n => [n, n]);
function tabHtml(){
  if (tab === 'brand') return `<p class="hint">These appear on every client’s report.</p><div class="form">
    ${field('by', '“By” line on the cover')}${field('tagline', 'Tagline')}${field('title', 'Report title')}${field('system', 'System name')}${field('brand', 'Brand name')}${field('signoff', 'Sign-off name')}${field('closing', 'Closing line')}${field('email', 'Contact email')}${field('phone', 'Contact phone')}
    <div class="field"><span>Logo</span><div class="logoRow"><img id="setLogo" src="${window.REPORT.safeSrc(draft.logo) && /^data:/.test(draft.logo) ? esc(draft.logo) : 'assets/logo.png'}" alt=""><button class="btn" id="setLogoUp" type="button">Upload logo</button><button class="btn ghost" id="setLogoOff" type="button">Use the original</button></div></div></div>`;
  if (tab === 'style') return `<p class="hint">How every report looks. Open a client’s report to see the change straight away.</p><div class="form">
    ${field('coverMode', 'Cover colour', {options: [['auto', 'Pick from each client’s palette'], ['fixed', 'Always use my colour']]})}${field('coverColor', 'My cover colour', {color: '#A0533A'})}
    ${field('titleColor', 'Title colour', {color: '#5B4033'})}${field('divider', 'Section page colour', {color: '#CBB8E6'})}
    ${field('headFont', 'Title font', {options: fontOpts(HEAD_FONTS)})}${field('bodyFont', 'Text font', {options: fontOpts(BODY_FONTS)})}</div>
    <p class="hint">Fonts other than Baskerville and Jost are loaded from Google Fonts, so they need the internet.</p>`;
  if (tab === 'slides') return `<p class="hint">Untick the slides you never use. Every report leaves them out, unless you show one for a client from that report’s Slides list.</p>
    <div class="checks">${SLIDES.map(([id, n]) => `<label><input type="checkbox" data-slide="${id}" ${(draft.hiddenSlides || []).includes(id) ? '' : 'checked'}>${esc(n)}</label>`).join('')}</div>`;
  if (tab === 'look') return `<p class="hint">How this site looks and what it is called.</p><div class="form">
    ${field('appName', 'Site name')}${field('appTagline', 'Line under the name')}
    ${field('accent', 'Button colour', {color: '#000000'})}${field('paper', 'Background colour', {color: '#E8E9EB'})}
    ${field('railColor', 'Menu colour', {color: '#000000'})}${field('textSize', 'Text size', {options: [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]})}
    ${field('madeBy', '“Made by” name in the menu')}${field('featureEmail', 'Email for “Want a feature? Email me”', {ph: 'name@example.com'})}</div>`;
  if (tab === 'ai') return `<p class="hint">Quick tasks shown in the Ask Claude window. The client’s season, colours and details are added for you.</p>
    <div id="taskRows">${(draft.claudeTasks || []).map((t, i) => `<div class="taskrow"><input data-tl="${i}" value="${esc(t.label)}" placeholder="Button name" aria-label="Task name"><textarea data-tt="${i}" rows="2" placeholder="What Claude should do" aria-label="Task wording">${esc(t.text)}</textarea><button class="btn small ghost danger" data-tdel="${i}" type="button">Remove</button></div>`).join('')}</div>
    <button class="btn small" id="taskAdd" type="button">Add a task</button>
    <div class="form" style="grid-template-columns:1fr">${field('pinWords', 'Words added to every Pinterest search', {ph: 'e.g. Indian women outfit', full: true})}</div>`;
  if (tab === 'palettes') return '<div id="palTab"></div>';
  return `<p class="hint">Clients are kept inside this browser on this computer. A backup file holds every client with their photos, pictures and text, plus these settings.</p>
    <div class="actions"><button class="btn primary" id="bkSave" type="button">Download a backup file</button><button class="btn" id="bkLoad" type="button">Bring back from a backup file</button></div>
    <p class="hint" id="bkNote"></p>`;
}
function readTab(){   // copy what is on screen into the draft before switching tabs or saving
  $('setBody').querySelectorAll('[data-set]').forEach(i => draft[i.dataset.set] = i.value);
  if (tab === 'slides') draft.hiddenSlides = [...$('setBody').querySelectorAll('[data-slide]')].filter(c => !c.checked).map(c => c.dataset.slide);
  if (tab === 'ai') draft.claudeTasks = [...$('setBody').querySelectorAll('.taskrow')].map(r => ({label: r.querySelector('[data-tl]').value.trim(), text: r.querySelector('[data-tt]').value.trim()})).filter(t => t.label && t.text);
}
function drawSettings(){
  $('setTabs').innerHTML = TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${esc(l)}</button>`).join('');
  $('setBody').innerHTML = tabHtml();
  if (tab === 'brand') {
    $('setLogoUp').onclick = () => pickLogo(u => { draft.logo = u; $('setLogo').src = u; });
    $('setLogoOff').onclick = () => { draft.logo = ''; $('setLogo').src = 'assets/logo.png'; };
  }
  if (tab === 'ai') {
    $('taskAdd').onclick = () => { readTab(); draft.claudeTasks.push({label: 'New task', text: 'Describe what Claude should do.'}); drawSettings(); };
    $('taskRows').onclick = e => { const d = e.target.closest('[data-tdel]'); if (!d) return; $('setBody').querySelectorAll('[data-set]').forEach(i => draft[i.dataset.set] = i.value); const keep = [...$('setBody').querySelectorAll('.taskrow')].map(r => ({label: r.querySelector('[data-tl]').value, text: r.querySelector('[data-tt]').value})); keep.splice(+d.dataset.tdel, 1); draft.claudeTasks = keep; drawSettings(); };
  }
  if (tab === 'palettes') window.PALUI.draw($('palTab'), livePalettes);
  if (tab === 'backup') { $('bkSave').onclick = backupSave; $('bkLoad').onclick = () => $('fileBackup').click(); }
}
function pickLogo(cb){   // logos keep their transparent background (PNG), at most 500 px
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*';
  f.onchange = async () => { const file = f.files[0]; if (!file) return; const url = URL.createObjectURL(file);
    try { const img = await loadImg(url, false); if (!img.naturalWidth || !img.naturalHeight) throw new Error('size'); const k = Math.min(1, 500 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/png')); }
    catch (e) { toast('That logo could not be opened. Use a PNG or JPG picture.'); } finally { URL.revokeObjectURL(url); } };
  f.click();
}
function livePalettes(){ if (!draft) return; const s = Settings.get(); draft.palettes = s.palettes; draft.paletteHistory = s.paletteHistory; }   // palettes save at once, so Save settings must not undo them
function openSettings(){ draft = JSON.parse(JSON.stringify(Settings.get())); drawSettings(); $('setModal').hidden = false; }
function refreshAfterSettings(){ applyLook(); A.renderSaved(false); if (!$('report').hidden && A.rec) A.openReportKeepScroll(); }
$('navSettings').onclick = openSettings;
$('setClose').onclick = () => $('setModal').hidden = true;
$('setTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; readTab(); tab = b.dataset.t; drawSettings(); };
$('setSave').onclick = () => {
  readTab(); livePalettes();
  try { Settings.set(draft); } catch (e) { toast('Settings could not be saved. The logo may be too large for this browser; try a smaller one.'); return; }
  $('setModal').hidden = true; refreshAfterSettings(); toast('Settings saved.');
};
$('setReset').onclick = async () => {
  if (!(await A.ask('Put every setting back to the original? Your clients and uploaded palettes are not changed.', {ok: 'Reset'}))) return;
  const live = Settings.get();   // uploaded palettes are not settings to reset: they stay
  try { Settings.set({palettes: live.palettes, paletteHistory: live.paletteHistory}); } catch (e) {}
  draft = JSON.parse(JSON.stringify(Settings.get())); drawSettings(); refreshAfterSettings(); toast('Settings are back to the original.');
};

/* ---------- Backup ---------- */
async function backupSave(){
  try { await A.flushSave(); const clients = await Store.all();
    download(`colour-clients-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({app: 'colour-season-finder', version: 3, saved: new Date().toISOString(), settings: Settings.get(), clients}), 'application/json');
    $('bkNote').textContent = `${clients.length} ${clients.length === 1 ? 'client' : 'clients'} saved to the backup file in your Downloads folder.`;
  } catch (e) { toast('The backup could not be made in this browser.'); }
}
/* a client from a backup file is checked field by field: anything unexpected is dropped */
const R = () => window.REPORT;
const str = (v, n = 400) => typeof v === 'string' ? v.slice(0, n) : '';
const pic = v => typeof v === 'string' && R().safeSrc(v) ? v : null;
function cleanClient(c){
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[\w-]{1,64}$/.test(c.id) || typeof c.name !== 'string' || !c.name.trim()) return null;
  const chosen = !!c.chosen;   // season chosen with drapes: the photo is optional
  let face = c.photos && pic(c.photos.face); if (!face || !/^data:/.test(face)) { if (!chosen) return null; face = null; }
  const a = c.answers && typeof c.answers === 'object' ? c.answers : {}, list = v => Array.isArray(v) ? v.filter(x => typeof x === 'string').map(x => x.slice(0, 40)).slice(0, 20) : [];
  const num = v => typeof v === 'number' && isFinite(v) ? v : null;
  const markers = Array.isArray(c.markers) ? c.markers.filter(m => m && ['skin','eyes','hair'].includes(m.group) && num(m.x) != null && num(m.y) != null).map(m => ({id: str(m.id, 20), group: m.group, label: str(m.label, 2), x: m.x, y: m.y, r: num(m.r) || 12, ...(num(m.inner) != null ? {inner: m.inner} : {})})) : null;
  const manual = {}; if (c.manual && typeof c.manual === 'object') ['skin','eyes','hair'].forEach(k => { if (/^#[0-9a-f]{6}$/i.test(c.manual[k] || '')) manual[k] = c.manual[k]; });
  const images = {}; if (c.images && typeof c.images === 'object') Object.keys(c.images).forEach(k => { const p = pic(c.images[k]); if (p && /^[\w.-]{1,60}$/.test(k)) images[k] = p; });
  const edits = {}; if (c.edits && typeof c.edits === 'object') Object.keys(c.edits).forEach(k => { if (typeof c.edits[k] === 'string' && /^[\w.-]{1,60}$/.test(k)) edits[k] = R().cleanEdit(c.edits[k]).slice(0, 5000); });
  const custom = Array.isArray(c.custom) ? c.custom.filter(x => x && /^c_[a-z0-9]{1,24}$/.test(x.id) && ['board','pic','text'].includes(x.type)).map(x => ({id: x.id, type: x.type})) : [];
  const hidden = {}; if (c.hidden && typeof c.hidden === 'object') Object.keys(c.hidden).forEach(k => { if (/^[\w-]{1,40}$/.test(k)) hidden[k] = !!c.hidden[k]; });
  const pinIdeas = {}; if (c.pinIdeas && typeof c.pinIdeas === 'object') Object.keys(c.pinIdeas).slice(0, 200).forEach(k => { const v = c.pinIdeas[k]; if (/^[\w.-]{1,60}$/.test(k) && Array.isArray(v)) { const q = v.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 80)).slice(0, 5); if (q.length) pinIdeas[k] = q; } });
  const marks = {}; if (c.marks && typeof c.marks === 'object') Object.keys(c.marks).forEach(k => { if (/^[\w.-]{1,60}$/.test(k) && ['great','ok','poor',''].includes(c.marks[k])) marks[k] = c.marks[k]; });
  const order = Array.isArray(c.order) ? c.order.filter((x, i, arr) => typeof x === 'string' && /^[\w-]{1,40}$/.test(x) && arr.indexOf(x) === i) : null;
  const season = SEASONS[c.season] ? c.season : null, links = c.links && typeof c.links === 'object' ? c.links : {};
  return {id: c.id, name: str(c.name, 120).trim(), created: num(c.created) || Date.now(), updated: num(c.updated) || Date.now(), saved: true,
    answers: {work: str(a.work), words: list(a.words), likes: list(a.likes), textiles: str(a.textiles), occasions: str(a.occasions)},
    photos: {face, session: c.photos && pic(c.photos.session) && /^data:/.test(c.photos.session) ? c.photos.session : null}, chosen: chosen || undefined,
    markers: markers && markers.length >= 3 ? markers : null, manual, season, seasonLocked: !!(season && (c.seasonLocked || chosen)), scoreVer: num(c.scoreVer) || undefined, seed: num(c.seed) || Math.floor(Math.random() * 1e9),
    edits, images, notes: str(c.notes, 5000), links: {claude: isWeb(links.claude) ? links.claude : '', pinterest: isWeb(links.pinterest) ? links.pinterest : '', canva: window.CANVA && window.CANVA.CANVA_DESIGN.test(links.canva || '') ? links.canva : ''},
    hidden, marks, pinIdeas, palette: window.PALETTES.clean(c.palette) || undefined, order: order && order.length ? order : null, custom,
    thumb: pic(c.thumb) && /^data:/.test(c.thumb) ? c.thumb : null, detected: SEASONS[c.detected] ? c.detected : season, note: str(c.note, 300)};
}
$('fileBackup').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let d;
  try { d = JSON.parse(await file.text()); if (!d || d.app !== 'colour-season-finder' || !Array.isArray(d.clients)) throw new Error('shape'); }
  catch (err) { toast('That file is not a Colour Season Finder backup.'); return; }
  const good = d.clients.map(cleanClient).filter(Boolean), skipped = d.clients.length - good.length;
  if (!good.length) { toast('That backup has no clients that can be brought back.'); return; }
  let have; try { have = new Set((await Store.all()).map(c => c.id)); } catch (err) { toast('Saving is not available in this browser.'); return; }
  const clash = good.filter(c => have.has(c.id)).length, withSettings = d.settings && typeof d.settings === 'object';
  if (!(await A.ask(`Bring back ${good.length} ${good.length === 1 ? 'client' : 'clients'} from this file?${clash ? ` ${clash} already here will be replaced by the copy in the file.` : ''}${withSettings ? ' Your settings will also be replaced by the ones in the file.' : ''}${skipped ? ` ${skipped} damaged ${skipped === 1 ? 'entry' : 'entries'} will be skipped.` : ''}`, {ok: 'Bring back'}))) return;
  await A.flushSave();
  if (A.rec && good.some(c => c.id === A.rec.id)) { A.rec = null; A.show('home'); }   // the open copy is out of date now
  let saved = 0;
  for (const c of good) { try { await Store.save(c); saved++; } catch (err) { break; } }
  let settingsOk = true;
  if (withSettings) { try { const clean = {}; Object.keys(Settings.defaults).forEach(k => { if (k in d.settings) clean[k] = d.settings[k]; }); Settings.set(clean); } catch (err) { settingsOk = false; } draft = JSON.parse(JSON.stringify(Settings.get())); }
  refreshAfterSettings(); A.renderSaved(); if ($('setBody') && tab === 'backup') drawSettings();
  const msg = saved === good.length ? `${saved} ${saved === 1 ? 'client' : 'clients'} brought back.` : `Only ${saved} of ${good.length} clients could be saved: this browser’s storage may be full.`;
  if ($('bkNote')) $('bkNote').textContent = msg + (settingsOk ? '' : ' The settings could not be saved.');
  toast(msg + (settingsOk ? '' : ' The settings could not be saved.'));
};

/* ---------- Help ---------- */
$('navHelp').onclick = () => { $('helpBody').innerHTML = window.HELP_HTML || '<p>The help guide is missing (js/help.js).</p>'; $('helpModal').hidden = false; };

window.STUDIO = {download, refreshAfterSettings, wholeReportPrompt, decorate, renderNotes, applyLook, clientBrief, pinQuery, pinUrl, useLink, slideName, copyText, cleanClient, reportTexts, parseClaudeReply};
applyLook();
})();
