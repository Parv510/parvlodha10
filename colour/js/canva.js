/* Colour Season Finder: the report as a presentation file for Canva.
   A website cannot write into someone's Canva account by itself, so this builds a PowerPoint file (.pptx) in the browser
   that Canva imports as an editable presentation. Each visible slide becomes one presentation slide:
   the pictures, colours and shapes as a background picture, and every piece of text as its own editable text box,
   in the same place, size, font and colour. Nothing is uploaded anywhere by this file. */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const A = window.__app;
const LIBS = {
  pptx: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
  img: 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js',
};
const W = 1080, H = 768, PX = 1 / 96;                 // slide size in CSS pixels; 96 px make one inch
const loaded = {};
function loadScript(src){
  if (!loaded[src]) loaded[src] = new Promise((ok, bad) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = ok; s.onerror = () => { delete loaded[src]; bad(new Error('Could not load ' + src.split('/').slice(-1)[0] + '. Check the internet connection and try again.')); };
    document.head.appendChild(s);
  });
  return loaded[src];
}
/* a "run next" that browsers do not slow down in background tabs (timers there can wait a second or more each,
   and the zip step inside the presentation library uses thousands of them); installed before that library loads */
const nextTick = (() => { const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => { const f = q.shift(); if (f) f(); }; return f => { q.push(f); ch.port2.postMessage(0); }; })();
async function libs(){
  if (!window.PptxGenJS) { window.setImmediate = (f, ...a) => nextTick(() => f(...a)); window.clearImmediate = () => {}; }
  await Promise.all([loadScript(LIBS.pptx), loadScript(LIBS.img)]);
  if (!window.PptxGenJS || !window.htmlToImage) throw new Error('The presentation tools did not start. Reload the page and try again.');
}

/* Canva and PowerPoint do not have every web font; use the closest one they do have */
const FONT_MAP = {'baskervville': 'Baskervville', 'baskerville': 'Baskervville', '-apple-system': 'Arimo', 'blinkmacsystemfont': 'Arimo', 'helvetica': 'Arimo', 'helvetica neue': 'Arimo', 'arial': 'Arimo', 'system-ui': 'Arimo', 'sans-serif': 'Arimo', 'serif': 'Libre Baskerville', 'georgia': 'Georgia', 'futura': 'Jost'};
function fontOf(cs){
  const first = cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
  return FONT_MAP[first.toLowerCase()] || first;
}
function hexOf(c){
  const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || '');
  if (!m) return {hex: '000000', alpha: 1};
  return {hex: [m[1], m[2], m[3]].map(v => Math.round(+v).toString(16).padStart(2, '0')).join('').toUpperCase(), alpha: m[4] == null ? 1 : +m[4]};
}
const isInline = el => /^inline/.test(getComputedStyle(el).display) && !/^inline-(block|flex|grid)/.test(getComputedStyle(el).display);
const shown = el => { for (let e = el; e && !e.matches('section.slide'); e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };

/* the text blocks of one slide: the smallest non-inline element around each piece of text */
function textBlocks(slide){
  const set = new Set();
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT, {acceptNode: n => n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT});
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    let el = n.parentElement;
    if (!el || el.closest('svg, .ph, .num, .stools, script, style')) continue;
    while (el !== slide && isInline(el)) el = el.parentElement;
    if (el === slide) continue;
    if (shown(el)) set.add(el);
  }
  return [...set].filter(el => ![...set].some(o => o !== el && o.contains(el)));   // keep only the outermost block
}
/* the screen boxes of the words inside a block (one per line piece) */
function textRects(block){
  const out = [], rg = document.createRange();
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {acceptNode: n => n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT});
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement.closest('svg, .ph') || !shown(n.parentElement)) continue;
    rg.selectNodeContents(n); for (const r of rg.getClientRects()) if (r.width > 0.5 && r.height > 0.5) out.push(r);
  }
  return out;
}
/* turn one block into rich-text runs: bold, italic, colour, size and line breaks are kept */
function runsOf(block){
  const runs = [];
  const bcs = getComputedStyle(block), upper = bcs.textTransform === 'uppercase';
  const push = (text, el) => {
    const cs = getComputedStyle(el), col = hexOf(cs.color);
    text = text.replace(/\s+/g, ' ');
    if (cs.textTransform === 'uppercase' || upper && cs.textTransform !== 'none') text = text.toUpperCase();
    else if (cs.textTransform === 'capitalize') text = text.replace(/\b\w/g, c => c.toUpperCase());
    if (!text) return;
    runs.push({text, options: {bold: +cs.fontWeight >= 600, italic: cs.fontStyle === 'italic', underline: /underline/.test(cs.textDecorationLine) ? {style: 'sng'} : undefined,
      color: col.hex, transparency: col.alpha < 1 ? Math.round((1 - col.alpha) * 100) : undefined,
      fontSize: Math.max(4, Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2), fontFace: fontOf(cs),
      charSpacing: parseFloat(cs.letterSpacing) ? Math.round(parseFloat(cs.letterSpacing) * 0.75 * 10) / 10 : undefined}});
  };
  const walk = el => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) push(n.textContent, el);
      else if (n.nodeType === 1) {
        if (n.tagName === 'BR') { if (runs.length) runs[runs.length - 1].options.breakLine = true; continue; }
        if (n.closest('svg, .ph') || !shown(n)) continue;
        const block = !isInline(n);
        if (block && runs.length && !runs[runs.length - 1].options.breakLine) runs[runs.length - 1].options.breakLine = true;
        walk(n);
        if (block && runs.length) runs[runs.length - 1].options.breakLine = true;
      }
    }
  };
  walk(block);
  // tidy: no space at the start of a line, no empty end line
  runs.forEach((r, i) => { if (i === 0 || runs[i - 1].options.breakLine) r.text = r.text.replace(/^ /, ''); if (r.options.breakLine || i === runs.length - 1) r.text = r.text.replace(/ $/, ''); });
  if (runs.length) delete runs[runs.length - 1].options.breakLine;
  return runs.filter((r, i) => r.text || r.options.breakLine);
}

