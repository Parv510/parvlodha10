/* Parv AI: the chat page. Made by Parv Lodha.
   Chats are saved in this browser only (IndexedDB). Each message is sent to the Parv AI server
   (a free Cloudflare Worker), which streams the reply back word by word. */
(() => {
'use strict';

const SERVER = 'https://parv-ai.glow-answers-server.workers.dev';
// Local preview only: http://localhost:PORT/?mock shows the page with a pretend account and pretend replies.
const MOCK = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('mock');
const MAX_FILE_CHARS = 40000, MAX_MSG_CHARS = 58000, MAX_IMAGES = 4, IMG_SIDE = 1280;
const TEXT_FILE = /\.(txt|md|csv|json|js|mjs|ts|tsx|jsx|py|html?|css|java|c|cpp|h|cs|go|rs|rb|php|swift|kt|sql|xml|ya?ml|sh|tex|log)$/i;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const ICON = {
  copy: 'M9 9h10v11H9zM5 15V4h10',
  retry: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4.500h4.500',
  edit: 'M4 20h4L19 9l-4-4L4 16v4ZM13.500 6.500l4 4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2V16h5v-.1c0-.8.4-1.500 1-2A6 6 0 0 0 12 3Z',
  file: 'M7 3h7l4 4v14H7zM14 3v4h4',
  x: 'M6 6l12 12M18 6 6 18',
  stop: 'M7 7h10v10H7z',
  send: 'M12 19V5M6 11l6-6 6 6',
  speak: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4ZM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11',
  whatsapp: 'M4 20l1.300-4.300A8 8 0 1 1 8.400 18.800L4 20ZM9 8.500c0 3.500 3 6.500 6.500 6.500',
  whatsapp_call: 'M6 4h3.500l1.500 4.500-2 1.500a11 11 0 0 0 5 5l1.500-2 4.500 1.500V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2Z',
  call: 'M6 4h3.500l1.500 4.500-2 1.500a11 11 0 0 0 5 5l1.500-2 4.500 1.500V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2Z',
  message: 'M4 5h16v11H9l-5 4V5Z',
  email: 'M4 6h16v12H4zM4 7l8 6 8-6'
};
const AX = window.ParvActions, GX = window.ParvGestures, LX = window.ParvLesson;
const APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
// iPhone and iPad (an iPad can say "Macintosh" but has a touch screen). ?mock&ios previews it on a computer.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ||
  (MOCK && new URLSearchParams(location.search).has('ios'));

const S = {
  user: null, chats: [], cur: null, busy: false, abort: null, think: false, teach: false,
  pending: { images: [], files: [] }, left: null, limit: 150, thinkCost: 5, query: ''
};

/* ---------------- saving chats in this browser ---------------- */
const Store = {
  db: null, mem: new Map(),
  open() {
    return new Promise((ok) => {
      try {
        const rq = indexedDB.open('parv-ai', 1);
        rq.onupgradeneeded = () => { const st = rq.result.createObjectStore('chats', { keyPath: 'id' }); st.createIndex('uid', 'uid'); };
        rq.onsuccess = () => { this.db = rq.result; ok(); };
        rq.onerror = () => ok();
      } catch (e) { ok(); }
    });
  },
  all(uid) {
    if (!this.db) return Promise.resolve([...this.mem.values()].filter((c) => c.uid === uid));
    return new Promise((ok) => {
      const rq = this.db.transaction('chats').objectStore('chats').index('uid').getAll(uid);
      rq.onsuccess = () => ok(rq.result || []); rq.onerror = () => ok([]);
    });
  },
  put(chat) {
    if (!this.db) { this.mem.set(chat.id, chat); return; }
    try { this.db.transaction('chats', 'readwrite').objectStore('chats').put(JSON.parse(JSON.stringify(chat))); } catch (e) { /* storage full or private mode */ }
  },
  del(id) {
    if (!this.db) { this.mem.delete(id); return; }
    try { this.db.transaction('chats', 'readwrite').objectStore('chats').delete(id); } catch (e) {}
  }
};

/* ---------------- small helpers ---------------- */
let toastTimer = 0;
function toast(text) {
  const t = $('toast'); t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}
async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const ta = el('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); }
  toast(done || 'Copied');
}
const uidOf = () => (S.user && S.user.uid) || 'none';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const narrow = () => matchMedia('(max-width: 820px)').matches;

// Settings kept in this browser.
const Prefs = {
  get(k, d) { try { const v = localStorage.getItem('parv-ai-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('parv-ai-' + k, JSON.stringify(v)); } catch (e) {} }
};
const people = () => { const l = Prefs.get('people-' + uidOf(), []); return Array.isArray(l) ? l : []; };
const savePeople = (list) => Prefs.set('people-' + uidOf(), list);
const countryCode = () => String(Prefs.get('cc', '91')).replace(/\D/g, '') || '91';
const voiceLang = () => Prefs.get('lang', '') || navigator.language || 'en-IN';

/* ---------------- turning the AI's Markdown into safe HTML ---------------- */
if (window.marked) marked.setOptions({ gfm: true, breaks: false });
if (window.DOMPurify) {
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') { node.setAttribute('target', '_blank'); node.setAttribute('rel', 'noopener noreferrer'); }
  });
}
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderMarkdown(src) {
  if (!window.marked || !window.DOMPurify) return '<p style="white-space:pre-wrap">' + escapeHtml(src) + '</p>';
  // Maths is lifted out first (outside code), so Markdown does not mangle it, then put back as typeset maths.
  const maths = [];
  const stash = (tex, display) => { maths.push({ tex, display }); return '@@M' + (maths.length - 1) + '@@'; };
  const parts = src.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i]
      .replace(/\$\$([\s\S]+?)\$\$/g, (m, t) => stash(t, true))
      .replace(/\\\[([\s\S]+?)\\\]/g, (m, t) => stash(t, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (m, t) => stash(t, false))
      .replace(/(^|[^\\$\w])\$(?!\s)([^$\n]+?)(?<![\s\\])\$(?![\d\w])/g, (m, p, t) => p + stash(t, false));
  }
  let html = DOMPurify.sanitize(marked.parse(parts.join('')));
  html = html.replace(/@@M(\d+)@@/g, (m, n) => {
    const it = maths[+n];
    if (!it) return '';
    if (!window.katex) return escapeHtml(it.tex);
    try { return katex.renderToString(it.tex.trim(), { displayMode: it.display, throwOnError: false, output: 'html' }); }
    catch (e) { return escapeHtml(it.tex); }
  });
  return html;
}

// Adds the language bar, Copy button and colours to code blocks, and lets wide tables scroll.
function decorate(root) {
  root.querySelectorAll('pre > code').forEach((code) => {
    const pre = code.parentElement;
    if (pre.parentElement.classList.contains('code')) return;
    const lang = (/language-([\w+#-]+)/.exec(code.className) || [])[1] || '';
    if (window.hljs) {
      try {
        const raw = code.textContent;
        code.innerHTML = lang && hljs.getLanguage(lang) ? hljs.highlight(raw, { language: lang, ignoreIllegals: true }).value : escapeHtml(raw);
      } catch (e) {}
    }
    const box = el('div', 'code'), head = el('div', 'code-head'), btn = el('button', '', 'Copy');
    btn.type = 'button';
    btn.addEventListener('click', () => copyText(code.textContent.replace(/\n$/, ''), 'Code copied'));
    head.append(el('span', '', lang || 'code'), btn);
    pre.replaceWith(box); box.append(head, pre);
  });
  root.querySelectorAll('table').forEach((t) => {
    if (t.parentElement.classList.contains('table-wrap')) return;
    const w = el('div', 'table-wrap'); t.replaceWith(w); w.appendChild(t);
  });
}

/* ---------------- the chat list ---------------- */
function groupName(ts) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const day = 864e5;
  if (ts >= d.getTime()) return 'Today';
  if (ts >= d.getTime() - day) return 'Yesterday';
  if (ts >= d.getTime() - 7 * day) return 'This week';
  return 'Earlier';
}
function chatMatches(c, q) {
  if (!q) return true;
  if (c.title.toLowerCase().includes(q)) return true;
  return c.messages.some((m) => (m.content || '').toLowerCase().includes(q));
}
function renderList() {
  const list = $('chatList'); list.textContent = '';
  const q = S.query.trim().toLowerCase();
  const shown = S.chats.filter((c) => c.messages.length && chatMatches(c, q)).sort((a, b) => b.updated - a.updated);
  if (!shown.length) { list.appendChild(el('div', 'chat-empty', q ? 'No chats match that search.' : 'Your chats will appear here.')); return; }
  let last = '';
  for (const c of shown) {
    const g = groupName(c.updated);
    if (g !== last) { list.appendChild(el('div', 'chat-group', g)); last = g; }
    const row = el('div', 'chat-item' + (S.cur && c.id === S.cur.id ? ' on' : ''));
    const open = el('button', 'chat-open', c.title); open.type = 'button'; open.title = c.title;
    open.addEventListener('click', () => { openChat(c); closeSide(); });
    const ren = el('button', 'icon-btn'); ren.type = 'button'; ren.innerHTML = icon(ICON.edit); ren.setAttribute('aria-label', 'Rename this chat');
    ren.addEventListener('click', () => startRename(c, row, open));
    const del = el('button', 'icon-btn'); del.type = 'button'; del.innerHTML = icon(ICON.trash); del.setAttribute('aria-label', 'Delete this chat');
    del.addEventListener('click', () => askDelete(c, del));
    row.append(open, ren, del); list.appendChild(row);
  }
}
function startRename(c, row, open) {
  const inp = el('input', 'chat-open'); inp.value = c.title; inp.maxLength = 80; inp.style.background = 'var(--panel)';
  open.replaceWith(inp); inp.focus(); inp.select();
  let finished = false;
  const finish = (save) => {
    if (finished) return; finished = true;
    const v = inp.value.trim();
    if (save && v) { c.title = v; Store.put(c); if (S.cur && S.cur.id === c.id) $('chatTitle').textContent = v; }
    renderList();
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
}
// Delete asks once more on the same button, so nothing is lost by a slip.
function askDelete(c, btn) {
  if (btn.dataset.sure) {
    if (S.busy && S.cur && S.cur.id === c.id) stopReply();
    S.chats = S.chats.filter((x) => x.id !== c.id); Store.del(c.id);
    if (S.cur && S.cur.id === c.id) newChat(); else renderList();
    toast('Chat deleted');
    return;
  }
  btn.dataset.sure = '1'; btn.style.color = 'var(--danger)'; btn.style.opacity = '1'; btn.setAttribute('aria-label', 'Press again to delete this chat');
  toast('Press the bin again to delete this chat');
  setTimeout(() => { delete btn.dataset.sure; btn.style.color = ''; btn.style.opacity = ''; }, 3000);
}

/* ---------------- showing one chat ---------------- */
function newChat() {
  if (S.busy) stopReply();
  S.cur = { id: newId(), uid: uidOf(), title: 'New chat', created: Date.now(), updated: Date.now(), messages: [] };
  renderThread(); renderList(); $('input').focus();
}
function openChat(c) {
  if (S.busy) stopReply();
  S.cur = c; renderThread(); renderList();
  requestAnimationFrame(() => scrollDown(true));
}
function renderThread() {
  const c = S.cur, thread = $('thread');
  thread.textContent = '';
  $('welcome').hidden = c.messages.length > 0;
  $('chatTitle').textContent = c.messages.length ? c.title : '';
  c.messages.forEach((m, i) => thread.appendChild(m.role === 'user' ? userNode(m, i) : aiNode(m, i)));
}
function toolBtn(label, d, fn) {
  const b = el('button'); b.type = 'button'; b.innerHTML = icon(d) + label; b.addEventListener('click', fn); return b;
}
function userNode(m, i) {
  const n = el('div', 'msg user');
  if ((m.images && m.images.length) || (m.files && m.files.length)) {
    const shots = el('div', 'shots');
    (m.images || []).forEach((im) => { const g = el('img'); g.src = 'data:' + im.mediaType + ';base64,' + im.data; g.alt = 'Attached picture'; shots.appendChild(g); });
    (m.files || []).forEach((f) => { const ch = el('span', 'file-chip'); ch.innerHTML = icon(ICON.file); ch.appendChild(el('span', '', f.name)); shots.appendChild(ch); });
    n.appendChild(shots);
  }
  if (m.content) n.appendChild(el('div', 'body', m.content));
  const tools = el('div', 'tools');
  if (m.content) tools.appendChild(toolBtn('Copy', ICON.copy, () => copyText(m.content)));
  tools.appendChild(toolBtn('Edit', ICON.edit, () => editFrom(i)));
  n.appendChild(tools);
  return n;
}
function thinkingNode(m, live) {
  const d = el('details', 'thinking' + (live ? ' live' : ''));
  const s = el('summary'); s.innerHTML = icon(ICON.bulb);
  s.appendChild(el('span', '', live ? 'Thinking…' : (m.thinkSecs ? 'Thought for ' + m.thinkSecs + ' seconds' : 'Thinking')));
  d.append(s, el('div', '', m.thinking || ''));
  return d;
}
function aiNode(m, i, live) {
  const n = el('div', 'msg ai');
  const head = el('div', 'head');
  head.innerHTML = '<svg viewBox="0 0 64 96" aria-hidden="true"><use href="#kite"/></svg>';
  head.appendChild(el('span', '', 'Parv AI'));
  if (m.think) head.appendChild(el('small', '', 'Think harder'));
  n.appendChild(head);
  if (m.thinking) n.appendChild(thinkingNode(m, live && !m.content));
  if (m.mode === 'teach') return lessonNode(n, m, i, live);
  const body = el('div', 'body prose');
  const parsed = AX.extractActions(m.content || '');
  if (parsed.text) { body.innerHTML = renderMarkdown(parsed.text); decorate(body); }
  else if (live && !parsed.pending) body.innerHTML = '<span class="dots" aria-label="Parv AI is writing"><i></i><i></i><i></i></span>';
  n.appendChild(body);
  parsed.actions.forEach((a, k) => n.appendChild(actionCard(a, m, k)));
  if (parsed.pending && live) n.appendChild(el('div', 'act-wait', 'Getting it ready for you…'));
  if (m.stopped && !live) n.appendChild(el('div', 'chat-empty', 'You stopped this reply.')).style.padding = '4px 0 0';
  if (m.error) n.appendChild(el('div', 'err', m.error));
  if (!live) {
    const tools = el('div', 'tools');
    if (parsed.text) tools.appendChild(toolBtn('Copy', ICON.copy, () => copyText(parsed.text)));
    if (parsed.text && 'speechSynthesis' in window) tools.appendChild(toolBtn('Listen', ICON.speak, () => { if (speaking) stopSpeaking(); else speak(AX.speechText(m.content)); }));
    if (i === S.cur.messages.length - 1) tools.appendChild(toolBtn('Retry', ICON.retry, retryLast));
    n.appendChild(tools);
  }
  return n;
}

/* ---------------- Teach me: lessons on a board ---------------- */
// The lesson itself is drawn by board.js; the chat shows a card to open it again.
function lessonNode(n, m, i, live) {
  const ls = m.lesson || { title: '', steps: [], quiz: [] };
  const card = el('div', 'lesson-card');
  const art = el('div', 'lc-art'); art.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20l4-4 4 4M7 8h6M7 11h9"/></svg>';
  const info = el('div', 'lc-info');
  info.appendChild(el('small', '', 'Lesson'));
  info.appendChild(el('b', '', ls.title || (live ? 'Planning your lesson…' : 'Lesson')));
  let meta;
  if (live) meta = ls.steps.length ? 'Writing step ' + (ls.steps.length + 1) + '…' : 'Getting the board ready…';
  else {
    meta = ls.steps.length + (ls.steps.length === 1 ? ' step' : ' steps');
    if (ls.quiz.length) meta += ' · ' + ls.quiz.length + '-question check';
    if (ls.score) meta += ' · You got ' + ls.score.right + ' of ' + ls.score.of;
  }
  info.appendChild(el('span', 'lc-meta', meta));
  card.append(art, info);
  if (live || ls.steps.length) {
    const row = el('div', 'lc-btns');
    const play = el('button', 'btn primary', live ? 'Open the board' : 'Play lesson'); play.type = 'button';
    play.addEventListener('click', () => Board.open(m));
    row.appendChild(play);
    if (!live && ls.quiz.length) {
      const qb = el('button', 'btn', 'Quick check'); qb.type = 'button';
      qb.addEventListener('click', () => Board.open(m, { quiz: true }));
      row.appendChild(qb);
    }
    card.appendChild(row);
  }
  n.appendChild(card);
  if (m.stopped && !live) n.appendChild(el('div', 'chat-empty', 'You stopped this lesson.')).style.padding = '4px 0 0';
  if (m.error) n.appendChild(el('div', 'err', m.error));
  if (!live) {
    const tools = el('div', 'tools');
    if (m.content) tools.appendChild(toolBtn('Copy notes', ICON.copy, () => copyText(m.content)));
    if (i === S.cur.messages.length - 1) tools.appendChild(toolBtn('Retry', ICON.retry, retryLast));
    n.appendChild(tools);
  }
  return n;
}
const chatOf = (m) => S.chats.find((c) => c.messages.includes(m)) || (S.cur && S.cur.messages.includes(m) ? S.cur : null);
// A question asked on the board, answered as one or two board steps (1 point).
async function askOnBoard(m, question, stepNo, onText, signal) {
  const c = chatOf(m);
  const k = c ? c.messages.indexOf(m) : -1;
  const asked = k > 0 ? c.messages[k - 1] : { role: 'user', content: 'Teach me' };
  const ls = m.lesson || { steps: [] };
  const step = ls.steps[stepNo - 1];
  const head = step && (step.board.find((it) => it.t === 'h') || {}).text;
  const msgs = [asked, { role: 'assistant', content: m.content || LX.lessonSummary(ls) },
    { role: 'user', content: 'I am on step ' + stepNo + (head ? ' ("' + head + '")' : '') + ' of this lesson. My question: ' + question }];
  const payload = buildPayload(msgs, false, 'ask');
  let error = '';
  await (MOCK ? mockStream : serverStream)(payload, (ev) => {
    if (ev.t) onText(ev.t);
    if (ev.error) error = ev.error;
    if (typeof ev.left === 'number') setLeft(ev.left);
  }, signal);
  return { error };
}
const Board = window.ParvBoard.create({
  speak, stopSpeaking, canSpeak: 'speechSynthesis' in window, prefs: Prefs, toast, ask: askOnBoard,
  save(m) { const c = m && chatOf(m); if (c) { c.updated = Date.now(); Store.put(c); } },
  onClose() { if (!S.busy && S.cur) { renderThread(); } }
});
// Phones only let a page talk after a tap, so a silent word is said on the tap that starts a lesson.
function unlockSpeech() {
  try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
}

/* ---------------- message and call cards ---------------- */
// The AI only prepares these. Nothing happens until the user presses the button here,
// and then presses Send or Call inside WhatsApp, Messages, Phone or Mail.
const ACT_NOTE = {
  whatsapp: 'Nothing is sent until you press Send in WhatsApp. Leave the number empty to pick the person there.',
  whatsapp_call: 'Websites cannot start a WhatsApp call. This opens the chat, and you tap the call button there.',
  message: 'Opens Messages (iMessage or SMS) with this text ready. You press Send.',
  call: 'Your phone asks you to confirm before it calls.',
  email: 'Opens your mail app with this ready. You press Send.'
};
// With the Parv AI Send shortcut on an iPhone, the tap on the card is the only tap.
const ONE_NOTE = {
  whatsapp: 'Sends straight away when you tap. If WhatsApp does not allow it, the chat opens with your message ready.',
  message: 'Sends straight away when you tap. Nothing is sent before that.',
  call: 'Calls straight away when you tap. Nothing happens before that.'
};
const ONE_DONE = {
  ok: { whatsapp: 'Sent on WhatsApp.', message: 'Message sent.', call: 'Call started.' },
  err: 'The shortcut could not do it, so it opened the usual way instead.',
  cancel: 'Stopped. Nothing was sent.',
  pending: 'Opened the Parv AI Send shortcut.'
};
const oneTapOn = () => IOS && !!Prefs.get('oneTap', false);
const returnUrl = () => location.origin + location.pathname + (MOCK ? '?mock' + (IOS ? '&ios' : '') : '');
function actionCard(a, m, k) {
  const spec = AX.TYPES[a.type], isMail = spec.kind === 'email';
  m.acts = m.acts || {};
  const st = m.acts[k] = m.acts[k] || {};
  const person = AX.resolvePerson(a.to, people());
  const given = isMail ? (AX.isEmail(a.to) ? a.to : '') : (AX.cleanNumber(a.to, countryCode()) ? a.to : '');
  const known = person ? (isMail ? person.email : person.number) || '' : '';
  const who = person ? person.name : (given ? '' : a.to);

  const card = el('div', 'act');
  const head = el('div', 'act-head'); head.innerHTML = icon(ICON[a.type]);
  head.appendChild(el('span', '', spec.label + (who ? ' to ' + who : '')));
  card.appendChild(head);

  const lab = el('label', '', isMail ? 'Email address' : 'Phone number');
  const inp = el('input'); inp.type = isMail ? 'email' : 'tel'; inp.maxLength = isMail ? 120 : 20; inp.autocomplete = 'off';
  inp.placeholder = isMail ? 'name@example.com' : (a.type === 'whatsapp' ? 'Number with country code, or leave empty' : 'Number with country code, e.g. +91 98765 43210');
  inp.value = st.target != null ? st.target : (known || given);
  inp.addEventListener('input', () => { st.target = inp.value; syncKeep(); });
  lab.appendChild(inp); card.appendChild(lab);

  if (a.subject) card.appendChild(el('div', 'subject', 'Subject: ' + a.subject));
  let ta = null;
  if (spec.needsText) {
    const tl = el('label', '', 'Message (you can change it)');
    ta = el('textarea'); ta.maxLength = 2000; ta.value = st.text != null ? st.text : a.text; ta.rows = Math.min(6, Math.max(2, Math.ceil(ta.value.length / 48)));
    ta.addEventListener('input', () => { st.text = ta.value; });
    tl.appendChild(ta); card.appendChild(tl);
  }

  // Offer to remember a number typed for a name that is not saved yet.
  const keep = el('label', 'keep'), keepBox = el('input'); keepBox.type = 'checkbox'; keepBox.checked = true;
  keep.append(keepBox, document.createTextNode('Remember this for ' + (who || 'next time') + ' (saved in this browser)'));
  keep.hidden = true; card.appendChild(keep);
  const syncKeep = () => { keep.hidden = !(who && !known && inp.value.trim()); };
  syncKeep();

  const row = el('div', 'act-row');
  const go = el('button', 'btn primary', spec.button); go.type = 'button';
  const note = el('span', st.opened ? 'act-done' : 'act-note', st.opened ? 'Opened. Finish it there, or press again to reopen.' : ACT_NOTE[a.type]);
  // iPhone one tap: with the shortcut added and a number on the card, the button sends or calls straight away.
  const oneTarget = () => (oneTapOn() && AX.ONE_TAP && AX.buildShortcutLink && AX.ONE_TAP[a.type] ? AX.cleanNumber(inp.value.trim(), countryCode()) : '');
  const syncOne = () => {
    const one = !!oneTarget();
    go.textContent = one ? (a.type === 'call' ? 'Call now' : 'Send now') : spec.button;
    if (st.oneTap) { note.className = st.oneTap === 'ok' ? 'act-done' : 'act-note'; note.textContent = st.oneTap === 'ok' ? ONE_DONE.ok[a.type] : ONE_DONE[st.oneTap]; }
    else if (!st.opened) note.textContent = one ? ONE_NOTE[a.type] : ACT_NOTE[a.type];
  };
  inp.addEventListener('input', syncOne);
  syncOne();
  go.addEventListener('click', () => {
    const raw = inp.value.trim();
    const target = isMail ? raw : AX.cleanNumber(raw, countryCode());
    if (isMail && !AX.isEmail(raw)) { toast('Type the email address first.'); inp.focus(); return; }
    if (!isMail && raw && !target) { toast('That does not look like a phone number. Include the country code.'); inp.focus(); return; }
    if (!isMail && !target && a.type !== 'whatsapp') { toast('Type the phone number first.'); inp.focus(); return; }
    const text = ta ? ta.value.trim() : '';
    if (ta && !text) { toast('The message is empty.'); ta.focus(); return; }
    const link = AX.buildLink(Object.assign({}, a, { text }), target, APPLE);
    if (!link) { toast('That could not be opened. Check the number.'); return; }
    const one = oneTarget() ? AX.buildShortcutLink(Object.assign({}, a, { text }), target, returnUrl()) : '';
    if (!keep.hidden && keepBox.checked && who) {
      const list = people().filter((p) => p.name.toLowerCase() !== who.toLowerCase());
      const old = person || {};
      list.push({ name: who, number: isMail ? (old.number || '') : target, email: isMail ? raw : (old.email || '') });
      savePeople(list);
    }
    st.opened = Date.now();
    if (one) {
      // Remember which card this was, so the result can be shown when the shortcut sends the user back here.
      st.oneTap = 'pending'; Store.put(S.cur);
      Prefs.set('oneTapPending', { chat: S.cur.id, msg: S.cur.messages.indexOf(m), k, type: a.type, fallback: link, at: Date.now() });
      syncOne();
      location.href = one;
      return;
    }
    st.oneTap = ''; Store.put(S.cur);
    note.className = 'act-done'; note.textContent = 'Opened. Finish it there, or press again to reopen.';
    if (/^https:/.test(link)) window.open(link, '_blank', 'noopener'); else location.href = link;
  });
  row.append(go, note); card.appendChild(row);
  return card;
}

/* ---------------- reading replies aloud ---------------- */
let speaking = null;
function speak(text, onEnd) {
  if (!('speechSynthesis' in window) || !text) { if (onEnd) onEnd(); return; }
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text.slice(0, 4000));
  u.lang = voiceLang();
  const end = () => { if (speaking !== u) return; speaking = null; if (onEnd) onEnd(); };
  u.onend = end; u.onerror = end;
  speaking = u; speechSynthesis.speak(u);
}
function stopSpeaking() {
  speaking = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/* ---------------- scrolling ---------------- */
let stick = true;
function scrollDown(force) {
  const sc = $('scroll');
  if (force) stick = true;
  if (stick) sc.scrollTop = sc.scrollHeight;
}
$('scroll').addEventListener('scroll', () => {
  const sc = $('scroll');
  stick = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 80;
  $('toBottom').hidden = stick || $('thread').childElementCount === 0;
});
$('toBottom').addEventListener('click', () => { scrollDown(true); $('toBottom').hidden = true; });

/* ---------------- attachments ---------------- */
function renderChips() {
  const box = $('chips'); box.textContent = '';
  const p = S.pending;
  box.hidden = !(p.images.length || p.files.length);
  const closer = (fn) => { const x = el('button', 'x'); x.type = 'button'; x.innerHTML = icon(ICON.x); x.setAttribute('aria-label', 'Remove'); x.addEventListener('click', fn); return x; };
  p.images.forEach((im, i) => {
    const c = el('div', 'chip'), g = el('img'); g.src = 'data:' + im.mediaType + ';base64,' + im.data; g.alt = 'Picture to send';
    c.append(g, closer(() => { p.images.splice(i, 1); renderChips(); })); box.appendChild(c);
  });
  p.files.forEach((f, i) => {
    const c = el('div', 'chip'), ch = el('span', 'file-chip'); ch.innerHTML = icon(ICON.file); ch.appendChild(el('span', '', f.name));
    c.append(ch, closer(() => { p.files.splice(i, 1); renderChips(); })); box.appendChild(c);
  });
  syncSend();
}
// Pictures are shrunk in the browser first, so they send quickly and use less of the free allowance.
function shrinkImage(file) {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, IMG_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = el('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      ok({ mediaType: 'image/jpeg', data: cv.toDataURL('image/jpeg', 0.85).split(',')[1] });
    };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('picture')); };
    img.src = url;
  });
}
let pdfLib = null;
async function readPdf(file) {
  if (!pdfLib) {
    pdfLib = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.min.mjs');
    pdfLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.worker.min.mjs';
  }
  const doc = await pdfLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = '';
  for (let p = 1; p <= doc.numPages && out.length < MAX_FILE_CHARS; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    out += '[Page ' + p + ']\n' + tc.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('') + '\n\n';
  }
  return out.trim();
}
async function addFiles(fileList) {
  const p = S.pending;
  for (const f of [...fileList]) {
    try {
      if (/^image\//.test(f.type)) {
        if (p.images.length >= MAX_IMAGES) { toast('Up to ' + MAX_IMAGES + ' pictures in one message'); continue; }
        p.images.push(await shrinkImage(f));
      } else if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        toast('Reading ' + f.name + '…');
        const text = await readPdf(f);
        if (!text) { toast('That PDF has no text to read (it may be a scan). Try a photo of the page.'); continue; }
        p.files.push({ name: f.name, text: text.slice(0, MAX_FILE_CHARS), cut: text.length > MAX_FILE_CHARS });
      } else if (/^text\//.test(f.type) || TEXT_FILE.test(f.name) || f.type === 'application/json') {
        const text = await f.text();
        p.files.push({ name: f.name, text: text.slice(0, MAX_FILE_CHARS), cut: text.length > MAX_FILE_CHARS });
      } else {
        toast('Parv AI can read pictures, PDFs and text or code files.'); continue;
      }
      if (p.files.length && p.files[p.files.length - 1].cut) toast('That file is long, so only the first part was attached.');
    } catch (e) { toast('Could not read ' + f.name); }
    renderChips();
  }
}
$('attachBtn').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
$('input').addEventListener('paste', (e) => {
  const files = [...(e.clipboardData ? e.clipboardData.files : [])];
  if (files.length) { e.preventDefault(); addFiles(files); }
});
let dragDepth = 0;
addEventListener('dragenter', (e) => { if (S.user && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { dragDepth++; $('drop').hidden = false; } });
addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('drop').hidden = true; });
addEventListener('dragover', (e) => { if (!$('drop').hidden) e.preventDefault(); });
addEventListener('drop', (e) => { if ($('drop').hidden) return; e.preventDefault(); dragDepth = 0; $('drop').hidden = true; addFiles(e.dataTransfer.files); });

