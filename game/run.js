// The rules of the game with no drawing or sound, so the simulator and
// the phone run exactly the same code.
import { Land } from './land.js';
import { Fire, FIRE } from './fire.js';
import { makeFloor, FLOORS } from './floors.js';

export const STEP = 1 / 240;
export const BALL = 62;
const DEG = 180 / Math.PI;

export class Run {
  constructor(feel, seed) {
    this.feel = feel;
    this.seed = seed;
    this.floor = makeFloor(seed, 1, feel);
    this.above = makeFloor(seed, 2, feel);
    this.land = new Land(this.floor, 0, 0, true);
    this.emerging = false; // on the way up through the crust
    this.miles = 0; // points for distance
    this.x = 0;
    this.y = this.land.ground(0) + 450;
    this.vx = Math.cos(feel.startAngle / DEG) * feel.startSpeed;
    this.vy = -Math.sin(feel.startAngle / DEG) * feel.startSpeed;
    this.opening = true; // the first swing holds itself until the bottom
    this.held = false;
    this.hooked = false;
    this.cx = this.cy = 0; // the point in the sky it hangs from
    this.rope = 0; // and its length
    this.hurt = false; // scraped the land and not made up for it: a second scrape ends the run
    this.swing = null; // where the ball is on its swing
    this.lowest = -1; // height at the bottom of this swing, once passed
    this.slow = 1;
    this.time = 0;
    this.bonus = 0; // points from good moves
    this.sliding = 0; // seconds on the land without a rope
    this.steerTo = 0; // path a release is turning the ball to,
    this.steering = 0; // and seconds left of that turn
    this.gliding = false; // sent off low by a cut
    this.launched = false; // flung up by a late release, not yet caught
    this.peak = 0; // height reached since
    this.far = 0;
    this.dead = false;
    this.fire = new Fire();
    this.streak = 0; // low cuts in a row, for the pitch of the sound
    this.word = ''; // what the last move was worth, in a word
    this.good = 0;
    this.gained = 0; // points of the last good move
    this.moves = 0; // swings that were judged
    this.tell = null; // called with (event, strength 0 to 1) for sound and pictures
  }

  get score() { return Math.floor(this.miles) + this.bonus; }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get heat() { return this.fire.level > 0; }
  get topSpeed() {
    const f = this.feel;
    return (f.topSpeed + (this.heat ? f.fireSpeed[this.fire.level - 1] : f.warmSpeed * this.fire.warmth)) * this.floor.speed;
  }
  get window() { return this.feel.cutWindow + this.floor.window + (this.heat ? this.feel.fireWindow : 0); }
  // How far a launch would go now, 0 to 1. It comes from speed alone.
  get power() {
    const f = this.feel;
    const speed = this.speed / this.floor.speed / Math.sqrt(this.floor.weight);
    return Math.max(0, Math.min(1, (speed - f.powerFrom) / (f.powerFull - f.powerFrom)));
  }
  // What letting go now would do: 'early', 'cut', 'launch' or 'late'.
  get grip() {
    if (this.lowest < 0) return this.angle * DEG > -this.feel.cutEarly ? 'cut' : 'early';
    const past = (this.angle - Math.atan(this.land.slopeAt(this.x))) * DEG;
    return past < this.window ? 'cut' : past < this.window + this.feel.launchWindow ? 'launch' : 'late';
  }
  get height() { return this.y - this.land.ground(this.x); }
  get high() { return this.y > this.land.levelAt(this.x) + this.floor.line; }
  get gravity() { return this.feel.gravity * this.floor.weight; }

  // Points grow with the floor, and with the level of the fire.
  earn(points) {
    this.gained = points * this.floor.points * (1 + this.fire.level);
    this.bonus += this.gained;
  }

  surge(size) {
    const kick = 1 + (this.feel.surge * size) / this.speed;
    this.vx *= kick;
    this.vy *= kick;
  }

  // Tells what the last move did to the fire, or else the event itself.
  report(change, event, strength = 1) {
    if (change === 'ignite' || change === 'stronger') this.surge(this.feel.fireSurge);
    this.tell?.(change || event, strength);
  }

  // A low cut: the lower and the closer to the bottom, the better.
  lowCut(low, timing) {
    this.hurt = false;
    const quality = this.scraped ? 0 : 0.5 * low + 0.5 * timing;
    this.moves++;
    this.good++;
    this.streak++;
    this.word = quality > 0.68 ? 'Perfect' : 'Good';
    this.surge(0.3 + 0.7 * quality);
    this.earn(quality > 0.68 ? 3 : 1);
    this.report(this.fire.cut(quality), 'good', quality);
  }

