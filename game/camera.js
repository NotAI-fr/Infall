// Decides what is on screen. No drawing here, so the simulator sees the same.
// The land stays at one height of the screen. The view stays close: how far
// things move on the glass is what reads as speed and weight, and every bit of
// zooming out takes some of it away. It widens only with lasting speed, and to
// fit a launch.

const BASE = 0.74; // where the land sits, as a share of the screen height
const BALL_AT = 0.17; // where the ball sits, as a share of the width

export class Camera {
  constructor(run, w = 360, h = 760) {
    this.cruise = run.speed; // the speed the view has got used to
    this.wide = this.goal(run, w, h);
    this.rate = 0; // speed of the zoom, so it starts and stops gently
    this.push = 0; // how far a surge carries the ball ahead of the view
    this.shift = 0; // world height still to be made up after a new floor
  }

  goal(run, w, h) {
    const { near, far, ahead } = run.feel;
    const fast = Math.max(0, Math.min(1, (this.cruise - 2600) / 3000));
    const wide = (near + (far - near) * fast) * Math.max(1, Math.min(1.7, w / h));
    // Coming down from a launch, the place where the ball lands has to show.
    const drop = run.launched && run.vy < 0 ? run.landing().x - run.x : 0;
    return Math.max(wide, this.tall(run, w, h), Math.max(this.cruise * ahead, run.vx * ahead * 0.9, drop) / (0.95 - BALL_AT));
  }

  // Width needed so that the highest point of this flight fits above the land.
  tall(run, w, h) {
    const up = !run.hooked && run.vy > 0 ? run.vy ** 2 / (2 * run.gravity * run.pull(1)) : 0;
    const top = Math.min(run.y + up, run.roof(run.x)) - run.land.levelAt(run.x);
    return (top * w) / (h * (BASE - 0.1));
  }

  // Called when a new floor moves the land by this much.
  jump(by) { this.shift += by; }

  update(run, x, dt, w, h, hold = false) {
    const goal = Math.log(this.goal(run, w, h) / this.wide);
    const stiff = goal > 0 ? 5 : 2; // widens in time, closes in calmly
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
