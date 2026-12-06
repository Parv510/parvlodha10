/* Saved clients and settings, kept in this browser (IndexedDB). js/cloud.js copies them to the signed-in Google account, if you sign in. */
(function(){
'use strict';
const DB = 'colour-season-finder', STORE = 'clients';
let dbp = null;
function open(){
  if (!dbp) dbp = new Promise((res, rej) => {
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, {keyPath:'id'}); };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
  return dbp;
}
async function tx(mode, fn){
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), st = t.objectStore(STORE);
    const r = fn(st);
    t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('The save was cancelled by the browser.'));
  });
}
const Store = {
  save: rec => tx('readwrite', st => st.put(rec)),
  get: id => tx('readonly', st => st.get(id)),
  remove: id => tx('readwrite', st => st.delete(id)),
  all: async () => (await tx('readonly', st => st.getAll()) || []).sort((a,b)=>(b.updated||0)-(a.updated||0)),
};

/* Settings: the consultant's branding, shown on every report */
const SETTINGS_KEY = 'csf-settings';
const DEFAULT_SETTINGS = {
  title: 'Personal Color Intelligence Blueprint',
  system: 'Personal Colour Intelligence System™',
  by: 'Version 2.0 by Poorvi Lodha',
  tagline: 'Luxury personal stylist & colour consultant',
  signoff: 'Poorvi Lodha',
  brand: 'Version 2.0',
  closing: 'Glow in your best colours!',
  email: 'Version2.0@vcube.one',
  phone: '9351575974',
  divider: '#CBB8E6',
  /* report style */
  logo: '', coverMode: 'auto', coverColor: '#A0533A', titleColor: '#5B4033', headFont: 'Baskerville', bodyFont: 'Jost',
  hiddenSlides: [],
  /* season palettes the consultant uploaded (js/palettes.js), and the versions before them */
  palettes: {}, paletteHistory: {},
  /* app look */
  appName: 'Version 2.0 Colour Studio', appTagline: 'Client colour blueprints', accent: '#E8508A', paper: '#FFFFFF', railColor: '#4B2A7B', textSize: 'medium',
  madeBy: 'Parv Lodha', featureEmail: 'poorvilodha@gmail.com',
  /* Claude and Pinterest */
  pinWords: '',
  claudeTasks: [
    {label: 'Outfit ideas', text: 'Suggest 10 complete outfit ideas for this client using only their best colours and neutrals. Mix Indian and Western looks, and say which occasion each one suits.'},
    {label: 'Shopping list', text: 'Write a shopping list of 12 wardrobe pieces in specific palette colours, most useful first, with one line on how to wear each.'},
    {label: 'Personal note', text: 'Write a warm, personal note of about 120 words from me to this client that sums up their colouring and season in plain words.'},
    {label: 'Makeup shades', text: 'Suggest lipstick, blush and eyeshadow shades sold in India that match this palette. Say clearly which ones you are unsure about so I can check them.'},
    {label: 'Pinterest searches', text: 'Give me 12 Pinterest search phrases that would find outfit, jewellery and styling pictures matching this client’s palette.'},
    {label: 'Explain the season', text: 'Explain in simple words why this season suits this client’s colouring, and how it differs from the two closest seasons.'},
  ],
};
/* defaults of earlier designs: a saved copy of one of these means "never changed", so it follows the new defaults */
const OLD_LOOK = {accent: ['#6B4FA0', '#000000'], paper: ['#F3F0F7', '#E8E9EB'], railColor: ['#2B2230', '#000000'], appName: ['COLOUR SEASON FINDER']};
const Settings = {
  get(){
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) {}
    const out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    for (const k of Object.keys(DEFAULT_SETTINGS)) {   // a value of the wrong kind (from an old or edited file) falls back to the original
      const d = DEFAULT_SETTINGS[k], v = saved[k];
      if (typeof d === 'string' && typeof v === 'string') out[k] = OLD_LOOK[k] && OLD_LOOK[k].includes(v.trim().toUpperCase()) ? d : v.slice(0, k === 'logo' ? 2000000 : 400);
      else if ((k === 'palettes' || k === 'paletteHistory') && v && typeof v === 'object') out[k] = window.PALETTES ? window.PALETTES.cleanAll(v, k === 'paletteHistory') : v;
      else if (k === 'hiddenSlides' && Array.isArray(v)) out[k] = v.filter(x => typeof x === 'string');
      else if (k === 'claudeTasks' && Array.isArray(v)) out[k] = v.filter(t => t && typeof t.label === 'string' && typeof t.text === 'string').map(t => ({label: t.label.slice(0, 60), text: t.text.slice(0, 2000)}));
    }
    return out;
  },
  set(s){ localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); },
  defaults: DEFAULT_SETTINGS,
};
window.Store = Store; window.Settings = Settings;
})();