/* ---------------- sending a message ---------------- */
// What the AI is sent for one of the user's messages: any attached files, then the text.
function modelText(m) {
  let out = '';
  for (const f of m.files || []) out += '<file name="' + f.name.replace(/"/g, '') + '">\n' + f.text + '\n</file>\n\n';
  return (out + (m.content || '')).slice(0, MAX_MSG_CHARS);
}
function buildPayload(msgs, think, mode) {
  // Only the newest few pictures are sent again; older ones are swapped for a short note.
  let budget = MAX_IMAGES;
  const keep = new Map();
  for (let i = msgs.length - 1; i >= 0; i--) {
    const im = msgs[i].images || [];
    if (im.length && im.length <= budget) { keep.set(i, im); budget -= im.length; } else if (im.length) budget = 0;
  }
  const out = msgs.map((m, i) => {
    if (m.role !== 'user') return { role: 'assistant', content: m.content || '' };
    const item = { role: 'user', content: modelText(m) };
    if (keep.has(i)) item.images = keep.get(i).map((x) => ({ mediaType: x.mediaType, data: x.data }));
    else if (m.images && m.images.length) item.content = ('[The user attached a picture here earlier.]\n' + item.content).trim();
    return item;
  });
  const p = { messages: out, think: !!think, people: people().map((p) => p.name).slice(0, 40) };
  if (mode) { p.mode = mode; p.think = false; }
  return p;
}

async function mockStream(payload, onEvent, signal) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const last = payload.messages[payload.messages.length - 1].content;
  if (/fail/i.test(last)) throw new Error('The AI could not answer just now. Try again in a minute.');
  onEvent({ model: 'mock' });
  if (payload.mode) {
    const lines = payload.mode === 'ask' ? [
      { say: 'Good question! The bottom number tells you how many equal parts the whole is cut into.', board: [{ h: 'Your answer' }, { p: 'In $\\frac{3}{4}$, the **4** means 4 equal parts.' }, { fraction: { n: 1, d: 4 } }] }, { end: true }
    ] : [
      { title: 'How fractions work' },
      { say: 'Imagine sharing one pizza fairly with your friends.', board: [{ h: 'Sharing a whole' }, { p: 'A **fraction** is a part of a whole.' }, { example: 'One pizza cut into 4 equal slices' }] },
      { say: 'If you eat three of the four slices, you have eaten three quarters.', board: [{ h: 'Top and bottom' }, { math: '\\frac{3}{4}' }, { fraction: { n: 3, d: 4 } }, { list: ['Top: parts you have', 'Bottom: equal parts in the whole'] }] },
      { say: 'On a number line, three quarters sits between zero and one.', board: [{ numberline: { from: 0, to: 1, marks: [0.75] } }, { key: 'A fraction is a number, so it has a place on the number line.' }] },
      { say: 'So, cut the whole into equal parts, then count the parts you take.', board: [{ h: 'Recap' }, { flow: ['Whole', 'Equal parts', 'Count your parts'] }] },
      { quiz: { q: 'In $\\frac{2}{5}$, what does the 5 tell you?', options: ['Parts you have', 'Equal parts in the whole', 'The answer'], answer: 1, step: 2, why: 'The bottom number is how many equal parts the whole is cut into.' } },
      { quiz: { q: 'Which is bigger?', options: ['1/4', '3/4'], answer: 1, step: 2, why: 'Three parts out of four is more than one part out of four.' } },
      { quiz: { q: 'Where is 1/2 on a number line from 0 to 1?', options: ['Near 0', 'In the middle', 'After 1'], answer: 1, step: 3, why: 'Half is exactly halfway between 0 and 1.' } },
      { end: true }
    ];
    const text = lines.map((x) => JSON.stringify(x)).join('\n') + '\n';
    for (let i = 0; i < text.length; i += 24) { if (signal.aborted) return; onEvent({ t: text.slice(i, i + 24) }); await wait(/broken/i.test(last) ? 1 : 18); }
    onEvent({ done: true, ok: true, left: (S.left == null ? 150 : S.left) - (payload.mode === 'teach' ? 5 : 1) });
    return;
  }
  if (/whatsapp|call|text |email/i.test(last)) {
    const demo = 'I have got these ready for you.\n\n```action\n{"type":"whatsapp","to":"Mom","text":"I will be home by 6. Don\'t worry & see you soon!"}\n```\n\n```action\n{"type":"call","to":"Aarav"}\n```\n\n```action\n{"type":"email","to":"teacher@example.com","subject":"Homework","text":"Good evening ma\'am, here is my homework."}\n```\n\nPress a button when you are ready.';
    for (let i = 0; i < demo.length; i += 9) { if (signal.aborted) return; onEvent({ t: demo.slice(i, i + 9) }); await wait(10); }
    onEvent({ done: true, ok: true, left: (S.left == null ? 150 : S.left) - 1 });
    return;
  }
  if (payload.think) for (const w of 'Let me work through this step by step. First the equation, then the code.'.split(' ')) { if (signal.aborted) return; onEvent({ r: w + ' ' }); await wait(25); }
  const text = 'Here is a **pretend reply** to: ' + last.slice(0, 60) + '\n\n## Maths\n\nThe roots of $ax^2+bx+c=0$ are\n\n$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$\n\nIt costs $5 and $10, not maths.\n\n## Code\n\n```python\ndef is_palindrome(s: str) -> bool:\n    """Check a string."""\n    t = [c.lower() for c in s if c.isalnum()]\n    return t == t[::-1]  # compare\n```\n\n| City | Known for |\n|---|---|\n| Jaipur | Kites and pink walls |\n| Delhi | Chaat |\n\n1. One\n2. Two with `inline code`\n\n> A quote, and a [link](https://parvlodha.com).';
  for (let i = 0; i < text.length; i += 7) { if (signal.aborted) return; onEvent({ t: text.slice(i, i + 7) }); await wait(12); }
  onEvent({ done: true, ok: true, left: (S.left == null ? 150 : S.left) - (payload.think ? 5 : 1) });
}
async function serverStream(payload, onEvent, signal) {
  const token = await S.user.getIdToken();
  let res;
  try {
    res = await fetch(SERVER + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(payload), signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Could not reach Parv AI. Check your internet and try again.');
  }
  if (!res.ok || !/event-stream/.test(res.headers.get('content-type') || '')) {
    const j = await res.json().catch(() => ({}));
    if (typeof j.left === 'number') setLeft(j.left);
    throw new Error(j.error || 'Something went wrong. Try again.');
  }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('data:')) { try { onEvent(JSON.parse(line.slice(5))); } catch (e) {} }
    }
  }
}

