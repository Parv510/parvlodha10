/* Colour Season Finder: Google sign-in and online saving (Firebase, free Spark plan).
   Clients are always saved on this computer first (IndexedDB). When signed in, every save is also copied to
   Firestore under colourStudio/{your account}/clients, so the same clients appear on any computer you sign in on.
   A client is stored as one small summary document plus its full record split into parts of under 1 MB
   (Firestore's limit per document), because photos make a record bigger than one document can hold.
   Settings (branding, report style, app look) are copied too. Firestore rules: firestore.rules. */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const A = window.__app, CFG = window.FIREBASE_CONFIG;
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const ONLINE_URL = 'https://parvlodha.com/colour/';
const ROOT = 'colourStudio';
const SET_AT = 'csf-settings-at', GONE = 'csf-deleted', UID_KEY = 'csf-cloud-uid';
const DAY = 864e5, PURGE_AFTER = 90 * DAY;
const okId = id => typeof id === 'string' && /^[\w-]{1,80}$/.test(id);
/* PART: characters per part document (300,000 so even 3-byte characters stay under Firestore's 1 MiB limit); TIMEOUT_MS: longest wait for one network step.
   Both are read at use time from window.CLOUD, so tests can change them. Old records written with 800,000-character parts are still read fine. */
const C = {PART: 300000, SET_MAX: 900000, TIMEOUT_MS: 20000, pendingAccountSwitch: null, get user(){ return user; }};
// test hook: a page that has set window.firebase.__test = true before this script runs makes start() use that stand-in instead of loading Firebase, and skips the file:// and missing-config checks; nothing else changes.
const testMode = !!(window.firebase && window.firebase.__test === true);

let auth = null, db = null, user = null, held = false, metas = new Map(), syncing = null, lastSync = 0, dirty = false;
const timers = new Map(), chains = new Map(), latest = new Map(), sentKey = new Map();
const live = () => !!user && !held && !!db;                   // signed in, and not waiting for the account question

/* every network step gets a time limit: Firestore never fails a write while offline, it just waits */
function net(fn){
  return new Promise((ok, bad) => {
    const t = setTimeout(() => { const e = new Error('timeout'); e.code = 'cloud/timeout'; bad(e); }, C.TIMEOUT_MS);
    Promise.resolve().then(fn).then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); bad(e); });
  });
}
const fatal = e => /permission|quota|resource|timeout/.test(e && e.code || '');   // stop the whole sync instead of failing client by client

/* ---------- the status box in the side menu ---------- */
/* btn: one {label, go} or a list of up to two */
function status(state, title, sub, btn){
  const dot = $('cloudDot'); dot.className = 'cl-dot' + (state ? ' ' + state : '');
  $('cloudState').textContent = title; $('cloudSub').textContent = sub || '';
  const list = !btn ? [] : Array.isArray(btn) ? btn : [btn];
  const b = $('cloudBtn'); b.hidden = !list.length; if (list[0]) { b.textContent = list[0].label; b.onclick = list[0].go; }
  let b2 = $('cloudBtn2');
  if (list[1]) {
    if (!b2) { b2 = b.cloneNode(false); b2.id = 'cloudBtn2'; b.after(b2); }
    b2.hidden = false; b2.textContent = list[1].label; b2.onclick = list[1].go;
  } else if (b2) b2.hidden = true;
}
const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 50 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}); };
function showSignedIn(){
  if (!live()) return;
  status('on', 'Saved online', `${user.email || user.displayName || 'Google account'} · synced ${lastSync ? ago(lastSync) : 'now'}`, {label: 'Sign out', go: signOut});
}
function errText(e){
  const c = e && e.code || '';
  if (/timeout/.test(c)) return 'Could not reach the internet. Your clients are still saved on this device.';
  if (/permission-denied/.test(c)) return 'Online saving is not switched on for this account yet.';
  if (/unavailable|network/.test(c) || /network|fetch|load/i.test(e && e.message || '')) return 'No internet connection. Clients are still saved on this computer.';
  if (/auth\/artifact/.test(c)) return 'Open this page while signed in to Claude to keep clients online.';
  if (/popup-closed|cancelled-popup/.test(c)) return 'Sign-in was closed before it finished.';
  if (/unauthorized-domain/.test(c)) return 'Sign-in is not allowed on this web address yet.';
  if (/resource-exhausted|quota/.test(c)) return 'Today’s free online saving limit was reached. It resets tomorrow; clients are saved on this computer.';
  return 'Online saving had a problem. Clients are still saved on this computer.';
}

