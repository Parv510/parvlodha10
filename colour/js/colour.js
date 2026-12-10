/* Colour Season Finder: colour maths, face detection, sampling and season scoring.
   Plain script (no modules) so the app also opens straight from a double-click. */
(function(){
'use strict';

/* ---------- sRGB ⇄ CIELAB (D65) ---------- */
const lin = v => (v /= 255) <= 0.04045 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
const f3 = t => t > 0.008856 ? Math.cbrt(t) : 7.787*t + 16/116;
function rgb2lab(r,g,b){
  const R=lin(r), G=lin(g), B=lin(b);
  const X=(R*0.4124+G*0.3576+B*0.1805)/0.95047, Y=R*0.2126+G*0.7152+B*0.0722, Z=(R*0.0193+G*0.1192+B*0.9505)/1.08883;
  const fx=f3(X), fy=f3(Y), fz=f3(Z);
  return {L:116*fy-16, a:500*(fx-fy), b:200*(fy-fz)};
}
function lab2rgb({L,a,b}){
  const fy=(L+16)/116, fx=fy+a/500, fz=fy-b/200;
  const inv = t => t*t*t > 0.008856 ? t*t*t : (t-16/116)/7.787;
  const X=inv(fx)*0.95047, Y=inv(fy), Z=inv(fz)*1.08883;
  const out = [X*3.2406+Y*-1.5372+Z*-0.4986, X*-0.9689+Y*1.8758+Z*0.0415, X*0.0557+Y*-0.2040+Z*1.0570];
  return out.map(v => Math.round(255*Math.max(0, Math.min(1, v>0.0031308 ? 1.055*Math.pow(v,1/2.4)-0.055 : 12.92*v))));
}
const hex2rgb = h => { const n=parseInt(h.slice(1),16); return [n>>16&255, n>>8&255, n&255]; };
const rgb2hex = (r,g,b) => '#' + [r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
const lab2hex = lab => rgb2hex(...lab2rgb(lab));
const hex2lab = h => rgb2lab(...hex2rgb(h));
const lch = ({L,a,b}) => ({L, C:Math.hypot(a,b), h:(Math.atan2(b,a)*180/Math.PI+360)%360});
const dE = (p,q) => Math.hypot(p.L-q.L, p.a-q.a, p.b-q.b);
const median = arr => { const s=[...arr].sort((x,y)=>x-y), m=s.length>>1; return s.length%2 ? s[m] : (s[m-1]+s[m])/2; };
const medLab = px => ({L:median(px.map(p=>p.L)), a:median(px.map(p=>p.a)), b:median(px.map(p=>p.b))});
const clampN = (v, lo=-2, hi=2) => Math.max(lo, Math.min(hi, v));
const textOn = hex => hex2lab(hex).L > 62 ? '#2a2422' : '#ffffff';
/* mix two hex colours (t = 0 → a, 1 → b) */
function mix(a, b, t){ const A=hex2rgb(a), B=hex2rgb(b); return rgb2hex(...A.map((v,i)=>v+(B[i]-v)*t)); }
function shade(hex, dL){ const l = hex2lab(hex); return lab2hex({L:Math.max(0,Math.min(100,l.L+dL)), a:l.a, b:l.b}); }

/* ---------- Face detection (MediaPipe Face Landmarker, loaded on demand) ---------- */
// The website carries its own copy of these files in vendor/mediapipe (same version), so face finding does not
// depend on outside sites and works offline once loaded. The internet copy is the backup, and the only source when
// index.html is opened as a file (browsers do not let a file page load modules from its folder).
const MP_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const OWN_MP = /^https?:$/.test(location.protocol) ? new URL('vendor/mediapipe', document.baseURI).href : null;
const MP_SOURCES = [OWN_MP && {lib: OWN_MP, model: `${OWN_MP}/face_landmarker.task`}, {lib: MP_URL, model: MODEL_URL}].filter(Boolean);
async function modelOption(src){ return {modelAssetPath: src.model}; }
let landmarkerPromise = null, forceCPU = false;
function getLandmarker(){
  if (!landmarkerPromise) landmarkerPromise = (async () => {
    let lastErr;
    for (const src of MP_SOURCES) {
      try {
        const vision = await import(`${src.lib}/vision_bundle.mjs`);
        const files = await vision.FilesetResolver.forVisionTasks(`${src.lib}/wasm`);
        const make = async delegate => vision.FaceLandmarker.createFromOptions(files, {baseOptions:{...(await modelOption(src)), delegate}, runningMode:'IMAGE', numFaces:1});
        if (forceCPU) return await make('CPU');
        try { return await make('GPU'); } catch (e) { return await make('CPU'); }
      } catch (e) { lastErr = e; console.warn('Face model: could not load from', src.lib, e); }
    }
    throw lastErr;
  })().catch(e => { landmarkerPromise = null; throw e; });
  return landmarkerPromise;
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')), ms))]);

const LM = {cheekL:205, cheekR:425, forehead:151, top:10, chin:152, faceL:234, faceR:454,
            irisL:468, irisLring:[469,470,471,472], irisR:473, irisRring:[474,475,476,477]};

function markersFromLandmarks(lm, w, h){
  const P = i => ({x: lm[i].x*w, y: lm[i].y*h});
  const faceW = Math.hypot(P(LM.faceR).x-P(LM.faceL).x, P(LM.faceR).y-P(LM.faceL).y);
  const faceH = Math.hypot(P(LM.chin).x-P(LM.top).x, P(LM.chin).y-P(LM.top).y);
  const irisR = (c, ring) => ring.reduce((s,i)=>s+Math.hypot(P(i).x-P(c).x, P(i).y-P(c).y),0)/ring.length;
  const top = P(LM.top), chin = P(LM.chin), fh = faceH || 1, ux = (top.x-chin.x)/fh, uy = faceH ? (top.y-chin.y)/fh : -1;
  const hair = {x: Math.max(2, Math.min(w-3, top.x + ux*faceH*0.16)), y: Math.max(Math.min(6, h-1), Math.min(h-1, top.y + uy*faceH*0.16))};
  return [
    {id:'skin1', group:'skin', label:'S', ...P(LM.cheekL), r: faceW*0.045},
    {id:'skin2', group:'skin', label:'S', ...P(LM.cheekR), r: faceW*0.045},
    {id:'skin3', group:'skin', label:'S', ...P(LM.forehead), r: faceW*0.04},
    {id:'eye1',  group:'eyes', label:'E', ...P(LM.irisL), r: Math.max(2, irisR(LM.irisL, LM.irisLring)*0.85), inner: irisR(LM.irisL, LM.irisLring)*0.35},
    {id:'eye2',  group:'eyes', label:'E', ...P(LM.irisR), r: Math.max(2, irisR(LM.irisR, LM.irisRring)*0.85), inner: irisR(LM.irisR, LM.irisRring)*0.35},
    {id:'hair',  group:'hair', label:'H', ...hair, r: faceW*0.07},
  ];
}
function markersFallback(w, h){
  const fw = w*0.42;
  return [
    {id:'skin1', group:'skin', label:'S', x:w*0.40, y:h*0.55, r:fw*0.05},
    {id:'skin2', group:'skin', label:'S', x:w*0.60, y:h*0.55, r:fw*0.05},
    {id:'skin3', group:'skin', label:'S', x:w*0.50, y:h*0.36, r:fw*0.05},
    {id:'eye1',  group:'eyes', label:'E', x:w*0.42, y:h*0.45, r:Math.max(3, fw*0.02), inner:0},
    {id:'eye2',  group:'eyes', label:'E', x:w*0.58, y:h*0.45, r:Math.max(3, fw*0.02), inner:0},
    {id:'hair',  group:'hair', label:'H', x:w*0.50, y:h*0.16, r:fw*0.07},
  ];
}

/* ---------- A "photo": an image drawn on a canvas we can read pixels from ---------- */
function loadImage(src){
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('That file could not be opened as an image.')); img.src = src; });
}
function makePhoto(img, max = 900){
  const k = Math.min(1, max/Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round((img.naturalWidth || img.width)*k); cv.height = Math.round((img.naturalHeight || img.height)*k);
  const ctx = cv.getContext('2d', {willReadFrequently:true}); ctx.drawImage(img, 0, 0, cv.width, cv.height);
  return {cv, ctx, w: cv.width, h: cv.height, data: ctx.getImageData(0,0,cv.width,cv.height).data};
}
/* Find the face. Returns {markers, guessed, note, faceFound} */
async function detectFace(photo){
  let lm = null, note;
  try {
    const run = async () => (await withTimeout(getLandmarker().catch(() => new Promise(r => setTimeout(r, 1500)).then(getLandmarker)), 45000)).detect(photo.cv);   // one more try if the download hiccups
    let res;
    try { res = await run(); }
    catch (e) { if (forceCPU) throw e; forceCPU = true; landmarkerPromise = null; res = await run(); }   // graphics-card mode failed: try again the slower, safer way
    lm = res.faceLandmarks && res.faceLandmarks[0];
    note = lm ? '✓ Face found. Dots show where skin (S), eyes (E) and hair (H) were measured.'
              : '⚠️ No face was found in this photo, so the dots are rough guesses. Drag each dot onto the cheeks/forehead (S), irises (E) and hair (H), or try a clearer, front-facing photo.';
  } catch (e) {
    console.warn('Face model unavailable:', e);
    note = '⚠️ The face finder could not run (no internet, or this browser blocked it), so the dots are rough guesses. Drag each dot onto the cheeks/forehead (S), irises (E) and hair (H).';
  }
  const guessed = !(lm && lm.length >= 478);
  return {markers: guessed ? markersFallback(photo.w, photo.h) : markersFromLandmarks(lm, photo.w, photo.h), guessed, note};
}

/* ---------- Sampling ---------- */
function pixelsInDisc(photo, m){
  const {data, w: W, h: H} = photo, out = [];
  const R = Math.max(1, Math.ceil(m.r)), step = R > 14 ? 2 : 1;
  for (let dy=-R; dy<=R; dy+=step) for (let dx=-R; dx<=R; dx+=step) {
    const d = Math.hypot(dx,dy); if (d > m.r || d < (m.inner||0)) continue;
    const x = Math.round(m.x+dx), y = Math.round(m.y+dy); if (x<0||y<0||x>=W||y>=H) continue;
    const k = (y*W+x)*4; out.push(rgb2lab(data[k], data[k+1], data[k+2]));
  }
  return out;
}
function robust(px, tol){
  if (!px.length) return null;
  const m = medLab(px), core = px.filter(p => dE(p,m) < tol);
  return core.length >= Math.max(5, px.length*0.25) ? medLab(core) : m;
}
function cornerColours(photo){
  const d = Math.max(4, Math.round(Math.min(photo.w, photo.h)*0.06));
  return [[d/2,d/2],[photo.w-d/2,d/2]].map(([x,y]) => robust(pixelsInDisc(photo, {x,y,r:d/2}), 20)).filter(Boolean);
}
function sampleColours(photo, markers){
  const g = grp => markers.filter(m => m.group === grp);
  const skinPx = g('skin').flatMap(m => pixelsInDisc(photo, m)).filter(p => p.L > 8 && p.L < 93);
  const skin = robust(skinPx, 16);
  let eyePx = g('eyes').flatMap(m => pixelsInDisc(photo, m)).filter(p => p.L > 6 && p.L < 82 && !(p.L > 68 && lch(p).C < 8));
  if (skin) { const noSkin = eyePx.filter(p => dE(p, skin) > 12); if (noSkin.length >= 6) eyePx = noSkin; }
  const eyes = robust(eyePx, 18);
  let hairPx = g('hair').flatMap(m => pixelsInDisc(photo, m)).filter(p => p.L > 2 && p.L < 96);
  const bg = cornerColours(photo);
  const clean = hairPx.filter(p => (!skin || dE(p, skin) > 14) && bg.every(c => dE(p, c) > 12));
  if (clean.length >= 20) hairPx = clean;
  const hair = robust(hairPx, 18);
  return {skin, eyes, hair};
}

/* ---------- Season engine ---------- */
const PROTOTYPES = {
  'Light Spring':  [ 0.6,  1.4,  0.3], 'Warm Spring':  [ 1.4,  0.5,  0.6], 'Bright Spring': [ 0.6,  0.3,  1.4],
  'Light Summer':  [-0.6,  1.4, -0.3], 'Cool Summer':  [-1.4,  0.3, -0.4], 'Soft Summer':   [-0.6,  0.1, -1.4],
  'Soft Autumn':   [ 0.6, -0.1, -1.4], 'Warm Autumn':  [ 1.4, -0.5, -0.1], 'Deep Autumn':   [ 0.6, -1.4, -0.1],
  'Deep Winter':   [-0.6, -1.4,  0.4], 'Cool Winter':  [-1.4, -0.3,  0.7], 'Bright Winter': [-0.6, -0.3,  1.4],
};
/* Three readings from -2 to +2. Tuned on test/season-cases.js (run: node test/season-cases.js) */
function scoreAxes(c){
  const sk = lch(c.skin), hr = lch(c.hair), ey = lch(c.eyes);
  const skinT = clampN((sk.h - 56)/12 + (c.skin.b - 20)/18);
  const hairT = hr.C < 6 ? (hr.L < 22 ? -0.2 : -1.0) : clampN((hr.C - 12)/7, -1.5, 2);
  const eyeT = ey.C < 5 ? -0.5 : (ey.h > 150 && ey.h < 320 ? -1.4 : (ey.h >= 95 ? 0.3 : 0.6));
  const temperature = clampN(1.55*(0.55*skinT + 0.25*hairT + 0.2*eyeT));
  // Depth is led by the skin, so dark hair alone does not make every Indian or dark-haired client "Deep"
  const value = clampN((0.54*c.skin.L + 0.18*c.hair.L + 0.28*c.eyes.L - 48)/10.5);
  // Contrast: how far the darkest feature sits from the skin, as a share of the skin's lightness
  const contrast = Math.max(c.skin.L - c.hair.L, c.skin.L - c.eyes.L, 0) / Math.max(c.skin.L, 30);
  const contrastT = clampN((contrast - 0.77)/0.115);
  // Colour strength of the features. A photo can't show how clear very dark eyes or hair are, so they count as average
  const eyC = c.eyes.L < 28 ? 15 : ey.C, hrC = c.hair.L < 22 ? 15 : Math.min(hr.C, 25);
  const chromaT = clampN((0.6*eyC + 0.25*hrC + 0.15*sk.C - 15)/7);
  const w = clampN(0.65 - 0.25*value, 0.2, 0.75);   // contrast says more about deep colouring than about light colouring
  const clarity = clampN(w*contrastT + (1-w)*chromaT);
  return {temperature, value, clarity};
}
const AXIS_WEIGHT = [1, 0.8, 0.87];   // temperature, value, clarity: how much a gap on each counts when matching a season
function classify(axes){
  const v = [axes.temperature, axes.value, axes.clarity];
  const ranked = Object.entries(PROTOTYPES).map(([name, p]) => ({name, d: Math.hypot(...p.map((x, i) => AXIS_WEIGHT[i]*(x - v[i])))})).sort((a,b)=>a.d-b.d);
  ranked.forEach(r => r.match = Math.max(1, Math.round(100*(1 - r.d/3))));
  return {season: ranked[0].name, ranked, close: ranked[1].d - ranked[0].d < 0.22};
}
const DEFAULTS = {skin:{L:68,a:14,b:20}, eyes:{L:35,a:8,b:16}, hair:{L:30,a:6,b:10}};
/* Combine auto-sampled colours with any colour picked by hand */
function resolveColours(auto, manual){
  const c = {}, missing = {};
  for (const k of ['skin','eyes','hair']) {
    if (manual && manual[k]) c[k] = hex2lab(manual[k]);
    else if (auto[k] && isFinite(auto[k].L)) c[k] = auto[k];
    else { c[k] = DEFAULTS[k]; missing[k] = true; }
  }
  return {colors: c, missing};
}

/* ---------- Words for detected colours ---------- */
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function describe(group, lab){
  const c = lch(lab);
  const depth = lab.L > 70 ? 'light' : lab.L > 45 ? 'medium' : lab.L > 25 ? 'deep' : 'very deep';
  if (group === 'skin') return `${cap(depth)}, ${c.h > 56 ? 'golden' : c.h < 44 ? 'rosy' : 'neutral'} undertone`;
  if (group === 'eyes') { if (c.C < 6) return lab.L > 45 ? 'Grey' : 'Dark brown / black'; if (c.h > 150 && c.h < 320) return 'Blue / grey-blue'; if (c.h >= 95) return 'Green / olive'; return lab.L > 40 ? 'Hazel / light brown' : 'Brown'; }
  if (c.C < 6) return lab.L > 70 ? 'Silver / platinum' : lab.L < 22 ? 'Black' : 'Ash';
  if (c.h < 50 && c.C > 18) return 'Red / copper';
  return lab.L > 55 ? 'Blonde' : lab.L > 35 ? 'Light / mid brown' : 'Dark brown';
}

/* ---------- Lighting check: is this photo good enough to judge colour? ---------- */
function lightingCheck(photo, markers, colors){
  const out = [];
  const {data, w, h} = photo;
  // Sample the whole image on a grid
  const step = Math.max(2, Math.round(Math.sqrt(w*h/20000)));
  const all = [];
  for (let y=0; y<h; y+=step) for (let x=0; x<w; x+=step) { const k=(y*w+x)*4; all.push(rgb2lab(data[k],data[k+1],data[k+2])); }
  const meanL = all.reduce((s,p)=>s+p.L,0)/all.length;
  // White point: the brightest, nearly-neutral pixels show the colour of the light
  const bright = all.filter(p => p.L > 70).sort((a,b)=>b.L-a.L).slice(0, Math.max(20, Math.round(all.length*0.05)));
  const wp = bright.length >= 20 ? {a: median(bright.map(p=>p.a)), b: median(bright.map(p=>p.b))} : null;
  const skinPx = markers.filter(m=>m.group==='skin').flatMap(m => pixelsInDisc(photo, m));
  const blown = skinPx.length ? skinPx.filter(p => p.L > 95).length / skinPx.length : 0;
  if (meanL < 30 || (colors.skin && colors.skin.L < 22 && meanL < 40)) out.push({level:'warn', text:'The photo is quite dark. Face a window or step into brighter daylight.'});
  if (blown > 0.12) out.push({level:'warn', text:'Parts of the face are washed out (flash or strong light). Try softer, indirect daylight.'});
  if (wp) {
    if (wp.b > 12) out.push({level:'warn', text:'The light looks yellow (indoor bulbs or sunset), which can make anyone look warmer. Daylight from a window gives a truer result.'});
    else if (wp.b < -8) out.push({level:'warn', text:'The light looks blue (shade or a cool screen), which can make anyone look cooler. Try daylight from a window.'});
    if (wp.a > 10) out.push({level:'warn', text:'There is a pink or red tint in the photo (a filter or coloured light?).'});
    else if (wp.a < -8) out.push({level:'warn', text:'There is a green tint in the photo (fluorescent light or a filter?).'});
  }
  const sk = markers.filter(m=>m.id==='skin1'||m.id==='skin2').map(m => robust(pixelsInDisc(photo, m), 16)).filter(Boolean);
  if (sk.length === 2 && Math.abs(sk[0].L - sk[1].L) > 14) out.push({level:'warn', text:'One side of the face is in shadow. Face the light straight on for an even result.'});
  const fl = markers.find(m=>m.id==='skin1'), fr = markers.find(m=>m.id==='skin2');
  if (fl && fr && Math.abs(fr.x - fl.x) < w*0.12) out.push({level:'info', text:'The face is small in the photo. A closer photo gives more accurate colours.'});
  if (!out.length) out.push({level:'ok', text:'Lighting looks good: even, bright and fairly neutral.'});
  return out;
}

/* ---------- Dominant colours in a region (for the outfit checker) ---------- */
function dominantColours(photo, k = 5, region = {x0:0.15, y0:0.1, x1:0.85, y1:0.9}){
  const {data, w, h} = photo, px = [];
  const step = Math.max(1, Math.round(Math.sqrt(w*h/12000)));
  for (let y=Math.round(h*region.y0); y<h*region.y1; y+=step) for (let x=Math.round(w*region.x0); x<w*region.x1; x+=step) {
    const i=(y*w+x)*4; if (data[i+3] < 128) continue; px.push(rgb2lab(data[i],data[i+1],data[i+2]));
  }
  if (!px.length) return [];
  // k-means++ style init, 10 iterations
  let cents = [px[Math.floor(px.length/2)]];
  while (cents.length < k) {
    let best = null, bd = -1;
    for (let i=0; i<px.length; i+=7) { const d = Math.min(...cents.map(c=>dE(c,px[i]))); if (d > bd) { bd = d; best = px[i]; } }
    cents.push(best);
  }
  let assign = new Array(px.length).fill(0);
  for (let it=0; it<10; it++) {
    for (let i=0; i<px.length; i++) { let bi=0, bd=1e9; for (let c=0; c<cents.length; c++) { const d=dE(px[i],cents[c]); if (d<bd) { bd=d; bi=c; } } assign[i]=bi; }
    cents = cents.map((c, ci) => { const m = px.filter((_,i)=>assign[i]===ci); return m.length ? {L:m.reduce((s,p)=>s+p.L,0)/m.length, a:m.reduce((s,p)=>s+p.a,0)/m.length, b:m.reduce((s,p)=>s+p.b,0)/m.length} : c; });
  }
  const counts = cents.map((_,ci) => assign.filter(a=>a===ci).length);
  return cents.map((c,i) => ({lab:c, hex: lab2hex(c), share: counts[i]/px.length})).filter(c => c.share > 0.04).sort((a,b)=>b.share-a.share);
}

/* How well does a colour suit a season? Distance to the nearest palette colour vs nearest avoid colour. */
function colourFit(hex, palette, avoid){
  const lab = hex2lab(hex);
  let bp = null, bd = 1e9; for (const c of palette) { const d = dE(lab, hex2lab(c.hex)); if (d < bd) { bd = d; bp = c; } }
  let ad = 1e9, ac = null; for (const c of avoid) { const d = dE(lab, hex2lab(c.hex)); if (d < ad) { ad = d; ac = c; } }
  const verdict = bd < 14 && bd <= ad ? 'great' : bd < 24 && bd < ad ? 'ok' : 'poor';
  return {verdict, nearest: bp, dist: bd, nearestAvoid: ac, avoidDist: ad};
}

window.CS = {rgb2lab, lab2rgb, hex2rgb, rgb2hex, lab2hex, hex2lab, lch, dE, median, clampN, textOn, mix, shade,
  getLandmarker, loadImage, makePhoto, detectFace, pixelsInDisc, sampleColours, PROTOTYPES, scoreAxes, classify,
  resolveColours, describe, cap, lightingCheck, dominantColours, colourFit};
})();
