/* Parv AI: controlling the page with hand gestures in front of the camera.
   The camera picture is looked at inside this browser only (Google's MediaPipe hand model, running on this
   device). No picture or video is sent anywhere, and nothing is recorded.
   GestureGate is the pure part (when does a gesture count?), checked with `node test/logic.test.mjs`. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParvGestures = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Hand shape (as the model names it) -> what the page does.
  const COMMANDS = {
    Open_Palm: { cmd: 'stop', label: 'Open palm', does: 'Stop the reply or the reading aloud' },
    Thumb_Up: { cmd: 'send', label: 'Thumbs up', does: 'Send your message' },
    Victory: { cmd: 'mic', label: 'Peace sign', does: 'Start or stop dictation' },
    Pointing_Up: { cmd: 'up', label: 'Point up', does: 'Scroll up', repeat: true },
    Thumb_Down: { cmd: 'down', label: 'Thumbs down', does: 'Scroll down', repeat: true },
    ILoveYou: { cmd: 'new', label: 'Rock sign', does: 'Start a new chat' }
  };

  // Decides when a gesture counts. A hand shape must be held steadily for `holdMs` before it fires, so a
  // passing hand does nothing. After firing, one-off commands wait until the hand changes or `cooldownMs`
  // passes; scrolling commands repeat every `repeatMs` while the shape is held.
  class GestureGate {
    constructor(opts) {
      const o = opts || {};
      this.holdMs = o.holdMs == null ? 650 : o.holdMs;
      this.cooldownMs = o.cooldownMs == null ? 1800 : o.cooldownMs;
      this.repeatMs = o.repeatMs == null ? 350 : o.repeatMs;
      this.minScore = o.minScore == null ? 0.6 : o.minScore;
      this.commands = o.commands || COMMANDS;
      this.cur = null;      // the shape being held now
      this.since = 0;       // when it was first seen
      this.firedAt = -1;    // when it last fired (-1: not yet for this hold)
      this.lastFire = -Infinity;
    }
    // name: the model's gesture name ('' or 'None' for no gesture); score: 0 to 1; now: time in ms.
    // Returns a command name ('stop', 'send', ...) or null.
    feed(name, score, now) {
      const spec = Object.prototype.hasOwnProperty.call(this.commands, name || '') ? this.commands[name] : null;
      if (!spec || !(score >= this.minScore)) { this.cur = null; return null; }
      if (this.cur !== name) { this.cur = name; this.since = now; this.firedAt = -1; return null; }
      if (now - this.since < this.holdMs) return null;
      if (this.firedAt < 0) {
        if (!spec.repeat && now - this.lastFire < this.cooldownMs) return null;
        this.firedAt = now; this.lastFire = now;
        return spec.cmd;
      }
      if (spec.repeat && now - this.firedAt >= this.repeatMs) { this.firedAt = now; this.lastFire = now; return spec.cmd; }
      return null;
    }
    // 0 to 1: how far through the hold the current shape is (for the little progress ring).
    progress(now) {
      if (!this.cur || this.firedAt >= 0) return this.cur ? 1 : 0;
      return Math.max(0, Math.min(1, (now - this.since) / this.holdMs));
    }
    reset() { this.cur = null; this.firedAt = -1; }
  }

  /* ---------- the browser part: camera + hand model ---------- */
  const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
  let recognizer = null, stream = null, timer = 0, running = false;

  async function loadRecognizer() {
    if (recognizer) return recognizer;
    const vision = await import(VISION + '/vision_bundle.mjs');
    const files = await vision.FilesetResolver.forVisionTasks(VISION + '/wasm');
    recognizer = await vision.GestureRecognizer.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO', numHands: 1
    });
    return recognizer;
  }

  // Starts the camera and calls onCommand(cmd) when a gesture counts, and onSeen(label, progress) on every look.
  async function start(video, onCommand, onSeen) {
    if (running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no camera'), { code: 'no-camera' });
    running = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } }, audio: false });
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      await video.play();
      const rec = await loadRecognizer();
      const gate = new GestureGate();
      let lastTime = -1;
      const look = () => {
        if (!running) return;
        if (video.readyState >= 2 && video.currentTime !== lastTime && !document.hidden) {
          lastTime = video.currentTime;
          let name = '', score = 0;
          try {
            const res = rec.recognizeForVideo(video, performance.now());
            const top = res.gestures && res.gestures[0] && res.gestures[0][0];
            if (top) { name = top.categoryName; score = top.score; }
          } catch (e) { /* skip this frame */ }
          const now = performance.now();
          const cmd = gate.feed(name, score, now);
          const spec = COMMANDS[name];
          if (onSeen) onSeen(spec && score >= gate.minScore ? spec.label : '', gate.progress(now));
          if (cmd) onCommand(cmd);
        }
        timer = setTimeout(look, 110);
      };
      look();
    } catch (e) {
      stop(video);
      throw e;
    }
  }

  function stop(video) {
    running = false;
    clearTimeout(timer);
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    if (video) video.srcObject = null;
  }

  return { COMMANDS, GestureGate, start, stop, isRunning: () => running };
});
