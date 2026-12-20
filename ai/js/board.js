/* Parv AI "Teach me" board: shows a lesson step by step, reads it aloud, takes questions, and ends with a quick check.
   It only draws what lesson.js has checked, using textContent (and KaTeX for maths), never the AI's text as HTML.
   app.js creates it with ParvBoard.create(deps) and calls open(message), update(message) and close(). */
(function () {
  'use strict';
  const L = window.ParvLesson;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sv = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICONS = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    voiceOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4ZM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/></svg>',
    voiceOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4ZM16 9.500l5 5M21 9.500l-5 5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    ask: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'
  };

  // Text with **bold** and $maths$ inside it.
  function rich(text) {
    const f = document.createDocumentFragment();
    for (const part of L.splitText(text)) {
      if (part.k === 'bold') f.appendChild(el('strong', '', part.v));
      else if (part.k === 'math') f.appendChild(maths(part.v, false));
      else f.appendChild(document.createTextNode(part.v));
    }
    return f;
  }
  function maths(tex, display) {
    const s = el('span', display ? 'b-tex display' : 'b-tex');
    if (window.katex) {
      try { s.innerHTML = katex.renderToString(tex, { displayMode: !!display, throwOnError: false, output: 'html', trust: false, maxSize: 20, maxExpand: 200 }); return s; } catch (e) { /* fall through */ }
    }
    s.textContent = tex;
    return s;
  }
  const fmt = (n) => (Math.abs(n) >= 1000 ? n.toLocaleString('en-IN') : String(Math.round(n * 100) / 100));

  // One board item, as checked by lesson.js.
  function item(it) {
    let n;
    switch (it.t) {
      case 'h': n = el('h3', 'b-h'); n.appendChild(rich(it.text)); break;
      case 'p': n = el('p', 'b-p'); n.appendChild(rich(it.text)); break;
      case 'key': n = el('div', 'b-key'); n.appendChild(el('b', 'b-tag', 'Remember')); n.appendChild(rich(it.text)); break;
      case 'example': n = el('div', 'b-ex'); n.appendChild(el('b', 'b-tag', 'Example')); n.appendChild(rich(it.text)); break;
      case 'math': n = el('div', 'b-math'); n.appendChild(maths(it.tex, true)); break;
      case 'code': { n = el('pre', 'b-code'); n.appendChild(el('code', '', it.code)); break; }
      case 'list': n = el('ul', 'b-list'); it.items.forEach((x) => { const li = el('li'); li.appendChild(rich(x)); n.appendChild(li); }); break;
      case 'flow': {
        n = el('div', 'b-flow' + (it.cycle ? ' cycle' : ''));
        it.items.forEach((x, i) => {
          if (i) n.appendChild(el('span', 'b-arrow', '→')).style.setProperty('--d', (i * 0.3 - 0.15) + 's');
          const b = el('span', 'b-box'); b.appendChild(rich(x)); b.style.setProperty('--d', (i * 0.3) + 's'); n.appendChild(b);
        });
        if (it.cycle) n.appendChild(el('span', 'b-again', '↻ and back to ' + it.items[0])).style.setProperty('--d', (it.items.length * 0.3) + 's');
        break;
      }
      case 'compare': {
        n = el('div', 'b-compare');
        it.cols.forEach((c) => {
          const col = el('div', 'b-col'); col.appendChild(el('h4', '', c.title));
          const ul = el('ul'); c.items.forEach((x) => { const li = el('li'); li.appendChild(rich(x)); ul.appendChild(li); });
          col.appendChild(ul); n.appendChild(col);
        });
        break;
      }
      case 'numberline': n = el('div', 'b-figure'); n.appendChild(numberline(it)); break;
      case 'fraction': n = el('div', 'b-figure b-frac'); fraction(it, n); break;
      case 'bars': {
        n = el('div', 'b-bars');
        const max = Math.max(...it.bars.map((b) => b.value)) || 1;
        it.bars.forEach((b, i) => {
          const row = el('div', 'b-bar-row');
          row.appendChild(el('span', 'b-bar-label', b.label));
          const track = el('span', 'b-bar-track'); const fill = el('i'); fill.style.width = Math.max(2, (b.value / max) * 100) + '%'; fill.style.setProperty('--d', (i * 0.15) + 's');
          track.appendChild(fill); row.appendChild(track); row.appendChild(el('span', 'b-bar-val', fmt(b.value)));
          n.appendChild(row);
        });
        break;
      }
      case 'table': {
        n = el('div', 'b-tablewrap'); const t = el('table', 'b-table');
        it.rows.forEach((r, i) => { const tr = el('tr'); r.forEach((c) => { const td = el(i ? 'td' : 'th'); td.appendChild(rich(c)); tr.appendChild(td); }); t.appendChild(tr); });
        n.appendChild(t); break;
      }
      default: return null;
    }
    n.classList.add('b-item');
    return n;
  }
  function numberline(it) {
    const W = 600, H = 78, x0 = 26, x1 = W - 26, y = 46, span = it.to - it.from;
    const s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Number line from ' + fmt(it.from) + ' to ' + fmt(it.to) + (it.marks.length ? ', marked at ' + it.marks.map(fmt).join(', ') : '') });
    const X = (v) => x0 + ((v - it.from) / span) * (x1 - x0);
    s.appendChild(sv('line', { x1: x0 - 12, y1: y, x2: x1 + 12, y2: y, class: 'nl-axis' }));
    s.appendChild(sv('path', { d: 'M' + (x1 + 12) + ' ' + y + 'l-9 -5v10z', class: 'nl-head' }));
    const onTicks = (n) => it.marks.every((m) => Math.abs(((m - it.from) / span) * n - Math.round(((m - it.from) / span) * n)) < 1e-6);
    let ticks = Number.isInteger(it.from) && Number.isInteger(it.to) && span <= 20 && span >= 2 && onTicks(span) ? span : 0;
    if (!ticks) ticks = [4, 10, 2, 5, 8, 12, 6, 3].find(onTicks) || 10;
    for (let k = 0; k <= ticks; k++) {
      const v = it.from + (span * k) / ticks, x = X(v);
      s.appendChild(sv('line', { x1: x, y1: y - 7, x2: x, y2: y + 7, class: 'nl-tick' }));
      const t = sv('text', { x, y: y + 26, class: 'nl-num', 'text-anchor': 'middle' }); t.textContent = fmt(v); s.appendChild(t);
    }
    it.marks.forEach((v, i) => {
      const g = sv('g', { class: 'nl-mark', style: '--d:' + (0.4 + i * 0.3) + 's' });
      g.appendChild(sv('circle', { cx: X(v), cy: y, r: 8 }));
      const t = sv('text', { x: X(v), y: y - 16, 'text-anchor': 'middle' }); t.textContent = fmt(v); g.appendChild(t);
      s.appendChild(g);
    });
    return s;
  }
  function fraction(it, box) {
    const pies = Math.min(3, Math.max(1, Math.ceil(it.n / it.d)));
    const row = el('div', 'b-pies');
    let left = it.n;
    for (let p = 0; p < pies; p++) {
      const s = sv('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': it.n + ' out of ' + it.d + ' parts' });
      const shade = Math.max(0, Math.min(it.d, left)); left -= shade;
      for (let k = 0; k < it.d; k++) {
        const a0 = (k / it.d) * Math.PI * 2 - Math.PI / 2, a1 = ((k + 1) / it.d) * Math.PI * 2 - Math.PI / 2;
        const big = a1 - a0 > Math.PI ? 1 : 0;
        const d = it.d === 1 ? 'M50 6a44 44 0 1 0 0.01 0z'
          : 'M50 50L' + (50 + 44 * Math.cos(a0)) + ' ' + (50 + 44 * Math.sin(a0)) + 'A44 44 0 ' + big + ' 1 ' + (50 + 44 * Math.cos(a1)) + ' ' + (50 + 44 * Math.sin(a1)) + 'Z';
        s.appendChild(sv('path', { d, class: k < shade ? 'pie on' : 'pie', style: '--d:' + (0.2 + k * 0.12) + 's' }));
      }
      row.appendChild(s);
    }
    box.appendChild(row);
    box.appendChild(maths('\\frac{' + it.n + '}{' + it.d + '}', true));
  }

  function create(deps) {
    const root = document.getElementById('board');
    root.innerHTML =
      '<div class="b-top">' +
        '<svg class="b-kite" viewBox="0 0 64 96" aria-hidden="true"><use href="#kite"/></svg>' +
        '<div class="b-head"><small>Teach me</small><h2 id="bTitle" class="b-title"></h2></div>' +
        '<span class="b-count" aria-live="polite"></span>' +
        '<button class="b-icon b-voice" type="button"></button>' +
        '<button class="b-icon b-close" type="button" aria-label="Close the board" title="Close (Esc)">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="b-bar" role="group" aria-label="Lesson steps"></div>' +
      '<div class="b-surface"><div class="b-steps"></div><div class="b-tail"></div></div>' +
      '<div class="b-bottom">' +
        '<button class="btn primary b-backquiz" type="button" hidden>Back to the quick check</button>' +
        '<p class="b-cap" aria-live="polite"></p>' +
        '<div class="b-ctrls">' +
          '<button class="b-icon b-back" type="button" aria-label="Back a step" title="Back (←)">' + ICONS.back + '</button>' +
          '<button class="b-play" type="button"></button>' +
          '<button class="b-icon b-next" type="button" aria-label="Next step" title="Next (→)">' + ICONS.next + '</button>' +
          '<form class="b-ask" autocomplete="off"><input type="text" maxlength="400" placeholder="Stuck? Ask a question about this step" aria-label="Ask a question about this step">' +
          '<button type="submit" aria-label="Ask">' + ICONS.ask + '</button></form>' +
        '</div>' +
      '</div>';
    const q = (s) => root.querySelector(s);
    const ui = {
      title: q('.b-title'), count: q('.b-count'), bar: q('.b-bar'), surface: q('.b-surface'), steps: q('.b-steps'), tail: q('.b-tail'),
      cap: q('.b-cap'), play: q('.b-play'), back: q('.b-back'), next: q('.b-next'), voice: q('.b-voice'), close: q('.b-close'),
      form: q('.b-ask'), input: q('.b-ask input'), backQuiz: q('.b-backquiz')
    };
    ui.backQuiz.addEventListener('click', () => { if (st) { st.returnQuiz = false; goQuiz(true); } });
    let st = null;

    const voiceOn = () => deps.canSpeak && deps.prefs.get('teachVoice', true);
    function syncVoice() {
      const on = voiceOn();
      ui.voice.innerHTML = on ? ICONS.voiceOn : ICONS.voiceOff;
      ui.voice.setAttribute('aria-label', on ? 'Turn the voice off' : 'Turn the voice on');
      ui.voice.title = on ? 'Voice on' : 'Voice off';
      ui.voice.hidden = !deps.canSpeak;
    }
    function syncPlay() {
      const on = st && st.playing && st.view === 'steps';
      ui.play.innerHTML = (on ? ICONS.pause : ICONS.play) + '<span>' + (on ? 'Pause' : 'Play') + '</span>';
      ui.play.setAttribute('aria-label', on ? 'Pause the lesson' : 'Play the lesson');
      ui.play.disabled = !st || st.view !== 'steps' || !st.tl.length;
      ui.back.disabled = !st || (st.view === 'steps' && st.at <= 0);
      ui.next.disabled = !st || st.view !== 'steps' || (st.at >= st.tl.length - 1 && !(lessonDone() && st.at >= 0));
    }
    const lesson = () => st.m.lesson || { title: '', steps: [], quiz: [], done: false };
    const lessonDone = () => !!lesson().done && !st.m.live;

    function buildTimeline() {
      const ls = lesson(), asks = ls.asks || [], out = [];
      ls.steps.forEach((s, i) => {
        out.push({ key: 's' + i, kind: 'step', i, step: s });
        asks.forEach((a, k) => { if (a.after === i) out.push({ key: 'a' + k, kind: 'ask', k, ask: a }); });
      });
      st.tl = out;
    }
    const sayOf = (e) => (e.kind === 'step' ? e.step.say : e.ask.steps.map((s) => s.say).filter(Boolean).join(' '));
    const stepNo = (e) => (e.kind === 'step' ? e.i + 1 : e.ask.after + 1);

    function panel(e) {
      const n = el('section', 'b-step' + (e.kind === 'ask' ? ' b-askstep' : ''));
      n.dataset.key = e.key;
      fill(n, e);
      return n;
    }
    function fill(n, e) {
      n.textContent = '';
      if (e.kind === 'step') {
        n.appendChild(el('span', 'b-num', String(e.i + 1)));
        const body = el('div', 'b-body');
        e.step.board.forEach((it, k) => { const x = item(it); if (x) { x.style.setProperty('--d', (k * 0.35) + 's'); body.appendChild(x); } });
        if (!e.step.board.length) body.appendChild(el('p', 'b-p', e.step.say));
        n.appendChild(body);
      } else {
        const a = e.ask;
        n.appendChild(el('span', 'b-num', '?'));
        const body = el('div', 'b-body');
        body.appendChild(el('p', 'b-question', a.q));
        if (a.steps.length) a.steps.forEach((s) => s.board.forEach((it, k) => { const x = item(it); if (x) { x.style.setProperty('--d', (k * 0.35) + 's'); body.appendChild(x); } }));
        if (a.steps.length && !a.steps.some((s) => s.board.length)) body.appendChild(el('p', 'b-p', sayOf(e)));
        if (!a.steps.length && a.live) body.appendChild(el('p', 'b-wait', 'Thinking about your question…')).appendChild(dots());
        if (a.error) body.appendChild(el('p', 'b-err', a.error));
        n.appendChild(body);
        n.dataset.filled = a.live ? 'live' : 'done';
      }
    }
    function dots() { const d = el('span', 'dots'); d.innerHTML = '<i></i><i></i><i></i>'; return d; }

    // Puts the steps seen so far on the board, oldest first, without redrawing ones already there.
    function render() {
      if (!st) return;
      const ls = lesson();
      ui.title.textContent = ls.title || (st.m.live ? 'Planning your lesson…' : 'Lesson');
      const upto = Math.max(st.seen, st.at);
      const want = st.tl.slice(0, upto + 1);
      want.forEach((e, j) => {
        let n = st.nodes.get(e.key);
        if (!n) { n = panel(e); st.nodes.set(e.key, n); }
        else if (e.kind === 'ask' && n.dataset.filled !== (e.ask.live ? 'live' : 'done')) fill(n, e);
        if (ui.steps.children[j] !== n) ui.steps.insertBefore(n, ui.steps.children[j] || null);
        n.classList.toggle('now', j === st.at && st.view === 'steps');
      });
      while (ui.steps.children.length > want.length) ui.steps.lastChild.remove();
      // progress: one segment per step (questions are small dots), then the quiz
      ui.bar.textContent = '';
      st.tl.forEach((e, j) => {
        const b = el('button', e.kind === 'ask' ? 'seg ask' : 'seg'); b.type = 'button';
        b.setAttribute('aria-label', e.kind === 'ask' ? 'Your question' : 'Step ' + (e.i + 1));
        if (j <= upto) b.classList.add('seen');
        if (j === st.at && st.view === 'steps') { b.classList.add('on'); b.setAttribute('aria-current', 'step'); }
        b.disabled = j > upto;
        b.addEventListener('click', () => { st.playing = true; go(j); });
        ui.bar.appendChild(b);
      });
      if (!lessonDone() || ls.quiz.length) {
        const b = el('button', 'seg quiz' + (st.view !== 'steps' ? ' on' : '')); b.type = 'button';
        b.setAttribute('aria-label', 'Quick check'); b.disabled = !lessonDone() || !ls.quiz.length || upto < st.tl.length - 1;
        b.addEventListener('click', goQuiz); ui.bar.appendChild(b);
      }
      const cur = st.tl[st.at];
      ui.count.textContent = st.view === 'quiz' ? 'Quick check' : st.view === 'end' ? 'Done' : !cur ? '' :
        cur.kind === 'ask' ? 'Your question' : 'Step ' + (cur.i + 1) + (lessonDone() ? ' of ' + ls.steps.length : '');
      renderTail();
      syncPlay();
    }

    function renderTail() {
      ui.tail.textContent = '';
      ui.backQuiz.hidden = !(st.returnQuiz && st.view === 'steps');
      if (st.view === 'quiz') return quizCard();
      if (st.view === 'end') return endCard();
      const ls = lesson();
      if ((st.m.error || st.m.stopped) && !st.m.live && st.at >= st.tl.length - 1) {
        ui.tail.appendChild(el('p', 'b-err', st.m.error || 'You stopped this lesson before it was finished.'));
        return;
      }
      if (!ls.steps.length && st.m.live) {
        const w = el('div', 'b-planning');
        w.innerHTML = '<svg viewBox="0 0 64 96" aria-hidden="true"><use href="#kite"/></svg>';
        w.appendChild(el('p', '', 'Planning your lesson…'));
        w.appendChild(el('small', '', 'The first step appears in a few seconds.'));
        ui.tail.appendChild(w);
      } else if (st.waiting) {
        ui.tail.appendChild(el('p', 'b-wait', 'Writing the next step')).appendChild(dots());
      }
    }

    function clearTimers() { clearTimeout(st.timer); clearTimeout(st.guard); st.timer = st.guard = 0; }
    function readTime(text, items) { const w = (text || '').split(/\s+/).filter(Boolean).length; return Math.min(16000, Math.max(2600, w * 400 + items * 700)); }

    // Shows timeline entry j and, when playing, says it and moves on when done.
    function go(j) {
      if (!st || j < 0 || j >= st.tl.length) return;
      clearTimers(); deps.stopSpeaking();
      st.view = 'steps'; st.at = j; st.seen = Math.max(st.seen, j); st.waiting = false;
      const tok = ++st.token;
      const e = st.tl[j];
      render();
      const n = st.nodes.get(e.key);
      if (n) {
        const top = n.offsetTop - 14;
        ui.surface.scrollTo({ top: Math.max(0, top), behavior: reduced() ? 'auto' : 'smooth' });
      }
      const say = sayOf(e);
      ui.cap.textContent = say || (e.kind === 'ask' && e.ask.live ? 'Thinking about your question…' : '');
      if (e.kind === 'ask' && e.ask.live) return; // spoken when the answer arrives
      if (!st.playing) return;
      const done = () => { if (st && st.token === tok && st.playing) advance(); };
      const items = e.kind === 'step' ? e.step.board.length : 2;
      if (voiceOn() && say) {
        let started = false;
        deps.speak(say, () => { started = true; done(); });
        // If the browser never reads it (blocked or no voice), carry on after a normal reading time.
        st.guard = setTimeout(() => { if (!started && st && st.token === tok && !window.speechSynthesis.speaking) done(); }, readTime(say, items) + 4000);
      } else {
        st.timer = setTimeout(done, readTime(say, items));
      }
    }
    function advance() {
      if (st.returnQuiz && st.at === st.returnAt) { st.playing = false; render(); return; }
      if (st.at + 1 < st.tl.length) { go(st.at + 1); return; }
      if (lessonDone()) {
        if ((st.m.error || st.m.stopped) && !lesson().quiz.length) { st.playing = false; render(); return; }
        goQuiz(); return;
      }
      st.waiting = true; render(); // update() carries on when the next step arrives
    }

    /* ---- quick check ---- */
    function goQuiz(back) {
      if (!st) return;
      clearTimers(); deps.stopSpeaking();
      const ls = lesson();
      if (!ls.quiz.length) { st.view = 'end'; render(); finish(); return; }
      st.view = 'quiz'; st.returnQuiz = false;
      if (!st.qz || (!back && st.qz.finished)) st.qz = { i: 0, right: 0, picked: null, finished: false };
      ui.cap.textContent = '';
      render();
      ui.surface.scrollTo({ top: ui.tail.offsetTop - 14, behavior: reduced() ? 'auto' : 'smooth' });
      const qq = ls.quiz[st.qz.i];
      if (qq && st.qz.picked == null && voiceOn()) deps.speak(plain(qq.q));
    }
    const plain = (t) => L.splitText(t).map((p) => p.v).join('');
    function quizCard() {
      const ls = lesson(), qz = st.qz, qq = ls.quiz[qz.i];
      const c = el('div', 'b-quiz');
      c.appendChild(el('small', 'b-qlabel', 'Quick check · ' + (qz.i + 1) + ' of ' + ls.quiz.length));
      const h = el('p', 'b-qq'); h.appendChild(rich(qq.q)); c.appendChild(h);
      const opts = el('div', 'b-opts');
      qq.options.forEach((o, k) => {
        const b = el('button', 'b-opt'); b.type = 'button';
        b.appendChild(el('span', 'b-letter', 'ABCD'[k])); const t = el('span'); t.appendChild(rich(o)); b.appendChild(t);
        if (qz.picked != null) {
          b.disabled = true;
          if (k === qq.answer) b.classList.add('right');
          else if (k === qz.picked) b.classList.add('wrong');
        }
        b.addEventListener('click', () => pick(k));
        opts.appendChild(b);
      });
      c.appendChild(opts);
      if (qz.picked != null) {
        const ok = qz.picked === qq.answer;
        const fb = el('div', 'b-feedback ' + (ok ? 'ok' : 'no'));
        fb.appendChild(el('b', '', ok ? 'Yes, that’s right! ' : 'Not quite. '));
        if (qq.why) fb.appendChild(rich(qq.why));
        c.appendChild(fb);
        const row = el('div', 'b-qrow');
        if (!ok && qq.step) {
          const look = el('button', 'btn', 'Look again at step ' + qq.step); look.type = 'button';
          look.addEventListener('click', () => {
            const j = st.tl.findIndex((e) => e.kind === 'step' && e.i === qq.step - 1);
            if (j < 0) return;
            st.returnQuiz = true; st.returnAt = j; st.playing = true; go(j);
          });
          row.appendChild(look);
        }
        const nx = el('button', 'btn primary', qz.i + 1 < ls.quiz.length ? 'Next question' : 'See my score'); nx.type = 'button';
        nx.addEventListener('click', () => {
          if (qz.i + 1 < ls.quiz.length) { qz.i++; qz.picked = null; goQuiz(true); }
          else { st.view = 'end'; finish(); render(); }
        });
        row.appendChild(nx);
        c.appendChild(row);
      }
      ui.tail.appendChild(c);
    }
    function pick(k) {
      const qz = st.qz, qq = lesson().quiz[qz.i];
      if (qz.picked != null) return;
      qz.picked = k;
      if (k === qq.answer) qz.right++;
      deps.stopSpeaking();
      render();
      if (voiceOn()) deps.speak((k === qq.answer ? 'Yes, that’s right! ' : 'Not quite. ') + plain(qq.why || ''));
      const fb = ui.tail.querySelector('.b-qrow .primary'); if (fb) fb.focus();
    }
    function finish() {
      const ls = lesson();
      if (st.qz && !st.qz.finished && ls.quiz.length) {
        st.qz.finished = true;
        ls.score = { right: st.qz.right, of: ls.quiz.length, at: Date.now() };
        deps.save(st.m);
      }
      if (voiceOn()) deps.speak(endWords());
    }
    function endWords() {
      const s = lesson().score;
      if (!s || !lesson().quiz.length) return 'That’s the lesson. Well done!';
      if (s.right === s.of) return 'You got all ' + s.of + ' right. Brilliant!';
      if (s.right >= s.of - 1) return 'You got ' + s.right + ' out of ' + s.of + '. Nearly there!';
      return 'You got ' + s.right + ' out of ' + s.of + '. Watch it again, or ask about the part that felt tricky.';
    }
    function endCard() {
      const c = el('div', 'b-end');
      const s = lesson().score;
      if (s && lesson().quiz.length) c.appendChild(el('div', 'b-score', s.right + ' / ' + s.of));
      c.appendChild(el('p', '', endWords()));
      const row = el('div', 'b-qrow');
      const again = el('button', 'btn', 'Watch again'); again.type = 'button';
      again.addEventListener('click', () => { st.qz = null; st.playing = true; go(0); });
      const done = el('button', 'btn primary', 'Back to the chat'); done.type = 'button';
      done.addEventListener('click', () => close());
      row.append(again, done); c.appendChild(row);
      ui.tail.appendChild(c);
    }

    /* ---- questions during the lesson ---- */
    async function askQuestion(text) {
      const ls = lesson();
      const cur = st.tl[st.at];
      const after = cur ? (cur.kind === 'step' ? cur.i : cur.ask.after) : 0;
      ls.asks = ls.asks || [];
      const a = { after, q: text, steps: [], live: true };
      ls.asks.push(a);
      buildTimeline();
      const j = st.tl.findIndex((e) => e.kind === 'ask' && e.ask === a);
      st.playing = true;
      go(j);
      const ctrl = new AbortController(); st.askCtrl = ctrl;
      let raw = '';
      let res = {};
      try { res = (await deps.ask(st.m, text, after + 1, (t) => { raw += t; }, ctrl.signal)) || {}; }
      catch (e) { res = { error: ctrl.signal.aborted ? 'Stopped.' : (e.message || 'Something went wrong.') }; }
      a.steps = L.finishLesson(raw).steps.slice(0, 2);
      a.live = false;
      if (!a.steps.length) a.error = res.error || 'I could not answer that just now. Try asking again.';
      deps.save(st && st.m);
      if (!st || st.askCtrl !== ctrl) return;
      st.askCtrl = null;
      if (st.view === 'steps' && st.tl[st.at] && st.tl[st.at].ask === a) go(st.at);
      else render();
    }

    /* ---- controls ---- */
    ui.play.addEventListener('click', () => {
      if (!st) return;
      st.playing = !st.playing;
      if (st.playing) { if (st.waiting) render(); else go(Math.max(0, st.at)); }
      else { clearTimers(); deps.stopSpeaking(); syncPlay(); }
    });
    ui.back.addEventListener('click', () => {
      if (!st) return;
      if (st.view !== 'steps') { st.playing = true; go(st.tl.length - 1); return; }
      st.playing = true; go(st.at - 1);
    });
    ui.next.addEventListener('click', () => {
      if (!st) return;
      st.playing = true;
      if (st.at + 1 < st.tl.length) go(st.at + 1); else if (lessonDone()) goQuiz();
    });
    ui.voice.addEventListener('click', () => {
      deps.prefs.set('teachVoice', !voiceOn());
      syncVoice();
      if (!voiceOn()) { deps.stopSpeaking(); if (st && st.playing && st.view === 'steps') go(st.at); }
      else if (st && st.playing && st.view === 'steps') go(st.at);
    });
    ui.close.addEventListener('click', () => close());
    ui.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = ui.input.value.trim();
      if (!st || !t) return;
      if (!lesson().steps.length) { deps.toast('Wait for the first step, then ask.'); return; }
      if (st.askCtrl) { deps.toast('Still answering your last question.'); return; }
      ui.input.value = ''; ui.input.blur();
      askQuestion(t);
    });
    root.addEventListener('keydown', (e) => {
      if (!st) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.target === ui.input && ui.input.value) { ui.input.value = ''; return; } close(); return; }
      if (e.target.closest('input, textarea, button.b-opt')) return;
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); ui.play.click(); }
      else if (e.key === 'ArrowRight' && !ui.next.disabled) { e.preventDefault(); ui.next.click(); }
      else if (e.key === 'ArrowLeft' && !ui.back.disabled) { e.preventDefault(); ui.back.click(); }
    });

    function open(m, opts) {
      opts = opts || {};
      if (st) close(true);
      st = { m, tl: [], at: -1, seen: -1, playing: true, token: 0, timer: 0, guard: 0, waiting: false, view: 'steps', nodes: new Map(), qz: null, returnQuiz: false, returnAt: -1, askCtrl: null, opener: document.activeElement };
      ui.steps.textContent = ''; ui.tail.textContent = ''; ui.cap.textContent = ''; ui.input.value = '';
      buildTimeline(); syncVoice();
      root.hidden = false; document.body.classList.add('board-open');
      if (opts.quiz && lessonDone() && lesson().quiz.length) { st.seen = st.tl.length - 1; st.at = st.tl.length - 1; goQuiz(); }
      else if (st.tl.length) go(0);
      else render();
      ui.play.focus({ preventScroll: true });
    }
    // Called while the lesson is still being written, and once when it has finished.
    function update(m) {
      if (!st || st.m !== m) return;
      const before = st.tl.length;
      buildTimeline();
      if (st.at < 0 && st.tl.length) { go(0); return; }
      if (st.waiting && st.tl.length > st.at + 1) { if (st.playing) go(st.at + 1); else { st.waiting = false; render(); } return; }
      if (st.waiting && lessonDone()) { st.waiting = false; advance(); return; }
      if (st.tl.length !== before || !m.live) render();
    }
    function close(quiet) {
      if (!st) return;
      clearTimers(); deps.stopSpeaking();
      if (st.askCtrl) st.askCtrl.abort();
      const opener = st.opener;
      st = null;
      root.hidden = true; document.body.classList.remove('board-open');
      if (!quiet) { deps.onClose(); if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true }); }
    }
    return { open, update, close, isOpen: () => !!st, showing: (m) => !!st && st.m === m };
  }

  window.ParvBoard = { create };
})();
