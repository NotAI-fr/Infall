// One button between runs, which opens the looks. Locked ones say how to earn them.
import { LOOKS } from './index.js';

export function setupPicker(wardrobe, changed) {
  const opener = document.getElementById('look');
  const sheet = document.getElementById('looks');
  const rows = LOOKS.map(({ id, name, how }) => {
    const button = document.createElement('button');
    button.id = `look-${id}`;
    const note = document.createElement('small');
    button.append(name, note);
    button.addEventListener('click', () => {
      if (!wardrobe.wear(id)) return;
      refresh();
      changed();
    });
    sheet.append(button);
    return { id, how, button, note };
  });
  function refresh() {
    const { name } = LOOKS.find((l) => l.id === wardrobe.on);
    opener.textContent = wardrobe.fresh.size ? 'New look earned' : `Look: ${name}`;
    for (const { id, how, button, note } of rows) {
      const has = wardrobe.has(id);
      button.setAttribute('aria-pressed', wardrobe.on === id);
      button.setAttribute('aria-disabled', !has);
      note.textContent = !has ? how : wardrobe.fresh.has(id) ? 'New' : wardrobe.on === id ? 'On' : '';
    }
  }
  const open = (yes) => {
    sheet.classList.toggle('open', yes);
    sheet.inert = !yes;
    opener.setAttribute('aria-expanded', yes);
  };
  opener.addEventListener('click', () => open(sheet.inert));
  return {
    show(yes) { // between runs only
      if (yes) refresh(); else open(false);
      opener.inert = !yes;
    },
  };
}
