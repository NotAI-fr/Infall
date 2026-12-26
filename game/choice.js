// The versions to compare, in a row at the top between runs.
// labels: { name: text } where the button says something else.
// choose(name) picks one; an unknown name picks the first.
export function setupChoice(names, labels, chosen) {
  const row = document.getElementById('choice');
  const buttons = names.map((name) => {
    const button = document.createElement('button');
    button.id = `choose-${name}`;
    button.textContent = labels[name] || name;
    button.addEventListener('click', () => choose(name));
    row.append(button);
    return button;
  });
  function choose(wanted) {
    const name = names.includes(wanted) ? wanted : names[0];
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', names[i] === name));
    chosen(name);
  }
  row.hidden = names.length < 2; // nothing to choose
  return { choose, show(yes) { row.inert = !yes; } };
}