  // Anything that costs heat, or gives too little to celebrate.
  weak(word, heat) {
    this.moves++;
    this.streak = 0;
    this.word = word;
    this.gained = 0;
    this.report(heat > 0 ? this.fire.add(heat) : this.fire.lose(-heat), 'weak');
  }

  // On fire the ground does not stop you: you blast off it, and the fire shrinks.
  burst() {
    this.steering = 0;
    const s = Math.max(2400, this.speed * 0.9);
    const to = Math.atan(this.land.slopeAt(this.x + s * 0.2)) + 0.5;
    this.vx = Math.cos(to) * s;
    this.vy = Math.sin(to) * s;
    this.hooked = this.launched = this.gliding = false;
    this.streak = 0;
    this.word = 'Saved';
    this.gained = 0;
    this.fire.touch();
    this.tell?.('burst', 1);
  }

  roof(x) { return this.land.levelAt(x) + this.floor.ceiling; }

  // Without fire the ceiling holds.
  bump() {
    this.vy = -0.25 * this.vy;
    this.y = this.roof(this.x) - BALL - 1;
    this.hooked = false;
    this.word = 'Needs fire';
    this.gained = 0;
    this.tell?.('bump', 1);
  }

  // Smashes up into the next floor. The old one is gone.
  breakThrough() {
    const f = this.feel;
    const oldLevel = this.land.levelAt(this.x);
    this.floor = this.above;
    this.above = makeFloor(this.seed, this.floor.number + 1, f);
    this.land = new Land(this.floor, this.x, this.y + FLOORS.crust);
    this.moved = oldLevel - this.land.levelAt(this.x); // for the camera
    this.vy = Math.max(this.vy, Math.sqrt(2 * this.gravity * f.launchRise * (FLOORS.crust + 800)));
    this.vx = Math.max(this.vx, 1800);
    this.hurt = false;
    this.hooked = this.launched = this.gliding = false;
    this.emerging = true;
    this.steering = 0;
    const change = this.fire.smash();
    this.word = '';
    this.earn(5);
    this.tell?.('floor', 1);
    if (change) this.tell?.(change, 1);
  }

  // Down on the land with no rope: a blink of sliding, then it is over.
  slide(dt) {
    if (!this.sliding) this.tell?.('touch', 1);
    this.sliding += dt;
    const along = Math.atan(this.land.slopeAt(this.x));
    const s = this.speed;
    this.y = this.land.ground(this.x) + BALL;
    this.vx = Math.cos(along) * s;
    this.vy = Math.sin(along) * s;
    if (this.sliding < this.feel.grace) return;
    this.sliding = 0;
    if (this.heat) this.burst();
    else this.end();
  }

  end() {
    this.dead = true;
    this.tell?.('crash', 1);
  }

  // Advances one fixed step. Real time in, slow motion applied inside.
  step(real = STEP) {
    if (this.dead) return;
    const f = this.feel;
    const { high } = this;
    this.slow += ((high ? f.skySlow : 1) - this.slow) * Math.min(1, real * 5);
    this.time += real;

    const dt = real * this.slow;
    const s = this.speed;
    const top = this.topSpeed * (this.launched ? f.launchSpeed : 1);
    if (s > top && !(this.hooked && this.vy < 0)) { // a dive keeps everything it gains
      const k = 1 - (1 - top / s) * Math.min(1, f.fade * dt);
      this.vx *= k;
      this.vy *= k;
    }
    const change = this.fire.pass(dt, this.launched || this.emerging);
    if (change) this.tell?.(change, 1);
    this.move(dt);
    if (this.launched) this.peak = Math.max(this.peak, this.y - this.land.levelAt(this.x));
    if (this.x > this.far) {
      this.miles += ((this.x - this.far) / 2000) * this.floor.points;
      this.far = this.x;
    }
    if (!this.dead && this.y + BALL > this.roof(this.x) && this.vy > 0) {
      if (this.heat) this.breakThrough();
      else this.bump();
    }
  }

  get angle() { return this.hooked ? this.swing.angle : Math.atan2(this.vy, this.vx); } // of the path, upward from level

  // Length of the rope if it hooked now: faster means longer and wider.
  get reach() {
    const f = this.feel;
    return Math.min(f.ropeMax, Math.max(f.ropeMin, this.speed ** 2 / (f.ropeGrip * this.floor.weight)));
  }

