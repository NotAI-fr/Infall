// Ties it together: one thumb in, fixed physics steps, one drawing per frame.
import { Run, STEP } from './run.js';
import { Combo } from './combo.js';
import { FEEL, SHOWN, LABELS } from './feel.js';
import { setupPanel } from './panel.js';
import { setupChoice } from './choice.js';
import { Wardrobe } from './looks/index.js';
import { setupPicker } from './looks/picker.js';
import * as scene from './draw.js';
import * as plain from './plain.js';
import * as sound from './sound.js';

let view = scene; // or the bare one
const canvas = document.getElementById('game');
const load = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
const store = (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage is off */ } };

const feel = { ...FEEL }; // the panel changes these
const wardrobe = new Wardrobe(() => load('swing.looks.15'), (text) => store('swing.looks.15', text));
scene.setLook(wardrobe.look);
let version = '';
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
let slow = 0; // seconds of slow motion left, after breaking through
let beat = 0; // seconds to the next beat of the chaser
let slowFrames = 0;
let frames = 0;

const fresh = () => {
  run = new Run(feel, Math.floor(Math.random() * 2 ** 32));
  run.tell = heard;
  run.combo = new Combo(); // for the pictures; the run itself never looks at it
  view.resetView(run);
  spare = slow = beat = 0;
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
    slow = Math.max(0, slow - dt);
    spare += dt * feel.gameSpeed * (slow > 0 ? 0.4 : 1);
    beat -= dt;
    if (run.danger > 0.1 && beat <= 0) {
      sound.near(run.danger);
      beat = 0.95 - 0.6 * run.danger;
    }
    while (spare >= STEP && !run.dead) {
      oldX = run.x;
      oldY = run.y;
      run.step();
      spare -= STEP;
    }
    if (!feel.plain) wardrobe.check(run);
    if (run.dead) crashed();
    else if (feel.rush) sound.setWind(Math.min(1, run.dash / feel.windFull) ** 0.7 * (1 + 0.35 * Math.max(0, 1 - run.height / 500)), run.over); // louder close to the land
    else sound.setWind(Math.min(1, run.speed / 6500), run.over);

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
  if (event === 'burst') slow = 0.22;
  const { combo } = run, heardOf = feel.combo ? combo.hear(event, strength, run) : null;
  const note = feel.combo ? combo.note : undefined;
  if (event === 'good') {
    view.glint(run, strength);
    sound.good(run.pace, strength, note);
  } else if (event === 'razor') {
    view.razor(run, strength);
    sound.razor(strength);
  } else if (event !== 'crash') {
    view[event]?.(run, strength);
    sound[event](strength, run.skips, note);
  }
  if (heardOf?.hit) {
    scene.link?.(run, heardOf.hit);
    sound.link(heardOf.hit, combo);
  } else if (heardOf?.lost) {
    scene.broke?.(run, heardOf.lost);
    sound.broke(heardOf.lost);
  }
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
    store(`swing.best.13.${version}`, best);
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

const useTuning = setupPanel(feel, () => redraw(), () => adapt());
const picker = setupPicker(wardrobe, () => { scene.setLook(wardrobe.look); settle = 0.1; wakeLoop(); });
// A switch may have changed the view, or the land that is still to come.
function adapt() {
  if (!run) return;
  Object.assign(run.land, { drops: feel.drops, shapely: feel.shapely });
  const wanted = feel.plain ? plain : scene;
  if (wanted !== view) {
    view = wanted;
    view.resetView(run);
    redraw();
  }
  picker.show(state !== 'play' && !feel.plain);
}
// The choices show between runs only.
const choice = setupChoice(SHOWN, LABELS, (name) => {
  store('swing.choice.35', name);
  thumb = null;
  version = name;
  best = Number(load(`swing.best.13.${name}`)) || 0;
  useTuning(name);
  state = 'ready';
  fresh();
  adapt();
  redraw();
  between(true);
});
function between(yes) { choice.show(yes); picker.show(yes && !feel.plain); } // the bare view has no looks

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.wake();
  if (thumb !== null) return;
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
  // Not on a button chosen by keyboard, which Space presses.
  if (e.code !== 'Space' || e.repeat || e.target.tagName === 'BUTTON') return;
  e.preventDefault();
  sound.wake();
  press();
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') run.release(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const redraw = () => { view.resize(); settle = 0.1; wakeLoop(); };
window.addEventListener('resize', redraw);
// A clicked button lets go of the keyboard, so Space goes on playing.
window.addEventListener('click', (e) => { if (e.detail) document.activeElement?.blur(); });

canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
window.addEventListener('contextmenu', (e) => e.preventDefault());
choice.choose(load('swing.choice.35'));

// For the automatic browser check.
window.swing = { get run() { return run; }, get state() { return state; }, get seen() { return view.seen; }, wardrobe };