function titleFrom(m) {
  const t = (m.content || '').replace(/\s+/g, ' ').trim();
  if (t) return t.length > 46 ? t.slice(0, 44).trimEnd() + '…' : t;
  if (m.files && m.files.length) return m.files[0].name;
  return 'Picture chat';
}
function setBusy(on) {
  S.busy = on;
  const b = $('sendBtn');
  b.classList.toggle('stop', on);
  b.innerHTML = icon(on ? ICON.stop : ICON.send);
  b.setAttribute('aria-label', on ? 'Stop the reply' : 'Send');
  syncSend();
}
function syncSend() {
  const has = $('input').value.trim() || S.pending.images.length || S.pending.files.length;
  $('sendBtn').disabled = !S.busy && !has;
}
function stopReply() { if (S.abort) S.abort.abort(); }

async function send() {
  if (S.busy) return;
  const text = $('input').value.trim();
  const p = S.pending;
  if (!text && !p.images.length && !p.files.length) return;
  const c = S.cur;
  const um = { role: 'user', content: text };
  if (S.teach || (LX && LX.isTeachRequest(text))) { um.teach = true; unlockSpeech(); setTeach(false); }
  if (p.images.length) um.images = p.images;
  if (p.files.length) um.files = p.files.map((f) => ({ name: f.name, text: f.text }));
  S.pending = { images: [], files: [] };
  $('input').value = ''; growInput(); renderChips();
  if (!c.messages.length) { c.title = titleFrom(um); if (!S.chats.includes(c)) S.chats.push(c); }
  c.messages.push(um);
  await answer();
}