  // One step along a swing. The rope takes a moment to load, so the ball sinks
  // into the swing before it is pulled round.
  turn(o, rope, dt) {
    const f = this.feel;
    o.speed = Math.max(200, o.speed - this.gravity * (o.angle < 0 ? f.fallWeight : 1) * Math.sin(o.angle) * dt);
    o.since += dt;
    const load = Math.min(1, o.since / o.load);
    o.angle += (o.speed / rope) * load * load * (3 - 2 * load) * dt;
    o.x += Math.cos(o.angle) * o.speed * dt;
    o.y += Math.sin(o.angle) * o.speed * dt;
  }

  // A rope tightened by a late hook also loads faster: a hard yank.
  begin(rope) {
    const load = Math.max(0.01, this.feel.ropeLoad * Math.min(1, rope / this.reach));
    return { x: this.x, y: this.y, speed: this.speed, angle: Math.atan2(this.vy, this.vx), since: 0, load };
  }

  // Follows a swing that starts now. Returns its lowest gap to the land, and
  // hands every point of it to see(x, y).
  trace(rope, see) {
    const o = this.begin(rope);
    let gap = Infinity;
    for (let i = 0; i < 100 && o.angle < 0.6; i++) {
      this.turn(o, rope, 1 / 50);
      gap = Math.min(gap, o.y - this.land.ground(o.x));
      if (o.angle < 0.35) see?.(o.x, o.y);
    }
    return gap - BALL;
  }

  // The rope pulls at once, so holding early swings high and holding late
  // swings low. A late one tightens until it just skims the land, down to a
  // limit; later than that it scrapes (see scrape).
  press() {
    if (this.held) return;
    this.held = true;
    if (this.hooked) return; // the opening swing is still going
    const { angle } = this;
    if (angle * DEG > this.feel.letGoAngle && !this.sliding) return;
    this.rope = this.reach;
    if (this.opening) { // as long as it can be while it clears the land
      let long = 9000;
      while (long > this.rope && this.trace(long) < 90) long *= 0.94;
      this.rope = long;
    }
    const shortest = this.rope * this.feel.ropeTight;
    while (this.rope > shortest && this.trace(this.rope) < 50) this.rope *= 0.92;
    this.swing = this.begin(this.rope);
    this.cx = this.x - Math.sin(angle) * this.rope;
    this.cy = this.y + Math.cos(angle) * this.rope;
    this.hooked = true;
    this.lowest = -1;
    this.steering = 0;
    this.scraped = this.gliding = false;
    this.tell?.('hook', 0.5);
  }

  // Letting go just past the bottom cuts the upward arc: low, forward and
  // faster. A little later flings you up, as high as your speed allows.
  release() {
    const f = this.feel;
    if (this.opening && this.hooked) { // a tap is enough to start: the rope holds on
      this.held = false;
      return;
    }
    if (this.hooked && this.grip !== 'early') {
      if (this.lowest < 0) this.bottom(this.height);
      const local = Math.atan(this.land.slopeAt(this.x));
      const { grip } = this;
      if (grip === 'cut') {
        const past = Math.max(0, this.angle - local) * DEG;
        this.flatten(local);
        if (this.lowest < f.close) this.lowCut(1 - this.lowest / f.close, 1 - past / this.window);
        else this.weak('Too high', FIRE.okay);
      } else if (grip === 'launch') this.launch();
      else this.hang('Too late', FIRE.waste);
    } else if (this.hooked && this.swing.since > 0.12) this.weak('Too early', -FIRE.waste);
    this.held = this.hooked = false;
  }

  // Sends the ball off low over the land, never aimed into a hill: it follows
  // the land as far as the flight goes.
  flatten(local) {
    const s = this.speed;
    let land = local;
    for (let t = 0.2; t <= 0.8; t += 0.2) {
      land = Math.max(land, Math.atan2(this.land.ground(this.x + s * t) - this.land.ground(this.x), s * t));
    }
    this.gliding = true;
    const to = land + this.feel.cutAngle / DEG;
    this.steerTo = to;
    this.steering = this.feel.steer;
  }

  // The bottom of the first swing. With no thumb down it lets go here, with a
  // surge but no points or heat, since that was not the player's timing.
  open() {
    this.opening = false;
    if (this.held) return;
    this.hooked = false;
    this.flatten(Math.atan(this.land.slopeAt(this.x)));
    this.surge(0.7);
    this.tell?.('open', 1);
  }

