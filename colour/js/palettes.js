/* Colour Studio: season palettes the consultant uploads.
   A season's palette is its best colours, its neutrals (light, medium, dark) and its colours to avoid.
   The built-in palettes live in content/*.js; an uploaded version (Settings.palettes[season]) replaces one,
   and the versions before it are kept (Settings.paletteHistory[season]) so an older one can be put back.
   A client made before an update can keep the palette they were given (rec.palette). */
(function(){
'use strict';
const HEX = /^#[0-9a-f]{6}$/i;
const SECTIONS = ['best', 'light', 'medium', 'dark', 'avoid'];
const KEEP = 6;   // older versions kept per season
const MIN_BEST = 6;   // the report's outfit and print pictures need at least this many best colours
const SEAS = () => (typeof SEASONS !== 'undefined' ? SEASONS : {});   // seasons.js declares SEASONS as a plain global, not on window

/* ---------- shapes ---------- */
const cleanColour = c => c && typeof c === 'object' && HEX.test(c.hex || '') ? {name: String(c.name || '').replace(/\s+/g, ' ').trim().slice(0, 40) || c.hex.toUpperCase(), hex: c.hex.toUpperCase()} : null;
const cleanList = (v, max = 120) => Array.isArray(v) ? v.map(cleanColour).filter(Boolean).slice(0, max) : [];
function clean(p){
  if (!p || typeof p !== 'object') return null;
  const n = p.neutrals && typeof p.neutrals === 'object' && !Array.isArray(p.neutrals) ? p.neutrals : {};
  const out = {best: cleanList(p.best), neutrals: {light: cleanList(n.light, 40), medium: cleanList(n.medium, 40), dark: cleanList(n.dark, 40)}, avoid: cleanList(p.avoid, 40)};
  if (out.best.length < MIN_BEST) return null;
  if (typeof p.at === 'number' && isFinite(p.at)) out.at = p.at;
  if (typeof p.note === 'string') out.note = p.note.slice(0, 120);
  return out;
}
function cleanAll(v, history){
  const out = {}; if (!v || typeof v !== 'object') return out;
  Object.keys(v).forEach(k => {
    if (!SEAS()[k]) return;
    if (history) { const list = Array.isArray(v[k]) ? v[k].map(clean).filter(Boolean).slice(0, KEEP) : []; if (list.length) out[k] = list; }
    else { const p = clean(v[k]); if (p) out[k] = p; }
  });
  return out;
}

/* ---------- which palette a report uses ---------- */
const lab = h => window.CS.hex2lab(h);
const byL = list => { const o = {light: [], medium: [], dark: []}; list.forEach(c => { const L = lab(c.hex).L; o[L > 72 ? 'light' : L > 45 ? 'medium' : 'dark'].push(c); }); return o; };
function builtIn(season){
  const X = (window.REPORT_CONTENT || {})[season] || {}, B = SEAS()[season] || {};
  const best = X.palette && X.palette.length ? X.palette : B.best || [];
  const neutrals = X.neutrals ? {light: X.neutrals.light || [], medium: X.neutrals.medium || [], dark: X.neutrals.dark || []} : byL(B.neutrals || []);
  return {best, neutrals, avoid: X.avoid || B.avoid || []};
}
const saved = () => (window.Settings && Settings.get().palettes) || {};
/* every report picture needs light, medium and dark neutrals: an empty group is filled from the built-in palette,
   or else from the lightest, middle and darkest of the neutrals (or best colours) there are */
function complete(p, season){
  const b = builtIn(season), allN = [...b.neutrals.light, ...b.neutrals.medium, ...b.neutrals.dark];
  const src = [...(allN.length ? allN : p.best)].sort((x, y) => lab(y.hex).L - lab(x.hex).L), third = Math.max(1, Math.ceil(src.length / 3));
  const split = {light: src.slice(0, third), medium: src.slice(third, 2 * third), dark: src.slice(2 * third)};
  const fill = k => p.neutrals[k] && p.neutrals[k].length ? p.neutrals[k] : b.neutrals[k].length ? b.neutrals[k] : split[k].length ? split[k] : [src[k === 'dark' ? src.length - 1 : Math.floor(src.length / 2)]];
  return {...p, neutrals: {light: fill('light'), medium: fill('medium'), dark: fill('dark')}, avoid: p.avoid && p.avoid.length ? p.avoid : b.avoid};
}
function current(season){ const p = saved()[season]; return p ? complete(p, season) : builtIn(season); }
function forClient(rec){ return rec && rec.palette && rec.palette.best && rec.palette.best.length >= MIN_BEST ? complete(rec.palette, rec.season) : current(rec && rec.season); }
const flat = p => ({best: p.best, neutrals: [...p.neutrals.light, ...p.neutrals.medium, ...p.neutrals.dark], avoid: p.avoid});

/* ---------- reading a list: pasted text, a .txt/.csv file or JSON ---------- */
function sectionOf(text){
  const t = text.toLowerCase();
  if (/avoid|not for|don'?t|less harmon/.test(t)) return 'avoid';
  if (/neutral/.test(t)) return /light/.test(t) ? 'light' : /medium|mid/.test(t) ? 'medium' : /dark|deep/.test(t) ? 'dark' : 'neutral';
  if (/best|palette|signature|accent|colou?rs?\b|core|wow/.test(t)) return 'best';
  return null;
}
function hexIn(s){
  const m = /#?\b([0-9a-f]{6}|[0-9a-f]{3})\b/i.exec(s); if (!m) return null;
  let h = m[1]; if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/#/.test(m[0]) && !/[a-f]/i.test(h) && !/[,;|\t]/.test(s)) return null;   // a bare number such as a shade code is not a colour
  return {hex: '#' + h.toUpperCase(), at: m.index, len: m[0].length};
}
function fromJSON(d){
  const rows = [], push = (list, sec) => (Array.isArray(list) ? list : []).forEach(c => { const cc = cleanColour(c); if (cc) rows.push({...cc, section: sec}); });
  if (Array.isArray(d)) d.forEach(c => { const cc = cleanColour(c); if (cc) rows.push({...cc, section: SECTIONS.includes(c.section) ? c.section : sectionOf(String(c.section || '')) || 'best'}); });
  else if (d && typeof d === 'object') {
    push(d.best || d.palette, 'best');
    if (Array.isArray(d.neutrals)) push(d.neutrals, 'neutral');
    else if (d.neutrals) ['light', 'medium', 'dark'].forEach(k => push(d.neutrals[k], k));
    push(d.avoid, 'avoid');
  }
  return rows;
}
/* rows: [{name, hex, section}]; section 'neutral' means a neutral sorted later by lightness */
function parseText(raw){
  const text = String(raw || '').replace(/\r/g, '').trim(), rows = [], skipped = [];
  if (!text) return {rows, skipped};
  if (/^[\[{]/.test(text)) { try { return {rows: fromJSON(JSON.parse(text)), skipped}; } catch (e) {} }
  let sec = 'best';
  text.split('\n').forEach(line0 => {
    const line = line0.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim(); if (!line) return;
    const h = hexIn(line);
    if (!h) { const s = sectionOf(line); if (s && line.length < 45 && line.split(/\s+/).length <= 5) sec = s; else if (!/^```/.test(line)) skipped.push(line0.trim()); return; }
    const parts = line.split(/\s*[|;\t]\s*|\s*,\s*/).filter(Boolean);
    let rowSec = sec;
    if (parts.length > 2) { const s = parts.map(p => !hexIn(p) && sectionOf(p) && p.length < 25 ? sectionOf(p) : null).find(Boolean); if (s) rowSec = s; }   // "Best | Warm Cream | #F3E3BF" or "Warm Cream,#F3E3BF,avoid"
    let name = parts.filter(p => !hexIn(p) && !(parts.length > 2 && sectionOf(p) && p.length < 25)).join(' ');
    if (parts.length <= 1 || !name) name = (line.slice(0, h.at) + ' ' + line.slice(h.at + h.len)).replace(/[|:;,\-–—=]+/g, ' ');
    rows.push({name: name.replace(/\s+/g, ' ').trim().slice(0, 40), hex: h.hex, section: rowSec});
  });
  return {rows, skipped};
}

/* ---------- a picture of a palette: find the colour blocks ---------- */
function detectSwatches(img){
  const k = Math.min(1, 380 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const W = Math.max(1, Math.round((img.naturalWidth || img.width) * k)), H = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, N = W * H;
  const dist = (i, j) => Math.abs(d[i * 4] - d[j * 4]) + Math.abs(d[i * 4 + 1] - d[j * 4 + 1]) + Math.abs(d[i * 4 + 2] - d[j * 4 + 2]);
  const flatPx = new Uint8Array(N);   // a pixel that matches its neighbours: inside a block of colour, not on text or an edge
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; flatPx[i] = dist(i, i + 1) < 14 && dist(i, i - 1) < 14 && dist(i, i + W) < 14 && dist(i, i - W) < 14 ? 1 : 0; }
  const label = new Int32Array(N).fill(-1), regions = [], stack = [];
  for (let s = 0; s < N; s++) {
    if (!flatPx[s] || label[s] >= 0) continue;
    const r = {n: 0, R: 0, G: 0, B: 0, x0: W, y0: H, x1: 0, y1: 0}, id = regions.length;
    label[s] = id; stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % W, y = (i - x) / W;
      r.n++; r.R += d[i * 4]; r.G += d[i * 4 + 1]; r.B += d[i * 4 + 2];
      if (x < r.x0) r.x0 = x; if (x > r.x1) r.x1 = x; if (y < r.y0) r.y0 = y; if (y > r.y1) r.y1 = y;
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && flatPx[j] && label[j] < 0 && dist(i, j) < 18 && dist(s, j) < 40) { label[j] = id; stack.push(j); }
    }
    regions.push(r);
  }
  const minA = N * 0.0028;
  let blocks = regions.filter(r => {
    const bw = r.x1 - r.x0 + 1, bh = r.y1 - r.y0 + 1, fill = r.n / (bw * bh);
    const edges = (r.x0 <= 2) + (r.y0 <= 2) + (r.x1 >= W - 3) + (r.y1 >= H - 3);
    return r.n >= minA && fill > 0.45 && bw >= 6 && bh >= 6 && bw / bh < 5 && bh / bw < 5 && edges < 2 && r.n < N * 0.25;
  }).map(r => ({hex: '#' + [r.R, r.G, r.B].map(v => Math.round(v / r.n).toString(16).padStart(2, '0')).join('').toUpperCase(), x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, n: r.n}));
  // one block split in two (by its name, or a line across it) is joined again
  const near = (a, b) => { const da = lab(a.hex), db = lab(b.hex); return Math.hypot(da.L - db.L, da.a - db.a, da.b - db.b) < 6; };
  const touch = (a, b) => a.x0 <= b.x1 + 2 && b.x0 <= a.x1 + 2 && a.y0 <= b.y1 + 2 && b.y0 <= a.y1 + 2;
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
    const a = blocks[i], b = blocks[j];
    if (touch(a, b) && near(a, b)) { a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1); if (b.n > a.n) a.hex = b.hex; a.n += b.n; blocks.splice(j, 1); j = i; }
  }
  // reading order: row by row, left to right
  const hgt = blocks.map(b => b.y1 - b.y0).sort((p, q) => p - q)[Math.floor(blocks.length / 2)] || 10;
  blocks.sort((a, b) => Math.abs((a.y0 + a.y1) - (b.y0 + b.y1)) / 2 > hgt * 0.5 ? (a.y0 + a.y1) - (b.y0 + b.y1) : a.x0 - b.x0);
  return blocks.slice(0, 120).map(b => ({hex: b.hex, box: [b.x0 / k, b.y0 / k, (b.x1 - b.x0 + 1) / k, (b.y1 - b.y0 + 1) / k]}));
}

/* ---------- a name for a colour without one: the closest named colour in the built-in palettes ---------- */
let NAMED = null;
function nameFor(hex){
  if (!NAMED) {
    NAMED = []; const seen = new Set();
    Object.keys(SEAS()).forEach(s => { const p = builtIn(s); [...p.best, ...p.neutrals.light, ...p.neutrals.medium, ...p.neutrals.dark, ...p.avoid].forEach(c => { if (c && HEX.test(c.hex) && !seen.has(c.name)) { seen.add(c.name); NAMED.push({name: c.name, l: lab(c.hex)}); } }); });
  }
  const l = lab(hex); let best = null, bd = 1e9;
  NAMED.forEach(n => { const dd = Math.hypot(l.L - n.l.L, l.a - n.l.a, l.b - n.l.b); if (dd < bd) { bd = dd; best = n.name; } });
  return best || hex;
}

/* ---------- rows to a palette ---------- */
function fromRows(rows, season){
  const cur = current(season), pick = s => rows.filter(r => r.section === s).map(cleanColour).filter(Boolean);
  const loose = byL(pick('neutral'));
  const neutrals = {light: [...pick('light'), ...loose.light], medium: [...pick('medium'), ...loose.medium], dark: [...pick('dark'), ...loose.dark]};
  const hasN = neutrals.light.length + neutrals.medium.length + neutrals.dark.length > 0, avoid = pick('avoid');
  return {pal: clean({best: pick('best'), neutrals: hasN ? neutrals : cur.neutrals, avoid: avoid.length ? avoid : cur.avoid}),
    keptNeutrals: !hasN, keptAvoid: !avoid.length};
}
function toRows(p){ return [...p.best.map(c => ({...c, section: 'best'})), ...['light', 'medium', 'dark'].flatMap(k => p.neutrals[k].map(c => ({...c, section: k}))), ...p.avoid.map(c => ({...c, section: 'avoid'}))]; }
function toText(p){
  const block = (t, list) => list.length ? [t, ...list.map(c => `${c.name} ${c.hex}`), ''] : [];
  return [...block('Best colours', p.best), ...block('Light neutrals', p.neutrals.light), ...block('Medium neutrals', p.neutrals.medium), ...block('Dark neutrals', p.neutrals.dark), ...block('Colours to avoid', p.avoid)].join('\n').trim() + '\n';
}

/* ---------- saving a new version ---------- */
async function save(season, pal, opts = {}){
  const p = clean(pal); if (!p || !SEAS()[season]) throw new Error(`A palette needs at least ${MIN_BEST} best colours.`);
  const s = Settings.get(), before = current(season), wasSaved = s.palettes[season];
  p.at = Math.max(Date.now(), ((wasSaved && wasSaved.at) || 0) + 1); if (opts.note) p.note = opts.note;
  const hist = (s.paletteHistory[season] || []).slice();
  hist.unshift(wasSaved ? wasSaved : {...JSON.parse(JSON.stringify(before)), at: 0, note: 'Built-in palette'});
  s.palettes[season] = p; s.paletteHistory[season] = hist.filter((v, i, a) => a.findIndex(o => o.at === v.at) === i).slice(0, KEEP);
  Settings.set(s);
  let kept = 0;
  if (opts.keepClients) kept = await keepForClients(season, before);
  return {kept};
}
/* clients of this season made before the update keep the palette they were given */
async function keepForClients(season, before){
  const A = window.__app, snap = clean({...JSON.parse(JSON.stringify(before)), at: before.at || 0}); if (!snap) return 0;
  if (A.flushSave) await A.flushSave();   // the open client's latest edits go in first
  let n = 0;
  for (const r of await Store.all()) {
    if (r.season !== season || (r.palette && r.palette.best && r.palette.best.length)) continue;
    const copy = {...r, palette: snap, updated: Date.now()};
    await Store.save(copy); n++;
    if (A.rec && A.rec.id === r.id) A.rec.palette = snap;
  }
  return n;
}
async function useBuiltIn(season){
  const s = Settings.get(); if (!s.palettes[season]) return;
  const hist = (s.paletteHistory[season] || []).slice(); hist.unshift(s.palettes[season]);
  delete s.palettes[season]; s.paletteHistory[season] = hist.slice(0, KEEP); Settings.set(s);
}

window.PALETTES = {SECTIONS, MIN_BEST, clean, cleanAll, builtIn, current, forClient, flat, parseText, detectSwatches, nameFor, fromRows, toRows, toText, save, keepForClients, useBuiltIn};
})();
