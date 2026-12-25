// The rules of the game with no drawing or sound, so the simulator and the
// phone run exactly the same code.
import { Course } from './course.js';

export const STEP = 1 / 240;
export const BALL = 36;
const AHEAD = 120; // a point this close overhead already counts as passed
const HOOK_SLOPE = 0.03; // the point must be at least this far above the ball

export class Run {
  constructor(feel, seed) {
    this.feel = feel;
    this.course = new Course(seed);
    this.x = 0;
    this.y = this.course.ys[0] - 520; // placed so that the tap that starts a run is a clean catch
    this.vx = feel.startSpeed * 0.94;
    this.vy = feel.startSpeed * -0.34;
    this.held = false;
    this.waiting = false; // held, but no point can be hooked yet
    this.hook = -1; // index of the hooked point
    this.next = 0; // index of the next point ahead
    this.rope = 0;
    this.catchLeft = 0;
    this.catchFor = 0;
    this.catchKeep = 1;
    this.slow = 1;
    this.time = 0;
    this.skyTime = 0;
    this.skyPoints = 0;
    this.far = 0;
    this.dead = false;
    this.catches = 0;
    this.streak = 0; // clean catches in a row
    this.quality = 1; // share of speed kept by the last catch
    this.slips = 0; // times the rope let go by itself
  }

  get score() { return Math.floor(this.far / 50 + this.skyPoints); }
  get chain() { return Math.min(this.streak, this.feel.chainMax); }
  get topSpeed() { return this.feel.topSpeed + this.feel.chainSpeed * this.chain; }
  get height() { return this.y - this.course.ground(this.x); }
  get high() { return this.y > this.course.levelAt(this.x) + this.feel.highLine; }
  get speed() { return Math.hypot(this.vx, this.vy); }

  press() { this.held = this.waiting = true; }
  release() { this.held = this.waiting = false; this.hook = -1; }

  findNext() {
    const { xs } = this.course;
    let i = this.next;
    while (i > 0 && xs[i - 1] > this.x + AHEAD) i--;
    for (;; i++) {
      this.course.need(i + 4);
      if (xs[i] > this.x + AHEAD) break;
    }
    this.next = i;
  }

  // Degrees between the current movement and the forward swing arc.
  catchAngle(i = this.next) {
    const dx = this.course.xs[i] - this.x;
    const dy = this.course.ys[i] - this.y;
    const r = Math.hypot(dx, dy);
    const s = this.speed;
    if (s < 1) return 0;
    const along = (this.vx * dy - this.vy * dx) / (r * s);
    return (Math.acos(Math.max(-1, Math.min(1, along))) * 180) / Math.PI;
  }

  canHook(i = this.next) {
    const dx = this.course.xs[i] - this.x;
    const dy = this.course.ys[i] - this.y;
    return dy > HOOK_SLOPE * Math.hypot(dx, dy);
  }

  attach() {
    const f = this.feel;
    const angle = this.catchAngle();
    const slowBall = this.speed < 250; // nothing to lose, so never a bad catch
    let keep = 1;
    if (!slowBall && angle > f.cleanAngle) {
      const miss = Math.min(1, (angle - f.cleanAngle) / (90 - f.cleanAngle));
      keep = 1 - f.badCatchLoss * (0.2 + 0.8 * miss);
    }
    this.hook = this.next;
    this.waiting = false;
    this.catchKeep = this.quality = keep;
    this.catchFor = this.catchLeft = f.catchTime * (0.6 + angle / 60);
    this.catches++;
    this.streak = keep === 1 ? this.streak + 1 : 0;
    if (keep === 1 && !slowBall && this.streak > 1) {
      const kick = 1 + f.chainKick / this.speed;
      this.vx *= kick;
      this.vy *= kick;
    }
  }

  // Advances one fixed step. Real time in, slow motion applied inside.
  step(real = STEP) {
    if (this.dead) return;
    const f = this.feel;
    const { high } = this;
    this.slow += ((high ? f.skySlow : 1) - this.slow) * Math.min(1, real * 7);
    const dt = real * this.slow;
    this.time += real;
    if (high) {
      this.skyTime += real;
      this.skyPoints += (15 + 45 * this.skyTime) * real; // rises the longer you stay up
    } else this.skyTime = 0;

    this.findNext();
    if (this.waiting && this.canHook()) this.attach();

    this.vy -= f.gravity * (this.held && this.vy < 0 && (this.waiting || this.hook >= 0) ? f.holdWeight : 1) * dt;
    const s = this.speed;
    const top = this.topSpeed;
    if (s > top) {
      const k = 1 - (1 - top / s) * Math.min(1, 1.5 * dt);
      this.vx *= k;
      this.vy *= k;
    }

    if (this.hook < 0) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    } else this.swing(dt);

    if (this.x > this.far) this.far = this.x;
    if (this.height <= BALL) {
      this.y = this.course.ground(this.x) + BALL;
      this.dead = true;
    }
  }

  swing(dt) {
    const f = this.feel;
    const ax = this.course.xs[this.hook];
    const ay = this.course.ys[this.hook];

    if (this.catchLeft > 0) {
      // Bend the path onto the arc over a few frames instead of in one.
      const dx = ax - this.x;
      const dy = ay - this.y;
      const want = Math.atan2(-dx, dy);
      const now = Math.atan2(this.vy, this.vx);
      let turn = want - now;
      if (turn > Math.PI) turn -= 2 * Math.PI;
      if (turn < -Math.PI) turn += 2 * Math.PI;
      const part = Math.min(1, dt / this.catchLeft);
      const s = this.speed * Math.pow(this.catchKeep, Math.min(dt, this.catchLeft) / this.catchFor);
      const to = now + turn * part;
      this.vx = Math.cos(to) * s;
      this.vy = Math.sin(to) * s;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.rope = Math.hypot(ax - this.x, ay - this.y);
      this.catchLeft -= dt;
      return;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    let ux = this.x - ax;
    let uy = this.y - ay;
    const r = Math.hypot(ux, uy) || 1;
    ux /= r;
    uy /= r;

    const s = this.speed;
    // Past the far side the rope lets go, so holding on can never end in circles.
    if (this.catchLeft <= 0 && Math.sign(ux) * this.vx > 0
      && Math.atan2(Math.abs(ux), -uy) * 180 / Math.PI > f.letGoAngle) {
      this.hook = -1;
      this.slips++;
      return;
    }

    if (this.rope > f.ropeRest && s < 700) this.rope -= f.ropePull * (1 - s / 700) * dt;
    const extra = this.rope - this.course.ropes[this.hook];
    if (extra > 0) { // tighten in time to clear the ground at the bottom of the swing
      const left = Math.max(0.05, Math.acos(Math.max(-1, Math.min(1, -uy))) - f.clearBy);
      this.rope -= Math.min(extra, Math.max(f.ropeRescue, (extra * s) / (this.rope * left)) * dt);
    }

    if (r < this.rope) { // slack: take it in
      this.rope = r;
      return;
    }
    this.x = ax + ux * this.rope;
    this.y = ay + uy * this.rope;
    const out = this.vx * ux + this.vy * uy;
    if (out <= 0) return;
    const tx = -uy;
    const ty = ux;
    const along = this.vx * tx + this.vy * ty;
    // Smooth swinging keeps full speed; a slack rope snapping tight does not.
    const speed = out < 0.15 * s ? Math.sign(along) * s : along;
    this.vx = tx * speed;
    this.vy = ty * speed;
  }
}