// Asks the AI to reply to the chat as it stands (its last message is the user's).
async function answer() {
  const c = S.cur, last = c.messages[c.messages.length - 1];
  const mode = last && last.teach ? 'teach' : '';
  const think = !mode && S.think;
  const payload = buildPayload(c.messages, think, mode);
  const am = { role: 'assistant', content: '', thinking: '', think };
  if (mode) { am.mode = 'teach'; am.live = true; am.raw = ''; am.lesson = { title: '', steps: [], quiz: [], done: false }; }
  const readLesson = (fin) => {
    const ls = fin ? LX.finishLesson(am.raw) : LX.parseLesson(am.raw);
    if (am.lesson && am.lesson.asks) ls.asks = am.lesson.asks;
    am.lesson = ls;
  };
  c.messages.push(am); c.updated = Date.now();
  renderThread(); renderList(); scrollDown(true);
  const node = $('thread').lastElementChild;
  if (mode) Board.open(am);
  setBusy(true);
  S.abort = new AbortController();
  const started = Date.now();
  let dirty = false, raf = 0, thinkEnd = 0;
  const paint = () => {
    raf = 0;
    if (!dirty) return;
    if (mode) { readLesson(false); Board.update(am); }
    if (S.cur !== c) return;
    dirty = false;
    const fresh = aiNode(am, c.messages.length - 1, true);
    const oldThink = node.querySelector('.thinking'), newThink = fresh.querySelector('.thinking');
    if (oldThink && newThink) { newThink.open = oldThink.open; }
    node.replaceChildren(...fresh.childNodes);
    const box = node.querySelector('.thinking div'); if (box) box.scrollTop = box.scrollHeight;
    scrollDown();
  };
  const queue = () => { dirty = true; if (!raf) raf = setTimeout(paint, 70); };
  const onEvent = (ev) => {
    if (ev.r) { am.thinking += ev.r; queue(); }
    if (ev.t) { if (!thinkEnd && am.thinking) thinkEnd = Date.now(); if (mode) am.raw += ev.t; else am.content += ev.t; queue(); }
    if (ev.error) am.error = ev.error;
    if (ev.model) am.model = ev.model;
    if (typeof ev.left === 'number') setLeft(ev.left);
  };
  try {
    await (MOCK ? mockStream : serverStream)(payload, onEvent, S.abort.signal);
    if (S.abort.signal.aborted) am.stopped = true;
    else if (!am.content && !am.error && !mode) am.error = 'No reply came back. Press Retry to try again.';
  } catch (e) {
    if (e.name === 'AbortError' || S.abort.signal.aborted) am.stopped = true;
    else am.error = e.message || 'Something went wrong. Try again.';
  }
  clearTimeout(raf);
  if (mode) {
    readLesson(true);
    am.lesson.done = true;
    delete am.raw; delete am.live;
    am.content = LX.lessonSummary(am.lesson);
    if (!am.lesson.steps.length && !am.error && !am.stopped) am.error = 'The lesson did not come out right. Press Retry to try again.';
    Board.update(am);
  }
  if (am.thinking) am.thinkSecs = Math.max(1, Math.round(((thinkEnd || Date.now()) - started) / 1000));
  S.abort = null; setBusy(false);
  c.updated = Date.now(); Store.put(c);
  if (S.cur === c) { renderThread(); scrollDown(); }
  renderList();
  if (am.stopped && !MOCK) refreshQuota();
  if (!mode && !VC.on && Prefs.get('autoRead', false) && am.content && !am.error && !am.stopped) speak(AX.speechText(am.content));
}
function retryLast() {
  if (S.busy) return;
  const m = S.cur.messages;
  if (!m.length || m[m.length - 1].role !== 'assistant') return;
  m.pop(); answer();
}
// Edit: takes the chat back to that message and puts its text in the box to change and send again.
function editFrom(i) {
  if (S.busy) return;
  const c = S.cur, m = c.messages[i];
  if (!m || m.role !== 'user') return;
  c.messages.length = i;
  S.pending = { images: (m.images || []).slice(), files: (m.files || []).map((f) => ({ name: f.name, text: f.text })) };
  $('input').value = m.content || ''; growInput(); renderChips();
  if (!c.messages.length) { S.chats = S.chats.filter((x) => x !== c); Store.del(c.id); } else Store.put(c);
  renderThread(); renderList(); $('input').focus();
}

