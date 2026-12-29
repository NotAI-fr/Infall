// The leaderboard, over the game between runs: the list, one run drawn like the end
// screen, and picking a name. It talks to the server through online.js only.
import * as online from './online.js';
import { drawCard } from './show.js';
import { ready } from './space.js';
import { HEAT } from './heat.js';

const $ = (id) => document.getElementById(id);
const make = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; };
export const nth = (n) => n.toLocaleString('en') + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const WRONG = {
  offline: 'The board can’t be reached right now.', taken: 'That name is taken.', letters: 'Only letters, numbers, spaces and . _ -',
  length: 'Between 2 and 14 letters.', wait: 'Too many tries. Wait a minute.', unknown: 'Your entry is no longer on the board.',
};
const wrong = (e) => WRONG[e.message] ?? 'That didn’t work. Try again.';

// counts(): whether runs count as the sliders are. closed(): the game goes on drawing.
export function setupBoard({ counts, closed }) {
  const { me } = online, page = $('board'), button = $('ranks'), turn = $('online');
  let shown = false, frame = 0, runs = [], naming = false, sure = false, asked = 0;

  const label = () => {
    button.hidden = !(shown && me.on);
    $('rank').textContent = me.rank ? nth(me.rank) : '';
    button.setAttribute('aria-label', me.rank ? `Leaderboard. You are ${nth(me.rank)}` : 'Leaderboard');
    turn.checked = me.on;
  };
  const isOpen = () => !page.inert;

  function form() {
    const on = naming || !me.key;
    $('naming').hidden = !on;
    $('why').textContent = me.key ? 'Your run stays.' : 'Your name and your best run go on the board. Nothing else is sent.';
    $('join').textContent = me.key ? 'Save' : 'Join';
    $('foot').hidden = on;
    sure = false;
    $('leave').textContent = 'Delete my entry';
  }
  function draw() {
    $('list').replaceChildren(...runs.map((run, i) => {
      const row = make('li'), b = make('button'), own = run.id === me.id;
      const ball = make('i');
      ball.style.setProperty('--hot', HEAT[run.marks.hot - 1] ?? '#8c8c8c');
      b.append(make('span', String(i + 1), 'place'), ball, make('span', run.name, 'name'), make('span', run.score.toLocaleString('en'), 'score'));
      if (own) { row.className = 'own'; b.setAttribute('aria-label', `You, ${nth(i + 1)}, ${run.score}`); }
      b.addEventListener('click', () => look(run, i + 1));
      row.append(b);
      return row;
    }));
    const at = runs.findIndex((r) => r.id === me.id) + 1;
    if (at && at !== me.rank) { me.rank = at; label(); }
  }
  function say(text, again = false) { $('note').textContent = text; $('retry').hidden = !again; }
  async function load() {
    const mine = ++asked;
    if (!runs.length) say('Loading');
    try {
      await online.sync();
      const got = await online.list();
      if (mine !== asked) return;
      runs = got;
      say(runs.length ? '' : 'Nobody is on the board yet.');
      draw();
    } catch (e) { if (mine === asked) say(wrong(e), true); }
    if (mine !== asked) return;
    if (!counts()) say(`${$('note').textContent} Runs with moved sliders don’t count. Reset is in Settings, under Advanced.`.trim(), !$('retry').hidden);
    label(); form();
  }

  function open() {
    naming = false;
    back();
    page.inert = false;
    page.classList.add('open');
    page.scrollTop = 0;
    form();
    load();
  }
  function close() {
    if (!isOpen()) return false;
    asked++;
    page.inert = true;
    page.classList.remove('open');
    cancelAnimationFrame(frame);
    document.activeElement?.blur();
    label();
    closed();
    return true;
  }

  // One run, the way its own end screen showed it.
  const canvas = $('run'), g = canvas.getContext('2d');
  let card = null;
  const looking = () => !canvas.hidden;
  function look(run, place) {
    ready();
    const { depth, hot, land } = run.marks;
    card = { t: 0, last: 0, name: run.name, under: place === 1 ? 'Best of all' : `${nth(place)} on the board`, score: run.score, marks: run.marks, land, space: true, hot, trace: [[0, 0, hot, depth]], line: 0 };
    canvas.hidden = $('back').hidden = false;
    canvas.setAttribute('aria-label', `${run.name}: ${run.score} points, world ${depth}, ${run.marks.fast} kilometres an hour, ${run.marks.combo} moves in a row, ${run.marks.time} seconds`);
    const it = card;
    online.line(run.id).then((trace) => { if (trace.length > 1) { it.trace = trace; it.from = it.t; if (card === it && !frame) go(); } }, () => { /* the numbers are there without it */ });
    go();
  }
  function go() { cancelAnimationFrame(frame); card.last = performance.now(); frame = requestAnimationFrame(paint); }
  function paint(now) {
    frame = 0;
    if (!card || !isOpen()) return;
    const w = innerWidth, h = innerHeight, sharp = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * sharp) || canvas.height !== Math.round(h * sharp)) { canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); }
    card.t += Math.min(0.05, Math.max(0, now - card.last) / 1000); card.last = now;
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
    g.globalAlpha = 1; g.fillStyle = '#050507'; g.fillRect(0, 0, w, h);
    drawCard(g, g, w, h, card, card.t, Math.min(1, card.t / 0.15), card.from === undefined ? 0 : card.t - card.from);
    if (card.t < 2.4 || card.t - (card.from ?? card.t) < 1.2 && card.from !== undefined) frame = requestAnimationFrame(paint);
  }
  function back() {
    const was = looking();
    canvas.hidden = $('back').hidden = true;
    card = null;
    cancelAnimationFrame(frame); frame = 0;
    return was;
  }
  window.addEventListener('resize', () => { if (card) go(); });

  button.addEventListener('click', open);
  $('shut').addEventListener('click', close);
  $('back').addEventListener('click', back);
  canvas.addEventListener('click', back);
  $('retry').addEventListener('click', load);
  $('rename').addEventListener('click', () => { naming = true; form(); $('name').value = me.name; $('name').focus(); });
  $('leave').addEventListener('click', async () => {
    if (!sure) { sure = true; $('leave').textContent = 'Delete it for good?'; return; }
    try { await online.leave(); } catch (e) { if (e.message !== 'unknown') { say(wrong(e)); form(); return; } }
    close();
  });
  $('naming').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('name').value.trim().replace(/ +/g, ' ').normalize('NFKC');
    $('join').disabled = true;
    $('fault').textContent = '';
    try {
      if (me.key) await online.rename(name); else await online.join(name);
      naming = false;
      $('name').blur();
      load();
    } catch (fault) { $('fault').textContent = wrong(fault); }
    $('join').disabled = false;
    label(); form();
  });
  turn.addEventListener('change', () => {
    if (online.turn(turn.checked)) online.sync().then(label);
    const first = turn.checked && !me.key;
    label();
    if (first) { document.getElementById('done').click(); $('name').value = ''; open(); $('name').focus(); }
  });
  label();
  online.sync().then(label);
  return {
    isOpen,
    esc: () => isOpen() && ((looking() && back()) || close()), // whether there was something to close
    show(yes) { shown = yes; label(); },
    ended(run) { if (run) online.keep(run); online.sync().then(label); },
  };
}
