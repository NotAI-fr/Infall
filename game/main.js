// Ties it together: one thumb in, fixed physics steps, one drawing per frame.
import { newRun, STEP } from './run.js';
import { loadFeel, setupPanel } from './panel.js';
import * as view from './draw.js';
import * as sound from './sound.js';

const canvas = document.getElementById('game');
const picks = [...document.querySelectorAll('#pick button')];
const load = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
const store = (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage is off */ } };

let mode = load('swing.mode') === 'slopes' ? 'slopes' : 'rope';
let feel;
let best = 0;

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
  run = newRun(mode, feel, Math.floor(Math.random() * 2 ** 32));
  run.tell = heard;
  view.resetView(run);
  spare = 0;
  oldX = run.x;
  oldY = run.y;
};

function wakeLoop() {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(now) {
  frame = 0;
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
  } else if (event === 'bad') {
    view.jolt(4 + 10 * strength);
    sound.bad();
  } else if (event !== 'crash') sound[event](strength);
}

function setState(next) {
  state = next;
  document.body.classList.toggle('playing', state === 'play');
}

function crashed() {
  setState('dead');
  settle = 0.5;
  view.jolt(12);
  sound.crash();
  sound.setWind(0);
  if (run.score > best) {
    best = run.score;
    store(`swing.best.3.${mode}`, best);
  }
}

function pause() {
  if (state !== 'play') return;
  setState('paused');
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
  setState('play');
  run.press();
  wakeLoop();
}

const openPanel = setupPanel(() => {
  if (state === 'ready') fresh(); // so a new start speed shows
  settle = 0.1;
  wakeLoop();
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.wake();
  if (thumb !== null) return;
  if (e.clientY < 90 && Math.abs(e.clientX - window.innerWidth / 2) < 80) { // the score
    pause();
    openPanel(mode, feel);
    return;
  }
  thumb = e.pointerId;
  press();
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (e) => {
    sound.wake();
    if (e.pointerId !== thumb) return;
    thumb = null;
    run.release();
  });
}
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.repeat || e.target !== document.body) return;
  e.preventDefault();
  sound.wake();
  press();
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') run.release(); });
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const redraw = () => { view.resize(); settle = 0.1; wakeLoop(); };
window.addEventListener('resize', redraw);

// Switches between the two versions. The buttons show only between runs.
function choose(next) {
  mode = next;
  store('swing.mode', mode);
  feel = loadFeel(mode);
  best = Number(load(`swing.best.3.${mode}`)) || 0;
  for (const b of picks) b.setAttribute('aria-pressed', b.value === mode);
  fresh();
  setState('ready');
  settle = 0.1;
  wakeLoop();
}
for (const b of picks) b.addEventListener('click', () => choose(b.value));

choose(mode);
redraw();

// For the automatic browser check.
window.swing = { get run() { return run; }, get state() { return state; } };