/* ---------------- the message box ---------------- */
function growInput() {
  const t = $('input'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, innerHeight * 0.4) + 'px'; syncSend();
}
$('input').addEventListener('input', growInput);
$('input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !narrow()) { e.preventDefault(); if (!S.busy) send(); }
});
$('composer').addEventListener('submit', (e) => { e.preventDefault(); if (S.busy) stopReply(); else send(); });
function setTeach(on) { S.teach = on; $('teachBtn').setAttribute('aria-pressed', String(on)); if (!on) $('input').placeholder = 'Ask Parv AI anything'; }
$('teachBtn').addEventListener('click', () => {
  setTeach(!S.teach);
  if (S.teach) {
    S.think = false; $('thinkBtn').setAttribute('aria-pressed', 'false');
    toast('Teach me is on. Your next message becomes a lesson on a board. A lesson uses 5 of your daily messages.');
    if (!$('input').value.trim()) { $('input').placeholder = 'What should I teach you? e.g. fractions, gravity, loops'; }
    $('input').focus();
  }
});
$('thinkBtn').addEventListener('click', () => {
  if (S.teach) setTeach(false);
  S.think = !S.think; $('thinkBtn').setAttribute('aria-pressed', String(S.think));
  if (S.think) toast('Think harder is on. Each message uses ' + S.thinkCost + ' of your daily messages.');
});

