// Decides what is on screen. No drawing here, so the simulator can check that
// a player sees the land in time.
// The land stays at one height of the screen, and the view widens with speed
// so that the place where the ball comes down shows well before it gets there.

const BASE = 0.74; // where the land sits, as a share of the screen height
const BALL_AT = 0.2; // where the ball sits, as a share of the width
const NEAR = 3000; // world units across the screen, at the least
const FAR = 15000; // and at the most
const AHEAD = 0.85; // seconds of travel that must always fit in front of the ball

export class Camera {
  constructor(run, w = 360, h = 760) {
    this.wide = Math.max(NEAR, this.tall(run, w, h), (run.vx * 1.6 * AHEAD) / (0.95 - BALL_AT)); // the opening swing gains speed at once
    this.rate = 0; // speed of the zoom, so it starts and stops gently
    this.cruise = run.vx; // the speed the view has got used to
    this.push = 0; // how far a surge carries the ball ahead of the view
    this.shift = 0; // world height still to be made up after a new floor
  }

  // Width needed so that the highest point of this flight fits above the land.
  tall(run, w, h) {
    const up = !run.hooked && run.vy > 0 ? run.vy ** 2 / (2 * run.gravity) : 0;
    const top = Math.min(run.y + up, run.roof(run.x)) - run.land.levelAt(run.x);
    return (top * w) / (h * (BASE - 0.1));
  }

  // Called when a new floor moves the land by this much.
  jump(by) { this.shift += by; }

  update(run, x, dt, w, h, hold = false) {
    const need = (Math.max(run.vx, 0) * AHEAD) / (0.95 - BALL_AT);
    // High up, the whole drop has to fit above the land too.
    const tall = this.tall(run, w, h);
    const goal = Math.log(Math.min(FAR, Math.max(NEAR, need, tall)) / this.wide);
    const stiff = goal > 0 ? 7 : 2.2; // widens in time, closes in calmly
    this.rate += (goal * stiff * stiff - 2 * stiff * this.rate) * Math.min(dt, 0.03);
    this.wide *= Math.exp(this.rate * dt);

    this.cruise += (run.vx - this.cruise) * (1 - Math.exp(-dt * 1.3));
    const push = Math.max(-0.05, Math.min(0.1, (run.vx - this.cruise) / 9000));
    this.push += (push - this.push) * (1 - Math.exp(-dt * 7));
    if (!hold) this.shift *= Math.exp(-dt * 4);

    this.k = w / this.wide; // screen points per world unit
    this.left = x - this.wide * (BALL_AT + this.push);
    this.right = this.left + this.wide;
    this.base = h * BASE + (run.land.levelAt(x) + this.shift) * this.k;
    // On a wide, low screen a launch can outrun the zoom: then the view goes up with it.
    this.base = Math.max(this.base, h * 0.08 + run.y * this.k);
  }

  sx(x) { return (x - this.left) * this.k; }
  sy(y) { return this.base - y * this.k; }
}
