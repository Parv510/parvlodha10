/* Colour Studio: the Pinterest photo finder for report pictures.
   - Suggested searches for each picture, made from the slide, the client's season, palette and answers.
   - Claude's ideas: send the picture list to Claude, paste the reply back, and its searches appear first.
   - Pin and board links: Pinterest's public widget service gives each pin's picture and main colour,
     so a board's pins are ranked by how well they suit the client, and one click puts a pin in the report. */
(function(){
'use strict';
const A = window.__app, CS = window.CS;
const $ = id => document.getElementById(id);
const esc = A.esc, toast = A.toast, ST = () => window.STUDIO;
const openTab = (u, label) => A.openLink(u, label);
const lc = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

let key = null;        // the picture slot the finder is open for
let pins = [];         // pins loaded from a pin, board or profile link, already scored
let shown = '';        // what the pins came from, for the heading

/* ---------- what each picture slot shows ---------- */
const DECK_TOPIC = {denim: 'denim', hair: 'hair', jewellery: 'jewellery', bands: 'ring', rare1: 'diamond', rare2: 'diamond', rare3: 'diamond', precious: 'emerald', precious2: 'ruby', gems: 'gem', gems2: 'pearl', othermetals: 'jewellery', metalcol1: 'jewellery', metalcol2: 'jewellery', metalcol3: 'jewellery'};
const KIND_NAME = {outfit: 'Outfit', print: 'Print', avoidprint: 'Print to avoid', fabric: 'Fabric', hair: 'Hair colour', glasses: 'Glasses', makeup: 'Makeup look', blush: 'Blusher', eyes: 'Eyeshadow', lips: 'Lipstick', mood: 'Mood picture', denim: 'Denim', jewellery: 'Jewellery', ring: 'Ring', diamond: 'Diamond', emerald: 'Emerald', ruby: 'Ruby', gem: 'Gemstone', pearl: 'Pearls', board: 'Inspiration'};
function slotEl(k){ return $('slides').querySelector(`.slot[data-slot="${CSS.escape(k)}"]`); }
function slideOf(k){ const s = slotEl(k) && slotEl(k).closest('section.slide'); return s ? s.dataset.id : ''; }
function labelOf(k){   // the caption printed next to the picture, such as a print, fabric or frame name
  const el = slotEl(k), box = el && el.closest('.ptile, .fab, .frame, .prod, .ap, .by'); if (!box) return '';
  const t = [...box.querySelectorAll('span, b, p, [data-k]')].filter(x => !x.closest('.slot')).map(x => x.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || '';
  return t.slice(0, 60);
}
function kindOf(k, sid){
  if (/^pr2\./.test(k)) return 'print';
  if (/^pr3\./.test(k)) return 'avoidprint';
  if (/^fab\./.test(k)) return 'fabric';
  if (/^hair2\./.test(k)) return 'hair';
  if (/^eye\./.test(k)) return 'glasses';
  if (/^(natural|evening)\./.test(k)) return 'makeup';
  if (/^pb\./.test(k)) return 'blush';
  if (/^pe\./.test(k)) return 'eyes';
  if (/^pl2?\./.test(k)) return 'lips';
  if (/^(welcome|inside|season|story)\./.test(k)) return 'mood';
  if (/^c_[a-z0-9]+\.p\d$/.test(k)) return 'board';
  const m = /^([\w-]+)\.art\d+$/.exec(k); if (m && DECK_TOPIC[m[1]]) return DECK_TOPIC[m[1]];
  return 'outfit';
}
/* words a Pinterest search understands for the season's character */
function character(season){
  const p = (CS.PROTOTYPES || {})[season] || [0, 0, 0], t = p[0], v = p[1], c = p[2];
  return {warm: t > 0.3, cool: t < -0.3, light: v > 0.3, deep: v < -0.3, bright: c > 0.3, soft: c < -0.3,
    tone: [c > 0.3 ? 'bright' : c < -0.3 ? 'muted' : '', t > 0.3 ? 'warm' : t < -0.3 ? 'cool' : '', v > 0.3 ? 'light' : v < -0.3 ? 'deep' : ''].filter(Boolean).join(' ') || 'balanced',
    metal: t > 0.3 ? 'gold' : t < -0.3 ? 'silver' : 'rose gold'};
}
function hashOf(s){ let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
function uniq(list){ const seen = new Set(); return list.map(q => lc(q)).filter(q => q && !seen.has(q) && seen.add(q)); }

/* ---------- suggested searches ---------- */
function suggestions(k){
  const rec = A.rec, season = rec.season || '', sea = lc(season), P = A.seasonPalette(season), ch = character(season);
  const a = rec.answers || {}, sid = slideOf(k), kind = kindOf(k, sid), label = lc(labelOf(k));
  const best = P.best.length ? P.best : [{name: 'neutral'}], h = hashOf(k);
  const col = i => lc(best[(h + i * 7) % best.length].name);
  const neu = P.neutrals.length ? lc(P.neutrals[(h >>> 3) % P.neutrals.length].name) : 'beige';
  const style = lc((a.likes || [])[0] || (a.words || [])[0] || '');
  const occasion = lc((a.occasions || '').split(/[,;/]| and /)[0]);
  const c1 = col(0), c2 = col(1), c3 = col(2);
  const Q = {
    outfit: [`${c1} and ${neu} outfit`, `${sea} outfit`, style && `${style} ${c2} outfit`, occasion && `${occasion} outfit ${c1}`, `${c2} saree`, `${c3} kurta set`, `${ch.tone} colour outfit women`],
    board: [`${sea} outfit inspiration`, `${c1} ${c2} aesthetic`, style && `${style} outfit ${c3}`, `${c1} indian wear`, `${sea} colour palette`],
    print: [label && `${label} print ${c1}`, label && `${label} pattern fabric`, `${c1} ${c2} print dress`, `${ch.tone} print`, `${sea} prints`],
    avoidprint: [label && `${label} print`, label && `${label} pattern`, `harsh high contrast print`],
    fabric: [label && `${label} fabric texture`, label && `${label} ${c1}`, label && `${label} outfit`, `${c1} fabric texture`],
    hair: [`${sea} hair colour`, `${ch.tone} brown hair colour`, `${ch.warm ? 'golden caramel' : ch.cool ? 'ash brown' : 'soft brown'} balayage`, `hair colour for indian skin ${ch.tone}`],
    glasses: [label && `${label} glasses frames`, label && `${label} eyeglasses women`, `${sea} glasses frames`, `${ch.metal} metal glasses frames`],
    makeup: [`${sea} ${/^evening/.test(k) ? 'evening' : 'natural'} makeup look`, `${ch.tone} makeup look`, `${sea} makeup indian skin`, /^evening/.test(k) ? `${c1} smokey eye` : 'no makeup makeup look'],
    blush: [label, label && `${label} swatch`, `${ch.tone} blush`, `${sea} blush`],
    eyes: [label, label && `${label} swatch`, `${ch.tone} eyeshadow palette`, `${sea} eyeshadow look`],
    lips: [label, label && `${label} swatch`, `${ch.tone} lipstick`, `${sea} lipstick shades`],
    mood: [`${sea} aesthetic`, `${sea} colour palette`, `${c1} ${c2} aesthetic`, `${sea} mood board`, `${c1} flowers`],
    denim: [`${sea} denim`, `${ch.light ? 'light wash' : ch.deep ? 'dark wash' : 'mid wash'} denim outfit`, `${ch.warm ? 'vintage' : 'indigo'} denim jacket`],
    jewellery: [`${ch.metal} jewellery`, `${ch.metal} earrings`, `${sea} jewellery`, `${ch.soft ? 'brushed' : 'polished'} ${ch.metal} necklace`],
    ring: [`${ch.metal} ring band`, `${ch.soft ? 'brushed matte' : 'high polish'} ${ch.metal} ring`, `stacked ${ch.metal} rings`],
    diamond: [`coloured diamond ring`, `${ch.warm ? 'champagne' : 'white'} diamond ring`, `${ch.metal} diamond ring`],
    emerald: [`emerald ring ${ch.metal}`, `emerald earrings`, `emerald jewellery indian`],
    ruby: [`ruby ring ${ch.metal}`, `ruby necklace`, `ruby jewellery indian`],
    gem: [`${c1} gemstone ring`, `${c2} gemstone earrings`, `${sea} gemstones`],
    pearl: [`${ch.warm ? 'cream' : 'white'} pearl jewellery`, `pearl earrings ${ch.metal}`, `moissanite ring`],
  };
  const own = (rec.pinIdeas || {})[k] || [];
  return {kind, label, ai: uniq(own), list: uniq(Q[kind] || Q.outfit).filter(q => !own.map(lc).includes(q)).slice(0, 7)};
}

/* ---------- colour match: a pin's main colour against the client's palette ---------- */
function match(hex){
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return {score: 0, label: 'Colour unknown', cls: 'unk'};
  const P = A.seasonPalette(A.rec.season), l = CS.hex2lab(hex);
  const d = c => { const m = CS.hex2lab(c.hex); return Math.hypot(l.L - m.L, l.a - m.a, l.b - m.b); };
  const good = Math.min(...[...P.best, ...P.neutrals].map(d)), bad = P.avoid.length ? Math.min(...P.avoid.map(d)) : 99;
  if (bad + 4 < good && bad < 16) return {score: Math.max(0, 30 - bad), label: 'In the colours to avoid', cls: 'bad'};
  if (good < 12) return {score: 100 - good, label: 'Great colour match', cls: 'great'};
  if (good < 22) return {score: 80 - good, label: 'Good colour match', cls: 'good'};
  return {score: Math.max(1, 50 - good), label: 'Off palette', cls: 'off'};
}
function relevance(p, words){ const t = lc(p.text); return words.reduce((s, w) => s + (w.length > 2 && t.includes(w) ? 1 : 0), 0); }

/* ---------- Pinterest links: pin, board or profile ---------- */
const RESERVED = /^(pin|search|ideas|today|explore|settings|business|_|categories|topics|videos|shop)$/i;
function parseLink(u){
  u = (u || '').trim(); if (/^pin\.it\//i.test(u)) u = 'https://' + u;
  let url; try { url = new URL(u); } catch (e) { return null; }
  if (/(^|\.)pin\.it$/i.test(url.hostname)) return {type: 'short'};
  if (!/(^|\.)pinterest\.[a-z.]+$/i.test(url.hostname)) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'pin' && /^\d{5,25}$/.test(parts[1] || '')) return {type: 'pin', id: parts[1]};
  if (parts.length >= 2 && !RESERVED.test(parts[0])) return {type: 'board', user: parts[0], board: parts[1]};
  if (parts.length === 1 && !RESERVED.test(parts[0])) return {type: 'user', user: parts[0]};
  return null;
}
const W = 'https://widgets.pinterest.com/v3/pidgets/';
async function getJSON(url){
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
  try { const r = await fetch(url, {signal: ctl.signal, credentials: 'omit'}); const d = await r.json().catch(() => null); return d; }
  finally { clearTimeout(t); }
}
function toPin(p){
  const im = p && p.images; if (!im) return null;
  const big = im['564x'] || im['474x'] || im['237x'] || im['236x']; const small = im['237x'] || im['236x'] || big;
  if (!big || !/^https:\/\/i\.pinimg\.com\//.test(big.url)) return null;
  return {id: String(p.id || ''), big: big.url, small: small.url, w: big.width || 1, h: big.height || 1, color: p.dominant_color || '', text: [p.description, p.title, p.board && p.board.name].filter(Boolean).join(' ').slice(0, 300)};
}
async function loadLink(u){
  const L = parseLink(u), st = $('pfStatus');
  if (!L) { st.className = 'status err'; st.textContent = 'That is not a Pinterest link. Paste the address of a pin, a board or a profile.'; return; }
  if (L.type === 'short') { st.className = 'status err'; st.textContent = 'Short pin.it links cannot be opened here. Open the link, then copy the full address from the browser bar.'; return; }
  st.className = 'status'; st.textContent = 'Loading pictures from Pinterest…';
  let d;
  try {
    d = await getJSON(L.type === 'pin' ? `${W}pins/info/?pin_ids=${L.id}` : L.type === 'board' ? `${W}boards/${encodeURIComponent(L.user)}/${encodeURIComponent(L.board)}/pins/` : `${W}users/${encodeURIComponent(L.user)}/pins/`);
  } catch (e) { d = null; }
  const raw = !d || d.status !== 'success' ? null : L.type === 'pin' ? d.data : d.data && d.data.pins;
  if (!raw || !raw.length) {
    st.className = 'status err';
    st.textContent = !d ? 'Pinterest did not answer. Check the internet connection and try again.' : L.type === 'pin' ? 'That pin could not be found. It may be private or deleted.' : 'That board could not be found. Boards must be public, and secret boards cannot be read.';
    return;
  }
  pins = raw.map(toPin).filter(Boolean);
  shown = L.type === 'pin' ? 'This pin' : L.type === 'board' ? `Board “${(d.data.board && d.data.board.name) || L.board}”` : `Pins saved by ${L.user}`;
  st.className = 'status ok'; st.textContent = `${pins.length} picture${pins.length === 1 ? '' : 's'} found.`;
  renderPins();
}

/* ---------- the panel ---------- */
function renderSuggest(){
  const s = suggestions(key), chip = (q, ai) => `<button type="button" class="pfchip${ai ? ' ai' : ''}" data-q="${esc(q)}">${ai ? '<i>Claude</i>' : ''}${esc(q)}</button>`;
  $('pfChips').innerHTML = s.ai.map(q => chip(q, true)).join('') + s.list.map(q => chip(q)).join('');
  return s;
}
function renderPins(){
  const box = $('pfGrid'); if (!pins.length) { box.innerHTML = ''; $('pfPinsHead').hidden = true; return; }
  const s = suggestions(key), words = (s.label + ' ' + s.list.join(' ')).split(/\s+/);
  const avoid = s.kind === 'avoidprint';
  pins.forEach(p => { p.m = match(p.color); p.rel = relevance(p, words); });
  const order = [...pins].sort((x, y) => (avoid ? -1 : 1) * ((y.m.score + y.rel * 6) - (x.m.score + x.rel * 6)));
  $('pfPinsHead').hidden = false;
  $('pfPinsTitle').textContent = `${shown}: ${avoid ? 'least suitable colours first, for the prints to avoid' : 'best colour matches first'}`;
  $('pfFill').hidden = slideSlots().length < 2;
  box.innerHTML = order.map(p => `<button type="button" class="pfpin" data-id="${esc(p.id)}" title="${esc(p.text || 'Pinterest picture')}">
    <img src="${esc(p.small)}" alt="${esc(p.text.slice(0, 80))}" loading="lazy" referrerpolicy="no-referrer" style="aspect-ratio:${p.w}/${p.h}">
    <span class="pfm ${p.m.cls}"><i style="background:${esc(/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#ccc')}"></i>${esc(p.m.label)}</span></button>`).join('');
}
function slideSlots(){ const el = slotEl(key), s = el && el.closest('section.slide'); return s ? [...s.querySelectorAll('.slot[data-slot]')].map(x => x.dataset.slot).filter(k => !/\.art\d+$/.test(k) || k === key) : []; }
function open(k){
  const rec = A.rec; if (!rec || !k) return;
  key = k;
  const s = renderSuggest(), sid = slideOf(k);
  $('pfWhat').textContent = `${ST().slideName(sid)}${s.label ? ': ' + labelOf(k) : ''} (${KIND_NAME[s.kind] || 'Picture'})`;
  $('pfOwn').value = ''; $('pfLink').value = ''; $('pfStatus').textContent = ''; $('pfBack').value = ''; $('pfAiStatus').textContent = '';
  $('pfBoard').hidden = !parseLink((rec.links || {}).pinterest);
  if (pins.length) renderPins();
  $('pinModal').hidden = false;
}
function put(p){
  if (!p || !key) return;
  const k = key, url736 = p.big.replace('/564x/', '/736x/');
  $('pinModal').hidden = true;
  const img = new Image(); img.referrerPolicy = 'no-referrer';
  img.onload = () => ST().useLink(k, url736); img.onerror = () => ST().useLink(k, p.big);
  img.src = url736;
}
$('pfChips').onclick = e => {
  const b = e.target.closest('.pfchip'); if (!b) return;
  openTab(ST().pinUrl(b.dataset.q));
  toast('On Pinterest, open a pin and copy its address, then paste it here. Or right-click a picture, choose “Copy image” and press ⌘V here.');
};
$('pfSearch').onclick = () => { const q = $('pfOwn').value.trim(); if (!q) { $('pfOwn').focus(); return; } openTab(ST().pinUrl(q)); };
$('pfOwn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('pfSearch').click(); } };
$('pfShow').onclick = () => loadLink($('pfLink').value);
$('pfLink').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('pfShow').click(); } };
$('pfLink').onpaste = () => setTimeout(() => { if (parseLink($('pfLink').value)) loadLink($('pfLink').value); }, 0);
$('pfBoard').onclick = () => { const u = (A.rec.links || {}).pinterest; $('pfLink').value = u; loadLink(u); };
$('pfGrid').onclick = e => { const b = e.target.closest('.pfpin'); if (b) put(pins.find(p => p.id === b.dataset.id)); };
$('pfFill').onclick = () => {   // every picture on this slide gets a different pin, best matches first
  const keys = slideSlots(); if (!keys.length || !pins.length) return;
  const avoid = kindOf(key) === 'avoidprint', order = [...pins].sort((x, y) => (avoid ? -1 : 1) * ((y.m.score + y.rel * 6) - (x.m.score + x.rel * 6)));
  const rec = A.rec, n = Math.min(keys.length, order.length);
  for (let i = 0; i < n; i++) rec.images[keys[i]] = order[i].big.replace('/564x/', '/736x/');
  $('pinModal').hidden = true; A.openReportKeepScroll(); A.touch();
  toast(`${n} picture${n === 1 ? '' : 's'} on this slide now come from Pinterest. They need the internet to show.`);
};

/* ---------- Claude's ideas for every picture in the report ---------- */
function slotList(){
  const out = [];
  $('slides').querySelectorAll('section.slide:not(.is-hidden) .slot[data-slot]').forEach(el => {
    const k = el.dataset.slot; if (/\.art\d+$/.test(k) || out.some(o => o.k === k)) return;
    const sid = slideOf(k), lab = labelOf(k);
    out.push({k, line: `[${k}] ${ST().slideName(sid)}: ${KIND_NAME[kindOf(k)] || 'picture'}${lab ? ' – ' + lab : ''}`});
  });
  return out.slice(0, 80);
}
$('pfAsk').onclick = async () => {
  const list = slotList();
  const task = `Suggest Pinterest searches for the pictures in this client's report. Each picture has a code in square brackets. Reply with one line per code: the code, then three short Pinterest searches separated by " | ". Use the client's best colours and neutrals by name, match the client's style and occasions, and include Indian wear where an outfit suits it. Write nothing else.\n\n${list.map(o => o.line).join('\n')}`;
  const brief = ST().clientBrief(task), copied = await ST().copyText(brief), q = encodeURIComponent(brief), fits = q.length < 7000;
  openTab(fits ? `https://claude.ai/new?q=${q}` : 'https://claude.ai/new');
  $('pfAiStatus').className = 'status';
  $('pfAiStatus').textContent = fits ? 'Claude is opening. When it replies, copy the reply and paste it below.' : copied ? 'The list is long, so it was copied: press ⌘V in Claude’s message box. Then paste Claude’s reply below.' : 'The list is too long to send. Hide some slides and try again.';
};
function parseIdeas(text){
  const out = {};
  String(text || '').split(/\r?\n/).forEach(line => {
    const m = /^\s*[-*•\d.)\s]*\[([\w.-]{1,60})\]\s*[:\-–—]?\s*(.+)$/.exec(line); if (!m) return;
    const qs = m[2].replace(/[*_`"“”]/g, '').split(/\s*[|;]\s*/).map(x => x.trim().slice(0, 80)).filter(Boolean).slice(0, 5);
    if (qs.length) out[m[1]] = qs;
  });
  return out;
}
$('pfApply').onclick = () => {
  const ideas = parseIdeas($('pfBack').value), st = $('pfAiStatus'), keys = Object.keys(ideas);
  if (!keys.length) { st.className = 'status err'; st.textContent = 'No lines with a code such as [pr2.0] were found. Paste Claude’s whole reply.'; return; }
  const rec = A.rec; rec.pinIdeas = Object.assign({}, rec.pinIdeas || {}, ideas); A.touch();
  renderSuggest();
  st.className = 'status ok'; st.textContent = `Claude’s searches added for ${keys.length} picture${keys.length === 1 ? '' : 's'}. They appear first, marked Claude.`;
};

window.PINFIND = {slotList, renderSuggest, open, get key(){ return $('pinModal').hidden ? null : key; }, suggestions, match, parseLink, parseIdeas, toPin};
})();
