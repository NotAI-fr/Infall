// The sliders. They work while the game runs, and are remembered on this device.
import { FEEL, SLIDERS, VERSIONS, tune } from './feel.js';

const $ = (id) => document.getElementById(id);

// resized() is called when the panel has taken or given back its part of the
// screen. Returns use(name), which loads a version with its sliders into feel.
export function setupPanel(feel, resized) {
  let set = {}; // the sliders that were moved, as { id: percentage }
  let undo = null; // the same from before a reset
  let base = FEEL; // the numbers of this version, unchanged
  let version = '';
  const key = () => `swing.tune.25.${version}`;
  const rows = SLIDERS.map(({ id, name, min, max, needs }) => {
    const label = document.createElement('label'), value = document.createElement('output'), input = document.createElement('input');
    Object.assign(input, { type: 'range', id, min, max, step: 5 });
    label.append(name, value, input);
    $('sliders').append(label);
    input.addEventListener('input', () => {
      set[id] = Number(input.value);
      undo = null;
      apply();
    });
    return { id, name, input, value, label, needs };
  });
  const at = (id) => set[id] ?? 100;

  function apply() {
    tune(feel, base, set);
    for (const { id, input, value, label, needs } of rows) {
      label.hidden = Boolean(needs && !base[needs]);
      input.value = at(id);
      value.textContent = at(id);
    }
    $('reset').textContent = undo ? 'Undo' : 'Reset';
    $('copy').textContent = 'Copy';
    try { localStorage.setItem(key(), JSON.stringify(set)); } catch { /* storage is off */ }
  }

  $('reset').addEventListener('click', () => {
    [set, undo] = undo ? [undo, null] : [{}, set];
    apply();
  });
  $('copy').addEventListener('click', async () => {
    const text = `${version}: ${rows.filter(({ label }) => !label.hidden).map(({ id, name }) => `${name} ${at(id)}`).join(', ')}`;
    try { await navigator.clipboard.writeText(text); } catch {
      // The older way, for where the first is not allowed.
      const field = document.createElement('textarea');
      field.value = text;
      $('panel').append(field);
      field.select();
      const done = document.execCommand('copy');
      field.remove();
      if (!done) { $('copy').textContent = 'Not allowed'; return; }
    }
    $('copy').textContent = 'Copied';
  });

  function open(yes) {
    $('panel').classList.toggle('open', yes);
    $('panel').inert = !yes;
    $('tune').setAttribute('aria-expanded', yes);
    $('game').style.height = yes ? `calc(100% - ${$('panel').offsetHeight}px)` : '';
    resized();
  }
  $('tune').addEventListener('click', () => open($('panel').inert));
  $('done').addEventListener('click', () => open(false));

  return function use(name) {
    version = name;
    base = { ...FEEL, ...VERSIONS[name] };
    set = {};
    undo = null;
    try {
      const saved = JSON.parse(localStorage.getItem(key())) || {};
      for (const { id, min, max } of SLIDERS) if (Number.isFinite(saved[id])) set[id] = Math.min(max, Math.max(min, saved[id]));
    } catch { /* nothing saved */ }
    apply();
  };
}
