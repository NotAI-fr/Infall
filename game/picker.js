// The two rows of choices between runs.
import { LOOKS } from './looks/index.js';

// The swings to compare. choose(name) picks one; an unknown name picks the first.
export function setupSwings(names, chosen) {
  const row = document.getElementById('swings');
  const buttons = names.map((name) => {
    const button = document.createElement('button');
    button.id = `swing-${name}`;
    button.textContent = name;
    button.addEventListener('click', () => choose(name));
    row.append(button);
    return button;
  });
  function choose(wanted) {
    const name = names.includes(wanted) ? wanted : names[0];
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', names[i] === name));
    chosen(name);
  }
  return { choose, show(yes) { row.inert = !yes; } };
}

// The looks. Locked ones say how to earn them.
export function setupPicker(wardrobe, changed) {
  const row = document.getElementById('looks');
  const buttons = LOOKS.map(({ look, how }) => {
    const button = document.createElement('button');
    button.id = `look-${look.id}`;
    const name = document.createElement('span');
    name.textContent = look.name;
    const note = document.createElement('small');
    button.append(name, note);
    button.addEventListener('click', () => { if (wardrobe.wear(look.id)) { refresh(); changed(); } });
    row.append(button);
    return { button, note, id: look.id, how };
  });
  function refresh() {
    for (const { button, note, id, how } of buttons) {
      const open = wardrobe.has(id);
      button.setAttribute('aria-pressed', wardrobe.on === id);
      button.setAttribute('aria-disabled', !open);
      note.textContent = !open ? how : wardrobe.fresh.has(id) ? 'Unlocked' : wardrobe.on === id ? 'On' : 'Tap to use';
    }
  }
  return {
    show(yes) { refresh(); row.inert = !yes; },
  };
}