// Speaking instead of typing, where the browser supports it.
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
if (Speech) {
  $('micBtn').hidden = false;
  $('micBtn').addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    const base = $('input').value ? $('input').value.replace(/\s*$/, ' ') : '';
    rec = new Speech(); rec.lang = voiceLang(); rec.interimResults = true; rec.continuous = true;
    rec.onresult = (e) => { let s = ''; for (const r of e.results) s += r[0].transcript; $('input').value = base + s; growInput(); };
    rec.onend = () => { rec = null; $('micBtn').classList.remove('rec'); };
    rec.onerror = (e) => { if (e.error === 'not-allowed') toast('Allow the microphone to speak your message.'); };
    try { rec.start(); $('micBtn').classList.add('rec'); } catch (e) { rec = null; }
  });
}

/* ---------------- voice chat: talk, listen, repeat ---------------- */
const VC = { on: false, rec: null, silent: 0 };
function startVoiceChat() {
  if (!Speech) { toast('Voice chat needs Chrome, Edge or Safari.'); return; }
  if (rec) rec.stop();
  stopSpeaking();
  VC.on = true; VC.silent = 0;
  $('voiceBar').hidden = false; $('voiceBtn').classList.add('rec');
  vcListen();
}
function endVoiceChat() {
  VC.on = false;
  if (VC.rec) { const r = VC.rec; VC.rec = null; try { r.abort(); } catch (e) {} }
  stopSpeaking();
  $('voiceBar').hidden = true; $('voiceBtn').classList.remove('rec');
}
function vcListen() {
  if (!VC.on) return;
  if (S.busy) { setTimeout(vcListen, 400); return; }
  $('voiceState').textContent = 'Listening… speak now';
  const r = new Speech(); VC.rec = r;
  r.lang = voiceLang(); r.interimResults = true; r.continuous = false;
  let heard = '';
  r.onresult = (e) => { let t = ''; for (const x of e.results) t += x[0].transcript; heard = t; $('input').value = t; growInput(); };
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('Allow the microphone to use voice chat.'); endVoiceChat(); }
  };
  r.onend = async () => {
    if (VC.rec !== r) return;
    VC.rec = null;
    if (!VC.on) return;
    const text = heard.trim();
    if (!text) {
      if (++VC.silent >= 3) { toast('Voice chat ended because it heard nothing.'); endVoiceChat(); } else vcListen();
      return;
    }
    VC.silent = 0;
    if (/^(stop|end|bye|goodbye)( voice chat| listening)?[.!]?$/i.test(text)) { $('input').value = ''; growInput(); endVoiceChat(); return; }
    $('voiceState').textContent = 'Thinking…';
    await send();
    if (!VC.on) return;
    const last = S.cur.messages[S.cur.messages.length - 1];
    const say = last && last.role === 'assistant' && !last.error ? AX.speechText(last.content) : '';
    if (say) { $('voiceState').textContent = 'Speaking…'; speak(say, vcListen); } else vcListen();
  };
  try { r.start(); } catch (e) { endVoiceChat(); }
}
if (Speech && 'speechSynthesis' in window) {
  $('voiceBtn').hidden = false;
  $('voiceBtn').addEventListener('click', () => { if (VC.on) endVoiceChat(); else startVoiceChat(); });
}
$('voiceEnd').addEventListener('click', endVoiceChat);

/* ---------------- hand gestures (camera) and swipes ---------------- */
function onGesture(cmd) {
  if (cmd === 'stop') { stopReply(); stopSpeaking(); if (rec) rec.stop(); }
  else if (cmd === 'send') { if (!S.busy) send(); }
  else if (cmd === 'mic') { if (!$('micBtn').hidden) $('micBtn').click(); }
  else if (cmd === 'up') $('scroll').scrollBy({ top: -innerHeight * 0.35, behavior: 'smooth' });
  else if (cmd === 'down') $('scroll').scrollBy({ top: innerHeight * 0.35, behavior: 'smooth' });
  else if (cmd === 'new') newChat();
}
function syncGestureBtn() { $('gestureToggle').textContent = GX.isRunning() ? 'Turn off hand gestures' : 'Turn on hand gestures'; }
async function gesturesOn() {
  const tile = $('gestureTile'), label = $('gestureLabel');
  tile.hidden = false; tile.style.setProperty('--p', 0); label.textContent = 'Starting the camera…';
  try {
    await GX.start($('gestureVideo'), onGesture, (name, p) => { label.textContent = name || 'Show a hand sign'; tile.style.setProperty('--p', name ? p : 0); });
    label.textContent = 'Show a hand sign';
  } catch (e) {
    tile.hidden = true;
    toast(e && e.name === 'NotAllowedError' ? 'Allow the camera to use hand gestures.' : e && (e.code === 'no-camera' || e.name === 'NotFoundError') ? 'No camera was found.' : 'Hand gestures could not start. Check your internet and try again.');
  }
  syncGestureBtn();
}
function gesturesOff() { GX.stop($('gestureVideo')); $('gestureTile').hidden = true; syncGestureBtn(); }
$('gestureToggle').addEventListener('click', () => { if (GX.isRunning()) gesturesOff(); else { $('settings').close(); gesturesOn(); } });
$('gestureOff').addEventListener('click', gesturesOff);

let touchX = 0, touchY = 0, touchOne = false;
addEventListener('touchstart', (e) => { const t = e.touches[0]; touchX = t.clientX; touchY = t.clientY; touchOne = e.touches.length === 1; }, { passive: true });
addEventListener('touchend', (e) => {
  if (!touchOne || !S.user || !narrow()) return;
  const t = e.changedTouches[0], dx = t.clientX - touchX, dy = t.clientY - touchY;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 50) return;
  const open = $('app').classList.contains('side-on');
  if (dx > 0 && touchX < 40 && !open) openSide();
  if (dx < 0 && open) closeSide();
}, { passive: true });

