// How much time the game moves on by, from picture to picture and from touch to
// touch. Times are in milliseconds, what it returns is in seconds.
//
// A phone sometimes takes too long over one picture. Moving on by all of that
// time makes the ball jump ahead, so a single late picture counts for about two
// ordinary ones and the ball flies on from where you saw it. On a phone that is
// slow all the time the ordinary picture is longer, and the speed stays right.
// A touch is different: your thumb keeps the real time, so the game catches up to
// the very moment of the touch, also when it hears of it later.
const LEAST = 24, MOST = 50; // a late picture never counts for less than the one, or more than the other,
const CAUGHT = 100; // and a touch never for more than this

export class Clock {
  constructor() { this.usual = 1000 / 60; this.start(0); }
  start(now) { this.at = this.drawn = now; this.gap = 0; }
  // The time until a picture. gap: how long the last one stood.
  frame(now) {
    this.gap = Math.max(0, now - this.drawn);
    this.drawn = Math.max(this.drawn, now);
    const passed = Math.max(0, now - this.at), most = Math.min(MOST, Math.max(LEAST, 2.2 * this.usual));
    this.at = Math.max(this.at, now);
    this.usual += 0.1 * Math.max(-1, Math.min(1, Math.min(MOST, this.gap) - this.usual)); // hardly moved by a single one
    return Math.min(passed, most) / 1000;
  }
  // The time until a touch. now: when the game hears of it.
  touch(when, now) {
    const passed = Math.max(0, Math.min(when, now) - this.at);
    this.at += passed;
    return Math.min(passed, CAUGHT) / 1000;
  }
}
