// Ties it together: one thumb in, fixed physics steps, one drawing per frame.
import { Run, STEP } from './run.js';
import { Clock } from './clock.js';
import { FEEL, SHOWN, LABELS } from './feel.js';
import { setupPanel } from './panel.js';
import { setupChoice } from './choice.js';
import { Wardrobe } from './looks/index.js';
import { setupPicker } from './looks/picker.js';
import { setupUpdate } from './update.js';
import { setupBoard } from './board.js';
import * as scene from './draw.js';
import * as plain from './plain.js';
import * as show from './show.js';
import * as dive from './dive.js';
import * as pausing from './pause.js';
import { about, worldOf } from './space.js';
import * as sound from './sound.js';

let view = scene; // or the bare one
const canvas = document.getElementById('game');
const load = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
const store = (name, value) => { try { localStorage.setItem(name, value); } catch { /* storage is off */ } };

// The main game was called Endless up to 0.57.3 and Close up to 0.61.1 and Loose up to 0.63.0 and Events up to 0.80.0: its best score and sliders go on in Winds.
for (const [was, now] of [['Endless', 'Close'], ['Close', 'Loose'], ['Loose', 'Events'], ['Events', 'Winds']]) {
  for (const key of ['swing.best.13.', 'swing.tune.25.']) if (load(key + now) === null && load(key + was) !== null) store(key + now, load(key + was));
}

const feel = { ...FEEL }; // the panel changes these
const wardrobe = new Wardrobe(() => load('swing.looks.15'), (text) => store('swing.looks.15', text));
scene.setLook(wardrobe.look);
// What this phone could play in last time. A step better is tried once a week and not at every start, as finding out costs a stuttering minute.
const keepDetail = () => store('swing.detail.2', JSON.stringify([scene.detailNow(), Date.now()]));
const [detail = 0, tried = 0] = JSON.parse(load('swing.detail.2') || '[]');
if (detail) { const again = Date.now() - tried > 7 * 864e5; scene.startDetail(detail, again); if (again) keepDetail(); }
let version = '';
let best = 0;

let run;
let state = 'ready'; // ready, dive, play, paused, dead
let was = ''; // what the pause interrupted: play or dive
let thumb = null; // the pointer that is holding
let since = 0; // when it came down, if that was in a run
let second = null; // another finger beside it, and
let rests = 0; // the timer that tells whether it stays there
const clock = new Clock();
let passed = 0; // seconds of play since the last picture
let spare = 0; // time not yet simulated
let oldX = 0; // the ball one physics step ago
let oldY = 0;
let settle = 0; // seconds to keep drawing after a crash
let frame = 0;
let slow = 0; // seconds of slow motion left, after breaking through
let beat = 0; // seconds to the next beat of the chaser
let slowFrames = 0;
let frames = 0;
let heavy = false; // this phone needs fewer pixels
let down = false; // a thumb or the space bar
let kept = null; // a touch from while time was slow, until the ball can use it
let letGo = 0; // when a kept tap ends, in the time of the run
let fair = false; // whether this run counts for the leaderboard: the game as it is, with no slider moved
let power = 0; // how hard the start was driven
let top = Number(load('swing.top')) || 1; // the hottest stage so far: the ball waits in its colour
// The deepest world so far, for the title. Before 0.60 only the lands that were named were kept.
const known = JSON.parse(load('swing.known.1') || '[]');
dive.title.deepest = Number(load('swing.deepest')) || Math.max(1, ...known.filter((id) => id.startsWith('land ')).map((id) => ({ orbit: 4, hole: 5 })[worldOf(id.slice(5))] ?? 1));
show.remember(known, (list) => store('swing.known.1', JSON.stringify(list)));

const LANDS = { shelves: 'Gentle climbs. Good for quick skips.', steps: 'Big drops. Good for throws.', basins: 'Deep bowls. Good for low swings.' };
const TUNNELS = { open: ['High wind', 'It opens at the land. Skip there, back up into it.'], hooked: ['High wind', 'Hold low in it to swing, high in it to throw.'], boost: ['Boost', 'Low and bright: swing through. Steep and bright: throw.'], broken: ['Gaps', 'Cross them without touching the land.'], rapids: ['Rush', 'Narrow and fast. Throw early.'] };
const EVENTS = { roof: ['Low roof', 'Fly in the arches. Be low between them.'], wind: ['High wind', 'Skip up into it. Throw where it drops.'], collapse: ['Collapse', 'Stay low and outrun it.'] };
const fresh = () => {
  run = new Run(feel, Math.floor(Math.random() * 2 ** 32));
  run.tell = heard;
  power = 0; kept = null; letGo = 0;
  show.fresh(); show.clearNotes();
  view.resetView(run);
  spare = slow = beat = 0;
  oldX = run.x;
  oldY = run.y;
};