/* ---------------- settings: people, voice, gestures ---------------- */
function renderPeople() {
  const box = $('peopleList'); box.textContent = '';
  const list = people();
  if (!list.length) { box.appendChild(el('p', 'hint', 'No one saved yet.')); return; }
  list.forEach((p, i) => {
    const row = el('div', 'person');
    row.append(el('b', '', p.name), el('span', '', [p.number ? '+' + p.number : '', p.email || ''].filter(Boolean).join(' · ')));
    const del = el('button', 'icon-btn'); del.type = 'button'; del.innerHTML = icon(ICON.trash); del.setAttribute('aria-label', 'Remove ' + p.name);
    del.addEventListener('click', () => { const l = people(); l.splice(i, 1); savePeople(l); renderPeople(); });
    row.appendChild(del); box.appendChild(row);
  });
}
function addPerson() {
  const name = $('pName').value.trim(), rawNum = $('pNumber').value.trim(), email = $('pEmail').value.trim();
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'-]{0,39}$/u.test(name)) { toast('Type a name using letters and numbers.'); $('pName').focus(); return; }
  const number = rawNum ? AX.cleanNumber(rawNum, countryCode()) : '';
  if (rawNum && !number) { toast('That does not look like a phone number.'); $('pNumber').focus(); return; }
  if (email && !AX.isEmail(email)) { toast('That does not look like an email address.'); $('pEmail').focus(); return; }
  if (!number && !email) { toast('Add a phone number or an email.'); $('pNumber').focus(); return; }
  const list = people().filter((p) => p.name.toLowerCase() !== name.toLowerCase());
  if (list.length >= 40) { toast('You can save up to 40 people.'); return; }
  list.push({ name, number, email });
  savePeople(list);
  $('pName').value = $('pNumber').value = $('pEmail').value = '';
  renderPeople();
}
function openSettings() {
  renderPeople();
  refreshWa();
  $('oneTapSection').hidden = !IOS;
  $('oneTap').checked = !!Prefs.get('oneTap', false);
  $('ccInput').value = countryCode();
  $('voiceLang').value = Prefs.get('lang', '');
  $('autoRead').checked = !!Prefs.get('autoRead', false);
  const guide = $('gestureGuide'); guide.textContent = '';
  Object.values(GX.COMMANDS).forEach((c) => { const li = el('li'); li.append(el('b', '', c.label), el('span', '', c.does)); guide.appendChild(li); });
  syncGestureBtn();
  closeSide();
  $('settings').showModal();
}
$('settingsBtn').addEventListener('click', openSettings);
$('settingsClose').addEventListener('click', () => $('settings').close());
$('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').close(); });
$('settings').addEventListener('close', () => { if (S.cur) renderThread(); });
$('pAdd').addEventListener('click', addPerson);
$('ccInput').addEventListener('change', (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4) || '91'; e.target.value = v; Prefs.set('cc', v); });
$('voiceLang').addEventListener('change', (e) => Prefs.set('lang', e.target.value));
$('oneTap').addEventListener('change', (e) => { Prefs.set('oneTap', e.target.checked); if (S.cur) renderThread(); toast(e.target.checked ? 'One tap is on. Send now and Call now go straight through.' : 'One tap is off.'); });
$('autoRead').addEventListener('change', (e) => { Prefs.set('autoRead', e.target.checked); if (!e.target.checked) stopSpeaking(); });

/* ---------------- WhatsApp: one-tap activation and invite links ---------------- */
// The server makes a single-use code inside a wa.me link. Tapping the link opens WhatsApp with
// "Hi Parv AI! My code: K7P2QX" ready; pressing Send lets that number in (see server/src/links.js).
const QR_SRC = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
const QR_SRI = 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k';
const onPhone = () => matchMedia('(pointer: coarse)').matches && narrow();
let qrLoading = null;
function loadQr() {
  if (typeof window.qrcode === 'function') return Promise.resolve();
  if (!qrLoading) {
    qrLoading = new Promise((ok, fail) => {
      const sc = document.createElement('script');
      sc.src = QR_SRC; sc.integrity = QR_SRI; sc.crossOrigin = 'anonymous';
      sc.onload = () => ok(); sc.onerror = () => { qrLoading = null; fail(new Error('qr')); };
      document.head.appendChild(sc);
    });
  }
  return qrLoading;
}
async function drawQr(box, link) {
  try {
    await loadQr();
    const q = window.qrcode(0, 'M'); q.addData(link); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'QR code for the WhatsApp link');
  } catch (e) { box.remove(); }
}
function waMock(path, body) {
  const code = 'K7P2QX';
  if (path === '/wa/status') return { ready: true, test: true, linked: !!S.waMockLinked, tail: '999', number: '+15556492728', reply: S.waMockLinked ? 'ok' : '',
    invites: [{ tail: '421', at: Date.now() - 36e5, reply: 'blocked' }, { tail: '999', at: Date.now() - 864e5, reply: 'ok' }, { tail: '310', at: Date.now() - 2 * 864e5, reply: '' }] };
  if (path === '/wa/unlink') { S.waMockLinked = false; return { ok: true }; }
  if (body.kind === 'self') S.waMockLinked = true;
  const text = (body.kind === 'self' ? 'Hi Parv AI! My code: ' : 'Hi Parv AI! My invite code: ') + code;
  return { kind: body.kind, code, expiresAt: Date.now() + (body.kind === 'self' ? 6e5 : 6048e5), link: 'https://wa.me/15556492728?text=' + encodeURIComponent(text) };
}
async function waApi(path, body) {
  if (MOCK) return waMock(path, body);
  const headers = { Authorization: 'Bearer ' + (await S.user.getIdToken()) };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(SERVER + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await res.json(); } catch (e) { j = {}; }
  if (!res.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
}
// Meta's free test number (+1 555…) can only reply to numbers a parent added in Meta, so invites need that step.
const WA_TEST_HELP = 'Parv AI is on Meta\u2019s free test number for now, so it can only reply to numbers a parent has added in Meta (up to 5). After a parent adds someone\u2019s number there, that person just sends \u201chi\u201d again. For anyone to join with a link, Parv AI needs its own phone number.';
function inviteLine(v) {
  const when = new Date(v.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const who = 'Number ending ' + (v.tail || '???');
  const li = el('li', 'wa-inv ' + (v.reply || 'none'));
  li.appendChild(el('b', '', who));
  li.appendChild(el('span', '', v.reply === 'ok' ? 'Joined ' + when + '. Parv AI replied, so it\u2019s working.'
    : v.reply === 'blocked' ? 'Joined ' + when + ', but Meta\u2019s test number could not reply to them. A parent needs to add this number in Meta; then they send \u201chi\u201d again.'
      : v.reply === 'failed' ? 'Joined ' + when + ', but the reply did not go through. Ask them to send \u201chi\u201d again.'
        : 'Joined ' + when + '.'));
  return li;
}
function showInvites(j) {
  const box = $('waInvites'); box.textContent = '';
  const list = Array.isArray(j.invites) ? j.invites : [];
  box.hidden = !list.length;
  if (!list.length) return;
  box.appendChild(el('b', '', 'People you invited'));
  const ul = el('ul'); list.forEach((v) => ul.appendChild(inviteLine(v))); box.appendChild(ul);
}
async function refreshWa() {
  const st = $('waStatus');
  st.textContent = 'Checking\u2026';
  $('waBox').hidden = true;
  $('waTest').hidden = true; $('waInvites').hidden = true;
  try {
    const j = await waApi('/wa/status');
    const on = !!j.ready;
    $('waLink').disabled = $('waInvite').disabled = !on;
    $('waUnlink').hidden = !(on && j.linked);
    $('waLink').textContent = on && j.linked ? 'Link a different number' : 'Add Parv AI to WhatsApp';
    st.textContent = !on ? 'Parv AI on WhatsApp is not switched on yet.'
      : j.linked ? (j.reply === 'blocked' ? 'Linked to your number ending ' + j.tail + ', but Meta\u2019s test number could not reply to it. A parent needs to add this number in Meta; then send \u201chi\u201d again.'
        : 'Linked to your WhatsApp number ending ' + j.tail + '. Chat with Parv AI there any time.')
        : 'Chat with Parv AI inside WhatsApp. Tap the button, press Send in WhatsApp, and you\u2019re set.';
    S.waTest = on && !!j.test;
    if (S.waTest) { $('waTest').textContent = WA_TEST_HELP; $('waTest').hidden = false; }
    if (on) showInvites(j);
  } catch (e) { st.textContent = 'Could not check WhatsApp just now.'; }
}
function showWaBox(j) {
  const box = $('waBox'); box.textContent = ''; box.hidden = false;
  const self = j.kind === 'self';
  box.appendChild(el('b', '', self ? 'Your code' : 'Your invite link'));
  box.appendChild(el('div', 'wa-code', j.code));
  if (!onPhone()) {
    const q = el('div', 'wa-qr'); box.appendChild(q); drawQr(q, j.link);
    box.appendChild(el('p', 'hint', self ? 'Scan this with your phone\u2019s camera, then press Send in WhatsApp.' : 'They can scan this with their phone\u2019s camera, or you can send them the link.'));
  }
  const row = el('div', 'wa-actions');
  const open = el('a', 'btn' + (self ? ' primary' : ''), self ? 'Open WhatsApp' : 'Open link');
  open.href = j.link; open.target = '_blank'; open.rel = 'noopener';
  row.appendChild(open);
  if (!self) {
    if (navigator.share) {
      const sh = el('button', 'btn primary', 'Share'); sh.type = 'button';
      sh.addEventListener('click', () => navigator.share({ title: 'Parv AI', text: 'Chat with Parv AI on WhatsApp: tap the link, then press Send.', url: j.link }).catch(() => {}));
      row.prepend(sh);
    }
    const cp = el('button', 'btn', 'Copy link'); cp.type = 'button';
    cp.addEventListener('click', () => navigator.clipboard.writeText(j.link).then(() => toast('Link copied.'), () => toast('Could not copy. Press and hold the link instead.')));
    row.appendChild(cp);
  }
  box.appendChild(row);
  box.appendChild(el('p', 'hint', self
    ? 'WhatsApp opens with your code ready. Press Send and Parv AI replies \u201cYou\u2019re set!\u201d. The code works once, for 10 minutes.'
    : 'Whoever taps this link and presses Send can chat with Parv AI. It works once, for 7 days.' + (S.waTest ? ' While Parv AI is on the test number, a parent must also add their number in Meta, or Parv AI can\u2019t reply to them.' : '')));
}
async function waCode(kind) {
  const btn = kind === 'self' ? $('waLink') : $('waInvite');
  btn.disabled = true;
  try { showWaBox(await waApi('/wa/code', { kind })); } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}
$('waLink').addEventListener('click', () => waCode('self'));
$('waInvite').addEventListener('click', () => waCode('invite'));
$('waUnlink').addEventListener('click', async () => {
  if (!confirm('Unlink your WhatsApp from Parv AI? You can link it again any time.')) return;
  try { await waApi('/wa/unlink', {}); toast('WhatsApp unlinked.'); } catch (e) { toast(e.message); }
  refreshWa();
});

/* ---------------- daily messages left ---------------- */
function setLeft(n) {
  S.left = n;
  $('quotaFill').style.width = Math.max(0, Math.min(100, (n / S.limit) * 100)) + '%';
  $('quotaText').textContent = n + ' of ' + S.limit + ' free messages left today';
}
async function refreshQuota() {
  if (MOCK) { setLeft(S.left == null ? 150 : S.left); return; }
  try {
    const res = await fetch(SERVER + '/quota', { headers: { Authorization: 'Bearer ' + (await S.user.getIdToken()) } });
    const j = await res.json();
    if (typeof j.limit === 'number') S.limit = j.limit;
    if (typeof j.thinkCost === 'number') S.thinkCost = j.thinkCost;
    if (typeof j.left === 'number') setLeft(j.left);
  } catch (e) { $('quotaText').textContent = 'Free messages refill every day'; }
}

/* ---------------- side menu, theme, start-up ---------------- */
function openSide() { if (narrow()) { $('app').classList.add('side-on'); $('scrim').hidden = false; } else $('app').classList.toggle('side-off'); }
function closeSide() { $('app').classList.remove('side-on'); $('scrim').hidden = true; }
$('sideOpen').addEventListener('click', openSide);
$('sideClose').addEventListener('click', closeSide);
$('scrim').addEventListener('click', closeSide);
$('newChat').addEventListener('click', () => { newChat(); closeSide(); });
$('newChat2').addEventListener('click', newChat);
$('search').addEventListener('input', (e) => { S.query = e.target.value; renderList(); });
$('themeBtn').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('parv-ai-theme', t); } catch (e) {}
});
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o') { e.preventDefault(); if (S.user) newChat(); }
  if (e.key === 'Escape' && !$('settings').open && !Board.isOpen()) { if (S.busy) stopReply(); stopSpeaking(); }
});

