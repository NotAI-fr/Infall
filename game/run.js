// The rules of both versions with no drawing or sound, so the simulator and
// the phone run exactly the same code.
import { Land } from './land.js';

export const STEP = 1 / 240;
export const BALL = 44;
const DEG = 180 / Math.PI;

class Run {
  constructor(mode, feel, seed) {
    this.mode = mode;
    this.feel = feel;
    this.land = new Land(seed, mode);
    this.x = 0;
    this.y = 0;
    this.vx = feel.startSpeed;
    this.vy = 0;
    this.held = false;
    this.slow = 1;
    this.time = 0;
    this.skyTime = 0;
    this.skyPoints = 0;
    this.far = 0;
    this.dead = false;
    this.streak = 0; // good moves in a row
    this.good = 0;
    this.moves = 0; // swings or landings that were judged
    this.tell = null; // called with (event, strength 0 to 1) for sound and pictures
  }

  get score() { return Math.floor(this.far / 100 + this.skyPoints); }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get chain() { return Math.min(this.streak, this.feel.chainMax); }
  get topSpeed() { return this.feel.topSpeed + this.feel.chainSpeed * this.chain; }
  get height() { return this.y - this.land.ground(this.x); }
  get high() { return this.y > this.land.levelAt(this.x) + this.feel.highLine; }

  press() { this.held = true; }
  release() { this.held = false; }

  // good: true adds to the chain, false ends it, null leaves it.
  judge(good) {
    this.moves++;
    if (good) {
      this.good++;
      this.streak++;
      const kick = 1 + this.feel.chainKick / this.speed;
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
    if (s > top) {
      const k = 1 - (1 - top / s) * Math.min(1, 1.3 * dt);
      this.vx *= k;
      this.vy *= k;
    }
    this.move(dt);
    if (this.x > this.far) this.far = this.x;
  }
}

export class RopeRun extends Run {
  constructor(feel, seed) {
    super('rope', feel, seed);
    this.y = Math.max(this.land.ground(0), this.land.ground(700)) + 800;
    this.vx = feel.startSpeed * 0.88;
    this.vy = feel.startSpeed * -0.48;
    this.hooked = false;
    this.cx = this.cy = this.rope = this.angle = 0;
    this.lowest = -1; // height at the bottom of this swing, once passed
  }

  // Length of the rope if it hooked now: faster means longer and wider.
  get reach() {
    const f = this.feel;
    return Math.min(f.ropeMax, Math.max(f.ropeMin, this.speed ** 2 / f.ropeGrip));
  }

  // Lowest gap to the land on a swing that starts now with this rope.
  gap(rope) {
    const a = Math.atan2(this.vy, this.vx);
    const cx = this.x - Math.sin(a) * rope;
    const cy = this.y + Math.cos(a) * rope;
    let gap = Infinity;
    for (let i = 1; i <= 10; i++) {
      const b = a + ((0.7 - a) * i) / 10;
      gap = Math.min(gap, cy - Math.cos(b) * rope - this.land.ground(cx + Math.sin(b) * rope));
    }
    return gap - BALL;
  }

  // The hook goes straight out from the path, so every catch is smooth. A late
  // one gets a tighter rope that just skims the land, down to a limit.
  press() {
    if (this.held) return;
    this.held = true;
    this.angle = Math.atan2(this.vy, this.vx);
    if (this.angle * DEG > this.feel.letGoAngle) return;
    this.rope = this.reach;
    const shortest = this.rope * this.feel.ropeTight;
    while (this.rope > shortest && this.gap(this.rope) < 45) this.rope *= 0.93;
    this.cx = this.x - Math.sin(this.angle) * this.rope;
    this.cy = this.y + Math.cos(this.angle) * this.rope;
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
      const down = this.angle < 0;
      let s = this.speed - f.gravity * (down ? f.fallWeight : 1) * Math.sin(this.angle) * dt;
      s = Math.max(s, 200);
      this.angle += (s / this.rope) * dt;
      this.x = this.cx + Math.sin(this.angle) * this.rope;
      this.y = this.cy - Math.cos(this.angle) * this.rope;
      this.vx = Math.cos(this.angle) * s;
      this.vy = Math.sin(this.angle) * s;
      if (down && this.angle >= 0) {
        this.lowest = Math.max(0, this.height);
        this.tell?.('bottom', Math.min(1, s / 3500));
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

export class SlopesRun extends Run {
  constructor(feel, seed) {
    super('slopes', feel, seed);
    // Start just past a crest, so the first hold is a dive.
    let x = 0;
    while (!(this.land.slopeAt(x) < -0.12 && this.land.slopeAt(x - 300) > -0.12)) x += 20;
    this.x = this.far = this.startX = x;
    this.y = this.land.ground(x) + BALL;
    const a = Math.atan(this.land.slopeAt(x));
    this.vx = Math.cos(a) * feel.startSpeed;
    this.vy = Math.sin(a) * feel.startSpeed;
    this.grounded = true;
    this.airTime = 0;
  }
  get score() { return Math.floor((this.far - this.startX) / 100 + this.skyPoints); }

  move(dt) {
    const f = this.feel;
    this.vy -= f.gravity * (this.held ? f.holdWeight : 1) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const ground = this.land.ground(this.x) + BALL;
    if (this.y > ground) {
      this.grounded = false;
      this.airTime += dt;
      return;
    }
    const slope = this.land.slopeAt(this.x);
    const n = Math.hypot(1, slope);
    const tx = 1 / n;
    const ty = slope / n;
    const s = this.speed;
    const along = this.vx * tx + this.vy * ty;
    const into = this.vx * ty - this.vy * tx; // speed into the ground
    this.y = ground;
    let keep = along;
    let good = null;
    if (!this.grounded && this.airTime > 0.12) { // a landing
      const angle = Math.atan2(into, along) * DEG;
      if (angle > f.crashAngle && into > f.crashSpeed) { this.end(); return; }
      if (angle <= f.cleanAngle) {
        keep = s;
        good = this.airTime > 0.3 ? true : null;
      } else {
        keep = Math.sign(along) * Math.sqrt(along ** 2 + (1 - f.landingLoss) * into ** 2 * 0.5);
        good = false;
      }
    } else if (into < 0.2 * s) keep = Math.sign(along) * s; // rolling keeps its speed
    this.vx = tx * keep;
    this.vy = ty * keep;
    // Rolling to a stop would be the end of the fun: the land always nudges on.
    if (keep < 700) {
      this.vx += tx * 1200 * dt;
      this.vy += ty * 1200 * dt;
    }
    if (!this.grounded && this.airTime > 0.12) {
      this.judge(good);
      this.tell?.(good ? 'good' : good === false ? 'bad' : 'bottom', Math.min(1, into / 1600));
    }
    this.grounded = true;
    this.airTime = 0;
  }
}

export const newRun = (mode, feel, seed) => new (mode === 'rope' ? RopeRun : SlopesRun)(feel, seed);