function wakeLoop() {
  if (frame) return;
  clock.start(performance.now());
  passed = 0;
  frame = requestAnimationFrame(tick);
}

// Plays on by this many seconds.
function advance(dt) {
  if (run.dead || !dt) return;
  passed += dt;
  slow = Math.max(0, slow - dt);
  spare += dt * feel.gameSpeed * (slow > 0 ? 0.4 : 1) * show.pass(dt, run, down) * pausing.pass(dt);
  beat -= dt;
  if (run.danger > 0.1 && beat <= 0) {
    sound.near(run.danger);
    beat = 0.95 - 0.6 * run.danger;
  }
  while (spare >= STEP && !run.dead) {
    oldX = run.x;
    oldY = run.y;
    hand();
    run.step();
    spare -= STEP;
  }
}
// Plays on until a touch, so it counts from the moment the thumb came down or up,
// however late the last picture was. Whether the run is still on.
function reach(when) {
  if (state === 'play' && frame) advance(clock.touch(when, performance.now()));
  return !(state === 'play' && run.dead);
}

function tick(now) {
  frame = 0;
  let dt = clock.frame(now);

  if (state === 'play') {
    advance(dt);
    dt = passed;
    passed = 0;
    if (!feel.plain) wardrobe.check(run);
    if (run.stage > top) { top = run.stage; store('swing.top', top); }
    if (show.diving() && run.hooked && run.vy > 0) show.touched(); // held on: the swing carries it in
    show.note(run);
    if (run.dead) crashed();
    else sound.live(run);

    if (!show.speaks()) frames++;
    if (clock.gap > 20 && !show.speaks()) slowFrames++;
    if (frames === 60) {
      if (slowFrames > 5) heavy = true;
      frames = slowFrames = 0;
    }
    if (heavy && !run.held && run.vy > 0 && run.height > 500) { // it takes a moment, so never near a landing
      heavy = false;
      if (view.lowerDetail() && view === scene) keepDetail();
    }
  } else settle -= dt;
  if (state === 'paused') {
    if (pausing.step(dt, down)) goOn(now);
    dt = 0; // the picture stands still
  }
  const scenery = state === 'paused' ? was : state;
  if (!feel.plain && (scenery === 'ready' || scenery === 'dive')) { // above the clouds
    const through = state === 'dive' ? dive.step(dt, down) : null;
    if (through === null) {
      view.drawDive(dt, best);
      if (board.isOpen()) return; // it covers all of this
      if (state !== 'paused' || pausing.counting() || !pausing.settled()) frame = requestAnimationFrame(tick);
      return;
    }
    begin(through);
  }

  // Draw between the last two physics steps, so motion is even at any frame rate.
  const part = run.dead ? 1 : spare / STEP;
  view.draw(run, oldX + (run.x - oldX) * part, oldY + (run.y - oldY) * part, dt, view === scene ? scenery : state, best);
  if (state === 'play' || (state === 'paused' && (pausing.counting() || !pausing.settled())) || settle > 0 || (state === 'dead' && !feel.plain && !show.settled())) frame = requestAnimationFrame(tick);
}