/* make sure every picture in the slide is a data URL, so the slide picture never comes out with holes */
let logoData = null;
async function inlineImages(slide, notes){
  for (const img of slide.querySelectorAll('img')) {
    const src = img.getAttribute('src') || '';
    if (/^data:/.test(src)) continue;
    let data = null;
    if (/assets\/logo\.png$/.test(src)) {
      if (!logoData) { try { await loadScript('assets/logo.js?v=47'); logoData = window.LOGO_DATA; } catch (e) {} }
      data = logoData;
    } else if (/^https:/.test(src)) {
      try { const r = await fetch(src, {mode: 'cors'}); if (!r.ok) throw 0; const b = await r.blob();
        data = await new Promise((ok, bad) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = bad; f.readAsDataURL(b); }); }
      catch (e) { notes.web = (notes.web || 0) + 1; }
    }
    if (data) { img.dataset.cvOld = src; img.src = data; await img.decode().catch(() => {}); }
  }
}
function restoreImages(slide){ slide.querySelectorAll('img[data-cv-old]').forEach(img => { img.src = img.dataset.cvOld; delete img.dataset.cvOld; }); }

/* for picture-only slides: the web fonts the report uses (Latin letters only), as embedded CSS, made once */
let fontCache = {key: '', css: ''};
async function reportFontCSS(box){
  const used = new Set();
  box.querySelectorAll('section.slide *').forEach(el => { if (el.childElementCount < el.childNodes.length) used.add(getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase()); });
  const hrefs = [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href).filter(h => /^https:\/\/fonts\.googleapis\.com\//.test(h));
  const key = [...used].sort().join('|') + '#' + hrefs.join('|');
  if (fontCache.key === key) return fontCache.css;
  const work = (async () => {
    const blocks = [];
    for (const h of hrefs) {
      const css = await (await fetch(h)).text();
      css.split(/(?=\/\*[^*]*\*\/\s*@font-face)/).forEach(part => {
        const fam = /font-family:\s*['"]?([^;'"]+)/.exec(part), url = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/.exec(part);
        if (fam && url && /^\/\*\s*latin\s*\*\//.test(part.trim()) && used.has(fam[1].trim().toLowerCase())) blocks.push({part: part.replace(/^\/\*[^*]*\*\/\s*/, ''), url: url[1]});
      });
    }
    const out = [];
    for (const b of blocks) {
      const blob = await (await fetch(b.url)).blob();
      const data = await new Promise((ok, bad) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = bad; f.readAsDataURL(blob); });
      out.push(b.part.replace(b.url, data));
    }
    return out.join('\n');
  })();
  try { const css = await Promise.race([work, new Promise((_, bad) => setTimeout(() => bad(new Error('slow')), 20000))]); fontCache = {key, css}; return css; }
  catch (e) { return ''; }   // no internet: the picture uses the computer's own fonts
}

/* build the presentation; returns the PptxGenJS object */
async function build(rec, opts = {}){
  const editable = opts.editable !== false, onStep = opts.onStep || (() => {});
  await libs();
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const box = $('slides'), wasEditing = box.classList.contains('editing');
  const wraps = [...box.querySelectorAll('.slide-wrap')].filter(w => !w.classList.contains('is-hidden'));
  if (!wraps.length) throw new Error('Every slide is hidden. Show at least one slide first.');
  const pptx = new window.PptxGenJS();
  pptx.defineLayout({name: 'BLUEPRINT', width: W * PX, height: H * PX}); pptx.layout = 'BLUEPRINT';
  pptx.author = (Settings.get().signoff || '').slice(0, 80); pptx.company = (Settings.get().brand || '').slice(0, 80);
  pptx.title = `${rec.name} - Colour Blueprint`;
  const notes = {}; let texts = 0, fontCSS = '';
  box.classList.remove('editing'); box.classList.add('cv-capture');
  if (document.activeElement && box.contains(document.activeElement)) document.activeElement.blur();
  const oldScale = box.style.getPropertyValue('--s');
  box.style.setProperty('--s', '1');   // measure every slide at full size: fonts and line heights are then in the same pixels as the slide
  await new Promise(r => requestAnimationFrame(() => r()));
  try {
    for (let i = 0; i < wraps.length; i++) {
      const slide = wraps[i].querySelector('section.slide');
      onStep(i, wraps.length);
      await inlineImages(slide, notes);
      if (!editable && i === 0) fontCSS = await reportFontCSS(box);   // fonts once, not once per slide
      const r0 = slide.getBoundingClientRect(), k = W / r0.width;   // the slide may be drawn smaller on narrow screens
      const blocks = editable ? textBlocks(slide) : [];
      const items = blocks.map(b => {
        const cs = getComputedStyle(b), fs = parseFloat(cs.fontSize), lh = (cs.lineHeight === 'normal' ? fs * 1.2 : parseFloat(cs.lineHeight)) * k;
        const tr = textRects(b); if (!tr.length) return null;
        // place the box where the words are, not where the element starts (a label under a swatch starts at the swatch)
        const top = Math.min(...tr.map(r => r.top)), bottom = Math.max(...tr.map(r => r.bottom)), left = Math.min(...tr.map(r => r.left)), right = Math.max(...tr.map(r => r.right));
        const lineTops = []; tr.forEach(r => { if (!lineTops.some(t => Math.abs(t - r.top) < lh / k / 2)) lineTops.push(r.top); });
        const single = lineTops.length === 1, glyph = Math.max(...tr.map(r => r.height)) * k;
        const align = ({center: 'center', right: 'right', end: 'right', justify: 'justify'})[cs.textAlign] || 'left';
        let x, w;
        if (single) { x = (left - r0.left) * k; w = (right - left) * k; }
        else { const br = b.getBoundingClientRect(); x = (br.left - r0.left + parseFloat(cs.paddingLeft)) * k; w = (br.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * k; }
        // fonts in Canva are a little wider or narrower than in the browser: give each box room to breathe
        const extra = single ? Math.max(fs * k * 0.8, w * 0.08) : Math.min(40, w * 0.05);
        if (align === 'center') x -= extra / 2; else if (align === 'right') x -= extra;
        w += extra; x = Math.max(0, x); w = Math.min(W - x, w);
        const y = (top - r0.top) * k - Math.max(0, lh - glyph) / 2, h = (bottom - top) * k + Math.max(0, lh - glyph);
        return {b, x, y: Math.max(0, y), w, h, align, lh, single, runs: runsOf(b)};
      }).filter(it => it && it.runs.length);
      items.forEach(it => it.b.setAttribute('data-cv-t', ''));
      let pic;
      try {
        pic = await window.htmlToImage.toJpeg(slide, {width: W, height: H, pixelRatio: 1.6, quality: 0.9, backgroundColor: '#ffffff', skipFonts: editable || !fontCSS, fontEmbedCSS: editable ? undefined : fontCSS || undefined,
          style: {transform: 'none', margin: '0', width: W + 'px', height: H + 'px'}, imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='});
      } finally { items.forEach(it => it.b.removeAttribute('data-cv-t')); restoreImages(slide); }
      if (opts.collect) opts.collect.push(pic);   // the slide pictures, for a PDF
      const s = pptx.addSlide();
      s.background = {data: pic};
      items.forEach(it => {
        texts++;
        s.addText(it.runs, {x: it.x * PX, y: it.y * PX, w: Math.max(0.15, it.w * PX), h: Math.max(0.1, it.h * PX),
          align: it.align, valign: 'top', margin: 0, inset: 0, lineSpacing: Math.round(it.lh * 0.75 * 10) / 10, paraSpaceBefore: 0, paraSpaceAfter: 0, wrap: !it.single, fit: 'none'});
      });
      await new Promise(r => nextTick(r));   // let the page breathe between slides
    }
  } finally {
    wraps.forEach(w => { const sl = w.querySelector('section.slide'); if (sl) restoreImages(sl); });   // even if a slide failed half way
    box.classList.remove('cv-capture'); if (wasEditing) box.classList.add('editing');
    if (oldScale) box.style.setProperty('--s', oldScale); else box.style.removeProperty('--s');
  }
  onStep(wraps.length, wraps.length);
  return {pptx, slides: wraps.length, texts, notes};
}
const fileName = rec => `${(rec.name || 'Client').replace(/[\\/:*?"<>|]+/g, '').trim() || 'Client'} - Colour Blueprint.pptx`;

/* ---------- the Canva window ---------- */
const CANVA_DESIGN = /^https:\/\/(www\.)?canva\.com\/design\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)?(\/(edit|view))?([?#][^\s"'<>]*)?$/;
const canvaLink = () => { const v = (A.rec && A.rec.links && A.rec.links.canva) || ''; return CANVA_DESIGN.test(v) ? v : ''; };
function openCanvaModal(){
  if (!A.rec) return;
  $('cvName').textContent = A.rec.name; $('cvStatus').textContent = ''; $('cvBar').hidden = true;
  $('cvLink').value = (A.rec.links && A.rec.links.canva) || ''; $('cvSaved').disabled = !canvaLink();
  $('canvaModal').hidden = false;
}
$('canvaBtn').onclick = openCanvaModal;
$('canvaModal').querySelector('[data-close]').onclick = () => $('canvaModal').hidden = true;
let busy = false;
$('cvMake').onclick = async () => {
  if (busy || !A.rec) return; busy = true;
  const btn = $('cvMake'), st = $('cvStatus'), bar = $('cvBar'), fill = bar.querySelector('i');
  btn.disabled = true; bar.hidden = false; fill.style.width = '0';
  st.innerHTML = '<span class="loading"></span>Getting the presentation tools…';
  try {
    const out = await build(A.rec, {editable: $('cvEditable').checked, onStep: (i, n) => { fill.style.width = Math.round(i / n * 100) + '%'; st.innerHTML = `<span class="loading"></span>Slide ${Math.min(i + 1, n)} of ${n}…`; }});
    st.textContent = 'Saving the file…';
    await out.pptx.writeFile({fileName: fileName(A.rec), compression: true});
    st.textContent = `Downloaded “${fileName(A.rec)}”: ${out.slides} slides${out.texts ? `, ${out.texts} editable text boxes` : ''}.` + (out.notes.web ? ` ${out.notes.web} web picture${out.notes.web > 1 ? 's' : ''} could not be copied (the website blocks it); add ${out.notes.web > 1 ? 'them' : 'it'} again in Canva.` : '') + ' Now do step 2.';
    st.className = 'status ok';
  } catch (e) {
    st.textContent = e && e.message ? e.message : 'The file could not be made. Try again.'; st.className = 'status err';
  } finally { busy = false; btn.disabled = false; setTimeout(() => bar.hidden = true, 1200); }
};
$('cvOpenCanva').onclick = () => A.openLink('https://www.canva.com/', 'Open Canva');
$('cvLink').addEventListener('change', () => {
  const v = $('cvLink').value.trim();
  if (v && !CANVA_DESIGN.test(v)) { A.toast('That is not a Canva design link. It starts with https://www.canva.com/design/'); $('cvSaved').disabled = !canvaLink(); return; }
  A.rec.links = A.rec.links || {}; A.rec.links.canva = v; $('cvSaved').disabled = !v; A.touch();
  A.toast(v ? 'Canva link saved for ' + A.rec.name + '.' : 'Canva link removed.');
});
$('cvSaved').onclick = () => { const v = canvaLink(); if (v) A.openLink(v, 'Open the saved Canva design'); };

window.CANVA = {build, fileName, CANVA_DESIGN, loadScript};
})();
