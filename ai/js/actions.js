/* Parv AI: messages and calls the AI prepares for the user to send themselves.
   The AI can only write an "action block" in its reply. This file reads those blocks and builds the link
   that opens WhatsApp, Messages, Phone or Mail with everything filled in. Nothing here sends anything:
   the user presses the button on the card, and then presses Send (or Call) inside that app.
   Pure functions only, so they can be checked with `node test/logic.test.mjs`. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParvActions = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TYPES = {
    whatsapp: { label: 'WhatsApp message', button: 'Open WhatsApp to send', needsText: true, kind: 'phone' },
    whatsapp_call: { label: 'WhatsApp call', button: 'Open the WhatsApp chat', needsText: false, kind: 'phone' },
    message: { label: 'Text message', button: 'Open Messages to send', needsText: true, kind: 'phone' },
    call: { label: 'Phone call', button: 'Call', needsText: false, kind: 'phone' },
    email: { label: 'Email', button: 'Open Mail to send', needsText: true, kind: 'email' }
  };
  const MAX_ACTIONS = 3, MAX_TEXT = 2000, MAX_TO = 80, MAX_SUBJECT = 150;

  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  // Checks one action the AI wrote. Returns a tidy copy, or null if it is not usable.
  function cleanAction(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
    const type = typeof a.type === 'string' ? a.type.trim().toLowerCase() : '';
    const spec = Object.prototype.hasOwnProperty.call(TYPES, type) ? TYPES[type] : null;
    if (!spec) return null;
    const out = { type, to: str(a.to, MAX_TO) };
    if (spec.needsText) {
      out.text = str(a.text, MAX_TEXT);
      if (!out.text) return null;
    }
    if (type === 'email') out.subject = str(a.subject, MAX_SUBJECT);
    if (!spec.needsText && !out.to) return null; // a call needs someone to call
    return out;
  }

  // Splits a reply into the words to show and the actions to offer.
  // `pending` is true while an action block is still being written (during streaming).
  function extractActions(src) {
    const actions = [];
    if (typeof src !== 'string' || !src) return { text: '', actions, pending: false };
    let text = src.replace(/```action[ \t]*\r?\n([\s\S]*?)```/g, (m, body) => {
      if (actions.length < MAX_ACTIONS) {
        let parsed = null;
        try { parsed = JSON.parse(body); } catch (e) { parsed = null; }
        const a = cleanAction(parsed);
        if (a) actions.push(a);
      }
      return '';
    });
    let pending = false;
    const open = text.search(/```action(?![\w-])/);
    if (open >= 0) { pending = true; text = text.slice(0, open); }
    return { text: text.replace(/\n{3,}/g, '\n\n').trim(), actions, pending };
  }

  // Turns what someone typed into a full international number, digits only (no +). Returns '' if it is not a phone number.
  // A 10-digit number gets the default country code (91 for India unless changed in Settings).
  function cleanNumber(raw, defaultCode) {
    if (typeof raw !== 'string' && typeof raw !== 'number') return '';
    let s = String(raw).trim();
    if (!s || /[A-Za-z@]/.test(s)) return '';
    const plus = s.startsWith('+');
    let d = s.replace(/\D/g, '');
    const cc = String(defaultCode == null ? '91' : defaultCode).replace(/\D/g, '') || '91';
    if (plus) return d.length >= 8 && d.length <= 15 ? d : '';
    if (d.startsWith('00')) { d = d.slice(2); return d.length >= 8 && d.length <= 15 ? d : ''; }
    // A leading 0 is a trunk prefix (as in 098765 43210 or 0412 345 678): drop it before adding the country code.
    if ((d.length === 11 || d.length === 10) && d.startsWith('0')) return cc + d.slice(1);
    if (d.length === 10) return cc + d;
    if (d.length > 10 && d.length <= 15) return d;
    return '';
  }

  function isEmail(s) {
    // No ? & , ; either: those could smuggle extra recipients or headers into a mail link.
    return typeof s === 'string' && /^[^\s@<>"?&,;]+@[^\s@<>"?&,;]+\.[^\s@<>"?&,;]{2,}$/.test(s.trim()) && s.trim().length <= 120;
  }

  // Finds a saved person by name. An exact match wins; otherwise the name must match exactly one person.
  function resolvePerson(name, people) {
    if (typeof name !== 'string' || !Array.isArray(people)) return null;
    const q = name.trim().toLowerCase();
    if (!q) return null;
    const named = people.filter((p) => p && typeof p.name === 'string' && p.name.trim());
    const exact = named.filter((p) => p.name.trim().toLowerCase() === q);
    if (exact.length) return exact[0];
    const starts = named.filter((p) => p.name.trim().toLowerCase().startsWith(q) || q.startsWith(p.name.trim().toLowerCase()));
    return starts.length === 1 ? starts[0] : null;
  }

  // Builds the link that opens the right app. `target` is a clean number (digits only) or an email address.
  // `apple` is true on iPhone, iPad and Mac, where the text-message link is written differently.
  // Returns '' when the link cannot be made (for example a call with no number).
  function buildLink(action, target, apple) {
    if (!action || !Object.prototype.hasOwnProperty.call(TYPES, action.type)) return '';
    const enc = encodeURIComponent;
    const text = action.text || '';
    if (action.type === 'email') {
      const to = isEmail(target) ? target.trim() : '';
      const q = [];
      if (action.subject) q.push('subject=' + enc(action.subject));
      if (text) q.push('body=' + enc(text));
      return 'mailto:' + enc(to).replace(/%40/g, '@') + (q.length ? '?' + q.join('&') : '');
    }
    const n = /^\d{8,15}$/.test(target || '') ? target : '';
    if (action.type === 'whatsapp') {
      // With no number, WhatsApp opens its own contact picker, so the user chooses who gets it.
      return 'https://wa.me/' + n + '?text=' + enc(text);
    }
    if (!n) return '';
    if (action.type === 'whatsapp_call') return 'https://wa.me/' + n;
    if (action.type === 'call') return 'tel:+' + n;
    if (action.type === 'message') return 'sms:+' + n + (apple ? '&' : '?') + 'body=' + enc(text);
    return '';
  }

  // iPhone one tap: the link that runs Parv AI's own Apple Shortcut, which calls or sends straight away.
  // Only for a phone call, a text or a WhatsApp message, and only with a full number (digits only, 8-15).
  // `back` is this page's address; the shortcut returns to it with pa=ok, pa=err or pa=cancel.
  const SHORTCUT_NAME = 'Parv AI Send';
  const ONE_TAP = { call: true, message: true, whatsapp: true };
  function buildShortcutLink(action, target, back) {
    if (!action || !ONE_TAP[action.type]) return '';
    if (!/^\d{8,15}$/.test(target || '')) return '';
    const text = typeof action.text === 'string' ? action.text.trim() : '';
    if (TYPES[action.type].needsText && !text) return '';
    if (typeof back !== 'string' || !/^https?:\/\//.test(back)) return '';
    const payload = { v: 1, type: action.type, to: '+' + target, digits: target };
    if (TYPES[action.type].needsText) payload.text = text;
    const enc = encodeURIComponent;
    const ret = (r) => enc(back + (back.indexOf('?') >= 0 ? '&' : '?') + 'pa=' + r);
    return 'shortcuts://x-callback-url/run-shortcut?name=' + enc(SHORTCUT_NAME) + '&input=text&text=' + enc(JSON.stringify(payload)) +
      '&x-success=' + ret('ok') + '&x-error=' + ret('err') + '&x-cancel=' + ret('cancel');
  }
  // Reads what the shortcut reported when it sent the user back: 'ok', 'err', 'cancel', or '' if nothing.
  function readReturn(search) {
    const m = /[?&]pa=(ok|err|cancel)(?:&|$)/.exec(typeof search === 'string' ? search : '');
    return m ? m[1] : '';
  }

  // The words read out for a reply: no code, no action blocks, no Markdown symbols.
  function speechText(src) {
    let t = extractActions(src).text;
    t = t.replace(/```[\s\S]*?(```|$)/g, ' (the code is on the screen) ');
    t = t.replace(/\$\$[\s\S]*?\$\$/g, ' (the formula is on the screen) ');
    t = t.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    t = t.replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, ' ').replace(/\|/g, ', ');
    t = t.replace(/^#{1,6}\s*/gm, '').replace(/^\s*>\s?/gm, '').replace(/^\s*[-*+]\s+/gm, '').replace(/[*_`~]+/g, '');
    return t.replace(/\s+/g, ' ').trim();
  }

  return { TYPES, MAX_ACTIONS, SHORTCUT_NAME, ONE_TAP, cleanAction, extractActions, cleanNumber, isEmail, resolvePerson, buildLink, buildShortcutLink, readReturn, speechText };
});
