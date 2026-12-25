// Ties it together: one thumb in, fixed physics steps, one drawing per frame.
import { Run, STEP } from './run.js';
import { SHAPES } from './feel.js';
import { loadFeel, setupPanel } from './panel.js';
import * as view from './draw.js';
import * as sound from './sound.js';
import { Wardrobe } from './looks/index.js';
import { setupPicker, setupSwings } from './picker.js';
import { first } from '../first/main.js';

const canvas = document.getElementById('game');
const load = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
const store = (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage is off */ } };

const feel = loadFeel();
const wardrobe = new Wardrobe(() => load('swing.looks'), (text) => store('swing.looks', text));
view.setLook(wardrobe.look);
let best = 0;
let on = true; // false while the first version is being played

const setShape = (name) => {
  feel.shape = name;
  Object.assign(feel, SHAPES[name]);
  best = Number(load(`swing.best.11.${name}`)) || 0;
};
setShape(Object.keys(SHAPES)[0]);

let run;
let state = 'ready'; // ready, play, paused, dead
let thumb = null; // the pointer that is holding
let last = 0;
let spare = 0; // time not yet simulated
let oldX = 0; // the ball one physics step ago
let oldY = 0;
let tempo = 1; // dips for a moment when breaking through
let settle = 0; // seconds to keep drawing after a crash
let frame = 0;
let slowFrames = 0;
let frames = 0;

const fresh = () => {
  run = new Run(feel, Math.floor(Math.random() * 2 ** 32));
  run.tell = heard;
  view.resetView(run);
  spare = 0;
  tempo = 1;
  oldX = run.x;
  oldY = run.y;
};

function wakeLoop() {
  if (frame || !on) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(now) {
  frame = 0;
  if (!on) return;
  const gap = Math.max(0, now - last);
  const dt = Math.min(0.05, gap / 1000);
  last = now;

  if (state === 'play') {
    tempo += (1 - tempo) * (1 - Math.exp(-dt * 4));
    spare += dt * feel.gameSpeed * tempo;
    while (spare >= STEP && !run.dead) {
      oldX = run.x;
      oldY = run.y;
      run.step();
      spare -= STEP;
    }
    wardrobe.check(run);
    if (run.dead) crashed();
    else sound.setWind(Math.min(1, run.speed / 7000), run.fire.level);

    if (tempo > 0.95) { // one heavy moment should not lower the detail for good
      frames++;
      if (gap > 22) slowFrames++;
    }
    if (frames >= 120) {
      if (slowFrames > 30) view.lowerDetail();
      frames = slowFrames = 0;
    }
  } else settle -= dt;

  // Draw between the last two physics steps, so motion is even at any frame rate.
  const part = run.dead ? 1 : spare / STEP;
  view.draw(run, oldX + (run.x - oldX) * part, oldY + (run.y - oldY) * part, dt, state, best);
  if (state === 'play' || settle > 0) frame = requestAnimationFrame(tick);
}

// What the run reports, turned into sound, vibration and pictures.
function heard(event, strength) {
  if (event === 'good' || event === 'bank') {
    view.glint(run, event === 'bank' ? 1.6 : 0.6 + 0.8 * strength);
    sound[event](run.fire.heat);
  } else if (event === 'ignite' || event === 'stronger') {
    view.glint(run, 2.2);
    view.jolt(8 + 5 * run.fire.level);
    sound.ignite(run.fire.level);
  } else if (event === 'scrape' || event === 'touch') {
    view.grind(run, strength);
    if (event === 'scrape') view.jolt(5 * strength);
    sound.scrape(strength);
  } else if (event === 'weak' || event === 'bump') {
    if (event === 'bump') view.jolt(9);
    sound[event]();
  } else if (event === 'weaker' || event === 'out') {
    sound.cool();
  } else if (event === 'open') {
    view.glint(run, 0.8);
    sound.good();
  } else if (event === 'floor') {
    view.newFloor(run);
    view.glint(run, 2.5);
    view.jolt(22);
    sound.floor(run.floor.number);
    tempo = 0.12;
    oldY = run.y;
  } else if (event === 'burst') {
    view.glint(run, 1.5);
    view.jolt(16);
    sound.burst();
  } else if (event !== 'crash') sound[event](strength);
}

function crashed() {
  between(true);
  state = 'dead';
  settle = 0.5;
  view.jolt(12);
  sound.crash();
  sound.setWind(0);
  if (run.score > best) {
    best = run.score;
    store(`swing.best.11.${feel.shape}`, best);
  }
}

function pause() {
  if (state !== 'play') return;
  state = 'paused';
  between(true);
  thumb = null;
  run.release();
  sound.setWind(0);
  wakeLoop();
}

function press() {
  if (state === 'dead') {
    if (settle > 0.25) return; // a press meant for the lost run
    fresh();
  }
  state = 'play';
  between(false);
  run.press();
  wakeLoop();
}

const picker = setupPicker(wardrobe, () => {
  view.setLook(wardrobe.look);
  settle = 0.1;
  wakeLoop();
});

// The choices show between runs only.
function between(yes) {
  swings.show(yes);
  picker.show(yes && on);
}
const swings = setupSwings([...Object.keys(SHAPES), 'Earlier'], (name) => {
  store('swing.shape.11', name);
  thumb = null;
  first.stop();
  on = name !== 'Earlier';
  if (on) {
    setShape(name);
    fresh();
    state = 'ready';
    redraw();
  } else first.start(between);
  between(true);
});

const openPanel = setupPanel(feel, () => {
  if (state === 'ready') fresh(); // so a new start speed shows
  settle = 0.1;
  wakeLoop();
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!on) return;
  sound.wake();
  if (thumb !== null) return;
  if (e.clientY < 90) { // the top of the screen
    pause();
    openPanel();
    return;
  }
  thumb = e.pointerId;
  press();
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (e) => {
    if (!on) return;
    sound.wake();
    if (e.pointerId !== thumb) return;
    thumb = null;
    run.release();
  });
}
window.addEventListener('keydown', (e) => {
  if (!on || e.code !== 'Space' || e.repeat || e.target !== document.body) return;
  e.preventDefault();
  sound.wake();
  press();
});
window.addEventListener('keyup', (e) => { if (on && e.code === 'Space') run.release(); });
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (on && document.hidden) pause(); });

const redraw = () => { if (!on) return; view.resize(); settle = 0.1; wakeLoop(); };
window.addEventListener('resize', redraw);

fresh();
redraw();
swings.choose(load('swing.shape.11'));

// For the automatic browser check.
window.swing = { get run() { return on ? run : first.run; }, get state() { return on ? state : first.state; }, wardrobe };