/* ---------- start ---------- */
function loadScript(src){ return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('load ' + src)); document.head.appendChild(s); }); }
async function start(){
  if (!CFG && !testMode) { $('railCloud').hidden = true; return; }
  if (location.protocol === 'file:' && !testMode) {
    status('', 'Saved on this computer', 'Sign-in works on the online version of this site', {label: 'Open online', go: () => A.openLink(ONLINE_URL, 'Open the online version')});
    return;
  }
  status('busy', 'Saved on this computer', 'Connecting…', null);
  try {
    await Promise.race([
      (async () => { if (testMode) return; await loadScript(SDK + 'firebase-app-compat.js'); await Promise.all([loadScript(SDK + 'firebase-auth-compat.js'), loadScript(SDK + 'firebase-firestore-compat.js')]); })(),
      new Promise((_, bad) => setTimeout(() => bad(new Error('network timeout')), 15000)),
    ]);
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CFG);
    auth = app.auth(); db = app.firestore();
  } catch (e) {
    status('err', 'Saved on this computer', 'Online saving could not load (no internet?).', {label: 'Try again', go: start});
    return;
  }
  auth.onAuthStateChanged(async u => {
    user = u; metas = new Map(); held = false; C.pendingAccountSwitch = null; latest.clear(); sentKey.clear();
    if (!u) { status('', 'Saved on this computer', 'Sign in to keep clients online too', {label: 'Sign in with Google', go: signIn}); return; }
    // a different Google account than last time, and clients on this device: ask before mixing them in
    const last = localStorage.getItem(UID_KEY);
    if (last && last !== u.uid) {
      let count = 0; try { count = (await origAll()).length; } catch (e) {}
      if (user !== u) return;                                   // signed out or switched again while counting
      if (count) {
        held = true; C.pendingAccountSwitch = {from: last, to: u.uid, count};
        status('', 'Saved on this computer', 'This device has clients saved under another Google account.',
          [{label: 'Add them to this account', go: () => resolveAccountSwitch('merge')}, {label: 'Sign out', go: () => resolveAccountSwitch('cancel')}]);
        return;
      }
    }
    try { localStorage.setItem(UID_KEY, u.uid); } catch (e) {}
    await syncAll();
  });
}
async function resolveAccountSwitch(choice){
  const p = C.pendingAccountSwitch; if (!p || !user) return;
  if (choice === 'merge') {
    try { localStorage.setItem(UID_KEY, p.to); } catch (e) {}
    held = false; C.pendingAccountSwitch = null;
    await syncAll();
  } else {
    C.pendingAccountSwitch = null;                              // nothing is uploaded and the remembered account stays as it was
    await auth.signOut();
  }
}
async function signIn(){
  const pv = new firebase.auth.GoogleAuthProvider(); pv.setCustomParameters({prompt: 'select_account'});
  status('busy', 'Signing in…', 'Finish in the Google window', null);
  try { await auth.signInWithPopup(pv); }
  catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { auth.signInWithRedirect(pv); return; }
    status('err', 'Saved on this computer', errText(e), {label: 'Sign in with Google', go: signIn});
  }
}
async function signOut(){
  if (!(await A.ask('Sign out? Your clients stay on this computer, and stay saved online for next time.', {ok: 'Sign out'}))) return;
  await flushAll(); await auth.signOut(); A.toast('Signed out. Clients are still on this computer.');
}

