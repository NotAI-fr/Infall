// Decides what is on screen. No drawing here, so the simulator sees the same.
// This is the camera of 0.4.0: close to the land when low, wide when high, so
// every dive swoops in, and slow to follow a surge, so the ball runs ahead.
// New is that it makes room for speed, launches and the place you will land.

const BASE = 0.74; // where the land sits, as a share of the screen height
const BALL_AT = 0.2; // where the ball sits, as a share of the width
const NEAR = 1950; // world units across the screen when low,
const FAR = 3000; // and when high
const AHEAD = 0.44; // seconds of travel that always fit in front of the ball

export class Camera {
  constructor(run, w = 360, h = 760) {
    this.cruise = run.vx; // the speed the view has got used to
    this.push = 0; // how far a surge has carried the ball ahead of the view
    this.punch = 0; // sudden widening by a surge, 1 at most
    this.lift = 0; // how far the view has moved up
    this.dip = 0; // how far the pull of a swing presses it down
    this.shift = 0; // world height still to be made up after a new floor
    this.zoom = this.goal(run, w, h);
    this.update(run, run.x, 0, w, h);
  }

  goal(run, w, h) {
    const near = NEAR + (FAR - NEAR) * Math.min(1, Math.max(0, run.height - 250) / 1500);
    const drop = run.launched && run.vy < 0 ? run.landing().x - run.x : 0; // where a launch comes down
    const ahead = Math.max(this.cruise * AHEAD, run.vx * AHEAD * 0.85, drop) / (0.96 - BALL_AT);
    return Math.max(near, ahead);
  }

  // Called when a new floor moves the land by this much.
  jump(by) { this.shift += by; }

  update(run, x, dt, w, h, hold = false) {
    const ease = (rate) => 1 - Math.exp(-dt * rate);
    const goal = this.goal(run, w, h);
    this.zoom += (goal - this.zoom) * ease(goal > this.zoom ? 4 : 2.2);
    this.punch *= Math.exp(-dt * 3.5);
    const above = run.y - run.land.levelAt(run.x);
    this.lift += ((above - 500) * 0.25 + Math.max(0, above - 1700) * 0.5 - this.lift) * ease(5);
    this.pull = run.hooked ? Math.min(4, run.speed ** 2 / (run.rope * run.gravity)) * Math.min(1, run.swing.since / run.swing.load) : 0;
    this.dip += (this.pull * 45 - this.dip) * ease(10);

    this.cruise += (run.vx - this.cruise) * ease(1.1);
    // Never so far ahead that the land in front no longer shows in time.
    const room = 0.96 - BALL_AT - (Math.max(0, run.vx) * 0.42) / this.zoom;
    const push = Math.max(-0.1, Math.min(0.24, room, (run.vx - this.cruise) / 5200));
    this.push += (push - this.push) * ease(9);
    if (!hold) this.shift *= Math.exp(-dt * 4);

    this.k = Math.min(w / this.zoom, h / Math.max(2500, above * 1.25)) / (1 + 0.09 * this.punch); // screen points per world unit
    this.wide = w / this.k;
    this.left = x - this.wide * (BALL_AT + this.push);
    this.right = this.left + this.wide;
    this.base = h * BASE + (run.land.levelAt(x) + this.shift + this.lift + this.dip) * this.k;
    // From high up both the ball and the land below it stay in view.
    this.base = Math.min(this.base, h * 0.94 + run.land.ground(x) * this.k);
    this.base = Math.max(this.base, h * 0.08 + run.y * this.k);
  }

  sx(x) { return (x - this.left) * this.k; }
  sy(y) { return this.base - y * this.k; }
}
