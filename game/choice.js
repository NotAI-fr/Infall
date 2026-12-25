// The versions to compare, in a row at the top between runs.
// choose(name) picks one; an unknown name picks the first.
export function setupChoice(names, chosen) {
  const row = document.getElementById('choice');
  const buttons = names.map((name) => {
    const button = document.createElement('button');
    button.id = `choose-${name}`;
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