/* ---------- moving clients ---------- */
const colOf = uid => db.collection(ROOT).doc(uid).collection('clients');
const col = () => colOf(user.uid);
/* cut the text into parts of at most `size` characters, never between the two halves of an emoji (a surrogate pair) */
function split(json, size){
  const out = []; size = Math.max(2, size | 0);
  for (let i = 0; i < json.length;) {
    let end = Math.min(json.length, i + size);
    if (end < json.length) { const c = json.charCodeAt(end - 1); if (c >= 0xD800 && c <= 0xDBFF) end--; }
    out.push(json.slice(i, end)); i = end;
  }
  return out.length ? out : [''];
}
/* runs jobs for one client one after another, so two pushes (or a push and a delete) never interleave their writes */
function serial(id, fn){
  const run = (chains.get(id) || Promise.resolve()).catch(() => {}).then(fn);
  chains.set(id, run);
  const clear = () => { if (chains.get(id) === run) chains.delete(id); };
  run.then(clear, clear);
  return run;
}
const keyOf = rec => { const c = {...rec}; delete c.saved; delete c.updated; return JSON.stringify(c); };   // what the record says, without the time stamp
/* the surplus part count: what the summary online says now, or what we last saw */
async function oldCount(ref, id){
  const cur = await net(() => ref.get()), seen = metas.get(id);
  return Math.max(cur.exists && cur.data() && cur.data().n || 0, seen && seen.n || 0);
}
/* queue a push; when its turn comes it writes the newest record handed in for that client by then */
function push(rec){
  if (!live() || !rec || !okId(rec.id)) return Promise.resolve();
  const id = rec.id, cur = latest.get(id);
  if (!cur || (rec.updated || 0) >= (cur.updated || 0)) latest.set(id, rec);
  return serial(id, () => doPush(id));
}
async function doPush(id){
  const rec = latest.get(id); if (!rec || !live()) return;
  const uid = user.uid, copy = {...rec}; delete copy.saved;
  const json = JSON.stringify(copy), chunks = split(json, C.PART), n = chunks.length;
  const ref = colOf(uid).doc(id), oldN = await oldCount(ref, id);
  // parts first (several batches if the record is large), then the summary that says how many parts to read, last of all
  for (let i = 0; i < n; i += 8) {
    const b = db.batch();
    for (let j = i; j < Math.min(n, i + 8); j++) b.set(ref.collection('parts').doc(String(j)), {d: chunks[j]});
    await net(() => b.commit());
  }
  const meta = {name: String(rec.name || '').slice(0, 120), season: rec.season || null, updated: rec.updated || Date.now(), n, size: json.length, deleted: false, v: 1};
  const b = db.batch(); b.set(ref, meta);
  for (let j = n; j < oldN; j++) b.delete(ref.collection('parts').doc(String(j)));      // parts left over from a longer earlier copy
  await net(() => b.commit());
  if (user && user.uid === uid) metas.set(id, meta);
  if (latest.get(id) === rec) latest.delete(id);
}
async function pull(id, meta){
  const ref = col().doc(id), parts = await net(() => Promise.all(Array.from({length: meta.n}, (_, j) => ref.collection('parts').doc(String(j)).get())));
  if (parts.some(p => !p.exists)) throw new Error('missing part');
  const raw = JSON.parse(parts.map(p => p.data().d).join(''));
  raw.id = id;
  const clean = window.STUDIO.cleanClient(raw);
  if (!clean || (!clean.chosen && !(clean.photos && clean.photos.face))) throw new Error('no photo');
  if (clean.chosen && !clean.season) throw new Error('no season');
  clean.updated = meta.updated;
  return clean;
}
function removeOnline(id){
  if (!live() || !okId(id)) return Promise.resolve();
  latest.delete(id); sentKey.delete(id);                         // a waiting push must not bring it back
  return serial(id, async () => {
    if (!live()) return;
    const uid = user.uid, ref = colOf(uid).doc(id), n = await oldCount(ref, id), b = db.batch();
    for (let j = 0; j < n; j++) b.delete(ref.collection('parts').doc(String(j)));
    const tomb = {deleted: true, updated: Date.now(), n: 0, v: 1};   // a marker, so other computers delete it too
    b.set(ref, tomb); await net(() => b.commit()); if (user && user.uid === uid) metas.set(id, tomb);
  });
}
/* an old delete marker is removed for good (together with any parts it might still have) */
async function purgeTombstone(id, m){
  const ref = col().doc(id), b = db.batch();
  for (let j = 0; j < (m.n || 0); j++) b.delete(ref.collection('parts').doc(String(j)));
  b.delete(ref); await net(() => b.commit()); metas.delete(id);
}

