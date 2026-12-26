// Optional questions after a session (tick box, or ?ratings=1). Off by default.
// DRAFT wording, not a validated scale: the items follow the open questions in SCIENTIFIC_FIDELITY_AUDIT.md. The investigator
// decides whether they are used, and how. No item names mindfulness, a control or a condition, and both conditions get the same ones.
// The answers go into the summary file as meta.ratings. An item that was left out is null, never 0.
export const VERSION = 'draft-1';
export const ITEMS = [
  { id: 'discomfort', q: 'How much nausea, dizziness or eye strain do you have right now?', lo: 'none', hi: 'severe' },
  { id: 'tension', q: 'How calm or tense do you feel right now?', lo: 'very calm', hi: 'very tense' },
  { id: 'pleasant', q: 'How pleasant was the experience?', lo: 'not at all', hi: 'very' },
  { id: 'unease', q: 'How unsafe or threatening did anything in the scene feel?', lo: 'not at all', hi: 'very' },
  { id: 'effort', q: 'How much effort did the person or the hands you watched seem to make?', lo: 'none', hi: 'a great deal', needsFigure: true },
  { id: 'clear', q: 'How easy was it to see what was happening in the scene?', lo: 'very hard', hi: 'very easy' },
  { id: 'presence', q: 'How much did you feel that you were in that place?', lo: 'not at all', hi: 'completely' },
  { id: 'sensible', q: 'How much sense did the exercise make to you?', lo: 'none', hi: 'a lot' },
];
export const CARE_FROM = 5;   // from this answer to "discomfort" on, the page asks the participant to tell the researcher

// box: the element to fill; done(result) is called once, with { version, status, scale, items, answeredS }
export function ask(box, { figure = true } = {}, done) {
  const items = ITEMS.filter(i => figure || !i.needsFigure), ans = Object.fromEntries(items.map(i => [i.id, null])), t0 = performance.now(); let open = true;
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const care = el('p', { className: 'care', hidden: true, textContent: 'Please tell the researcher now, stay seated and rest until it passes.' }); care.setAttribute('role', 'alert');
  const finish = status => { if (!open) return; open = false; box.hidden = true; box.replaceChildren(); done({ version: VERSION, status, scale: '0-10', items: status === 'answered' ? ans : Object.fromEntries(items.map(i => [i.id, null])), answeredS: +((performance.now() - t0) / 1000).toFixed(1) }); };
  const form = el('form', { className: 'ratings', noValidate: true }, el('h3', { textContent: 'A few questions about the last minutes', tabIndex: -1 }), el('p', { className: 'note', textContent: 'Choose a number from 0 to 10. There are no right answers, and you can leave out any question.' }),
    ...items.map(i => { const lg = el('legend', { textContent: i.q }), fs = el('fieldset', {}, lg), row = el('div', { className: 'scale' });
      for (let v = 0; v <= 10; v++) { const r = el('input', { type: 'radio', name: 'r_' + i.id, value: v }); r.setAttribute('aria-label', v + (v === 0 ? ', ' + i.lo : v === 10 ? ', ' + i.hi : '')); r.addEventListener('change', () => { ans[i.id] = v; if (i.id === 'discomfort') care.hidden = v < CARE_FROM; }); row.append(el('label', {}, r, el('span', { textContent: v }))); }
      fs.append(row, el('div', { className: 'ends' }, el('span', { textContent: '0 = ' + i.lo }), el('span', { textContent: '10 = ' + i.hi }))); if (i.id === 'discomfort') fs.append(care); return fs; }),
    el('div', { className: 'btns' }, el('button', { className: 'btn primary', type: 'submit', textContent: 'Save my answers' }), el('button', { className: 'btn quiet', type: 'button', textContent: 'Skip the questions', onclick: () => finish('skipped') })));
  form.addEventListener('submit', e => { e.preventDefault(); finish(Object.values(ans).some(v => v !== null) ? 'answered' : 'skipped'); });
  box.replaceChildren(form); box.hidden = false; form.querySelector('h3').focus({ preventScroll: true });
  return { close: () => finish('not answered') };   // a new session was started, or another one opened
}
