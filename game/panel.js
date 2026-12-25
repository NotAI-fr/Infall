// Hidden tuning panel. Changes apply at once and are remembered on this device.
import { FEEL, SLIDERS } from './feel.js';

const KEY = 'swing.feel.11';
const $ = (id) => document.getElementById(id);
const show = (s, v) => String(Number(v.toFixed((String(s.step).split('.')[1] || '').length)));

export function loadFeel() {
  const feel = { ...FEEL };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const s of SLIDERS) {
      if (Number.isFinite(saved[s.key])) feel[s.key] = Math.min(s.max, Math.max(s.min, saved[s.key]));
    }
  } catch { /* nothing saved */ }
  return feel;
}

// Returns a function that opens the panel.
export function setupPanel(feel, onClose) {
  let undo = null; // the numbers from before a reset
  const rows = SLIDERS.map((s) => {
    const label = document.createElement('label');
    const value = document.createElement('output');
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', id: s.key, min: s.min, max: s.max, step: s.step });
    label.append(s.name, value, input);
    $('sliders').append(label);
    input.addEventListener('input', () => { feel[s.key] = Number(input.value); undo = null; refresh(); save(); });
    return { s, input, value };
  });

  function refresh() {
    for (const { s, input, value } of rows) {
      input.value = feel[s.key];
      value.textContent = show(s, feel[s.key]);
    }
    $('reset').textContent = undo ? 'Undo reset' : 'Reset';
    $('copy').textContent = 'Copy';
  }
  // Only changed numbers are saved, so later improvements to feel.js still arrive.
  function save() {
    const changed = {};
    for (const { s } of rows) if (feel[s.key] !== FEEL[s.key]) changed[s.key] = feel[s.key];
    try { localStorage.setItem(KEY, JSON.stringify(changed)); } catch { /* storage is off */ }
  }

  $('reset').addEventListener('click', () => {
    const before = { ...feel };
    for (const { key } of SLIDERS) feel[key] = (undo || FEEL)[key];
    undo = undo ? null : before;
    refresh();
    save();
  });
  $('copy').addEventListener('click', async () => {
    const text = rows.map(({ s }) => `${s.name}: ${show(s, feel[s.key])}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      $('copy').textContent = 'Copied';
    } catch { $('copy').textContent = 'Copy failed'; }
  });
  $('done').addEventListener('click', () => {
    $('panel').classList.remove('open');
    $('panel').inert = true;
    onClose();
  });

  return () => {
    undo = null;
    refresh();
    $('panel').inert = false;
    $('panel').classList.add('open');
  };
}
