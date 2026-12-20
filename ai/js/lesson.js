/* Parv AI "Teach me": reads the lesson the AI writes and checks every part of it.
   The AI writes one JSON object per line (see server/src/core.js teachPrompt). This file turns that text,
   even while it is still arriving, into { title, steps, quiz, done }. Anything unknown, too long or broken is
   dropped. The board (board.js) draws only what comes out of here, with textContent and KaTeX, never as HTML.
   Pure functions only, so they can be checked with `node test/logic.test.mjs`. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParvLesson = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIMIT = {
    steps: 12, items: 6, say: 600, text: 400, title: 90, list: 8, flow: 7, cells: 6, rows: 8,
    quiz: 3, options: 4, math: 300, bars: 8, num: 1e9, code: 900
  };
  const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const strs = (a, n, max) => (Array.isArray(a) ? a.map((x) => str(typeof x === 'number' ? String(x) : x, max)).filter(Boolean).slice(0, n) : []);
  const num = (v) => (typeof v === 'number' && isFinite(v) && Math.abs(v) <= LIMIT.num ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null));

  // One board item. Returns { t: kind, ... } or null.
  function cleanItem(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    if (typeof o.h === 'string') { const text = str(o.h, LIMIT.title); return text ? { t: 'h', text } : null; }
    if (typeof o.p === 'string') { const text = str(o.p, LIMIT.text); return text ? { t: 'p', text } : null; }
    if (typeof o.key === 'string') { const text = str(o.key, LIMIT.text); return text ? { t: 'key', text } : null; }
    if (typeof o.example === 'string') { const text = str(o.example, LIMIT.text); return text ? { t: 'example', text } : null; }
    if (typeof o.code === 'string') {
      const code = o.code.replace(/\r/g, '').replace(/\t/g, '    ').replace(/^\n+|\s+$/g, '').slice(0, LIMIT.code);
      return code ? { t: 'code', code } : null;
    }
    if (typeof o.math === 'string') { const tex = o.math.trim().slice(0, LIMIT.math); return tex ? { t: 'math', tex } : null; }
    if (Array.isArray(o.list)) { const items = strs(o.list, LIMIT.list, LIMIT.text); return items.length ? { t: 'list', items } : null; }
    if (Array.isArray(o.flow)) {
      const items = strs(o.flow, LIMIT.flow, 40);
      return items.length >= 2 ? { t: 'flow', items, cycle: o.cycle === true } : null;
    }
    if (Array.isArray(o.compare)) {
      const cols = o.compare.slice(0, 2).map((c) => (c && typeof c === 'object' ? { title: str(c.title, 40), items: strs(c.items, LIMIT.list, 120) } : null))
        .filter((c) => c && (c.title || c.items.length));
      return cols.length === 2 ? { t: 'compare', cols } : null;
    }
    if (o.numberline && typeof o.numberline === 'object') {
      const from = num(o.numberline.from), to = num(o.numberline.to);
      if (from === null || to === null || to <= from || to - from > 1e6) return null;
      const marks = (Array.isArray(o.numberline.marks) ? o.numberline.marks : []).map(num).filter((m) => m !== null && m >= from && m <= to).slice(0, 8);
      return { t: 'numberline', from, to, marks };
    }
    if (o.fraction && typeof o.fraction === 'object') {
      const n = num(o.fraction.n), d = num(o.fraction.d);
      if (n === null || d === null || d < 1 || d > 24 || n < 0 || n > d * 3 || n !== Math.floor(n) || d !== Math.floor(d)) return null;
      return { t: 'fraction', n, d };
    }
    if (Array.isArray(o.bars)) {
      const bars = o.bars.slice(0, LIMIT.bars).map((b) => (Array.isArray(b) ? { label: str(String(b[0] == null ? '' : b[0]), 30), value: num(b[1]) } : null))
        .filter((b) => b && b.label && b.value !== null && b.value >= 0);
      return bars.length >= 2 ? { t: 'bars', bars } : null;
    }
    if (Array.isArray(o.table)) {
      const rows = o.table.slice(0, LIMIT.rows).map((r) => (Array.isArray(r) ? r.slice(0, LIMIT.cells).map((c) => str(c == null ? '' : String(c), 80)) : null)).filter((r) => r && r.some(Boolean));
      return rows.length >= 2 ? { t: 'table', rows } : null;
    }
    return null;
  }

  function cleanStep(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    const say = str(o.say, LIMIT.say);
    const board = (Array.isArray(o.board) ? o.board : []).map(cleanItem).filter(Boolean).slice(0, LIMIT.items);
    if (!say && !board.length) return null;
    return { say, board };
  }

  function cleanQuiz(o, stepCount) {
    if (!o || typeof o !== 'object') return null;
    const q = str(o.q, LIMIT.text);
    const options = strs(o.options, LIMIT.options, 160);
    const answer = typeof o.answer === 'number' && o.answer === Math.floor(o.answer) ? o.answer : -1;
    if (!q || options.length < 2 || answer < 0 || answer >= options.length) return null;
    let step = typeof o.step === 'number' && o.step === Math.floor(o.step) ? o.step : 0;
    if (step < 1 || (typeof stepCount === 'number' && step > stepCount)) step = 0;
    return { q, options, answer, step, why: str(o.why, LIMIT.text) };
  }

  // Reads the AI's text (complete or still arriving). Only finished lines are used.
  function parseLesson(text) {
    const out = { title: '', steps: [], quiz: [], done: false };
    if (typeof text !== 'string' || !text) return out;
    const lines = text.split('\n');
    lines.pop(); // the last piece may be half written; a finished reply ends with {"end":true} plus a newline, or is flushed with finishLesson
    for (const line of lines) readLine(line, out);
    delete out.quizStarted;
    return out;
  }
  // The whole reply, once it has finished arriving.
  function finishLesson(text) {
    const out = parseLesson(typeof text === 'string' ? text + '\n' : '');
    return out;
  }
  function tryJson(s) { try { return JSON.parse(s); } catch (e) { return undefined; } }
  function readLine(line, out) {
    let s = line.trim();
    if (!s || s.startsWith('```')) return;
    s = s.replace(/^[-*\d.)\s]+(?=\{)/, '').replace(/,\s*$/, ''); // "1. {...}" or "{...}," from a model that numbers or lists them
    if (s[0] !== '{' || s[s.length - 1] !== '}') return;
    let o = tryJson(s);
    // A model sometimes closes a line with one bracket pair too many: drop extra closing brackets, a few at most.
    for (let k = 0; o === undefined && k < 6 && /[\]}]$/.test(s); k++) { s = s.slice(0, -1).trimEnd(); if (s.endsWith('}')) o = tryJson(s); }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    if (o.end === true) { out.done = true; return; }
    if (typeof o.title === 'string' && !out.title && o.say === undefined) { out.title = str(o.title, LIMIT.title); return; }
    if (o.quiz !== undefined) {
      out.quizStarted = true;
      if (out.quiz.length >= LIMIT.quiz) return;
      const q = cleanQuiz(o.quiz, out.steps.length);
      if (q) out.quiz.push(q);
      return;
    }
    if (out.steps.length >= LIMIT.steps || out.quizStarted) return; // no steps after the quiz has started
    const st = cleanStep(o);
    if (st) out.steps.push(st);
  }

  // Splits board text into plain parts, **bold** parts and inline $maths$ parts.
  // A $ followed by a digit and a space-separated word ("$5 and $10") is money, not maths.
  function splitText(text) {
    const parts = [];
    if (typeof text !== 'string') return parts;
    const re = /\$([^$\n]{1,200}?)\$|\*\*([^*\n]{1,200}?)\*\*/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m[1] !== undefined && (/^\s|\s$/.test(m[1]) || /^\d+(\.\d+)?\s+\w/.test(m[1]))) continue;
      if (m.index > last) parts.push({ k: 'text', v: text.slice(last, m.index) });
      parts.push(m[1] !== undefined ? { k: 'math', v: m[1] } : { k: 'bold', v: m[2] });
      last = re.lastIndex;
    }
    if (last < text.length) parts.push({ k: 'text', v: text.slice(last) });
    return parts;
  }

  // A short text version of a lesson, kept as the chat message so later questions have the context.
  function lessonSummary(lesson) {
    if (!lesson || !Array.isArray(lesson.steps)) return '';
    const lines = ['**Lesson: ' + (lesson.title || 'Untitled') + '**', ''];
    lesson.steps.forEach((s, i) => {
      const bits = [];
      for (const it of s.board) {
        if (it.t === 'h') continue;
        if (it.text) bits.push(it.text);
        else if (it.t === 'list' || it.t === 'flow') bits.push(it.items.join(it.t === 'flow' ? ' → ' : '; '));
        else if (it.t === 'math') bits.push('$' + it.tex + '$');
        else if (it.t === 'code') bits.push('`' + it.code.split('\n')[0] + (it.code.includes('\n') ? ' …' : '') + '`');
      }
      const head = (s.board.find((it) => it.t === 'h') || {}).text;
      lines.push((i + 1) + '. ' + (head ? '**' + head + '**: ' : '') + (bits.join(' ') || s.say));
    });
    if (lesson.quiz && lesson.quiz.length) lines.push('', 'Quick check: ' + lesson.quiz.length + ' question' + (lesson.quiz.length > 1 ? 's' : '') + '.');
    return lines.join('\n').slice(0, 6000);
  }

  // Does this message ask to be taught? ("teach me", "make me understand", "explain step by step", "samjhao"...)
  function isTeachRequest(text) {
    if (typeof text !== 'string') return false;
    const t = text.trim().toLowerCase();
    return /^(please\s+|pls\s+)?((can|could|will|would) you\s+)?(please\s+|pls\s+)?(teach me|make me understand|help me understand|give me a lesson|lesson on)\b/.test(t) ||
      /^(please\s+)?((can|could) you\s+)?(please\s+)?explain\b.*\bstep[\s-]+by[\s-]+step\b/.test(t) ||
      /\b(samjhao|samjha do|samjhaiye|samjha dijiye|padhao|sikhao)\b/.test(t);
  }

  return { LIMIT, cleanItem, cleanStep, cleanQuiz, parseLesson, finishLesson, splitText, lessonSummary, isTeachRequest };
});
