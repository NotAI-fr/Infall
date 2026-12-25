// The rules of the game with no drawing or sound, so the simulator and
// the phone run exactly the same code.
import { Land } from './land.js';

export const STEP = 1 / 240;
export const BALL = 62;
const DEG = 180 / Math.PI;

export class Run {
  constructor(feel, seed) {
    this.feel = feel;
    this.land = new Land(seed);
    this.x = 0;
    this.y = Math.max(this.land.ground(0), this.land.ground(700)) + 800;
    this.vx = feel.startSpeed * 0.88;
    this.vy = feel.startSpeed * -0.48;
    this.held = false;
    this.hooked = false;
    this.cx = this.cy = this.rope = 0;
    this.swing = null; // where the ball is on its swing
    this.lowest = -1; // height at the bottom of this swing, once passed
    this.slow = 1;
    this.time = 0;
    this.skyTime = 0;
    this.skyPoints = 0;
    this.far = 0;
    this.dead = false;
    this.streak = 0; // good cuts in a row
    this.good = 0;
    this.moves = 0; // swings that were judged
    this.tell = null; // called with (event, strength 0 to 1) for sound and pictures
  }

  get score() { return Math.floor(this.far / 100 + this.skyPoints); }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get chain() { return Math.min(this.streak, this.feel.chainMax); }
  get topSpeed() { return this.feel.topSpeed + this.feel.chainSpeed * this.chain; }
  get height() { return this.y - this.land.ground(this.x); }
  get high() { return this.y > this.land.levelAt(this.x) + this.feel.highLine; }

  // good: true adds to the chain, false ends it, null leaves it.
  judge(good) {
    this.moves++;
    if (good) {
      this.good++;
      this.streak++;
      const kick = 1 + this.feel.surge / this.speed;
      this.vx *= kick;
      this.vy *= kick;
    } else if (good === false) this.streak = 0;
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
    if (high) {
      this.skyTime += real;
      this.skyPoints += (15 + 45 * this.skyTime) * real; // rises the longer you stay up
    } else this.skyTime = 0;

    const dt = real * this.slow;
    const s = this.speed;
    const top = this.topSpeed;
    if (s > top && !(this.held && this.vy < 0)) { // a dive keeps everything it gains
      const k = 1 - (1 - top / s) * Math.min(1, f.fade * dt);
      this.vx *= k;
      this.vy *= k;
    }
    this.move(dt);
    if (this.x > this.far) this.far = this.x;
  }

  get angle() { return this.swing ? this.swing.angle : 0; } // of the path, upward from level

  // Length of the rope if it hooked now: faster means longer and wider.
  get reach() {
    const f = this.feel;
    return Math.min(f.ropeMax, Math.max(f.ropeMin, this.speed ** 2 / f.ropeGrip));
  }

  // One step along a swing. The rope takes a moment to load, so the ball sinks
  // into the swing before it is pulled round.
  turn(o, rope, dt) {
    const f = this.feel;
    o.speed = Math.max(200, o.speed - f.gravity * (o.angle < 0 ? f.fallWeight : 1) * Math.sin(o.angle) * dt);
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

  // A late hook gets a tighter rope that just skims the land, down to a limit.
  press() {
    if (this.held) return;
    this.held = true;
    const angle = Math.atan2(this.vy, this.vx);
    if (angle * DEG > this.feel.letGoAngle) return;
    this.rope = this.reach;
    const shortest = this.rope * this.feel.ropeTight;
    while (this.rope > shortest && this.trace(this.rope) < 50) this.rope *= 0.92;
    this.swing = this.begin(this.rope);
    this.cx = this.x - Math.sin(angle) * this.rope;
    this.cy = this.y + Math.cos(angle) * this.rope;
    this.hooked = true;
    this.lowest = -1;
    this.tell?.('hook', 0.5);
  }

  // Letting go just past the bottom cuts the upward arc: low, forward and
  // faster. Letting go late sends you up instead.
  release() {
    const f = this.feel;
    if (this.hooked && this.lowest >= 0) {
      const land = Math.atan(this.land.slopeAt(this.x + this.vx * 0.15));
      const past = (this.angle - land) * DEG;
      if (past < f.cutWindow) {
        const s = this.speed;
        const to = land + f.cutAngle / DEG;
        this.vx = Math.cos(to) * s;
        this.vy = Math.sin(to) * s;
        const low = this.lowest < f.close;
        this.judge(low ? true : null);
        this.tell?.(low ? 'good' : 'cut', Math.min(1, s / 3500));
      } else if (past > f.lateAngle) this.judge(false);
      else this.judge(null);
    }
    this.held = this.hooked = false;
  }

  move(dt) {
    const f = this.feel;
    if (this.hooked) {
      const o = this.swing;
      const down = o.angle < 0;
      Object.assign(o, { x: this.x, y: this.y, speed: this.speed });
      this.turn(o, this.rope, dt);
      this.x = o.x;
      this.y = o.y;
      this.vx = Math.cos(o.angle) * o.speed;
      this.vy = Math.sin(o.angle) * o.speed;
      if (down && this.angle >= 0) {
        this.lowest = Math.max(0, this.height);
        this.tell?.('bottom', Math.min(1, o.speed / 3500));
      }
      if (this.angle * DEG > f.letGoAngle) {
        this.hooked = false;
        this.judge(false);
        this.tell?.('slip', 0.5);
      }
    } else {
      this.vy -= f.gravity * (this.vy < 0 ? f.fallWeight : 1) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    if (this.height <= BALL) {
      this.y = this.land.ground(this.x) + BALL;
      this.end();
    }
  }
}