const IDEAS = [
  ['Message', 'WhatsApp Mom that I will be home by 6'],
  ['Teach me', 'Teach me how fractions work'],
  ['Study', 'Quiz me on Class 8 science, one question at a time'],
  ['Write', 'Write a short story about the kite festival in Jaipur'],
  ['Code', 'Make a number guessing game in Python and explain each part']
];
function renderIdeas() {
  const box = $('ideas'); box.textContent = '';
  for (const [tag, text] of IDEAS) {
    const b = el('button', 'idea'); b.type = 'button'; b.append(el('b', '', tag), el('span', '', text));
    b.addEventListener('click', () => { $('input').value = text; growInput(); $('input').focus(); });
    box.appendChild(b);
  }
}
function greet() {
  const h = new Date().getHours();
  const part = h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = ((S.user && S.user.displayName) || '').trim().split(/\s+/)[0];
  $('hello').textContent = first ? part + ', ' + first : part;
}

async function enter(user) {
  S.user = user;
  $('gate').hidden = true; $('app').hidden = false;
  const name = user.displayName || user.email || 'You';
  $('meName').textContent = name; $('meInit').textContent = name.charAt(0).toUpperCase();
  if (user.photoURL) { const im = $('meImg'); im.onload = () => { im.hidden = false; $('meInit').hidden = true; }; im.src = user.photoURL; }
  greet(); renderIdeas();
  S.chats = await Store.all(user.uid);
  // A reply that was still being written when the page closed is kept as it was.
  newChat(); refreshQuota(); growInput();
  oneTapReturn();
}

// The Parv AI Send shortcut sends the user back here with ?pa=ok, ?pa=err or ?pa=cancel.
function oneTapReturn() {
  const result = AX.readReturn ? AX.readReturn(location.search) : '';
  if (!result) return;
  history.replaceState(null, '', returnUrl());
  const p = Prefs.get('oneTapPending', null);
  Prefs.set('oneTapPending', null);
  if (!p || typeof p !== 'object' || Date.now() - (p.at || 0) > 15 * 60 * 1000) return;
  const chat = S.chats.find((c) => c.id === p.chat);
  const m = chat && chat.messages[p.msg];
  if (m && m.acts && m.acts[p.k]) { m.acts[p.k].oneTap = result; Store.put(chat); openChat(chat); }
  if (result === 'ok') toast(ONE_DONE.ok[p.type] || 'Done.');
  else if (result === 'cancel') toast(ONE_DONE.cancel);
  else {
    toast(p.type === 'whatsapp' ? 'WhatsApp did not let the shortcut send it. Opening the chat with your message ready.' : 'The shortcut could not do it. Opening it the usual way.');
    if (typeof p.fallback === 'string' && /^(https:\/\/wa\.me\/|tel:\+|sms:\+)/.test(p.fallback)) setTimeout(() => { location.href = p.fallback; }, 900);
  }
}
function leave() {
  S.user = null; S.chats = []; S.cur = null;
  $('app').hidden = true; $('gate').hidden = false;
}

let auth = null;
function authError(e) {
  const c = (e && e.code) || '';
  if (/popup-closed|cancelled-popup/.test(c)) return 'Sign-in was closed before it finished.';
  if (/unauthorized-domain/.test(c)) return 'Sign-in is not allowed on this web address yet.';
  if (/network/.test(c)) return 'No internet connection. Try again.';
  return 'Sign-in did not work. Try again.';
}
async function signIn() {
  if (MOCK) { enter({ uid: 'mock', displayName: 'Test User', getIdToken: async () => 'x' }); return; }
  if (!auth) { $('gateMsg').textContent = 'Sign-in could not load. Check your internet and reload the page.'; return; }
  $('gateMsg').textContent = '';
  const pv = new firebase.auth.GoogleAuthProvider(); pv.setCustomParameters({ prompt: 'select_account' });
  try { await auth.signInWithPopup(pv); }
  catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { auth.signInWithRedirect(pv); return; }
    $('gateMsg').textContent = authError(e);
  }
}
$('signInBtn').addEventListener('click', signIn);
$('signOutBtn').addEventListener('click', () => {
  if (S.busy) stopReply();
  endVoiceChat(); if (GX.isRunning()) gesturesOff();
  if (MOCK || !auth) { leave(); return; }
  auth.signOut();
});

(async function start() {
  await Store.open();
  if (MOCK) { if (new URLSearchParams(location.search).get('mock') === 'out') $('gate').hidden = false; else signIn(); return; }
  try {
    if (!window.firebase || !window.FIREBASE_CONFIG) throw new Error('no firebase');
    firebase.initializeApp(window.FIREBASE_CONFIG);
    auth = firebase.auth();
    auth.getRedirectResult().catch((e) => { $('gateMsg').textContent = authError(e); });
    auth.onAuthStateChanged((u) => { if (u) enter(u); else leave(); });
  } catch (e) {
    $('gate').hidden = false;
    $('gateMsg').textContent = 'Sign-in could not load. Check your internet and reload the page.';
  }
})();
})();
