/* The client report ("Personal Color Intelligence Blueprint"), in the same layout as the consultant's own reports.
   Every slide is 1080 × 768. Text is editable, pictures are replaceable, and each client gets their own
   variation (wording, outfit colours, pairings) from a seed. */
(function(){
'use strict';
const {hex2lab, lab2hex, lch, dE, shade, mix, PROTOTYPES, describe} = window.CS;
const A = window.ART;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- seeded randomness: same client + seed → same report ---------- */
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickR = (rng, arr) => arr[Math.floor(rng()*arr.length)];
function shuffleR(rng, arr){ const a = [...arr]; for (let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

/* ---------- fixed reference lists ---------- */
const DENIM = [
  ['Midnight','#1B2232'],['Dark rinse','#232F4A'],['Indigo','#2D3A6B'],['Classic blue','#3B5683'],['Mid wash','#5877A1'],['Vintage blue','#6D869D'],['Light wash','#8DA7C6'],['Ice','#C3D1E0'],['Sky','#A7C1DA'],['Stone wash','#909FAF'],
  ['Black','#1D1D20'],['Faded black','#4F4F55'],['Charcoal','#38393E'],['Grey','#7A7D84'],['White','#F3F2EE'],['Ecru','#E6DCC7'],['Tan','#B08A62'],['Rust','#8A4A31'],['Olive','#5D6041'],['Teal','#2E5D65'],
].map(([name,hex])=>({name,hex}));
const HAIR = [
  ['Platinum','#E2DCCD'],['Golden blonde','#C9A15B'],['Honey blonde','#B88A4E'],['Ash blonde','#B3A58A'],['Strawberry blonde','#C88A5A'],['Caramel','#99633A'],
  ['Light golden brown','#8B6239'],['Light ash brown','#79664F'],['Copper','#9E4E2A'],['Auburn','#7A3121'],['Chestnut','#6A3A23'],['Medium golden brown','#694428'],
  ['Mocha','#4D3426'],['Chocolate','#3D2A20'],['Mahogany','#59292A'],['Burgundy','#4A1E29'],['Dark ash brown','#3A3330'],['Soft black','#241E1C'],
  ['Blue-black','#13151B'],['Silver grey','#BDBCB8'],
].map(([name,hex])=>({name,hex}));
// metals: [name, hex, temperature, value, clarity]
const METALS = [
  ['22K yellow gold','#D9B04A',1.6,0.1,0.7],['18K yellow gold','#D6B35E',1.3,0.3,0.5],['14K yellow gold','#D8BC74',1.0,0.5,0.3],['Antique gold','#B08D4A',1.2,-0.6,-1.1],
  ['Brushed gold','#C6A867',1.0,0,-1.0],['Rose gold','#D9A08A',0.7,0.6,-0.2],['Champagne gold','#D8C29C',0.4,0.7,-0.7],['Copper','#B8714A',1.5,-0.5,0.2],
  ['Bronze','#8C6239',1.0,-1.2,-0.6],['Brass','#C2A55A',1.2,0,-0.4],['White gold','#DCDAD3',-1.0,0.9,0.8],['Platinum','#CFCFCC',-1.2,0.4,0.5],
  ['Polished silver','#D8D9DC',-1.3,0.9,1.3],['Brushed silver','#B9BABD',-0.8,0.4,-0.9],['Pewter','#8E8D88',-0.5,-0.4,-1.3],['Gunmetal','#57585C',-0.8,-1.2,0.3],
  ['Oxidised silver','#6C6A66',-0.3,-1.4,-0.9],['Black rhodium','#3B3B3E',-0.9,-1.6,0.9],
].map(([name,hex,t,v,c])=>({name,hex,vec:[t,v,c]}));
const GEMS = [
  ['Emerald','#1E7A4C','emerald'],['Ruby','#9B1B30','round'],['Sapphire','#1F3E8E','round'],['Pink sapphire','#E07AA0','round'],['Yellow sapphire','#E7C13A','round'],['Citrine','#DE9F2F','emerald'],
  ['Amethyst','#7A4A9A','round'],['Peridot','#8DB33A','round'],['Aquamarine','#8CC7D7','emerald'],['Turquoise','#3EAFAE','round'],['Garnet','#6D1A23','round'],['Imperial topaz','#D88A3A','emerald'],
  ['Blue topaz','#5AA7D8','round'],['Morganite','#E7B39F','round'],['Green tourmaline','#3E6D4A','emerald'],['Coral','#DF674A','round'],['Tanzanite','#4B4A9F','round'],['Champagne diamond','#C7A77F','round'],
].map(([name,hex,cut])=>({name,hex,cut}));
const PEARLS = [['Cream pearl','#EDE3CF'],['White pearl','#F3F2EF'],['Golden pearl','#D7B577'],['Silver-grey pearl','#A5A6AB'],['Peacock pearl','#4F5E55'],['Chocolate pearl','#6A4634']].map(([name,hex])=>({name,hex}));
const EMERALDS = [['Light green','#5FBF86'],['Medium green','#2E9A63'],['Yellowish green','#5BA346'],['Vivid green','#16A36A'],['Bluish green','#1E8C80'],['Forest green','#24603F'],['Deep green','#1A5236'],['Dark green','#163C2B']].map(([name,hex])=>({name,hex,cut:'emerald'}));
const RUBIES = [['Orangish red','#C3302E'],['Pigeon blood','#A3132B'],['Vivid red','#C0172F'],['Rich red','#8E1428'],['Purplish red','#7E1A3B'],['Pinkish red','#C83A64'],['Raspberry','#B02456'],['Deep red','#6C1020']].map(([name,hex])=>({name,hex,cut:'round'}));
const UNIVERSAL = [['Soft white','#F4F2EE'],['Deep teal','#2F6E78'],['Soft periwinkle','#A9B0DE'],['Taupe','#8A7F79'],['Warm pink','#E9809E'],['Jade','#2E9E86'],['Medium grey','#848484'],['Navy','#2C3B52'],['Aubergine','#4A2140'],['Medium turquoise','#4CC6C8'],['True red','#C8312F'],['Charcoal','#3E3E40']].map(([name,hex])=>({name,hex}));
const FOUND_DEPTHS = [['fair (I)',88],['light (II)',78],['medium (III)',66],['tan (IV)',55],['deep (V)',42]];
const UNDERTONE = {'warm':[['NW',11,18],['W',9,23]], 'neutral-warm':[['N',12,15],['NW',11,19]], 'neutral':[['NC',13,12],['N',12,15],['NW',11,18]].slice(0,2), 'neutral-cool':[['NC',13,11],['N',12,15]], 'cool':[['C',14,8],['NC',13,11]]};

/* ---------- colour helpers ---------- */
const LAB = new Map(); const lab = h => LAB.get(h) || (LAB.set(h, hex2lab(h)), LAB.get(h));
const L = h => lab(h).L, C = h => lch(lab(h)).C, H = h => lch(lab(h)).h;
const hueDiff = (a,b) => { const d = Math.abs(H(a)-H(b)); return d > 180 ? 360-d : d; };
const minDist = (hex, list) => list.reduce((m,c)=>Math.min(m, dE(lab(hex), lab(c.hex))), 1e9);

function rateByPalette(items, pal, avoid){
  const scored = items.map(it => ({...it, fit: minDist(it.hex, pal), av: minDist(it.hex, avoid)}));
  const sorted = [...scored].sort((a,b)=>a.fit-b.fit), n = sorted.length;
  sorted.forEach((it,i) => { it.mark = (it.fit < 13 || (i < n*0.35 && it.fit < 19)) ? 'great' : it.fit < 18 ? 'ok' : (it.av < it.fit && it.fit > 22) ? 'poor' : ''; });
  // keep ticks selective: at most ~55% great
  let g = 0; sorted.forEach(it => { if (it.mark === 'great' && ++g > Math.ceil(n*0.55)) it.mark = 'ok'; });
  return scored;
}
function rateByVector(items, season, w = [1, 0.5, 0.6]){
  const p = PROTOTYPES[season];
  return items.map(it => { const d = Math.hypot((it.vec[0]-p[0])*w[0], (it.vec[1]-p[1])*w[1], (it.vec[2]-p[2])*w[2]); return {...it, d, mark: d < 1.2 ? 'great' : d < 1.8 ? 'ok' : d > 2.2 ? 'poor' : ''}; });
}
/* hair: tick the four closest shades, cross the clearly unsuitable ones */
function rateHair(items, season){
  const r = rateByVector(items, season, [1, 0.7, 0.2]), sorted = [...r].sort((a,b)=>a.d-b.d), n = sorted.length;
  r.forEach(it => { const i = sorted.indexOf(it); it.mark = i < 4 ? 'great' : (i >= n-5 && it.d > 2.0) ? 'poor' : ''; });
  return r;
}
function hairAxes(hex){
  const c = lch(lab(hex)), cl = x => Math.max(-2, Math.min(2, x));
  // Hair is always some shade of yellow-orange, so warmth shows as extra colour for its depth (golden vs ash);
  // wine and violet reds lean cool.
  let t = (c.C - (6 + 0.3*c.L)) / 9;
  if (c.C > 12 && (c.h < 15 || c.h > 330)) t -= 1.5;
  if (c.h > 200 && c.h < 300) t -= 1;   // blue-black
  return [cl(t), cl((c.L-30)/14), cl(c.L < 25 ? 0.6 : (c.C-16)/9)];
}

/* pick pairs from the palette by a rule, without reusing colours */
function pairs(rng, pal, test, n, reuse){
  const cand = [];
  for (let i=0;i<pal.length;i++) for (let j=i+1;j<pal.length;j++) if (test(pal[i].hex, pal[j].hex)) cand.push([pal[i], pal[j]]);
  const out = [], used = new Set();
  const sh = shuffleR(rng, cand), ord = pr => L(pr[0].hex) >= L(pr[1].hex) ? pr : [pr[1], pr[0]];
  for (const pr of sh) { if (out.length >= n) break; if (used.has(pr[0].hex) || used.has(pr[1].hex)) continue; used.add(pr[0].hex); used.add(pr[1].hex); out.push(ord(pr)); }
  /* not enough pairs with every colour used once: a colour may then appear in two pairs, as in the consultant's own decks */
  if (reuse) for (const pr of sh) { if (out.length >= n) break; if (out.some(o => (o[0] === pr[0] && o[1] === pr[1]) || (o[0] === pr[1] && o[1] === pr[0]))) continue; out.push(ord(pr)); }
  return out;
}

/* pictures may only be stored pictures (data:image) or https web links */
const DATA_IMG = /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/;
function safeSrc(u){ if (typeof u !== 'string') return false; if (DATA_IMG.test(u)) return true; try { return new URL(u).protocol === 'https:' && !/["'<>\s]/.test(u); } catch (e) { return false; } }
/* text the consultant rewrote: keep bold, italic and line breaks; drop every other tag and attribute */
const KEEP_TAGS = new Set(['b','i','u','em','strong','br']);
function cleanEdit(h){
  return String(h).replace(/\u0000/g, '').replace(/<!--[\s\S]*?(-->|$)/g, '')
    .replace(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi, (m, sl, t) => KEEP_TAGS.has(t.toLowerCase()) ? `\u0000${sl}${t.toLowerCase()}>` : '')
    .replace(/</g, '&lt;').replace(/\u0000/g, '<');
}

/* ---------- the builder ---------- */
function build(rec, ctx){
  const season = rec.season, base = SEASONS[season] || {}, X = (window.REPORT_CONTENT || {})[season] || {};
  const S = ctx.settings, edits = rec.edits || {}, images = rec.images || {};
  const rng = mulberry32((rec.seed || 1) >>> 0);
  const display = X.displayName || season;
  const name = rec.name.trim(), first = name.split(/\s+/)[0];
  const poss = /s$/i.test(name) ? `${name}’` : `${name}’s`;
  const PP = window.PALETTES ? window.PALETTES.forClient(rec) : null;   // an uploaded palette, or the one this client was given
  const pal = PP ? PP.best : (X.palette && X.palette.length ? X.palette : base.best || []);
  const neutrals = PP ? PP.neutrals : X.neutrals || {light: (base.neutrals||[]).slice(0,2), medium: (base.neutrals||[]).slice(2,4), dark: []};
  const allNeutrals = [...(neutrals.light||[]), ...(neutrals.medium||[]), ...(neutrals.dark||[])];
  const avoid = PP ? PP.avoid : X.avoid || base.avoid || [];
  const richPal = pal.filter(c => C(c.hex) > 18);
  const midPal = pal.filter(c => L(c.hex) > 30 && L(c.hex) < 75 && C(c.hex) > 12);
  const skin = ctx.colors ? lab2hex(ctx.colors.skin) : '#D9A786', hair = ctx.colors ? lab2hex(ctx.colors.hair) : '#3B2A22';
  const HEX6 = /^#[0-9a-f]{6}$/i;
  const autoCover = (pal.filter(c => L(c.hex) > 30 && L(c.hex) < 52 && C(c.hex) > 18).sort(()=>rng()-.5)[0] || {hex:'#A0533A'}).hex;   // always drawn, so the rest of the report stays the same
  const coverCol = S.coverMode === 'fixed' && HEX6.test(S.coverColor) ? S.coverColor : autoCover;
  const v = arr => Array.isArray(arr) && arr.length ? arr[Math.floor(rng()*arr.length)] : (arr || '');

  /* editable text & replaceable pictures */
  const T = (k, html, tag = 'p', cls = '') => `<${tag} class="${cls}" data-k="${esc(k)}">${typeof edits[k] === 'string' ? cleanEdit(edits[k]) : html}</${tag}>`;
  const IMG = (k, fallback, cls = '') => `<div class="slot ${cls}" data-slot="${k}" title="Click to change this picture">${safeSrc(images[k]) ? `<img src="${esc(images[k])}" alt="">` : fallback}</div>`;
  const photoOr = (src, fb) => safeSrc(src) ? `<img src="${esc(src)}" alt="" class="cover-img">` : fb;
  const sw = (c, cls = '') => `<div class="csw ${cls}"><i style="background:${c.hex}"></i><small>${esc(c.hex)}</small><b>${esc(c.name)}</b></div>`;
  const title = (k, txt, cls = '') => T(k, esc(txt), 'h1', `st ${cls}`);
  const bullets = (k, arr) => `<ul class="bl">${(arr||[]).map((t,i)=>T(`${k}.${i}`, esc(t), 'li')).join('')}</ul>`;
  const slides = [];
  const add = (id, cls, html) => slides.push(`<section class="slide ${cls}" data-id="${esc(id)}">${html}</section>`);
  const divider = (id, txt) => add(id, 'divider', `<div class="band" style="background:${/^#[0-9a-f]{6}$/i.test(S.divider) ? S.divider : '#CBB8E6'}">${T(id+'.t', esc(txt.toUpperCase()), 'div', 'bandt')}</div>`);
  const logoSrc = DATA_IMG.test(S.logo || '') ? S.logo : 'assets/logo.png';
  const logo = cls => `<img src="${logoSrc}" class="${cls}" alt="">`;
  const faceImg = safeSrc(ctx.faceCrop) ? `<img src="${esc(ctx.faceCrop)}" alt="">` : '';

  /* figures in the client's own skin & hair colours */
  const KINDS = ['trousers','trousers','dress','skirt','kurta','saree'];
  const fig = (c, kind, o) => A.figure({skin, hair, ...c}, kind || pickR(rng, KINDS), o);

  /* slides that keep the consultant's own pictures: title, fixed pictures, and ticks chosen for this client.
     In edit mode a tick can be clicked to change it (great → good with care → less harmonious → none). */
  const marks = rec.marks && typeof rec.marks === 'object' ? rec.marks : {};
  const MARK_OK = ['great', 'ok', 'poor', ''];
  const deckSlide = (id, n, rate, textHtml = []) => {
    const D = (window.DECK || {})[n]; if (!D) return;
    const auto = rate ? rate(D.items) : D.items.map(() => '');
    const badges = D.items.map((it, i) => { const k = `${id}.${i}`, m = Object.prototype.hasOwnProperty.call(marks, k) && MARK_OK.includes(marks[k]) ? marks[k] : (auto[i] || '');
      return `<span class="badge${m ? '' : ' none'}" data-mark="${esc(k)}" data-m="${m}" title="${esc(it.label)}" style="left:${it.x - it.d/2}px;top:${it.y - it.d/2}px;width:${it.d}px;height:${it.d}px">${m ? A.ICON[m] : ''}</span>`; }).join('');
    const art = D.art.map((a, i) => IMG(`${id}.art${i}`, `<img src="${a.src}" alt="">`, 'dart" style="left:' + a.x + 'px;top:' + a.y + 'px;width:' + a.w + 'px;height:' + a.h + 'px')).join('');
    const texts = D.texts.map((t, i) => textHtml[i] ? `<div class="dtext${t.bullet ? ' dbul' : ''}" style="left:${t.x}px;top:${t.y - 4}px;width:${t.w + 40}px">${textHtml[i]}</div>` : '').join('');
    add(id, 'content deck', `${title(id + '.t', D.title, D.red ? 'alt' : '')}${art}${badges}${texts}`);
  };
  const P0 = (window.CS.PROTOTYPES || {})[season] || [0, 0, 0], sT = P0[0], sV = P0[1], sC = P0[2];
  /* metals: warm golds for warm seasons; bright white metals are hard on soft and warm colouring; very dark metals on light and soft colouring */
  const rateMetal = items => items.map(it => {
    const c = lab(it.hex), lc = lch(c), name = it.label.toLowerCase();
    const rose = /rose|champagne/.test(name) || (!/copper|brass|bronze/.test(name) && lc.h < 62 && c.a > 9 && c.b > 8 && c.L > 55);
    const warm = c.b > 14 || /brass|copper|gold|bronze/.test(name), dark = c.L < 32;
    const muted = /pewter|matt|antique|sandblast|bark|stone|oil/.test(name) || c.L < 50;
    if (dark) return sV < -0.8 ? 'great' : (sC < -0.8 || sV > 0.8) ? 'poor' : '';
    if (rose) return sT > 0 ? (sC > -0.5 ? 'great' : 'ok') : (sT < -0.8 ? 'ok' : 'great');
    if (warm) return sT > 0 ? (sC > 0.8 && muted ? 'ok' : 'great') : sT <= -1 && !muted ? 'poor' : 'ok';
    if (sT < 0) return 'great';
    return muted ? (sC < 0 ? 'great' : 'ok') : 'poor';
  });
  /* gold ring finishes: polished for clear colouring, softened finishes for soft colouring */
  const rateFinish = items => items.map(it => {
    const name = it.label.toLowerCase(), c = lab(it.hex), shiny = /polish|shin|glass|high/.test(name), soft = /matt|satin|sandblast|bark|stone|brush/.test(name);
    if (c.L < 32 || /carbide/.test(name) && c.L < 40) return sV < -0.8 ? 'great' : 'poor';
    const base = sT > 0 ? 'great' : 'ok';
    if (shiny && sC < -0.8) return 'ok'; if (soft && sC > 0.8) return 'ok';
    return base;
  });
  /* diamond colour grades */
  const rateDiamond = items => items.map(it => { const g = it.label.trim().toUpperCase()[0];
    if ('DEF'.includes(g)) return sT < -0.3 || sC > 1 ? 'great' : '';
    if ('GHIJ'.includes(g)) return 'great';
    if ('KLM'.includes(g)) return sT > 0 || sC < -0.8 ? 'great' : '';
    return sT > 1 ? 'great' : ''; });
  const ratePal = (keep, max) => items => { const r = rateByPalette(items, [...pal, ...allNeutrals], avoid); const ranked = r.map((x, i) => [x.fit, i]).sort((a, b) => a[0] - b[0]).slice(0, max).map(x => x[1]);
    return r.map((x, i) => keep.includes(x.mark) && (x.mark !== 'great' || ranked.includes(i)) ? x.mark : ''); };
  const rateHairDeck = items => { const r = rateHair(items.map(it => ({...it, vec: hairAxes(it.hex)})), season); const best = r.map((x, i) => [x.d, i]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]); return r.map((x, i) => best.includes(i) ? 'great' : ''); };

  /* 1. Cover */
  add('cover', 'cover', `<div class="cover-bg" style="background:${coverCol}"></div>${logo('cover-logo')}
    ${T('cover.name', esc(poss), 'div', 'cover-name')}${T('cover.title', esc(S.title), 'div', 'cover-title')}
    ${T('cover.by', `By: ${esc(S.by)}`, 'div', 'cover-by')}${T('cover.tag', esc(S.tagline), 'div', 'cover-tag')}`);
  /* 2. Logo page */
  add('logo', 'logopage', `${logo('big-logo')}${T('logo.tag', esc(S.tagline), 'div', 'gold-tag')}`);
  /* 3. System */
  add('system', 'system', `${T('sys.t', esc(S.system.toUpperCase()), 'div', 'sys-t')}${T('sys.for', `Curated exclusively for: ${esc(name)}`, 'div', 'sys-for')}${T('sys.season', `Seasonal Profile: <i>${esc(display)}</i>`, 'div', 'sys-season')}`);
  /* 4. Welcome */
  add('welcome', 'split', `${IMG('welcome.img', photoOr(ctx.session || ctx.face, A.landscape(landPal(), rng)), 'left-img wide')}
    <div class="right-col centered">${T('welcome.t', 'WELCOME TO YOUR COLOUR BLUEPRINT', 'h1', 'caps-title')}
    ${T('welcome.p1', 'Your Colour Blueprint reveals the shades and contrasts that bring out your most radiant, refined and effortless self.', 'p', 'small center')}
    ${T('welcome.p2', 'This personalised palette has been curated with your unique colouring in mind: your skin tone, undertone, eyes, hair and natural contrast.', 'p', 'small center')}</div>`);
  /* 5. Inside */
  add('inside', 'split', `${IMG('inside.img', photoOr(ctx.face, A.landscape(landPal(), rng)), 'left-img mid')}
    <div class="right-col inside">${T('inside.t', 'Inside your Blueprint, you will discover:', 'h1', 'st center')}
    ${T('inside.list', ['Your signature palette','Your best neutrals &amp; accents','Ideal contrast levels','Makeup shades that harmonise with your colouring','Jewellery, hair &amp; accessory recommendations','Prints, fabrics &amp; textures that enhance your presence'].map(s=>'<span class="dot">•</span> '+s.toUpperCase()).join('<br>'), 'p', 'caps-list')}
    ${T('inside.more', 'MORE THAN A PALETTE —<br>THIS IS YOUR DESIGNED FRAMEWORK FOR EFFORTLESS, ALIGNED PERSONAL STYLE.', 'p', 'caps-list')}
    ${T('inside.sign', `WITH LOVE,<br>${esc(S.signoff.toUpperCase())}<br>${esc(S.tagline.toUpperCase())}<br>${esc(S.brand.toUpperCase())}`, 'p', 'caps-list')}</div>`);
  /* 6. Season */
  const st = v(X.seasonText) || [base.description || ''];
  add('season', 'split', `${IMG('season.img', A.landscape(landPal(), rng), 'left-img')}
    <div class="right-col season">${title('season.t', `${display} Season`)}
    ${T('season.open', esc(v(X.opener) || base.tagline || ''), 'p', 'body')}
    ${st.map((p,i)=>T('season.p'+i, esc(p), 'p', 'body')).join('')}</div>`);
  /* 7. Your colouring (from the analysis) */
  if (ctx.colors) {
    const ax = ctx.axes, r = ctx.result;
    const row = (lbl, l, rgt, val, grad) => `<div class="axis"><div class="lab"><span>${l}</span><b>${lbl}</b><span>${rgt}</span></div><div class="bar" style="background:${grad}"><div class="pin" style="left:${(val+2)/4*100}%"></div></div></div>`;
    const second = r.ranked.find(x => x.name !== season);
    add('colouring', 'content', `${title('col.t', 'Your Colouring')}
      <div class="colouring"><div class="face-circle">${faceImg}</div>
      <div><div class="feat">${['skin','eyes','hair'].map(k => `<div class="featc"><i style="background:${lab2hex(ctx.colors[k])}"></i><b>${{skin:'Skin',eyes:'Eyes',hair:'Hair'}[k]}</b><span>${esc(describe(k, ctx.colors[k]))}</span></div>`).join('')}</div>
      <div class="axes">${row('Temperature','Cool','Warm',ax.temperature,'linear-gradient(90deg,#7da3d6,#e6e1dc,#e8a25a)')}${row('Value','Deep','Light',ax.value,'linear-gradient(90deg,#3b2f2c,#a99a90,#f4ece4)')}${row('Clarity','Soft','Bright',ax.clarity,'linear-gradient(90deg,#b7aca5,#c98d8d,#e8326a)')}</div>
      ${T('col.p', `Your colouring is <b>${esc((base.traits||{}).temperature || '')}</b> in temperature, <b>${esc((base.traits||{}).value || '')}</b> in depth and <b>${esc((base.traits||{}).clarity || '')}</b> in clarity. This places you in <b>${esc(display)}</b>${second ? `, with ${esc(((window.REPORT_CONTENT||{})[second.name]||{}).displayName || second.name)} as your nearest neighbouring season` : ''}.`, 'p', 'body')}</div></div>`);
    /* 8. Colours on you (drapes) */
    const best4 = shuffleR(rng, midPal.length >= 4 ? midPal : pal).slice(0,4), bad2 = avoid.slice(0,2);
    add('drapes', 'content', `${title('drape.t', 'Your Colours On You')}
      <div class="drapes">${best4.map(c=>`<div class="drp" style="background:${c.hex}"><div class="dface">${faceImg}</div><small style="color:${window.CS.textOn(c.hex)}">${A.ICON.great} ${esc(c.name)}</small></div>`).join('')}
      ${bad2.map(c=>`<div class="drp" style="background:${c.hex}"><div class="dface">${faceImg}</div><small style="color:${window.CS.textOn(c.hex)}">${A.ICON.poor} ${esc(c.name)}</small></div>`).join('')}</div>
      ${T('drape.p', 'Notice how your best colours brighten your skin, soften shadows and make your eyes the focus, while less harmonious shades sit on top of your colouring instead of with it.', 'p', 'body narrow')}`);
  }
  /* 9. Colour story */
  add('story', 'split', `${IMG('story.img', photoOr(ctx.face, A.landscape(landPal(), rng)), 'left-img narrow-img')}
    <div class="right-col story">${title('story.t', 'Your Colour Story')}${story().map((p,i)=>T('story.p'+i, p, 'p', 'body')).join('')}</div>`);
  /* 10. Palette */
  add('palette', 'content', `${title('pal.t', 'Colour Palette')}<div class="palgrid ${pal.length >= 60 ? 'c10' : ''}">${pal.slice(0, pal.length >= 60 ? 60 : 48).map(c=>`<div class="pg"><i style="background:${c.hex}"></i><small>${esc(c.hex)}</small><b>${esc(c.name)}</b></div>`).join('')}</div>`);
  /* 11. Neutrals */
  const ng = (k, lbl) => `<div class="ngroup"><div class="lbl">${lbl}</div><div class="swrow">${(neutrals[k]||[]).map(c=>sw(c)).join('')}</div></div>`;
  add('neutrals', 'content', `${title('neu.t', 'Neutrals')}<div class="ngrid">${ng('light','LIGHT NEUTRALS')}${ng('dark','DARK NEUTRALS')}${ng('medium','MEDIUM NEUTRALS')}</div>
    ${['light','medium','dark'].map(k=>T('neu.'+k, esc((X.neutralsText||{})[k] || ''), 'p', 'body small')).join('')}`);
  /* 12. Avoid */
  const avN = avoid.filter(c => C(c.hex) < 12).sort((a, b) => L(b.hex) - L(a.hex)), avB = avoid.filter(c => C(c.hex) >= 12);
  const avRows = avN.length && avB.length ? [avN, avB] : [avoid.slice(0,2), avoid.slice(2)];
  add('avoid', 'content', `${title('avoid.t', 'Colours To Avoid')}<div class="avoidrow">${avRows[0].map(c=>sw(c)).join('')}</div><div class="avoidrow two">${avRows[1].map(c=>sw(c)).join('')}</div>
    <ul class="bl">${T('avoid.p', esc(X.avoidText || 'These shades sit against your natural colouring rather than with it. Keep them away from your face, or use them in small accents.'), 'li')}</ul>`);
  /* 13–15. Prints */
  const P = X.prints || {good:[], avoid:[]};
  const pcol = () => { const bgc = pickR(rng, [...(neutrals.light||[]), ...(neutrals.medium||[])] .concat(pal.slice(0,8))) || pal[0]; const others = shuffleR(rng, richPal.length >= 3 ? richPal : pal).slice(0,3); return [bgc.hex, ...others.map(c=>c.hex)]; };
  const ruleStyle = pickR(rng, ['floral','block','paisley','leaf']);
  const good1 = pcol(), good2 = [good1[0], good1[1], mix(good1[2], avoid[0] ? avoid[0].hex : '#000', .25), good1[3]];
  const bad1 = [avoid[1] ? avoid[1].hex : '#00C853', avoid[0] ? avoid[0].hex : '#FF00AA', good1[1], avoid[2] ? avoid[2].hex : '#000'];
  const loC = [ (neutrals.light||pal)[0].hex, (neutrals.medium||pal)[0].hex, (neutrals.medium||pal)[1] ? (neutrals.medium||pal)[1].hex : pal[1].hex, pal[2].hex ];
  const hiC = [ '#1C1C1C', '#FFFFFF', '#F2F2F2', '#E8E8E8' ];
  add('prints1', 'content', `${title('pr1.t', 'Prints And Patterns')}
    <div class="tiles3">${[good1, good2, bad1].map((c,i)=>`<div class="tile">${A.patternTile(ruleStyle, c, 1.1)}<div class="mark">${i<2?A.ICON.great:A.ICON.poor}</div></div>`).join('')}</div>
    ${T('pr1.p', 'When deciding on a print, make sure the dominating colour is from your palette. If little elements of the print are not from your palette, that’s okay, but 80% of the colours should be from your palette.', 'p', 'body')}
    <div class="tiles2">${[loC, hiC].map((c,i)=>`<div class="tile sm">${A.patternTile('leaf', c, 1)}<em>${i?'high contrast pattern':'low contrast pattern'}</em></div>`).join('')}</div>
    ${T('pr1.c', P.contrast === 'high' ? '<b>A medium to high contrast print suits you best</b>, as it matches the level of contrast in your natural colouring.' : P.contrast === 'medium' ? '<b>A medium contrast print is ideal for you</b>, as it matches the balanced contrast in your natural colouring.' : '<b>A low to medium contrast print is better than high contrast</b>, as it matches the level of contrast in your natural colouring.', 'p', 'body')}`);
  add('prints2', 'content', `${title('pr2.t', 'Prints And Patterns')}
    <div class="ptiles">${(P.good||[]).slice(0,10).map((nm,i)=>`<div class="ptile">${IMG('pr2.'+i, A.patternTile(A.printStyle(nm), pcol(), P.scale === 'large' ? 1.5 : P.scale === 'small' ? 0.75 : 1.05))}<span>${esc(nm)}</span></div>`).join('')}</div>
    ${T('pr2.p', esc(P.text || ''), 'p', 'body')}`);
  add('prints3', 'content', `${title('pr3.t', 'Prints To Avoid')}
    <div class="avoidprints">${(P.avoid||[]).slice(0,2).map((a,i)=>`<div class="ap">${IMG('pr3.'+i, A.patternTile(A.printStyle(a.name) === 'floral' && i===1 ? 'floral' : (i ? 'floral' : 'dots'), i ? [avoid[3]?avoid[3].hex:'#fff', avoid[0]?avoid[0].hex:'#0050ff', avoid[1]?avoid[1].hex:'#000', '#ffffff'] : [avoid[2]?avoid[2].hex:'#ccc', avoid[4]?avoid[4].hex:'#333', avoid[5]?avoid[5].hex:'#000', '#fff'], i ? 2.2 : 1.4))}<div>${T('pr3.n'+i, esc(a.name), 'p', 'body')}${T('pr3.w'+i, esc(a.why), 'p', 'body small')}</div></div>`).join('')}</div>
    ${T('pr3.p', `<b><i>${esc(P.avoidText || '')}</i></b>`, 'p', 'body')}`);
  /* 16. Combinations */
  const mono = pairs(rng, pal, (a,b)=>hueDiff(a,b) < 16 && C(a) > 8 && C(b) > 8 && Math.abs(L(a)-L(b)) > 10 && Math.abs(L(a)-L(b)) < 34, 8);
  const neigh = pairs(rng, pal, (a,b)=>{ const d = hueDiff(a,b); return d > 28 && d < 75 && Math.abs(L(a)-L(b)) < 12 && C(a) > 14 && C(b) > 14; }, 6);
  const comp = pairs(rng, pal, (a,b)=>{ const d = hueDiff(a,b); return d > 125 && Math.abs(L(a)-L(b)) < 22 && C(a) > 12 && C(b) > 12; }, 12, true);
  const pairBox = (p, lbl) => p ? `<div class="pairbox"><div><i style="background:${p[0].hex}"></i><i style="background:${p[1].hex}"></i></div><em>${lbl}</em></div>` : '';
  const ln = (neutrals.light||[])[0], dkA = shuffleR(rng, pal.filter(c => L(c.hex) < 55 && C(c.hex) > 15))[0];
  add('combos', 'content', `${title('comb.t', 'Colour Combinations')}${bullets('comb', X.combinations)}
    <div class="pairs3">${pairBox(mono[0],'monochromatic')}${pairBox(neigh[0],'neighbouring hues')}${ln && dkA ? pairBox([ln, dkA], 'lighter neutral + darker accent') : ''}</div>`);
  /* 17–20. Outfit boards */
  const looks = X.looks || {};
  const board = (id, ttl, figs, cap) => add(id, 'content', `${title(id+'.t', ttl)}<div class="figs">${figs.map((f,i)=>IMG(`${id}.f${i}`, f, 'figslot')).join('')}</div>${T(id+'.p', cap, 'p', 'body narrow')}`);
  const dn = neutrals.dark && neutrals.dark.length ? neutrals.dark : allNeutrals;
  const lnL = neutrals.light && neutrals.light.length ? neutrals.light : allNeutrals;
  const mnL = neutrals.medium && neutrals.medium.length ? neutrals.medium : allNeutrals;
  const TWO = ['trousers','skirt','kurta','saree'];
  board('mono', 'Monochromes', (mono.length ? mono : [[pal[0],pal[1]]]).slice(0,3).map((p,i)=>fig({top:p[0].hex, bottom:p[1].hex, coat: i===0 ? shade(p[1].hex, 6) : null, bag: shade(p[1].hex,-14), shoes: shade(p[1].hex,-20)}, i===0 ? 'trousers' : pickR(rng, TWO))),
    `<b>Monochrome or value contrast:</b> wearing the same colour in different depths, prints and textures. ${esc(looks.monochrome || '')}`);
  board('hue', 'Hue Contrast', (neigh.length ? neigh : mono).slice(0,3).map((p,i)=>fig({top:p[0].hex, bottom:p[1].hex, coat: i===1 ? pickR(rng, mnL).hex : null, bag: pickR(rng, dn).hex, shoes: pickR(rng, dn).hex}, i===1 ? 'trousers' : pickR(rng, TWO))), esc(looks.hueContrast || ''));
  board('darkn', 'Dark Neutrals', [0,1,2].map(()=>{ const d = pickR(rng, dn).hex, a = pickR(rng, midPal.length ? midPal : pal).hex; return fig({top:a, bottom:d, coat: rng() < .6 ? d : null, bag: shade(d,-8), shoes: shade(d,-14), accent: pickR(rng, richPal.length ? richPal : pal).hex}); }), esc(looks.darkNeutrals || ''));
  board('lightn', 'Light Neutrals', [0,1,2].map(()=>{ const l = pickR(rng, lnL).hex, m = pickR(rng, mnL).hex; return fig({top:l, bottom: rng()<.5 ? l : m, coat: rng()<.6 ? m : null, bag: pickR(rng, dn).hex, shoes: pickR(rng, mnL).hex, accent: pickR(rng, midPal.length ? midPal : pal).hex}); }), esc(looks.lightNeutrals || ''));
  /* 21. Neutrals & accents: one outfit, five accents */
  const baseD = pickR(rng, dn).hex, accs = shuffleR(rng, richPal.length >= 5 ? richPal : pal).slice(0,5);
  add('accents', 'content', `${title('acc.t', 'Neutrals & Accents')}
    <div class="accrow"><div class="figs five">${accs.map((a,i)=>`<div class="lookc">${IMG('acc.f'+i, fig({top: baseD, bottom: baseD, coat: i===2 ? a.hex : null, bag: i%2 ? a.hex : shade(baseD,-10), shoes: a.hex, accent: a.hex}, 'trousers'), 'figslot')}<span>Look ${i+1}</span></div>`).join('')}</div>
    <div class="acctext">${T('acc.p', esc(looks.accents || ''), 'p', 'body')}<div class="dots">${accs.map(a=>`<i style="background:${a.hex}" title="${esc(a.name)}"></i>`).join('')}</div></div></div>`);
  /* 22–23. Neutrals with accent sets */
  const nsets = shuffleR(rng, allNeutrals).slice(0,6);
  [0,1].forEach(s => add('nsets'+s, 'content', `<div class="nshead"><h2 class="sub">Neutrals</h2><h2 class="sub">Accent colours</h2></div>
    ${nsets.slice(s*3, s*3+3).map(nu => `<div class="nsrow"><div class="nsbig">${sw(nu,'big')}</div><div class="swrow">${shuffleR(rng, (richPal.length ? richPal : pal).filter(c => c.hex !== nu.hex)).slice(0,5).map(c=>sw(c)).join('')}</div></div>`).join('')}`));
  /* 24. Monochrome pairs, 25–26 complementary pairs */
  const pairGrid = (id, ttl, list, cap) => add(id, 'content', `<h2 class="sub">${ttl}</h2><div class="pgrid">${list.map(p=>`<div class="pp">${sw(p[0])}${sw(p[1])}</div>`).join('')}</div>${cap ? T(id+'.p', cap, 'p', 'body') : ''}`);
  pairGrid('monop', 'Monochromes', (mono.length ? mono : []).slice(0,6), 'Use these pairings as a starting point for real outfits: a silk blouse and tailored trousers, a saree and contrasting blouse, or a kurta with a dupatta. Adjust the scale of contrast to the fabric, occasion and mood.');
  if (comp.length) pairGrid('comp1', 'Complementary', comp.slice(0,6), '');
  if (comp.length > 6) pairGrid('comp2', 'Complementary', comp.slice(6,12), '');
  /* 27. Wearing contrast */
  const deepRich = shuffleR(rng, pal.filter(c => L(c.hex) < 45 && C(c.hex) > 18));
  const ups = [0,1].map(i => { const d = (deepRich[i] || pal[i]).hex; return fig({top:d, bottom: i ? d : shade(d,-6), accent:'#C9A04A', bag:'#C9A04A', shoes: shade(d,-15)}, i ? 'saree' : 'dress'); });
  const downs = [0,1].map(i => { const p = mono[i+1] || mono[0] || [pal[2], pal[3]]; return fig({top:p[1].hex, bottom:p[1].hex, coat:p[0].hex, bag: shade(p[0].hex,-12), shoes: shade(p[1].hex,-12)}, 'trousers'); });
  add('contrast', 'content', `${title('con.t', 'Wearing Contrast')}<div class="contrast2">
    <div><div class="figs duo">${ups.map((f,i)=>IMG('con.u'+i, f, 'figslot')).join('')}</div>${T('con.up', `<b><i>${esc(looks.contrastUp || '')}</i></b>`, 'p', 'body small')}</div>
    <div><div class="figs duo">${downs.map((f,i)=>IMG('con.d'+i, f, 'figslot')).join('')}</div>${T('con.down', `<b><i>${esc(looks.contrastDown || '')}</i></b>`, 'p', 'body small')}</div></div>`);

  /* ---------- Textures & fabrics ---------- */
  divider('div-tex', 'Textures and Fabrics');
  const F = X.fabrics || {good:[], bullets:[]};
  add('fabrics', 'content', `${title('fab.t', 'Textures & Fabrics')}
    <div class="fabrics">${(F.good||[]).slice(0,9).map((f,i)=>`<div class="fab">${IMG('fab.'+i, A.fabric(f.finish, pickR(rng, [...pal, ...allNeutrals]).hex))}<span>${esc(f.name)}</span></div>`).join('')}${(F.good||[]).length > 9 ? `<div class="fab more">${T('fab.more', (F.good||[]).slice(9,12).map(f=>esc(f.name)).join('<br>'), 'p')}</div>` : ''}</div>${bullets('fab.b', F.bullets)}`);
  deckSlide('denim', '28', ratePal(['great'], 12));

  /* ---------- Hair & eyes ---------- */
  divider('div-hair', 'Hair and Eye Color');
  deckSlide('hair', '30', rateHairDeck);
  const bestHair = rateHair(HAIR.map(hc => ({...hc, vec: hairAxes(hc.hex)})), season).filter(h => h.mark === 'great').sort((a,b)=>a.d-b.d).slice(0,2);
  add('hair2', 'split2', `${title('hair2.t', 'Hair Colour')}<div class="hairpics">${IMG('hair2.img0', A.hairSwatch(hair))}${IMG('hair2.img1', A.hairSwatch((bestHair[0] || {hex: hair}).hex), 'b')}</div>
    ${(X.hairText||[]).map((p,i)=>T('hair2.p'+i, esc(p), 'p', 'body')).join('')}`);
  const ey = X.eyewear || {frames:[], text:''};
  add('eyewear', 'content', `${title('eye.t', 'Eyewear & Lenses')}
    <div class="frames">${(ey.frames||[]).slice(0,3).map((f,i)=>`<div class="frame">${IMG('eye.img'+i, A.glasses(f.hex))}${T('eye.c'+i, esc(f.name), 'span')}</div>`).join('')}</div>
    ${T('eye.p', esc(ey.text || ''), 'p', 'body')}`);

  /* ---------- Makeup ---------- */
  divider('div-makeup', 'Makeup');
  const ut = UNDERTONE[X.undertone] || UNDERTONE['neutral'];
  const clientDepth = ctx.colors ? FOUND_DEPTHS.reduce((b,d,i)=> Math.abs(d[1]-ctx.colors.skin.L) < Math.abs(FOUND_DEPTHS[b][1]-ctx.colors.skin.L) ? i : b, 0) : -1;
  add('foundation', 'content', `${title('fnd.t', 'Foundation')}
    <div class="found">${FOUND_DEPTHS.map(([lbl,l],i)=>`<div class="fd ${i===clientDepth?'you':''}"><div class="fpair">${ut.map(([u,a,b])=>`<div style="background:${lab2hex({L:l,a,b})}"><span style="color:${l<60?'#fff':'#2a2422'}">${u}</span></div>`).join('')}</div><em>${lbl}${i===clientDepth?' · you':''}</em></div>`).join('')}</div>
    ${(X.foundationText||[]).map((p,i)=>T('fnd.p'+i, `<i>${esc(p)}</i>`, 'p', 'body')).join('')}`);
  const PR = X.products || {};
  /* product edits */
  const prodCard = (p, art, k) => `<div class="prod">${IMG(k, art, 'part')}<b>${esc((p.brand||'').toUpperCase())}<br>${esc((p.shade||'').toUpperCase())}</b><span class="use">${esc(p.use||'')}</span>${p.note ? `<p>${esc(p.note)}</p>` : ''}</div>`;
  const NOTE = 'Shade names, formulas and availability can change. Swatch on your own skin in daylight before buying.';
  const lipArt = hex => `<svg viewBox="0 0 120 70" class="gemsvg"><path d="M4 34 C22 10 44 4 60 16 C76 4 98 10 116 34 C98 60 78 68 60 68 C42 68 22 60 4 34Z" fill="${hex}"/><path d="M4 34 C30 28 46 30 60 34 C74 30 90 28 116 34 C92 40 76 42 60 40 C44 42 28 40 4 34Z" fill="${shade(hex,-22)}"/><path d="M34 22 C44 16 52 16 58 21" stroke="#fff" stroke-opacity=".28" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
  const pBlush = add.bind(null, 'pblush', 'content edit'), pEyes = add.bind(null, 'peyes', 'content edit');
  const editBlush = () => { if ((PR.blush||[]).length) pBlush(`${title('pb.t', 'Your Blush Edit')}${T('pb.s', esc(v(X.opener) || ''), 'p', 'sub')}<div class="prods four ${PR.blush.length > 4 ? 'n5' : PR.blush.length < 4 ? 'n3' : ''}">${PR.blush.slice(0,5).map((p,i)=>prodCard(p, A.compact(((BL.shades||[])[i] || {hex:'#D98A7A'}).hex), 'pb.img'+i)).join('')}</div>${T('pb.how', `How to wear them: ${esc((BL.bullets||[]).slice(2,4).join(' '))}`, 'p', 'how')}${T('pb.n', NOTE, 'p', 'note')}`); };
  const editEyes = () => { if ((PR.eyeshadow||[]).length) pEyes(`${title('pe.t', 'Your Eyeshadow Edit')}${T('pe.s', 'Palettes in your own tones, from everyday ease to wedding-season depth.', 'p', 'sub')}<div class="prods four ${PR.eyeshadow.length > 4 ? 'n5' : PR.eyeshadow.length < 4 ? 'n3' : ''}">${PR.eyeshadow.slice(0,5).map((p,i)=>prodCard(p, A.quad(shuffleR(rng, [...(ES.everyday||[]), ...(ES.drama||[])]).slice(0,4).map(c=>c.hex)), 'pe.img'+i)).join('')}</div>${T('pe.how', `How to wear them: ${esc(ES.text || '')}`, 'p', 'how')}${T('pe.n', NOTE, 'p', 'note')}`); };
  const lipHex = i => ((LP.shades||[])[i % Math.max(1,(LP.shades||[]).length)] || {hex:'#B5544A'}).hex;
  const editLips = () => {
    const list = PR.lipstick || []; if (!list.length) return;
    add('plips', 'content edit', `${title('pl.t', 'Your Lipstick Edit')}<div class="prods five">${list.slice(0,10).map((p,i)=>prodCard(p, A.lipstick(lipHex(i)), 'pl.img'+i)).join('')}</div>${T('pl.n', 'Product shade names, formulas and retail availability can change. Test on your own lips in daylight and confirm the current formula at an authorised counter before purchasing.', 'p', 'note')}`);
    const isEve = p => /even|occasion|festive|red|night/i.test(p.use || ''), idx = list.map((p,i)=>i);
    const day = idx.filter(i => !isEve(list[i])).slice(0,4), eve = idx.filter(i => isEve(list[i])).slice(0,4);
    if (day.length + eve.length >= 4) add('plips2', 'content edit', `${title('pl2.t', 'Your Lips, Day to Evening')}<div class="prods lips4">${[...day, ...eve].map(i=>prodCard(list[i], lipArt(lipHex(i)), 'pl2.img'+i)).join('')}</div>${T('pl2.n', 'By day, choose a shade close to your natural lip; by evening, go deeper in the same family. Test on your own lips in daylight before buying.', 'p', 'note')}`);
  };

  const strokes = (list, k) => `<div class="strokes ${k || ''}">${(list||[]).map((c,i)=>`<div class="stk"><div class="sart">${A.stroke(c.hex, i)}</div><em>${esc(c.name)}</em>${c.best ? `<div class="tick">${A.ICON.great}</div>` : ''}</div>`).join('')}</div>`;
  const BZ = X.bronzer || {shades:[], text:''};
  add('bronzer', 'content', `${title('bz.t', 'Bronzer')}${strokes(BZ.shades)}<ul class="bl">${T('bz.p', esc(BZ.text), 'li')}</ul>`);
  const BL = X.blush || {shades:[], bullets:[]};
  add('blush', 'content', `${title('bl.t', 'Blusher')}${strokes(BL.shades)}${bullets('bl.b', BL.bullets)}`);
  editBlush();
  const MS = X.mascara || {mascara:[], liners:[], bullets:[]};
  add('mascara', 'content', `${title('ms.t', 'Mascara & Eyeliner')}${strokes(MS.mascara, 'ms1')}<ul class="bl">${(MS.bullets||[]).slice(0,1).map((t,i)=>T(`ms.b.${i}`, esc(t), 'li')).join('')}</ul>${strokes(MS.liners, 'ms2')}<ul class="bl">${(MS.bullets||[]).slice(1).map((t,i)=>T(`ms.b.${i+1}`, esc(t), 'li')).join('')}</ul>`);
  const ES = X.eyeshadow || {everyday:[], drama:[], text:''};
  add('eyeshadow', 'content', `${title('es.t', 'Eye Shadow')}<div class="esgrid"><h3 class="lbl">Neutrals / Smoky eye</h3><div class="swrow">${(ES.everyday||[]).slice(0,6).map(c=>sw(c)).join('')}</div><h3 class="lbl">Drama colours</h3><div class="swrow">${(ES.drama||[]).slice(0,6).map(c=>sw(c)).join('')}</div>
    <div class="indian"><h3 class="lbl">Indian look</h3><div class="swrow">${(ES.indian && ES.indian.length ? ES.indian : [(BZ.shades||[])[1], (BL.shades||[])[2], ((X.lipsticks||{}).shades||[])[3]]).filter(Boolean).slice(0,3).map(c=>sw(c)).join('')}</div></div></div><ul class="bl">${T('es.p', esc(ES.text), 'li')}</ul>`);
  editEyes();
  const LP = X.lipsticks || {shades:[], bullets:[]};
  add('lipsticks', 'content', `${title('lp.t', 'Lipsticks')}<div class="lips">${(LP.shades||[]).slice(0,10).map(c=>sw(c)).join('')}</div>${bullets('lp.b', LP.bullets)}`);
  editLips();
  const look = (id, ttl, steps, faceBg) => add(id, 'split2', `${title(id+'.t', ttl)}<div class="lookrow ${id === 'evening' ? 'eve' : ''}">${IMG(id+'.img', safeSrc(ctx.face) ? `<img src="${esc(ctx.face)}" alt="" class="cover-img">` : A.landscape(landPal(), rng), 'lookimg')}
    <div>${bullets(id+'.b', steps)}</div></div>`);
  look('natural', 'Makeup: Natural Look', X.naturalLook, [(BL.shades||[])[0], (ES.everyday||[])[1], (LP.shades||[])[0]].filter(Boolean));
  look('evening', 'Makeup: Evening Look', X.eveningLook, [(BZ.shades||[])[3], (ES.drama||[])[0], (LP.shades||[])[7]].filter(Boolean));
  /* ---------- Accessories ---------- */
  divider('div-acc', 'Accessories');
  const metRated = rateByVector(METALS, season);
  const topMetals = [...metRated].sort((a,b)=>a.d-b.d).slice(0,3);
  const gemsRated = rateByPalette(GEMS, [...pal, ...allNeutrals], avoid);
  const topGems = [...gemsRated].sort((a,b)=>a.fit-b.fit).slice(0,5);
  add('metals', 'content', `${title('met.t', 'Metals & Gemstones')}<div class="metsq">${topMetals.map(m=>`<div><div class="msq">${A.metalBar(m.hex)}</div><em>${esc(m.name)}</em></div>`).join('')}</div>
    ${T('met.p', esc(X.metalsText || ''), 'p', 'body small')}<div class="gemrow">${topGems.map(g=>`<div class="gm">${A.gem(g.hex, g.cut)}<em>${esc(g.name)}</em></div>`).join('')}</div><ul class="bl">${T('gem.p', esc(X.gemsText || ''), 'li')}</ul>`);
  deckSlide('jewellery', '48', rateMetal, [T('jw.p', esc(X.metalsText || ''), 'p', 'body')]);
  deckSlide('bands', '49', rateFinish);
  deckSlide('rare1', '50', rateDiamond);
  deckSlide('rare2', '51');
  deckSlide('rare3', '52');
  deckSlide('precious', '53', ratePal(['great'], 3));
  deckSlide('precious2', '54', ratePal(['great'], 5));
  deckSlide('gems', '55');
  deckSlide('gems2', '56');
  deckSlide('othermetals', '57', rateMetal, [T('om.p', sT >= 0 ? 'Warm brass, copper, antique gold and softly burnished metallic finishes echo the warmth of your colouring and the richness of Indian textiles, zari and jewellery. Cooler metals such as pewter, steel and silver need not be excluded; consider their finish, and whether warmer colours elsewhere in the look create balance.' : 'Silver, white gold, platinum and cool pewter echo the cool clarity of your colouring. Warm brass and copper need not be excluded; choose softer, brushed finishes and balance them with cooler colours near your face.', 'p', 'body')]);
  ['58', '59', '60'].forEach((n, i) => deckSlide('metalcol' + (i + 1), n));
  add('universal', 'content', `${title('uni.t', 'Universal Colours', 'alt')}<div class="unigrid">${UNIVERSAL.map(c=>`<div class="uc"><i style="background:${c.hex}"></i><span>${esc(c.name)}: ${c.hex}</span></div>`).join('')}</div>
    <ul class="bl">${T('uni.p', 'Some shades are easier to adapt across different colour palettes, particularly those with moderate saturation and balanced temperature. No colour is universally flattering on everyone. Test a shade close to the face in daylight and adjust contrast, neckline or makeup to suit your own colouring.', 'li')}</ul>`);
  const off = avoid.length ? avoid : [{hex:'#FF1493'}];
  const bfig = [0,1,2,3].map(i => { const o = off[i % off.length].hex, n = pickR(rng, allNeutrals.length ? allNeutrals : pal).hex; return i === 3 ? fig({top: pickR(rng, pal).hex, bottom: n, bag: o, shoes: n}, 'trousers') : fig({top: i===2 ? o : n, bottom: i===2 ? n : o, coat: i===1 ? o : null, bag: n, shoes: n, accent: i===2 ? pickR(rng, pal).hex : null}, i===0 ? 'skirt' : 'trousers'); });
  add('beyond', 'content', `${title('bey.t', 'Styling Colours Beyond Your Palette')}<div class="beyond">${(X.beyond||[]).slice(0,4).map((t,i)=>`<div class="by">${IMG('bey.f'+i, bfig[i], 'figslot sm')}${T('bey.'+i, esc(t), 'p', 'body small')}</div>`).join('')}</div>`);
  /* closing */
  add('closing', 'closing', `${logo('close-logo')}${T('close.t', esc(S.closing), 'div', 'close-t')}${T('close.c', `For any further queries please contact ${esc(S.brand)}<br>${esc(S.email)}<br>Ph: ${esc(S.phone)}`, 'div', 'close-c')}`);
  add('end', 'endpage', `<div class="cover-bg" style="background:${coverCol}"></div>`);

  /* slides the consultant added for this client */
  const PH = '<div class="ph">Add a picture</div>';
  (Array.isArray(rec.custom) ? rec.custom : []).filter(c => c && /^c_[a-z0-9]{1,24}$/.test(c.id)).forEach(c => {
    if (c.type === 'board') add(c.id, 'content custom', `${title(c.id+'.t', 'Inspiration')}<div class="cboard">${[0,1,2,3,4,5].map(i => IMG(`${c.id}.p${i}`, PH, 'bslot')).join('')}</div>${T(c.id+'.p', 'Looks and details in your colours.', 'p', 'body small')}`);
    else if (c.type === 'pic') add(c.id, 'split custom', `${IMG(c.id+'.img', PH, 'left-img')}<div class="right-col">${title(c.id+'.t', 'Your title')}${T(c.id+'.p', 'Write your text here.', 'p', 'body')}</div>`);
    else add(c.id, 'content custom', `${title(c.id+'.t', 'Your title')}${T(c.id+'.p', 'Write your text here.', 'p', 'body')}`);
  });
  /* the consultant's own slide order, then hidden slides (per client first, otherwise the default from Settings) */
  let list = slides.map(html => ({id: /data-id="([^"]*)"/.exec(html)[1], html}));
  if (Array.isArray(rec.order) && rec.order.length) {
    const byId = new Map(list.map(x => [x.id, x])), out = rec.order.filter((id, i, a) => typeof id === 'string' && byId.has(id) && a.indexOf(id) === i).map(id => byId.get(id)), placed = new Set(out.map(x => x.id));
    list.forEach((x, i) => { if (placed.has(x.id)) return; const prev = list.slice(0, i).reverse().find(p => placed.has(p.id)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, x); placed.add(x.id); });
    list = out;
  }
  const AUTO_HIDE = ['colouring', 'drapes', ...(sT < 0 ? ['metalcol1', 'metalcol2', 'metalcol3'] : [])];   // not in the consultant's own deck, or warm-only pictures
  const hid = id => rec.hidden && Object.prototype.hasOwnProperty.call(rec.hidden, id) ? !!rec.hidden[id] : (S.hiddenSlides || []).includes(id) || AUTO_HIDE.includes(id);
  return list.map(x => hid(x.id) ? x.html.replace('class="slide ', 'class="slide is-hidden ') : x.html).join('');

  /* ----- helpers that need the closure ----- */
  function landPal(){
    const light = [...pal].sort((a,b)=>L(b.hex)-L(a.hex));
    const dark = [...pal].sort((a,b)=>L(a.hex)-L(b.hex));
    return [light[2].hex, (light[8]||light[3]).hex, (richPal[Math.floor(rng()*richPal.length)]||light[5]).hex, (dark[14]||dark[3]).hex, (dark[8]||dark[2]).hex, (dark[3]||dark[1]).hex, (pal.find(c => H(c.hex) > 170 && H(c.hex) < 260 && L(c.hex) > 35) || light[10] || light[4]).hex];
  }
  function story(){
    const a = rec.answers || {};
    const Q = {calm:'a quiet grace', warm:'a natural warmth', confident:'an easy confidence', creative:'a creative spark', elegant:'a refined elegance', joyful:'a bright joyfulness', gentle:'a gentle softness', bold:'a striking boldness', classic:'a timeless poise', thoughtful:'a thoughtful calm', energetic:'a lively energy', caring:'a caring presence'};
    const words = (a.words || []).map(w => Q[w]).filter(Boolean);
    const out = [];
    out.push(`${esc(first)}, there is ${words[0] || pickR(rng, ['a quiet grace','a natural warmth','an easy poise'])} in the way you carry yourself, and your colouring reflects it beautifully.`);
    if (a.work) out.push(`As ${esc(a.work)}, you bring a great deal of yourself to every day. ${esc(v(X.storyColouring))}`);
    else out.push(esc(v(X.storyColouring)));
    const LIKES = {
      classics: 'You love the classics and have little patience for passing trends.',
      comfort: 'You value comfort and prefer clothes that move with you through a full day.',
      minimal: 'You prefer clean lines and a calm, edited wardrobe.',
      trends: 'You enjoy fashion and like to try what is new, as long as it feels like you.',
      statement: 'You enjoy a statement piece that starts a conversation.',
      western: 'Tailored western wear is where you feel most yourself.',
      festive: 'Festive dressing is where you truly shine.',
      indian: `Your love of India’s own textiles${a.textiles ? `, especially ${esc(a.textiles)},` : ''} is your truest signature.`,
    };
    const likes = (a.likes || []).map(k => LIKES[k]).filter(Boolean);
    if (a.textiles && !(a.likes||[]).includes('indian')) likes.push(`Fabrics like ${esc(a.textiles)} feel most like you.`);
    if (likes.length) out.push(likes.join(' '));
    const tr = base.traits || {};
    const ADJ = {Light:['light, delicate','that keep you looking fresh and luminous'], Warm:['golden, glowing','that bring out the warmth in your skin'], Bright:['clear, vivid','that match your natural sparkle'], Cool:['cool, refined','that look crisp and composed'], Soft:['soft, gently blended','that look polished without ever shouting'], Deep:['deep, rich','that match the depth of your own colouring']}[season.split(' ')[0]] || ['harmonious','that look polished and effortless'];
    out.push(`${esc(display)} suits you perfectly, with ${ADJ[0]} colours ${ADJ[1]}.`);
    if (a.occasions) out.push(`When you are dressing for ${esc(a.occasions)}, your palette gives you an easy, confident starting point.`);
    out.push(`${esc(v(X.storyPhoto))} ${esc(v(X.storyClose))}`);
    return out;
  }
}

window.REPORT = {cleanEdit, safeSrc, build, mulberry32};
})();
