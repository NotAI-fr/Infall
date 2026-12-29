// The settings: volume, and under Advanced the feel sliders. Remembered on this device.
import { FEEL, LABELS, SLIDERS, SWITCHES, numbers, tune } from './feel.js';
import { VOLUMES, setVolume } from './sound.js';

const $ = (id) => document.getElementById(id);

function slider(box, name, range) {
  const label = document.createElement('label'), value = document.createElement('output'), input = document.createElement('input');
  Object.assign(input, { type: 'range', step: 5, ...range });
  label.append(name, value, input);
  $(box).append(label);
  return { label, value, input };
}

// Volume is the same in every version, so Reset and Copy leave it alone.
function setupVolume() {
  const key = 'swing.volume';
  let set = {};
  try { set = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* nothing saved */ }
  for (const { id, name, start } of VOLUMES) {
    const { value, input } = slider('volumes', name, { id, min: 0, max: 100 });
    const use = (level) => {
      value.textContent = level;
      setVolume(id, level);
    };
    input.value = Number.isFinite(set[id]) ? set[id] : start;
    use(Number(input.value));
    input.addEventListener('input', () => {
      set[id] = Number(input.value);
      use(set[id]);
      try { localStorage.setItem(key, JSON.stringify(set)); } catch { /* storage is off */ }
    });
  }
}

// changed() is called when a slider or switch was moved. Returns use(name), which loads a
// version with its sliders into feel, close(), which says whether it was open, and
// untouched(), whether all sliders are where they start.
export function setupPanel(feel, changed) {
  let set = {}; // the sliders that were moved, as { id: percentage },
  let on = {}; // and the switches, as { id: true or false }
  let undo = null; // [set, on] from before a reset
  let base = FEEL; // the numbers of this version, unchanged
  let version = '';
  const key = () => `swing.tune.${version === 'Fixed' ? 31 : 25}.${version}`; // a new number when 100 means something new
  const rows = SLIDERS.map(({ id, name, min, max, needs, not = [] }) => {
    const { label, value, input } = slider('sliders', name, { id, min, max });
    input.addEventListener('input', () => {
      set[id] = Number(input.value);
      undo = null;
      apply();
    });
    return { id, name, input, value, label, needs, not };
  });
  const boxes = SWITCHES.map(({ id, name, on: start }) => {
    const label = document.createElement('label'), input = document.createElement('input');
    Object.assign(input, { type: 'checkbox', id: `switch-${id}` });
    input.setAttribute('role', 'switch');
    label.append(name, input);
    $('switches').append(label);
    input.addEventListener('change', () => {
      on[id] = input.checked;
      undo = null;
      apply();
    });
    return { id, name, input, start };
  });
  setupVolume();
  const isOn = ({ id, start }) => on[id] ?? start;
  const at = (id) => set[id] ?? 100;

  function apply() {
    base = numbers(version, on);
    tune(feel, base, set);
    $('switches').hidden = version !== 'Mix';
    for (const box of boxes) box.input.checked = isOn(box);
    for (const { id, input, value, label, needs, not } of rows) {
      label.hidden = Boolean(needs && !base[needs]) || not.some((key) => base[key]);
      input.value = at(id);
      value.textContent = at(id);
    }
    $('reset').textContent = undo ? 'Undo' : 'Reset';
    $('copy').textContent = 'Copy';
    try { localStorage.setItem(key(), JSON.stringify({ ...set, on })); } catch { /* storage is off */ }
    changed();
  }

  $('reset').addEventListener('click', () => {
    [set, on, undo] = undo ? [...undo, null] : [{}, {}, [set, on]];
    apply();
  });
  $('copy').addEventListener('click', async () => {
    const list = rows.filter(({ label }) => !label.hidden).map(({ id, name }) => `${name} ${at(id)}`);
    if (version === 'Mix') for (const box of boxes) list.push(`${box.name} ${isOn(box) ? 'on' : 'off'}`);
    const text = `${LABELS[version] || version}: ${list.join(', ')}`;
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
    $('settings').setAttribute('aria-expanded', yes);
    if (yes) { $('panel').scrollTop = 0; $('advanced').open = false; }
  }
  $('settings').addEventListener('click', () => open($('panel').inert));
  $('done').addEventListener('click', () => open(false));

  const close = () => { const was = !$('panel').inert; if (was) open(false); return was; };
  function use(name) {
    version = name;
    set = {};
    on = {};
    undo = null;
    try {
      const saved = JSON.parse(localStorage.getItem(key())) || {};
      for (const { id, min, max } of SLIDERS) if (Number.isFinite(saved[id])) set[id] = Math.min(max, Math.max(min, saved[id]));
      for (const { id } of SWITCHES) if (typeof saved.on?.[id] === 'boolean') on[id] = saved.on[id];
    } catch { /* nothing saved */ }
    apply();
  }
  const untouched = () => Object.values(set).every((v) => v === 100) && !Object.keys(on).length;
  return { use, close, untouched };
}
