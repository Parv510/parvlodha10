/* Drawn artwork for the report: everything is generated as SVG in the client's colours,
   so each report looks different without needing stock photos. */
(function(){
'use strict';
const {shade, mix, hex2lab} = window.CS;
let uid = 0;
const id = p => `${p}${++uid}`;
const svg = (vb, body, attrs='') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" ${attrs}>${body}</svg>`;
const st = (hex, d=-18) => shade(hex, d);

/* ---------- Ticks & crosses (like the consultant's slides) ---------- */
const ICON = {
  great: `<svg viewBox="0 0 24 24" class="ico"><circle cx="12" cy="12" r="11" fill="#2E9E5B"/><path d="M6.5 12.5l3.5 3.5 7.5-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" class="ico"><circle cx="12" cy="12" r="11" fill="#E7A3B6"/><path d="M6.5 12.5l3.5 3.5 7.5-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  poor: `<svg viewBox="0 0 24 24" class="ico"><circle cx="12" cy="12" r="11" fill="#E0393E"/><path d="M8 8l8 8M16 8l-8 8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>`,
};

/* ---------- Fashion figure ---------- */
/* c = {skin, hair, top, bottom, coat, bag, shoes, accent}; kind = 'trousers' | 'dress' | 'skirt' | 'kurta' | 'saree' */
function figure(c, kind = 'trousers', opts = {}){
  const s = c.skin || '#D9A786', h = c.hair || '#3B2A22';
  const o = (fill) => `fill="${fill}" stroke="${st(fill)}" stroke-width="0.8" stroke-linejoin="round"`;
  let b = '';
  // long hair behind
  b += `<path d="M45 34 C42 12 78 12 75 34 L79 74 C70 70 50 70 41 74 Z" fill="${h}"/>`;
  // legs (skin) where visible
  if (kind === 'dress' || kind === 'skirt') b += `<path d="M50 230 L48 268 L54 268 L57 232 Z M63 232 L66 268 L72 268 L70 230 Z" fill="${s}"/>`;
  // bottoms
  if (kind === 'trousers') b += `<path d="M40 118 L80 118 L84 268 L66 268 L60 150 L54 268 L36 268 Z" ${o(c.bottom)}/>`;
  if (kind === 'skirt') b += `<path d="M41 116 L79 116 L94 240 L26 240 Z" ${o(c.bottom)}/><path d="M50 122 L44 238 M60 122 L60 240 M70 122 L76 238" stroke="${st(c.bottom,-10)}" stroke-width="0.6" fill="none"/>`;
  if (kind === 'kurta') b += `<path d="M40 196 L80 196 L88 268 L63 268 L60 212 L57 268 L32 268 Z" ${o(c.bottom)}/>`;
  if (kind === 'saree') b += `<path d="M40 112 L80 112 L90 268 L30 268 Z" ${o(c.bottom)}/><path d="M30 262 L90 262 L90 268 L30 268 Z" fill="${c.accent || st(c.bottom,-15)}"/><path d="M48 116 L40 266 M58 116 L56 266 M68 116 L72 266" stroke="${st(c.bottom,-10)}" stroke-width="0.6" fill="none"/>`;
  // shoes
  b += `<path d="M36 266 Q34 274 44 274 L54 274 L54 266 Z M66 266 L66 274 L76 274 Q86 274 84 266 Z" fill="${c.shoes || st(c.bottom,-20)}"/>`;
  // top / dress / kurta
  if (kind === 'dress') b += `<path d="M42 60 Q60 54 78 60 L80 112 L94 236 L26 236 L40 112 Z" ${o(c.top)}/><path d="M40 112 L80 112" stroke="${c.accent || st(c.top,-15)}" stroke-width="3"/>`;
  else if (kind === 'kurta') b += `<path d="M42 60 Q60 54 78 60 L81 120 L90 204 L30 204 L39 120 Z" ${o(c.top)}/><path d="M60 62 L60 96" stroke="${st(c.top,-14)}" stroke-width="0.8"/><path d="M31 196 L89 196" stroke="${c.accent || st(c.top,-15)}" stroke-width="2.4"/>`;
  else if (kind === 'saree') b += `<path d="M44 60 Q60 55 76 60 L78 106 L42 106 Z" ${o(c.top)}/><path d="M78 58 L82 70 L52 200 L40 196 Z" fill="${c.bottom}" stroke="${st(c.bottom)}" stroke-width="0.8"/><path d="M80 64 L48 198" stroke="${c.accent || st(c.bottom,-15)}" stroke-width="3"/>`;
  else b += `<path d="M42 60 Q60 54 78 60 L81 120 L39 120 Z" ${o(c.top)}/>`;
  // arms / sleeves
  const sleeve = kind === 'saree' ? s : c.top;
  b += `<path d="M42 61 L33 67 L28 140 L36 140 L42 84 Z" ${o(sleeve)}/><path d="M78 61 L87 67 L92 140 L84 140 L78 84 Z" ${o(sleeve)}/>`;
  b += `<circle cx="32" cy="144" r="4" fill="${s}"/><circle cx="88" cy="144" r="4" fill="${s}"/>`;
  // coat (open front) over everything
  if (c.coat) {
    b += `<path d="M41 59 Q60 55 79 59 L89 232 L67 232 L64 88 L56 88 L53 232 L31 232 Z" ${o(c.coat)}/>`;
    b += `<path d="M41 60 L32 67 L27 142 L37 142 L42 86 Z" ${o(c.coat)}/><path d="M79 60 L88 67 L93 142 L83 142 L78 86 Z" ${o(c.coat)}/>`;
    b += `<path d="M56 88 L50 60 M64 88 L70 60" stroke="${st(c.coat,-12)}" stroke-width="1" fill="none"/>`;
  }
  // scarf / necklace accent
  if (c.accent && kind !== 'saree' && kind !== 'dress' && opts.scarf !== false) b += `<path d="M52 58 Q60 66 68 58 L66 64 Q60 70 54 64 Z" fill="${c.accent}"/><path d="M58 64 L55 84 L61 82 Z" fill="${c.accent}"/>`;
  // neck & head
  b += `<rect x="55.5" y="46" width="9" height="13" rx="3" fill="${s}"/>`;
  b += `<ellipse cx="60" cy="33" rx="12.5" ry="15.5" fill="${s}"/>`;
  b += `<path d="M47 32 C47 16 73 14 73 30 C66 22 56 22 47 32 Z" fill="${h}"/>`;
  // bag
  if (c.bag) {
    const bx = opts.bagLeft ? 14 : 84;
    b += `<path d="M${bx+4} 142 Q${bx+11} 128 ${bx+18} 142" fill="none" stroke="${st(c.bag,-10)}" stroke-width="1.6"/><rect x="${bx}" y="141" width="22" height="18" rx="3" ${o(c.bag)}/>`;
  }
  return svg('0 0 120 280', b, 'class="fig"');
}

/* ---------- Season landscape (sky, sun, mountains, water) ---------- */
function landscape(pal, rng){
  const g = id('sky'), w = id('wat');
  const [sky1, sky2, sun, m1, m2, m3, water] = pal;
  const ridge = (y, amp, seed) => { let d = `M0 ${y}`; for (let x=0; x<=400; x+=20) { const yy = y - Math.abs(Math.sin((x+seed)/57))*amp - Math.abs(Math.sin((x+seed*2)/23))*amp*0.35; d += ` L${x} ${yy.toFixed(1)}`; } return d + ` L400 330 L0 330 Z`; };
  const s1 = Math.floor(rng()*300), s2 = Math.floor(rng()*300), s3 = Math.floor(rng()*300);
  const sx = 90 + rng()*220;
  let b = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient>
    <linearGradient id="${w}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${water}"/><stop offset="1" stop-color="${shade(water,-14)}"/></linearGradient></defs>`;
  b += `<rect width="400" height="560" fill="url(#${g})"/>`;
  b += `<circle cx="${sx}" cy="150" r="46" fill="${sun}" opacity=".85"/>`;
  b += `<path d="${ridge(250, 120, s1)}" fill="${m1}"/>`;
  b += `<path d="${ridge(290, 80, s2)}" fill="${m2}"/>`;
  b += `<path d="${ridge(325, 45, s3)}" fill="${m3}"/>`;
  b += `<rect y="325" width="400" height="235" fill="url(#${w})"/>`;
  b += `<g opacity=".35" transform="translate(0 650) scale(1 -1)"><path d="${ridge(325, 45, s3)}" fill="${m3}"/></g>`;
  b += `<circle cx="${sx}" cy="500" r="40" fill="${sun}" opacity=".18"/>`;
  for (let i=0;i<7;i++){ const y = 350 + i*28; b += `<path d="M${30+rng()*80} ${y} h${80+rng()*160}" stroke="#fff" stroke-opacity=".18" stroke-width="2" stroke-linecap="round"/>`; }
  return svg('0 0 400 560', b, 'preserveAspectRatio="xMidYMid slice" class="fill"');
}

/* ---------- Print / pattern tiles ---------- */
function printStyle(name){
  const n = name.toLowerCase();
  if (/paisley|kalamkari|mughal|buta/.test(n)) return 'paisley';
  if (/bandhani|polka|dot|spot/.test(n)) return 'dots';
  if (/ajrakh|geometric|lattice|deco|tile|mosaic|kantha/.test(n)) return 'geo';
  if (/ikat|patola|tie|shibori/.test(n)) return 'ikat';
  if (/stripe|lehariya|pinstripe|mothra|chevron/.test(n)) return 'stripe';
  if (/leaf|botanical|tropical|jungle|palm|fern|vine/.test(n)) return 'leaf';
  if (/check|gingham|plaid|tartan|houndstooth|madras|herringbone/.test(n)) return 'check';
  if (/abstract|watercolour|watercolor|brush|marble|ombre/.test(n)) return 'abstract';
  if (/animal|leopard|snake|zebra|tiger/.test(n)) return 'animal';
  if (/block|bagru|booti|buti|dabu|sanganeri|kalam|motif/.test(n)) return 'block';
  if (/landscape|scenic|pichwai/.test(n)) return 'scenic';
  return 'floral';
}
function patternTile(style, col, scale = 1){
  const p = id('pt'), [bg, a, b2, c] = col;
  const S = 40*scale;
  let m = '';
  switch(style){
    case 'floral': {
      const fl = (x,y,r,f) => { let s=''; for (let i=0;i<5;i++){ const t=i*72*Math.PI/180; s+=`<ellipse cx="${x+Math.cos(t)*r}" cy="${y+Math.sin(t)*r}" rx="${r*0.9}" ry="${r*0.55}" transform="rotate(${i*72} ${x+Math.cos(t)*r} ${y+Math.sin(t)*r})" fill="${f}"/>`; } return s+`<circle cx="${x}" cy="${y}" r="${r*0.6}" fill="${c}"/>`; };
      m = `<path d="M8 30 q6 -8 14 -4" stroke="${b2}" stroke-width="2.4" fill="none"/><ellipse cx="25" cy="27" rx="5" ry="2.4" fill="${b2}" transform="rotate(-30 25 27)"/>` + fl(12,12,4.2,a) + fl(32,30,3.2,a);
      break; }
    case 'paisley':
      m = `<path d="M12 30 C2 22 6 6 18 6 C28 6 30 18 22 24 C18 27 16 22 19 20" fill="${a}" stroke="${b2}" stroke-width="1.2"/><circle cx="16" cy="14" r="2.4" fill="${c}"/><path d="M32 36 C27 32 29 25 34 25 C38 25 39 30 36 33" fill="${b2}"/>`; break;
    case 'dots':
      m = `<circle cx="10" cy="10" r="3.4" fill="${a}"/><circle cx="30" cy="30" r="3.4" fill="${a}"/><circle cx="30" cy="10" r="1.6" fill="${b2}"/><circle cx="10" cy="30" r="1.6" fill="${b2}"/>`; break;
    case 'geo':
      m = `<path d="M20 2 L38 20 L20 38 L2 20 Z" fill="none" stroke="${a}" stroke-width="3"/><path d="M20 12 L28 20 L20 28 L12 20 Z" fill="${b2}"/><circle cx="0" cy="0" r="4" fill="${c}"/><circle cx="40" cy="0" r="4" fill="${c}"/><circle cx="0" cy="40" r="4" fill="${c}"/><circle cx="40" cy="40" r="4" fill="${c}"/>`; break;
    case 'ikat':
      m = `<g filter="url(#${p}b)"><path d="M0 10 L10 4 L20 10 L30 4 L40 10" stroke="${a}" stroke-width="5" fill="none"/><path d="M0 28 L10 22 L20 28 L30 22 L40 28" stroke="${b2}" stroke-width="5" fill="none"/></g>`; break;
    case 'stripe':
      m = `<rect x="0" y="0" width="5" height="40" fill="${a}"/><rect x="14" y="0" width="2" height="40" fill="${b2}"/><rect x="26" y="0" width="5" height="40" fill="${a}"/>`; break;
    case 'leaf':
      m = `<path d="M6 34 C6 18 20 8 30 6 C30 18 22 32 6 34 Z" fill="${a}"/><path d="M6 34 L28 9" stroke="${b2}" stroke-width="1"/><path d="M28 38 C30 30 36 28 40 28 C38 34 34 38 28 38Z" fill="${b2}"/>`; break;
    case 'check':
      m = `<rect width="20" height="20" fill="${a}" opacity=".55"/><rect x="20" y="20" width="20" height="20" fill="${a}" opacity=".55"/><rect x="0" y="8" width="40" height="4" fill="${b2}" opacity=".7"/><rect x="8" y="0" width="4" height="40" fill="${b2}" opacity=".7"/>`; break;
    case 'abstract':
      m = `<path d="M2 14 C10 2 22 20 30 8 S40 16 40 16 L40 24 C30 30 20 14 10 26 S0 22 0 22Z" fill="${a}" opacity=".8"/><circle cx="30" cy="32" r="6" fill="${b2}" opacity=".7"/>`; break;
    case 'animal':
      m = `<path d="M8 8 c4 -3 9 0 7 4 c-2 4 -9 3 -7 -4z" fill="${a}"/><path d="M26 24 c5 -2 9 2 6 6 c-3 3 -9 1 -6 -6z" fill="${a}"/><circle cx="12" cy="9" r="1.6" fill="${b2}"/><circle cx="30" cy="27" r="1.6" fill="${b2}"/>`; break;
    case 'scenic':
      m = `<path d="M0 30 L10 18 L18 26 L28 12 L40 30 Z" fill="${a}"/><circle cx="31" cy="8" r="4" fill="${c}"/><path d="M0 34 h40" stroke="${b2}" stroke-width="2"/>`; break;
    default: // block print: booti grid
      m = `<path d="M20 6 L26 14 L20 22 L14 14 Z" fill="${a}"/><circle cx="20" cy="14" r="2.4" fill="${c}"/><circle cx="6" cy="30" r="2" fill="${b2}"/><circle cx="34" cy="30" r="2" fill="${b2}"/><path d="M14 30 h12" stroke="${b2}" stroke-width="1.5"/>`;
  }
  const defs = `<defs><filter id="${p}b"><feGaussianBlur stdDeviation="0.9"/></filter><pattern id="${p}" width="${S}" height="${S}" patternUnits="userSpaceOnUse"><g transform="scale(${scale})">${m}</g></pattern></defs>`;
  return svg('0 0 160 160', `${defs}<rect width="160" height="160" fill="${bg}"/><rect width="160" height="160" fill="url(#${p})"/>`, 'preserveAspectRatio="xMidYMid slice" class="fill"');
}

/* ---------- Fabric swatches ---------- */
function fabric(finish, hex){
  const g = id('fb'), n = id('nz'), pt = id('fp');
  let over = '';
  const fold = `<linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".35" stop-color="#fff" stop-opacity="${finish==='shine'?.45:finish==='sheen'?.28:.06}"/><stop offset=".55" stop-color="#000" stop-opacity=".12"/><stop offset=".78" stop-color="#fff" stop-opacity="${finish==='shine'?.38:finish==='sheen'?.2:.04}"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>`;
  const noise = `<filter id="${n}"><feTurbulence type="fractalNoise" baseFrequency="${finish==='texture'?1.4:0.9}" numOctaves="2" seed="${uid}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${finish==='texture'?.55:.22} 0"/></filter>`;
  let defs = `<defs>${fold}${noise}`;
  if (finish === 'texture') { defs += `<pattern id="${pt}" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 L6 0" stroke="${shade(hex,18)}" stroke-width="1.2"/><path d="M0 0 L6 6" stroke="${shade(hex,-16)}" stroke-width="1"/></pattern>`; over = `<rect width="160" height="120" fill="url(#${pt})" opacity=".55"/>`; }
  if (finish === 'knit') { defs += `<pattern id="${pt}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0 L4 6 L8 0" fill="none" stroke="${shade(hex,-14)}" stroke-width="1.6"/></pattern>`; over = `<rect width="160" height="120" fill="url(#${pt})" opacity=".7"/>`; }
  defs += `</defs>`;
  const base = finish === 'sheer' ? `<rect width="160" height="120" fill="#fff"/><rect width="160" height="120" fill="${hex}" opacity=".55"/><path d="M0 30 C50 10 90 50 160 26 L160 60 C90 80 60 40 0 66Z" fill="${hex}" opacity=".35"/>` : `<rect width="160" height="120" fill="${hex}"/>`;
  return svg('0 0 160 120', `${defs}${base}${over}<rect width="160" height="120" filter="url(#${n})"/><rect width="160" height="120" fill="url(#${g})"/>`, 'preserveAspectRatio="xMidYMid slice" class="fill"');
}

/* ---------- Denim, hair, metal, gems ---------- */
function denim(hex){
  const p = id('dn'), g = id('dg');
  return svg('0 0 100 60', `<defs><pattern id="${p}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4 L4 0" stroke="${shade(hex,14)}" stroke-width="1" opacity=".6"/></pattern><radialGradient id="${g}" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="100" height="60" fill="${hex}"/><rect width="100" height="60" fill="url(#${p})"/><rect width="100" height="60" fill="url(#${g})"/><path d="M0 12 H100" stroke="#C9A04A" stroke-width="0.8" stroke-dasharray="2 1.4"/><path d="M0 9 H100" stroke="${shade(hex,-14)}" stroke-width="1"/>`, 'preserveAspectRatio="none" class="fill"');
}
function hairSwatch(hex){
  const g = id('hg');
  let strands = '';
  for (let x=2; x<100; x+=3.2){ const c = (x*7)%3 === 0 ? shade(hex,10) : (x*5)%4 === 0 ? shade(hex,-12) : shade(hex,4); strands += `<path d="M${x} 0 C${x+4} 20 ${x-4} 40 ${x+2} 60" stroke="${c}" stroke-width="1.4" fill="none" opacity=".8"/>`; }
  return svg('0 0 100 60', `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(hex,12)}"/><stop offset=".5" stop-color="${hex}"/><stop offset="1" stop-color="${shade(hex,-14)}"/></linearGradient></defs><rect width="100" height="60" fill="url(#${g})"/>${strands}<path d="M0 22 C30 16 70 28 100 20" stroke="#fff" stroke-opacity=".22" stroke-width="5" fill="none"/>`, 'preserveAspectRatio="none" class="fill"');
}
function metalBar(hex){
  const g = id('mg');
  return svg('0 0 40 140', `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(hex,-28)}"/><stop offset=".25" stop-color="${shade(hex,8)}"/><stop offset=".42" stop-color="${shade(hex,32)}"/><stop offset=".6" stop-color="${hex}"/><stop offset="1" stop-color="${shade(hex,-24)}"/></linearGradient></defs><rect width="40" height="140" rx="3" fill="url(#${g})"/><g opacity=".12">${Array.from({length:24},(_,i)=>`<path d="M0 ${i*6} H40" stroke="#000" stroke-width=".5"/>`).join('')}</g>`, 'preserveAspectRatio="none" class="fill"');
}
function ring(hex){
  const g = id('rg');
  return svg('0 0 100 60', `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(hex,34)}"/><stop offset=".45" stop-color="${hex}"/><stop offset=".7" stop-color="${shade(hex,-22)}"/><stop offset="1" stop-color="${shade(hex,10)}"/></linearGradient></defs><ellipse cx="50" cy="30" rx="44" ry="20" fill="url(#${g})"/><ellipse cx="50" cy="27" rx="35" ry="11" fill="#fff"/><ellipse cx="50" cy="27" rx="35" ry="11" fill="${shade(hex,-30)}" opacity=".25"/>`, 'class="ringsvg"');
}
function gem(hex, cut = 'round'){
  const g = id('gm'), lt = shade(hex,26), dk = shade(hex,-26);
  if (cut === 'pearl') return svg('0 0 100 100', `<defs><radialGradient id="${g}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="${shade(hex,12)}"/><stop offset=".8" stop-color="${hex}"/><stop offset="1" stop-color="${dk}"/></radialGradient></defs><ellipse cx="50" cy="92" rx="30" ry="5" fill="#000" opacity=".12"/><circle cx="50" cy="50" r="38" fill="url(#${g})"/><ellipse cx="38" cy="34" rx="9" ry="6" fill="#fff" opacity=".7"/>`, 'class="gemsvg"');
  if (cut === 'emerald') return svg('0 0 100 100', `<polygon points="22,14 78,14 90,26 90,74 78,86 22,86 10,74 10,26" fill="${hex}" stroke="${dk}" stroke-width="1.5"/><polygon points="32,26 68,26 76,34 76,66 68,74 32,74 24,66 24,34" fill="${lt}" opacity=".55"/><polygon points="40,36 60,36 64,40 64,60 60,64 40,64 36,60 36,40" fill="${hex}" opacity=".9"/><path d="M22 14 L32 26 M78 14 L68 26 M90 26 L76 34 M90 74 L76 66 M78 86 L68 74 M22 86 L32 74 M10 74 L24 66 M10 26 L24 34" stroke="${dk}" stroke-width="1"/><polygon points="26,18 46,18 34,28" fill="#fff" opacity=".55"/>`, 'class="gemsvg"');
  // round brilliant
  let facets = '';
  for (let i=0;i<8;i++){ const a1=(i*45)*Math.PI/180, a2=((i+1)*45)*Math.PI/180; facets += `<polygon points="50,50 ${50+40*Math.cos(a1)},${50+40*Math.sin(a1)} ${50+40*Math.cos(a2)},${50+40*Math.sin(a2)}" fill="${i%2?lt:dk}" opacity="${i%2?.45:.35}"/>`; }
  return svg('0 0 100 100', `<circle cx="50" cy="50" r="40" fill="${hex}" stroke="${dk}" stroke-width="1.5"/>${facets}<polygon points="50,28 69,38 69,62 50,72 31,62 31,38" fill="${hex}" stroke="${lt}" stroke-width="1" opacity=".9"/><polygon points="34,30 48,24 40,40" fill="#fff" opacity=".65"/>`, 'class="gemsvg"');
}

/* ---------- Makeup ---------- */
const STROKES = ['M8 40 C14 14 62 6 88 18 C100 26 88 52 62 56 C36 60 4 62 8 40Z', 'M6 34 C18 10 70 12 92 26 C98 40 74 58 46 56 C20 54 2 50 6 34Z', 'M10 44 C10 22 50 4 84 14 C100 22 92 46 70 54 C40 64 10 62 10 44Z'];
function stroke(hex, i = 0){
  const g = id('sk');
  return svg('0 0 100 66', `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(hex,10)}"/><stop offset="1" stop-color="${shade(hex,-8)}"/></linearGradient></defs><path d="${STROKES[i%3]}" fill="url(#${g})"/><path d="${STROKES[i%3]}" fill="none" stroke="${shade(hex,-12)}" stroke-width=".6" opacity=".5"/><g opacity=".18" stroke="#fff">${[18,28,38,48].map(y=>`<path d="M20 ${y} C40 ${y-6} 60 ${y+4} 82 ${y-3}" fill="none"/>`).join('')}</g>`, 'class="strokesvg"');
}
function lipstick(hex, caseCol = '#1d1b1b'){
  const g = id('lp');
  return svg('0 0 50 120', `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(hex,-14)}"/><stop offset=".4" stop-color="${shade(hex,12)}"/><stop offset="1" stop-color="${shade(hex,-18)}"/></linearGradient></defs><path d="M15 44 L15 22 L35 6 L35 44 Z" fill="url(#${g})"/><rect x="12" y="44" width="26" height="14" fill="#C9A04A"/><rect x="9" y="58" width="32" height="58" rx="3" fill="${caseCol}"/><rect x="12" y="62" width="4" height="50" fill="#fff" opacity=".12"/>`, 'class="lipsvg"');
}
function compact(hex){
  const g = id('cp');
  return svg('0 0 100 100', `<defs><radialGradient id="${g}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${shade(hex,14)}"/><stop offset="1" stop-color="${shade(hex,-8)}"/></radialGradient></defs><circle cx="50" cy="52" r="44" fill="#222"/><circle cx="50" cy="50" r="44" fill="#2f2c2c"/><circle cx="50" cy="50" r="34" fill="url(#${g})"/><path d="M28 40 C36 30 56 26 70 34" stroke="#fff" stroke-opacity=".25" stroke-width="4" fill="none"/>`, 'class="gemsvg"');
}
function quad(cols){
  const pans = cols.slice(0,4).map((c,i)=>`<rect x="${12+(i%2)*40}" y="${12+Math.floor(i/2)*40}" width="36" height="36" rx="6" fill="${c}"/>`).join('');
  return svg('0 0 100 100', `<rect x="2" y="2" width="96" height="96" rx="10" fill="#2a2422"/>${pans}<rect x="12" y="12" width="76" height="8" fill="#fff" opacity=".08"/>`, 'class="gemsvg"');
}
function glasses(hex){
  return svg('0 0 140 60', `<rect x="8" y="12" width="52" height="36" rx="14" fill="${hex}" fill-opacity=".08" stroke="${hex}" stroke-width="6"/><rect x="80" y="12" width="52" height="36" rx="14" fill="${hex}" fill-opacity=".08" stroke="${hex}" stroke-width="6"/><path d="M60 26 Q70 18 80 26" stroke="${hex}" stroke-width="5" fill="none"/><path d="M8 20 L0 16 M132 20 L140 16" stroke="${hex}" stroke-width="5"/>`, 'class="glasssvg"');
}

window.ART = {ICON, figure, landscape, printStyle, patternTile, fabric, denim, hairSwatch, metalBar, ring, gem, stroke, lipstick, compact, quad, glasses};
})();