// What the run reports, turned into sound, vibration and pictures.
function heard(event, strength, heardOf) { // heardOf: what it did to the combo
  if (event === 'burst') slow = 0.22;
  if (event === 'snap' && !feel.space) slow = 0.22; // time hangs between the tear and the smash
  if (event === 'smash' && !feel.space) slow = 0.12; // in space show.js says how time runs
  const { combo } = run;
  if (event === 'omen') { const { kind, tunnel } = run.land.event, [title, line] = TUNNELS[tunnel] || EVENTS[kind]; show.say({ id: TUNNELS[tunnel] ? `tunnel ${tunnel}` : kind === 'wind' ? 'event ride' : `event ${kind}`, title, line, icon: kind }); }
  if (event === 'charged') show.say({ id: 'charged', once: true, title: 'Break through', line: 'Hold from high up. Don’t let go.', icon: 'through' });
  if (event === 'ignite' && run.stage === 4) show.say({ id: 'awake', once: true, title: 'Awake', line: 'The fastest you can be. A miss ends it.', icon: 'awake' });
  if (event === 'good') {
    view.glint(run, strength);
    sound.good(strength);
  } else if (event === 'razor') {
    view.razor(run, strength);
    sound.razor(strength);
  } else if (event !== 'crash') {
    view[event]?.(run, strength);
    sound[(feel.space && { snap: 'drawn', smash: 'through' }[event]) || event](strength);
  }
  if (event === 'smash' || event === 'deeper') queueMicrotask(() => { if (run.depth > dive.title.deepest) store('swing.deepest', dive.title.deepest = run.depth); });
  if (event === 'smash') queueMicrotask(() => { const { name } = run.land, place = feel.space ? about(name) : { name: name[0].toUpperCase() + name.slice(1), line: LANDS[name] }; show.say({ id: `land ${name}`, title: place.name, over: `${feel.space ? 'World' : 'Land'} ${run.depth}`, line: place.line, icon: 'land', now: true, plain: feel.space }); });
  if (['skip', 'good', 'tumble', 'scrape', 'razor'].includes(event) && show.touched()) { // the first landing
    if (event === 'skip' && run.combo) { run.combo.sum += 1 + 2 * power; }
    if (event === 'tumble' || event === 'scrape') queueMicrotask(() => dive.mend(run));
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
  if (!feel.plain) {
    let had = null;
    try { had = JSON.parse(load('swing.marks.1')); } catch { /* not readable: as if there were none */ }
    show.finish(run, best, had);
    const now = show.marks(run);
    if (fair) board.ended(show.card(run));
    store('swing.marks.1', JSON.stringify(Object.fromEntries(Object.entries(now).map(([key, v]) => [key, Math.max(v, had?.[key] ?? 0)]))));
  }
  if (run.score > best) {
    best = run.score;
    store(`swing.best.13.${version}`, best);
  }
}

function begin(much) { // out of the clouds, into the game
  power = much;
  fair = counts();
  dive.through();
  view.resetView(run, feel.space ? 1 : 0); // it brings its light along
  dive.enter(run, much, down);
  oldX = run.x; oldY = run.y;
  show.land(!feel.space);
  state = 'play';
}
function leap(again) { // from a touch to the clouds
  view.still?.(false); // here, where nothing has to be timed yet
  view.resetDive();
  dive.drop(again);
  state = 'dive';
  between(false);
  sound.hurl(0.6);
  wakeLoop();
}

// Touches made while time is slow cannot be timed, so they wait here. A tap skips at
// the next landing, a hold that lasts begins once time runs again.
function hand() {
  if (letGo && run.time >= letGo) { letGo = 0; if (!down) run.release(); }
  if (!kept || run.held) return;
  const use = () => { run.press(); if (kept.up) letGo = run.time + 0.05; kept = null; };
  if (!kept.closing && (run.skid > 0 || (run.vy < 0 && run.height < 900 && run.landing(0.03)?.time < 0.014))) return use();
  if (!kept.up && performance.now() - kept.at > 180 && show.speed() > 0.6) return use();
  if (kept.up && show.since() > 1.5) kept = null;
}

// own: the player asked for it. Otherwise something came in between.
function pause(own = false) {
  alone();
  if (state === 'paused') {
    if (pausing.counting()) { pausing.stop(); between(true); wakeLoop(); }
    return;
  }
  if (state !== 'play' && state !== 'dive') return;
  if (own) store('swing.paused.1', 'yes');
  if (state === 'play') {
    // Fingers that only came down to pause are not a move: they were a tap. A hold
    // from before stays, and waits for your thumb.
    if (letGo || (own && run.held && performance.now() - since < 260)) run.release();
  }
  was = state;
  state = 'paused';
  thumb = kept = null;
  letGo = 0;
  down = false;
  const hint = own || load('swing.paused.1') ? '' : matchMedia('(pointer: coarse)').matches ? 'Tap with two fingers to pause any time' : 'Esc pauses any time';
  pausing.begin(was === 'play' ? run : null, hint);
  between(true);
  sound.quiet();
  wakeLoop();
}
function comeBack() { // from a touch to the run
  if (pausing.counting()) return;
  pausing.count(was === 'play' ? run : null);
  between(false);
  wakeLoop();
}
function goOn(now) {
  state = was;
  pausing.end(state === 'play');
  clock.start(now);
  passed = 0;
  if (state !== 'play') return;
  if (run.held && !down) run.release();
  else if (down && !run.held) run.press();
}

// Two fingers pause. A thumb that comes down just before the other lifts does not:
// the second one has to come with the first, to stay beside it, or to leave before it.
function beside(e) {
  if (second !== null || !since || (state !== 'play' && state !== 'dive')) return;
  if (e.timeStamp - since < 80) return pause(true);
  second = e.pointerId;
  rests = setTimeout(() => pause(true), 120);
}
function alone() { clearTimeout(rests); second = null; }

function lift(when) {
  if (state === 'paused') return; // the run waits as it was
  if (!reach(when)) return;
  if (kept) { if (kept.closing) kept = null; else kept.up = true; } else if (!letGo && (run.held || state === 'play')) run.release();
}

function press(when) {
  if (state === 'paused') return comeBack();
  if (!reach(when)) return; // meant for the run that just ended
  const said = state === 'play' ? show.touch() : '';
  if (said === 'early') return;
  if (said) { // the tap that closes it does nothing else, unless you keep holding
    if (said === 'close') run.bare = false; // coming back cannot be what ends the run
    kept = { at: performance.now(), closing: said === 'close', up: false };
    return;
  }
  kept = null; letGo = 0;
  if (state === 'dead') {
    if (settle > 0.25) return; // a press meant for the lost run
    fresh();
    show.again();
    if (!feel.plain) return leap(true);
    state = 'play';
  }
  if (state === 'ready' && !feel.plain) return leap(false);
  if (state === 'dive') return;
  state = 'play';
  between(false);
  run.press();
  wakeLoop();
}

const settings = setupPanel(feel, () => adapt());
const picker = setupPicker(wardrobe, () => { scene.setLook(wardrobe.look); settle = 0.1; wakeLoop(); });
const update = setupUpdate(() => state === 'ready' || state === 'dead', () => state === 'ready');
// Only the main game has a board, not a page that tries things out.
const counts = () => SHOWN.length === 1 && settings.untouched();
const board = setupBoard({ counts, closed: () => wakeLoop() });
// A switch may have changed the view, or the land that is still to come.
function adapt() {
  if (!run) return;
  if (!counts()) fair = false;
  Object.assign(run.land, { drops: feel.drops, shapely: feel.shapely });
  const wanted = feel.plain ? plain : scene;
  if (wanted !== view) {
    view = wanted;
    view.resetView(run);
    redraw();
  }
  picker.show(state !== 'play' && !feel.plain && !feel.space);
}
// The choices show between runs only.
const choice = setupChoice(SHOWN, LABELS, (name) => {
  store('swing.choice.35', name);
  thumb = null;
  version = name;
  best = Number(load(`swing.best.13.${name}`)) || 0;
  settings.use(name);
  pausing.end(false);
  state = 'ready';
  fresh();
  show.wait();
  dive.hang(feel, top); view.still?.(true);
  view.resetDive?.();
  adapt();
  redraw();
  between(true);
});
function between(yes) { document.getElementById('settings').inert = !yes; choice.show(yes); picker.show(yes && !feel.plain && !feel.space); update.show(yes && state === 'ready'); board.show(yes && state !== 'paused'); } // the bare view has no looks

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.wake();
  if (settings.close()) return; // a touch beside the settings only closes them
  if (thumb !== null) return beside(e);
  thumb = e.pointerId;
  since = state === 'play' || state === 'dive' ? e.timeStamp : 0;
  press(e.timeStamp);
  down = true;
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (e) => {
    sound.wake();
    if (e.pointerId === second) { // it was only a tap, but the thumb is still there
      if (type === 'pointerup') pause(true); else alone();
      return;
    }
    if (e.pointerId !== thumb) return;
    alone();
    thumb = null;
    lift(e.timeStamp);
    down = false;
  });
}
window.addEventListener('keydown', (e) => {
  if (e.target.id === 'name') { if (e.code === 'Escape') board.esc(); return; } // typing
  // Not on a button chosen by keyboard, which Space presses.
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
    if (board.esc()) return;
    if (settings.close()) return;
    if (state === 'paused' && !pausing.counting()) comeBack(); else pause(true);
    return;
  }
  if (e.code !== 'Space' || e.repeat || board.isOpen() || e.target.tagName === 'BUTTON') return;
  e.preventDefault();
  sound.wake();
  press(e.timeStamp);
  down = true;
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') { lift(e.timeStamp); down = false; } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('blur', () => pause()); // another window, or Android's notification shade

const redraw = () => { view.resize(); settle = 0.1; wakeLoop(); };
window.addEventListener('resize', redraw);
// A clicked button lets go of the keyboard, so Space goes on playing.
window.addEventListener('click', (e) => { if (e.detail && document.activeElement?.id !== 'name') document.activeElement?.blur(); });

canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
window.addEventListener('contextmenu', (e) => e.preventDefault());
choice.choose(load('swing.choice.35'));
sound.load();

// For the automatic browser check.
window.swing = { get run() { return run; }, get state() { return state; }, get seen() { return view.seen; }, wardrobe };