/* the whole sync: newer copy wins, in both directions */
function syncAll(){
  if (!live()) return Promise.resolve();
  if (syncing) return syncing;
  syncing = (async () => {
    status('busy', 'Syncing…', user.email || '', null);
    let got = 0, sent = 0, failed = 0;
    try {
      await syncSettings();
      const snap = await net(() => col().get()); metas = new Map(snap.docs.map(d => [d.id, d.data()])); sentKey.clear();
      const gone = deletedHere(), locals = await origAll(), byId = new Map(locals.map(r => [r.id, r])), isOpen = id => !!(A.rec && A.rec.id === id);
      let goneChanged = false;
      const forget = id => { if (id in gone) { delete gone[id]; goneChanged = true; } };
      for (const [id, m] of [...metas]) {
        if (!okId(id)) continue;
        const loc = byId.get(id), mu = m.updated || 0, lu = loc ? loc.updated || 0 : 0;
        try {
          if (m.deleted) {
            if (loc && lu > mu) { await push(loc); sent++; forget(id); continue; }    // saved again after the delete (restored): bring it back online
            let stay = !!loc;
            if (loc && !isOpen(id)) {
              const cur = await origGet(id);                                          // look again: it may have been saved while we waited
              if (!cur || (cur.updated || 0) <= mu) { if (cur) { await origRemove(id); got++; } stay = false; } else stay = true;
            }
            if (!stay && !(await origGet(id)) && Date.now() - mu > PURGE_AFTER) { await purgeTombstone(id, m); forget(id); }
            continue;
          }
          if ((gone[id] || 0) > mu && !(loc && lu > gone[id])) { await removeOnline(id); continue; }   // deleted here while signed out
          if ((!loc || mu > lu) && !isOpen(id)) {
            const r = await pull(id, m), cur = await origGet(id);
            if (isOpen(id) || (cur && (cur.updated || 0) >= mu)) continue;           // edited here while we were pulling: keep the local one
            await origSave(r); sentKey.delete(id); forget(id); got++;
          } else if (loc && lu > mu) { await push(loc); sent++; }
        } catch (e) { if (fatal(e)) throw e; failed++; }
      }
      for (const loc of locals) if (!metas.has(loc.id)) { try { await push(loc); sent++; } catch (e) { if (fatal(e)) throw e; failed++; } }
      if (goneChanged) { try { localStorage.setItem(GONE, JSON.stringify(gone)); } catch (e) {} }
      lastSync = Date.now(); dirty = false;
      if (got) A.renderSaved();
      showSignedIn();
      if (failed) $('cloudSub').textContent = `${failed} client${failed > 1 ? 's' : ''} could not be synced; trying again later`;
    } catch (e) {
      status('err', 'Saved on this computer', errText(e), {label: 'Try again', go: syncAll});
    } finally { syncing = null; }
    return {got, sent, failed};
  })();
  return syncing;
}
async function syncSettings(){
  const ref = db.collection(ROOT).doc(user.uid), snap = await net(() => ref.get()), cloud = snap.exists ? snap.data() : null;
  const localAt = +localStorage.getItem(SET_AT) || 0, localRaw = localStorage.getItem('csf-settings');
  if (cloud && cloud.settingsAt > localAt && typeof cloud.settings === 'string') {
    try {
      const inc = JSON.parse(cloud.settings); let raw = cloud.settings;
      // a logo too big to save online arrives empty: keep this device's own logo instead of wiping it
      try { const mine = JSON.parse(localRaw || '{}'); if (!inc.logo && typeof mine.logo === 'string' && mine.logo.length > 600000) { inc.logo = mine.logo; raw = JSON.stringify(inc); } } catch (e) {}
      origSetRaw(raw, cloud.settingsAt); window.STUDIO.applyLook();
    } catch (e) {}
  } else if (localRaw && (localAt > (cloud && cloud.settingsAt || 0) || !(cloud && cloud.settings))) {
    let s = localRaw; if (s.length > C.SET_MAX) { const o = JSON.parse(s); o.logo = ''; s = JSON.stringify(o); }   // a huge logo stays on this computer
    const at = localAt || Date.now(); if (!localAt) localStorage.setItem(SET_AT, String(at));
    await net(() => ref.set({settings: s, settingsAt: at}, {merge: true}));
  }
}
async function pushSettings(){
  if (!live()) return;
  try { const at = +localStorage.getItem(SET_AT) || Date.now(); let s = localStorage.getItem('csf-settings') || '{}'; if (s.length > C.SET_MAX) { const o = JSON.parse(s); o.logo = ''; s = JSON.stringify(o); }
    await net(() => db.collection(ROOT).doc(user.uid).set({settings: s, settingsAt: at}, {merge: true})); } catch (e) { status('err', 'Saved on this computer', errText(e), {label: 'Try again', go: syncAll}); }
}

