// The rules of the game with no drawing or sound, so the simulator and
// the phone run exactly the same code.
import { Land } from './land.js';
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
    this.land = new Land(this.floor);
    this.emerging = false; // on the way up through the crust
    this.miles = 0; // points for distance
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
    this.bonus = 0; // points from good moves
    this.launched = false; // flung up by a late release, not yet caught
    this.peak = 0; // height reached since
    this.far = 0;
    this.dead = false;
    this.streak = 0; // good moves in a row
    this.good = 0;
    this.gained = 0; // points of the last good move
    this.moves = 0; // swings that were judged
    this.tell = null; // called with (event, strength 0 to 1) for sound and pictures
  }

  get score() { return Math.floor(this.miles) + this.bonus; }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get chain() { return Math.min(this.streak, this.feel.chainMax); }
  get heat() { return this.streak >= this.feel.heatAt; }
  get topSpeed() {
    const f = this.feel;
    return (f.topSpeed + f.chainSpeed * this.chain + (this.heat ? f.heatSpeed : 0)) * this.floor.speed;
  }
  get window() { return this.feel.cutWindow + this.floor.window + (this.heat ? this.feel.heatWindow : 0); }
  get height() { return this.y - this.land.ground(this.x); }
  get high() { return this.y > this.land.levelAt(this.x) + this.floor.line; }
  get gravity() { return this.feel.gravity * this.floor.weight; }

  // A good move adds points, a surge and a step to the streak. Anything
  // half-hearted ends the streak. Points grow with the floor, and double in heat.
  judge(good, points = 1) {
    this.moves++;
    if (!good) {
      if (this.heat) this.tell?.('cool', 1);
      this.streak = 0;
      return;
    }
    this.good++;
    this.gained = points * this.floor.points * (this.heat ? 2 : 1);
    this.bonus += this.gained;
    const before = this.heat;
    this.streak++;
    const kick = 1 + this.feel.surge / this.speed;
    this.vx *= kick;
    this.vy *= kick;
    this.tell?.(this.heat && !before ? 'ignite' : points > 1 ? 'bank' : 'good', Math.min(1, this.speed / 5000));
  }

  // In heat the ground does not stop you: you blast off it, but the heat is spent.
  burst() {
    const s = Math.max(2400, this.speed * 0.9);
    const to = Math.atan(this.land.slopeAt(this.x + s * 0.2)) + 0.5;
    this.vx = Math.cos(to) * s;
    this.vy = Math.sin(to) * s;
    this.hooked = this.launched = false;
    this.streak = 0;
    this.tell?.('burst', 1);
  }

  roof(x) { return this.land.levelAt(x) + this.floor.ceiling; }

  // Smashes up into the next floor. The old one is gone.
  breakThrough() {
    const f = this.feel;
    const oldLevel = this.land.levelAt(this.x);
    this.floor = this.above;
    this.above = makeFloor(this.seed, this.floor.number + 1, f);
    this.land = new Land(this.floor, this.x, this.y + FLOORS.crust);
    this.moved = oldLevel - this.land.levelAt(this.x); // for the camera
    this.vy = Math.max(this.vy, Math.sqrt(2 * this.gravity * (FLOORS.crust + 1100)));
    this.vx = Math.max(this.vx, 1800);
    this.hooked = this.launched = false;
    this.emerging = true;
    this.gained = 10 * this.floor.points;
    this.bonus += this.gained;
    this.streak++;
    this.tell?.('floor', 1);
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
    // Going for height and falling from it may carry more speed than low flight.
    const free = this.vy < 0 || this.launched;
    const top = this.topSpeed * (free ? f.fallSpeed : 1);
    if (s > top) {
      const k = 1 - (1 - top / s) * Math.min(1, f.fade * dt);
      this.vx *= k;
      this.vy *= k;
    }
    this.move(dt);
    if (this.launched) this.peak = Math.max(this.peak, this.y - this.land.levelAt(this.x));
    if (this.x > this.far) {
      this.miles += ((this.x - this.far) / 2000) * this.floor.points;
      this.far = this.x;
    }
    if (!this.dead && this.y + BALL > this.roof(this.x)) this.breakThrough();
  }

  get angle() { return this.swing ? this.swing.angle : 0; } // of the path, upward from level

  // Length of the rope if it hooked now: faster means longer and wider.
  get reach() {
    const f = this.feel;
    return Math.min(f.ropeMax * this.floor.speed, Math.max(f.ropeMin, this.speed ** 2 / (f.ropeGrip * this.floor.speed * this.floor.weight)));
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
  // faster. Letting go later flings you up: a launch, which pays once you have
  // been above the high line and caught the next swing.
  release() {
    const f = this.feel;
    if (this.hooked && this.lowest >= 0) {
      const local = Math.atan(this.land.slopeAt(this.x));
      if ((this.angle - local) * DEG < this.window) {
        // Never aimed into a hill: follow the land as far as the flight goes.
        const s = this.speed;
        let land = local;
        for (let t = 0.2; t <= 0.8; t += 0.2) {
          land = Math.max(land, Math.atan2(this.land.ground(this.x + s * t) - this.land.ground(this.x), s * t));
        }
        const to = land + f.cutAngle / DEG;
        this.vx = Math.cos(to) * s;
        this.vy = Math.sin(to) * s;
        this.judge(this.lowest < f.close);
      } else this.launch();
    }
    this.held = this.hooked = false;
  }

  launch() {
    this.launched = true;
    this.peak = 0;
    this.tell?.('launch', Math.min(1, this.speed / 5000));
  }

  bottom(height) {
    this.lowest = Math.max(0, height);
    this.tell?.('bottom', Math.min(1, this.speed / 5000));
    if (!this.launched) return;
    this.launched = false;
    const over = this.peak - this.floor.line;
    this.judge(over > 0, 3 + Math.round(over / 150));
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
      if (down && o.angle >= 0) this.bottom(this.height);
      if (this.angle * DEG > f.letGoAngle) {
        this.hooked = false;
        this.launch();
      }
    } else {
      this.vy -= this.gravity * (this.vy < 0 ? f.fallWeight : 1) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    if (this.emerging) this.emerging = this.height < BALL + 5;
    else if (this.height <= BALL) {
      this.y = this.land.ground(this.x) + BALL + 1;
      if (this.heat) this.burst();
      else this.end();
    }
  }
}
