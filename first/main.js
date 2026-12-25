// Version 0.4.0, the first one David said felt better, kept as it was so it can
// be played next to the new swings. Only the start and stop below are new, and
// its panel is gone. Delete this folder once a swing is chosen.
import { Run, STEP } from './run.js';
import { FEEL } from './feel.js';
import * as view from './draw.js';
import * as sound from './sound.js';

const canvas = document.getElementById('game');
const load = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
const store = (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage is off */ } };

let on = false; // whether this version is the one on screen
let between = () => {}; // called with whether the game is between runs
const feel = { ...FEEL };
let best = Number(load('swing.best.4')) || 0;

let run;
let state = 'ready'; // ready, play, paused, dead
let thumb = null; // the pointer that is holding
let last = 0;
let spare = 0; // time not yet simulated
let oldX = 0; // the ball one physics step ago
let oldY = 0;
let settle = 0; // seconds to keep drawing after a crash
let frame = 0;
let slowFrames = 0;
let frames = 0;

const fresh = () => {
  run = new Run(feel, Math.floor(Math.random() * 2 ** 32));
  run.tell = heard;
  view.resetView(run);
  spare = 0;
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
    spare += dt * feel.gameSpeed;
    while (spare >= STEP && !run.dead) {
      oldX = run.x;
      oldY = run.y;
      run.step();
      spare -= STEP;
    }
    if (run.dead) crashed();
    else sound.setWind(Math.min(1, run.speed / 4200));

    frames++;
    if (gap > 22) slowFrames++;
    if (frames === 120) {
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
  if (event === 'good') {
    view.glint(run);
    sound.good(Math.max(1, run.streak));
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
    store('swing.best.4', best);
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

canvas.addEventListener('pointerdown', (e) => {
  if (!on) return;
  e.preventDefault();
  sound.wake();
  if (thumb !== null) return;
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
document.addEventListener('visibilitychange', () => { if (on && document.hidden) pause(); });

const redraw = () => { if (!on) return; view.resize(); settle = 0.1; wakeLoop(); };
window.addEventListener('resize', redraw);

export const first = {
  start(tell) {
    on = true;
    between = tell;
    state = 'ready';
    thumb = null;
    fresh();
    redraw();
  },
  stop() {
    on = false;
    sound.setWind(0);
  },
  get run() { return run; },
  get state() { return state; },
};