/* ---------- every local save or delete is copied online, a moment later ---------- */
const origSave = Store.save, origRemove = Store.remove, origAll = Store.all, origGet = Store.get, origSet = Settings.set;
const deletedHere = () => { try { return JSON.parse(localStorage.getItem(GONE) || '{}') || {}; } catch (e) { return {}; } };
function markDeleted(id){ const g = deletedHere(), cut = Date.now() - 90 * DAY; g[id] = Date.now(); Object.keys(g).forEach(k => { if (g[k] < cut) delete g[k]; }); try { localStorage.setItem(GONE, JSON.stringify(g)); } catch (e) {} }
function unmarkDeleted(id){ const g = deletedHere(); if (id in g) { delete g[id]; try { localStorage.setItem(GONE, JSON.stringify(g)); } catch (e) {} } }
const origSetRaw = (raw, at) => { localStorage.setItem('csf-settings', raw); localStorage.setItem(SET_AT, String(at)); };
function queue(id, job, wait = 2500){
  const old = timers.get(id); if (old) clearTimeout(old.t);
  const entry = {job, t: setTimeout(async () => {
    if (timers.get(id) === entry) timers.delete(id);
    if (!live()) return;
    status('busy', 'Saving online…', user.email || '', null);
    try { await job(); lastSync = Date.now(); showSignedIn(); }
    catch (e) { sentKey.delete(id); status('err', 'Saved on this computer', errText(e), {label: 'Try again', go: syncAll}); }
  }, wait)};
  timers.set(id, entry);
}
async function flushAll(){ const jobs = [...timers.values()]; timers.clear(); jobs.forEach(e => clearTimeout(e.t)); for (const e of jobs) { try { await e.job(); } catch (err) {} } }
Store.save = async rec => {
  const r = await origSave(rec);
  if (rec && okId(rec.id)) {
    unmarkDeleted(rec.id);                                        // saved again (for example restored from a backup): no longer "deleted here"
    if (live()) {
      const key = keyOf(rec);
      if (sentKey.get(rec.id) !== key) {                          // a view-only save changes only the time stamp: nothing new to send
        sentKey.set(rec.id, key); dirty = true;
        const snap = JSON.parse(JSON.stringify(rec)); queue(rec.id, () => push(snap));
      }
    }
  }
  return r;
};
Store.remove = async id => { const r = await origRemove(id); markDeleted(id); dirty = true; if (live()) queue(id, () => removeOnline(id), 300); return r; };
Settings.set = s => { origSet(s); localStorage.setItem(SET_AT, String(Date.now())); dirty = true; if (live()) queue('__settings', pushSettings, 1000); };
// coming back to the window: sync again after 5 minutes, or after 1 minute if something here has not been sent yet
window.addEventListener('focus', () => { if (live() && Date.now() - lastSync > (dirty || timers.size ? 60000 : 300000)) syncAll(); });
// leaving or closing the page: send what is still waiting (best effort)
window.addEventListener('pagehide', () => { flushAll(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll(); });
setInterval(() => { if (live() && $('cloudState').textContent === 'Saved online') showSignedIn(); }, 30000);

Object.assign(C, {syncAll, flushAll, push, pull, signIn, signOut, errText, resolveAccountSwitch});
window.CLOUD = C;
start();
})();