  // Height comes from speed, not from riding the rope up. It pays once you
  // have been above the high line and caught the next swing, but gives no heat.
  get launchPath() {
    const [low, high] = this.feel.launchAngle;
    return Math.max(this.angle, (low + (high - low) * this.power) / DEG);
  }
  launch() {
    const { speed, power, launchPath: to } = this;
    this.steerTo = to;
    this.steering = this.feel.steer;
    this.gliding = false;
    this.launched = true;
    this.peak = 0;
    this.tell?.('launch', power);
  }

  // Dragged too far up the arc: it costs speed and heat.
  hang(word, heat) {
    this.vx *= 0.75;
    this.vy *= 0.75;
    this.weak(word, -heat);
  }

  bottom(height) {
    this.lowest = Math.max(0, height);
    this.tell?.('bottom', Math.min(1, this.speed / 3800));
    if (!this.launched) return;
    this.launched = false;
    const over = this.peak - this.floor.line;
    if (over <= 0) return;
    this.word = 'Big air';
    this.surge(0.5);
    this.earn(3 + Math.round(over / 150));
    this.tell?.('bank', 1);
  }

  // Gravity in free flight, as a multiple.
  pull(vy) { return vy < 0 ? this.feel.fallWeight : this.launched || this.emerging ? this.feel.launchRise : this.gliding ? this.feel.cutRise : 1; }

  // Where the ball will touch the land if nothing is done, and in how long.
  // On a rope it looks one swing ahead.
  landing() {
    if (this.hooked) return { x: this.x + this.vx * 0.7, time: 9 };
    let { x, y, vy } = this;
    const dt = 0.04;
    let time = 0;
    while (time < 4 && (vy > 0 || y > this.land.ground(x) + BALL)) {
      vy -= this.gravity * this.pull(vy) * dt;
      x += this.vx * dt;
      y += vy * dt;
      time += dt;
    }
    return { x, time };
  }

  // A hook that came too late drags the ball over the ground, which costs
  // speed and heat. Once is forgiven; again before a good cut ends the run.
  scrape(o) {
    const low = this.land.ground(this.x) + BALL + 12;
    if (this.y > low || this.emerging) return;
    this.y = o.y = low;
    const along = Math.atan(this.land.slopeAt(this.x)) + 0.02;
    if (o.angle >= along) return;
    const hard = along - o.angle;
    o.speed *= Math.cos(hard);
    o.angle = along;
    o.since = o.load; // the rope is tight at once
    this.lowest = 0;
    if (this.launched) this.bottom(0);
    if (hard < 0.12) return;
    if (this.hurt && !this.scraped && !this.heat) return this.end();
    this.hurt = this.scraped = true;
    const change = this.fire.lose(FIRE.scrape * Math.min(1, hard));
    this.tell?.('scrape', Math.min(1, hard));
    if (change) this.tell?.(change, 1);
  }

  move(dt) {
    const f = this.feel;
    if (this.hooked) {
      const { grip } = this;
      const o = this.swing;
      const down = o.angle < 0;
      Object.assign(o, { x: this.x, y: this.y, speed: this.speed });
      this.turn(o, this.rope, dt);
      this.x = o.x;
      this.y = o.y;
      this.scrape(o);
      this.vx = Math.cos(o.angle) * o.speed;
      this.vy = Math.sin(o.angle) * o.speed;
      if (down && o.angle >= 0 && this.lowest < 0) this.bottom(this.height);
      if (down && o.angle >= 0 && this.opening) this.open();
      if (grip === 'cut' && this.grip === 'launch' && this.heat) this.tell?.('ready', this.power);
      if (this.angle * DEG > f.letGoAngle) {
        this.hooked = false;
        this.hang('Held too long', FIRE.hang);
      }
    } else {
      if (this.steering > 0) { // turning smoothly onto the path of the release
        const now = Math.atan2(this.vy, this.vx);
        const to = now + (this.steerTo - now) * Math.min(1, (2 * dt) / this.steering);
        const s = this.speed;
        this.vx = Math.cos(to) * s;
        this.vy = Math.sin(to) * s;
        this.steering -= dt;
      } else this.vy -= this.gravity * this.pull(this.vy) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    if (this.emerging) this.emerging = this.height < BALL + 5;
    else if (!this.hooked && this.height <= BALL + (this.sliding ? 8 : 0)) this.slide(dt);
    else this.sliding = 0;
  }
}
