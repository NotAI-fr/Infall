// The row of looks between runs. Locked ones say how to earn them.
import { LOOKS } from './looks/index.js';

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
    show() { refresh(); row.inert = false; },
    hide() { row.inert = true; },
  };
}
