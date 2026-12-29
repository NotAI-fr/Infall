// The rules of the game with no drawing or sound, so the simulator and
// the phone run exactly the same code.
import * as charged from './charged.js';
import * as mirror from './skim.js';
import * as deeper from './depth.js';
import * as events from './events.js';
import * as items from './items.js';
import { Land, KINDS, planOf } from './land.js';
import { fly } from './fly.js';
import { Combo } from './combo.js';
import * as weight from './weigh.js';

export const STEP = 1 / 240;
export const BALL = 62;
const DEG = 180 / Math.PI;

export class Run {
  constructor(feel, seed) {
    this.feel = feel;
    this.land = new Land(seed);
    this.land.drops = feel.drops;
    this.land.shapes = feel.shapes;
    this.land.shapely = feel.shapely;
    this.land.often = feel.places;
    if (feel.charged) Object.assign(this.land, { every: feel.charged.every, after: feel.charged.after });
    if (feel.mirror) this.land.still = feel.mirror.every;
    if (feel.calm) this.land.calm(feel.calm);
    this.awake = 0; // the light in the ball, 0 to 3, where a ceiling asks for it
    this.dents = 0; // throws this ceiling has taken
    this.thrown = false; // on the way up to the ceiling,
    this.through = false; // and fast enough to break it
    this.land.dropAngle = feel.dropAngle;
    this.into = 0; // degrees between the path and the land at the last touch
    this.soft = false; // just hit
    this.dug = false; // the hold that dug in is still down
    this.peak = 0; // highest point since the last bottom or touch
    this.fell = 0; // how deep a fall this swing came out of, 0 to 1
    this.heldAt = -9; // when the thumb last came down,
    this.tapping = false; // and whether a short hold will be a tap,
    this.deep = false; // out of a real fall, where even a short hold past the bottom is a swing;
    this.lifting = false; // which is now turning the ball upward
    this.taps = 0; // in a row
    this.gliding = false; // riding low over the land, where all is measured from its surface
    this.liftedAt = -9; // when the last tap was
    this.force = 1; // of this one
    this.skimmedAt = -9; // when the ball last sank too far
    this.pushing = 0; // seconds a tap goes on lifting
    this.burst = 0; // speed from a good release that is still to come
    this.turning = 0; // how fast it turns right now, which eases towards that
    this.freeSince = -9; // when the last bend ended
    this.hushed = 0; // speed at a bottom that is not told until it is no tap
    this.fumbled = false; // let go before the bottom: the next grab in the same fall has no edge
    this.kick = 1; // how much a skip pays, by how shallow it was
    this.floor = 1;
    if (feel.ceiling) this.land.ceiling = feel.ceiling[0];
    this.owed = 0; // pace a launch costs if it does not break through
    this.front = -feel.chaseStart; // how far the chaser has come
    this.x = 0;
    if (feel.breaks) this.nextBowl(feel.breaks.first);
    this.y = Math.max(this.land.ground(0), this.land.ground(700)) + 1150;
    this.vx = feel.startSpeed * Math.cos(feel.startAngle / DEG);
    this.vy = -feel.startSpeed * Math.sin(feel.startAngle / DEG);
    this.opening = true; // the first rope holds itself to the bottom
    this.held = false;
    this.hooked = false;
    this.first = false; // falling out of the clouds or through the ground: land you have not seen yet
    this.leap = false; // the skip off that land pops up, however hard the fall, so the next landing leaves you time
    this.early = -9; // when a hold began that is a tap if it is let go at once,
    this.cameIn = 0; // and how steeply the ball came down on the land then
    this.cx = this.cy = this.rope = 0;
    this.tight = 0; // how much a late hold tightened this rope, 0 to 1
    this.swing = feel.curve || feel.heavy ? { angle: 0 } : null; // where the ball is on its swing
    this.load = 0; // without a rope: how far the lift or the weight has come on, 0 to 1,
    this.sank = 0; // and the fastest fall since the last bottom
    this.lowest = -1; // height at the bottom of this swing, once passed
    this.diving = false; // held too early: falling hard until it can swing low
    this.bending = 0; // how fast a release is still turning the path,
    this.bendTo = 0; // and to which angle
    this.time = 0;
    this.skyTime = 0;
    this.skyPoints = 0;
    this.far = 0;
    this.cutAt = -9; // when the last good cut was
    this.miles = 0; // points for distance
    this.riding = false; // heavy on the land,
    this.hit = 0; // how hard the last touch was,
    this.lightTo = 0; // until when it stays light after a skip,
    this.thrownAt = 0; // when this hold made it heavy,
    this.rideAt = 0; // when it met the land while heavy,
    this.slam = -1; // how hard, until that has been paid for,
    this.dazed = false; // missed: light until it lands again
    this.apart = [9, 9]; // times between the last three holds
    this.drawn = 0; // speed the elastic rope has taken out of the ball by stretching,
    this.stored = 0; // the energy of it,
    this.taut = 0; // and how much it can take from this height
    this.charge = 0; // built by clean links, full at 1, and what is above it makes a bigger break,
    this.counted = 0; // how much of the combo is in it,
    this.breaking = false; // held on to, this hold goes through the ground,
    this.torn = false; // and now nothing stops it
    this.depth = feel.lands?.start || 1; // lands so far
    if (this.depth > 1) this.land.follow(planOf(this.depth, feel.lands.endless, this.land.state));
    this.landedAt = 0; // when this one began
    this.grab = null; // where on the land the rope hauls the ball down to,
    this.slung = false; // let go on the way down: the next press skips
    this.threw = false; // the same, but only to know that a skip came out of a throw
    this.pressed = [-9, -18]; // when the last two holds began
    this.quiet = 9; // the longer pause between the last three
    this.dead = false;
    this.before = null; // the path before a tap close above the land,
    this.kept = false; // broke through, and the thumb is still down,
    this.fromFar = false; // a swing out of the first fall into a land: brushing the ground does not spoil it
    this.coming = false; // the first fall of a run, which does not get ever faster
    this.armed = false; // held just before touching the land: a skip is coming
    this.snap = 0; // pressed on a low flight: 1 until it is over the top, 2 on the way down to the land,
    this.snapLeft = 0; // for so many seconds more,
    this.sink = 0; // this much faster than it falls by itself,
    this.skimmed = -9; // when it last touched the land,
    this.sharp = 1; // and what the skip gets of all a well-timed one does
    this.skid = 0; // seconds left to hold after touching the land
    this.stage = 0; // of the fire, 0 to 3, or 4 with a long combo
    this.boost = 0; // seconds of its thrust left
    this.freeAt = 0; // when you last let go
    this.skips = 0; // skips in a row
    this.mostSkips = 0;
    this.skipped = false; // this swing began as a skip,
    this.scraped = false; // or hit the land
    this.bare = false; // just hit: another hit now ends the run
    this.sure = 0; // until when the ball only follows the land after a touch
    this.streak = 0; // good cuts in a row
    this.stride = 1; // eases towards longest
    this.lofted = 0; // how far the wind has hold of it, 0 to 1,
    this.gust = 1; // and how hard it drives it on, as a multiple
    this.pace = 0; // built by good cuts, 0 to 1; it raises the cruising speed
    this.edge = 0; // how close to the land and to too late the current swing is, 0 to 1
    this.bonus = 0; // points from good cuts
    this.good = 0;
    this.moves = 0; // swings that were judged
    this.tell = null; // called with (event, strength 0 to 1, what it did to the combo) for sound and pictures
    this.combo = new Combo(feel.comboSteps);
    if (feel.events) {
      this.luck = seed >>> 0; // decides which event comes, and when
      this.lastEvent = '';
      this.bumpedAt = this.blownAt = -9;
      events.begin(this);
    }
    this.drop = 0; // how far it had fallen at the last skip,
    this.dropped = false; // and whether that came out of a throw
    if (feel.items) items.begin(this);
  }

  get score() { return Math.floor(this.miles + this.skyPoints + this.bonus); }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get topSpeed() { return this.feel.topSpeed + this.feel.paceSpeed * Math.min(this.feel.fullPace, this.pace) + this.feel.floorSpeed * (this.floor - 1) + (this.feel.lands?.lift ? deeper.lift(this) : 0); }
  // Pace can stretch every swing forward and leave its height, its beat and its
  // timing as they are. The rules run as if the land were that much shorter.
  get longest() { return 1 + (this.feel.stride * Math.min(this.pace, this.feel.mostPace)) / this.feel.mostPace; } // the stride this pace leads to
  get dash() { return this.vx * this.stride; } // speed over the land
  slope(x) { return this.land.slopeAt(x) * this.stride; }
  // Swoop: low over the land the ball covers more of it, high up less. Only the
  // way forward changes. How high and how long it flies stays as it is.
  strideAt(x, y) {
    const [most, least, fall] = this.feel.swoop;
    const stride = least + (most - least) * Math.exp(-Math.max(0, y - this.land.levelAt(x)) / fall);
    return (stride + this.lofted * (most - stride)) * this.gust; // in the wind it covers as much high up, and more
  }
  // How close the chaser is: 0 out of sight, 1 at your heels.
  get danger() { return this.feel.events ? events.near(this) : this.feel.chase ? Math.max(0, Math.min(1, 1 - (this.x - this.front) / 7000)) : 0; }
  get daring() { return 0.3 + 1.4 * this.edge; } // what a low swing is worth, by how late you held
  // Speed above cruising speed, as from a kick that would soon fade: 0 to 1.
  get extra() { return Math.min(1, Math.max(0, (this.speed / this.topSpeed - this.feel.swingExtra) / 0.35)); }
  get over() { return Math.max(0, this.pace - 1); } // pace past full, which only skips give
  // Gravity. With heavier it grows with your cruising speed, so the ball comes
  // back down in the same time at any speed, and never floats.
  get pull() { return this.feel.gravity * (1 + this.feel.heavier * (this.topSpeed / this.feel.topSpeed - 1)); }
  get height() { return this.y - this.land.ground(this.x); }
  get high() { return this.y > this.land.levelAt(this.x) + this.feel.highLine; }

  // What a long combo is worth, 0 to 1. Without one the run is as if there were none.
  get chain() { return this.feel.comboPays ? (this.combo?.level ?? 0) / 5 : 0; }
  get mostPace() { return this.feel.mostPace + this.feel.comboMost * Math.max(0, 5 * this.chain - 3) / 2 + (this.feel.charged ? charged.room(this) : 0) + (this.feel.mirror ? mirror.room(this) : 0); } // only the two highest levels go past it
  // Pace that lights a stage of the fire. The last one takes more pace than there is without a combo.
  lights(stage) { return this.feel.fire[stage] ?? (stage === 3 && this.feel.comboPays ? this.feel.comboFire : Infinity); }

  // Reports what happens. A link of a combo pays at once, more the longer the
  // combo and the better the link. Plain repeated taps are hardly links.
  say(event, strength) {
    const link = this.feel.combo ? this.combo?.hear(event, strength, this) : null;
    if (this.feel.lands) deeper.hear(this, link);
    const pays = Boolean(link?.hit && this.chain);
    if (pays) {
      const f = this.feel, worth = this.chain * link.hit, k = 1 + (f.comboKick * worth) / this.speed;
      this.vx *= k;
      this.vy *= k;
      this.pace = Math.max(this.pace, Math.min(this.mostPace, this.pace + f.comboPace * worth));
    }
    this.tell?.(event, strength, link);
    if (this.feel.charged) charged.hear(this, event);
    if (this.feel.mirror) mirror.hear(this, event, strength);
    if (this.feel.events) events.hear(this, event);
    if (this.feel.items) items.hear(this, event, strength);
    if (pays) this.light();
  }

  light() { // one stage at a time, each with its own burst
    if (this.pace < this.lights(this.stage)) return;
    this.stage++;
    this.boost = this.feel.fireBoost;
    this.say('ignite', this.stage / 3);
  }

  // good: true builds pace, more so on the edge. false loses a lot of it, null a little.
  judge(good, most = Infinity) { // most: pace this cannot go beyond
    const f = this.feel;
    this.moves++;
    if (good) {
      this.good++;
      this.streak++;
      // How close you dare to go decides how fast you can get.
      let share = Math.min(1, (this.time - this.cutAt) / (this.skipped && f.skipPause ? f.skipPause : f.rest)) ** 2;
      if (this.skipped && f.throwPay) share = Math.max(share, this.kick - 1); // a hard throw is never too soon
      if (this.skipped) share *= this.kick;
      this.cutAt = this.time;
      const to = f.paceSafe + (f.paceEdge - f.paceSafe) * this.edge ** f.paceCurve;
      if (this.skipped) this.pace = Math.min(this.mostPace, most, this.pace + f.skipPace * share);
      else if (f.swingPace) this.pace = Math.min(Math.max(this.pace, f.swingFull * Math.min(1, 0.5 + this.edge) + (this.mostPace - f.swingFull) * this.extra), this.pace + f.swingPace * share * this.daring * (1 + f.swingCarry * this.extra)); // every good one in a row goes on building
      else if (to > this.pace || !f.swingKeeps) this.pace += (to - this.pace) * (to > this.pace ? f.paceStep * share : 0.1);
      if (!this.skipped && this.fell) this.pace = Math.min(this.mostPace, this.pace + f.fallPace * this.fell);
      this.bonus += Math.round(share * (f.movePoints * (this.skipped ? 1 : this.daring) || 2 + 18 * this.edge * this.edge) * (1 + 4 * this.pace) * (this.skipped ? Math.min(f.skipPoints[1], 1 + this.skips * f.skipPoints[0]) : 1));
      const kick = 1 + (share * (f.surge * (this.skipped || !f.steep ? 1 : Math.max(this.edge, this.fell)) + f.edgeSurge * this.edge + (this.skipped ? f.skipSurge : f.fallSurge * this.fell))) / this.speed;
      if (f.glide || f.curve || f.heavy) this.burst += (kick - 1) * this.speed; // comes in over a tenth of a second
      else {
        this.vx *= kick;
        this.vy *= kick;
      }
    } else {
      this.streak = 0;
      this.pace = good === false ? this.pace * (1 - f.paceBad) : Math.max(0, this.pace - f.paceHigh);
    }
    if (!good || !(this.skipped || f.swingKeeps)) this.skips = 0;
    this.light();
    if (this.pace >= f.hitPace) this.bare = false;
    this.land.stretch = (this.topSpeed / f.topSpeed) * this.longest;
  }

  end() {
    this.dead = true;
    this.say('crash', 1);
  }

  // Advances one fixed step.
  step(dt = STEP) {
    if (this.dead) return;
    const f = this.feel;
    const { high } = this;
    this.time += dt;
    if (high) {
      this.skyTime += dt;
      this.skyPoints += (15 + 45 * this.skyTime) * dt; // rises the longer you stay up
    } else this.skyTime = 0;

    if (this.pace > 1) this.pace = Math.max(1, this.pace - f.cool * dt);
    if (this.stage && this.pace < this.lights(this.stage - 1) - f.fireHold) {
      while (this.stage && this.pace < this.lights(this.stage - 1) - f.fireHold) this.stage--;
      this.boost = 0;
      this.say('cool', this.stage / 3);
    }
    if (this.boost > 0) {
      this.boost -= dt;
      const k = 1 + (f.fireThrust * dt) / this.speed;
      this.vx *= k;
      this.vy *= k;
    }
    if (this.burst > 1) {
      const part = this.burst * Math.min(1, dt * 20), k = 1 + part / this.speed;
      this.burst -= part;
      this.vx *= k;
      this.vy *= k;
    }
    if (f.swoop) this.stride = this.strideAt(this.x, this.y);
    if (f.stride) this.stride += (this.longest - this.stride) * Math.min(1, dt * (this.longest > this.stride ? 3.5 : 6));
    const s = this.speed;
    const top = this.topSpeed * (this.gliding ? f.glide.fast : 1);
    if (this.gliding && s < top) this.vx += (top - this.vx) * Math.min(1, dt); // the glide carries you
    if (s > top && !(this.boost > 0) && !(this.thrown && this.vy > 0) && !(f.heavy ? this.riding && this.vy < 0 : this.held && this.vy < 0)) { // a dive keeps everything it gains
      const k = 1 - (1 - top / s) * Math.min(1, f.fade * dt);
      this.vx *= k;
      this.vy *= k;
    }
    if (f.fastest && this.speed > f.fastest) { // faster than this nobody can see what comes
      const k = 1 - (1 - f.fastest / this.speed) * Math.min(1, 8 * dt);
      this.vx *= k;
      this.vy *= k;
    }
    if (f.shapes) {
      this.land.speed = Math.max(3500, this.topSpeed);
      this.land.build(this.x + Math.max(8000, this.vx * 1.9));
      this.peak = Math.max(this.peak, this.y);
    }
    if (f.throwFall) this.peak = Math.max(this.peak, this.y - this.land.levelAt(this.x));
    if (f.lands) deeper.age(this);
    if (f.events) { events.age(this, dt); events.blow(this, dt); }
    if (f.items) items.age(this);
    if (f.drops || f.places) this.land.build(this.x + 15000); // so the view knows of a drop well before it comes
    if (f.breaks) this.watchBowl();
    if (this.thrown && !this.bending && this.vy < 0) this.fallShort();
    this.move(dt);
    if (f.events && !this.dead) events.press(this);
    if (this.thrown && this.y + BALL > this.roof) {
      if (this.through) this.breakUp(); else this.dent();
    }
    if (f.ceiling && !this.dead && this.y + BALL > this.land.roofAt(this.x)) this.breakThrough();
    if (f.chase && !this.dead) {
      const [slow, more, most] = f.chase;
      this.front = Math.max(this.front + Math.min(most, slow + more * this.time) * dt, this.x - f.chaseLag);
      if (this.front > this.x - BALL) this.end();
    }
    if (this.x > this.far) { // distance pays by pace
      this.miles += ((this.x - this.far) / 100) * (0.25 + this.pace);
      this.far = this.x;
    }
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
    o.speed = Math.max(200, o.speed - this.pull * (o.angle < 0 ? f.fallWeight : 1) * Math.sin(o.angle) * dt);
    o.since += dt;
    const load = Math.min(1, o.since / o.load);
    o.angle += (o.speed / rope) * load * load * (3 - 2 * load) * dt;
    o.x += Math.cos(o.angle) * o.speed * (f.swoop ? this.strideAt(o.x, o.y) : this.stride) * dt;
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
    const o = this.begin(rope), rate = this.feel.traceRate;
    let gap = Infinity;
    for (let i = 0; i < 2 * rate && o.angle < 0.6; i++) {
      this.turn(o, rope, 1 / rate);
      gap = Math.min(gap, o.y - this.land.ground(o.x));
      if (o.angle < 0.35) see?.(o.x, o.y);
    }
    return gap - BALL;
  }

  // How late a hold would be now: 0 while the full rope clears the land, 1 where
  // even the tightest rope only just does, and more when it is too late.
  get late() {
    const full = this.reach, least = full * this.feel.ropeTight;
    if (this.trace(full) >= 50) return 0;
    let rope = full;
    while (rope > least && this.trace(rope) < 50) rope *= 0.92;
    return rope > least ? (1 - rope / full) / (1 - this.feel.ropeTight) : this.trace(least) < 0 ? 2 : 1;
  }

  // The rope hooks at once. A hold that would swing too high dives first, so
  // no hold ever climbs or stalls. A late one gets a tighter rope that just
  // skims the land, down to a limit.
  press() {
    if (this.held) return;
    this.held = true;
    if (this.snap) return; // the skip is already coming
    if (this.skims) { // between two skips of a row a press is the next one, whatever it is at
      this.heldAt = this.time;
      if (this.hop) items.tap(this);
      else if (this.skid > 0) { this.sharp = 1; this.skip(); }
      return;
    }
    const promised = this.armed; // a skip is already coming, and one more tap does not change that
    this.apart = [this.time - this.heldAt, this.apart[0]];
    this.heldAt = this.time;
    if (this.feel.heavy) {
      if (!this.opening) weight.press(this);
      return;
    }
    if (this.feel.curve) {
      this.lowest = -1;
      this.say('hook', 0);
      return;
    }
    if (this.feel.glide && !this.opening) {
      if (this.gliding || (this.gentle && this.climb < this.feel.glide.up)) this.glide();
      else if (this.climb < 0) this.hook(); // on the way up the rope waits
      return;
    }
    if (this.lowFlight) return this.snapDown();
    this.tapping = this.feel.tapTime > 0 && !this.opening && this.height < this.feel.tapNear;
    this.deep = this.vx * this.slope(this.x) - this.vy > this.feel.tapFall * this.pull;
    if (this.tapping && !this.falling) return; // on the way up the rope waits, so a tap too early does nothing
    if (this.hooked) return; // the opening swing
    // Only drumming on the screen is refused, never a tap soon after a swing.
    const rested = this.slung || (this.feel.clean ? Math.max(...this.apart) > this.feel.tapRest : this.time - this.freeAt >= this.feel.skipRest || (this.feel.near?.loose && this.skips > 0 && this.time - this.freeAt >= this.feel.near.loose));
    if (this.skid > 0) {
      if (rested) this.skip();
    } else {
      const spot = (rested || (promised && this.feel.near)) && this.landing(this.soonest + (promised && this.feel.near ? 0.1 : 0));
      // On steep land a rope that can still save you comes first.
      if (spot && !(spot.steep && this.late <= 1)) this.arm();
      else {
        const tap = this.feel.near && rested && (!this.slung || this.feel.near.loose) && this.landing(this.feel.near.tap);
        if (this.feel.near) this.armed = false;
        const { vx, vy, slung, threw, first, freeAt } = this;
        this.before = !tap && this.feel.near?.loose && this.height < this.feel.near.idle ? { at: this.time, vx, vy, slung, threw, first, freeAt } : null;
        this.hook();
        if (tap) { // let go at once and it was a tap
          this.early = this.time;
          this.cameIn = Math.atan2(this.vy, this.vx) - Math.atan(this.slope(this.x));
        }
      }
    }
  }

  // Low over the land, neither flying up high nor in a real fall, there
  // is no room to swing, and a rope only makes the ball hang. So there every press
  // is a skip: the ball snaps down to the land and skips off it. A swing or a throw
  // takes a higher flight. What counts is how high this flight goes, or how high it
  // must have come from to fall this fast, whatever sent the ball on its way.
  get lowFlight() {
    const { snap, fallWeight } = this.feel;
    if (!snap || this.opening || this.first || this.hooked || this.armed || this.skid > 0 || this.slung || this.threw) return false;
    const climb = this.bending ? this.speed * Math.sin(this.bendTo) - this.vx * this.slope(this.x) : this.climb; // where it is going, right after a release
    return this.height - BALL + climb ** 2 / (2 * this.pull * (climb < 0 ? fallWeight : 1)) < snap.below;
  }
  snapDown() {
    this.snap = 1;
    this.lifting = this.tapping = false;
    this.say('hook', 0.5);
  }
  // Only the way down is quicker. The speed stays what it was, so it is nothing to gain from.
  sinkDown(dt) {
    const { rest, fall, turn } = this.feel.snap, gap = this.height - BALL;
    if (this.snap === 1) {
      this.snap = 2;
      this.snapLeft = rest + gap / fall;
      this.sink = 0;
      this.soft = true; // it lands where the ball chose, so it is never too steep
      this.arm();
    }
    this.snapLeft = Math.max(0.02, this.snapLeft - dt);
    const want = gap / this.snapLeft + this.climb, most = (Math.tan(turn / DEG) * this.speed * dt) / STEP;
    this.sink = Math.max(0, this.sink + Math.max(-most, Math.min(most, want - this.sink)));
    this.vy -= this.pull * this.feel.fallWeight * dt;
    this.x += this.dash * dt;
    this.y += (this.vy - this.sink) * dt;
  }

  // How many seconds before the touch a press waits for it.
  get soonest() {
    const { near, slingEarly } = this.feel;
    if (near && this.first) return near.first;
    return near && this.armed ? near.tap : this.slung ? slingEarly : this.window.early;
  }

  get maybeTap() { return this.tapping && this.time - this.heldAt < this.feel.tapTime && !(this.deep && this.lowest >= 0); } // while held
  get falling() { return !this.lifting && this.vy < this.vx * this.slope(this.x); } // towards the land

  // A tap: up a little at once, for the same time at any speed. It keeps the
  // speed and the pace, but builds neither.
  lift() {
    const f = this.feel, land = Math.atan(this.slope(this.x + this.dash * 0.1)), now = Math.atan2(this.vy, this.vx);
    this.bendTo = land + Math.atan((this.pull * f.tapLift) / this.speed);
    this.bending = Math.max(2, (this.bendTo - now) / 0.06);
    this.lifting = true;
    this.fumbled = false;
    this.hushed = 0;
    this.taps++;
    this.say('lift', Math.min(1, this.taps / 8));
  }

  get climb() { return this.vy - this.vx * this.slope(this.x); } // upward speed, seen from the land
  get gentle() { return this.height < this.feel.glide.near && this.climb > -this.feel.tapFall * this.pull; } // low, and not out of a real fall

  // A tap: lifts at once, but as a push and not as a kick. Hurried taps lift
  // little or nothing. Out of a fall one always catches the ball.
  glide() {
    if (this.gliding && this.pushing > 0) return; // still being lifted by the last tap
    const { breath, push } = this.feel.glide, rested = Math.min(1, Math.max(0, (this.time - this.liftedAt) / breath - 0.5) * 2);
    this.force = this.gliding ? rested : 1;
    this.gliding = true;
    this.lowest = -1;
    this.hooked = this.diving = this.fumbled = false;
    this.bending = this.hushed = 0;
    this.liftedAt = this.time;
    if (this.force < 0.3) return this.say('slip', 0.5);
    this.pushing = push;
    this.taps++;
    this.say('lift', Math.min(1, this.taps / 8));
  }

  // Close to the land the ball sinks slowly and follows its shape. A tap is a
  // small correction that does less the higher you are.
  skate(dt) {
    const f = this.feel, { near, sink, most, up } = f.glide, soft = f.glideSink;
    let u = this.climb, h = this.height - BALL;
    if (this.pushing > 0) {
      const want = up * this.force * Math.max(0, 1 - h / near);
      const stop = u < 0 ? u ** 2 / (2 * Math.max(8, h - 30)) : 0; // as hard as it takes to stay off the land
      u = Math.max(u, Math.min(Math.max(want, 0), u + Math.max((want - u) / 0.1, stop) * dt));
      if (u >= 0 || this.pushing > f.glide.push) this.pushing -= dt; // first the fall ends, then it lifts
    } else u = Math.max(Math.min(u, -most * soft), u - sink * soft * dt);
    h += u * dt;
    if (h < 1 && this.pushing > 0) [h, u] = [1, Math.max(0, u)]; // a tap in time never touches down
    this.x += this.dash * dt;
    this.y = this.land.ground(this.x) + BALL + h;
    this.vy = u + this.vx * this.slope(this.x);
    if (this.bare && this.time - this.skimmedAt > f.glide.heal) this.bare = false;
    if (h <= 0) this.skim();
    else if (this.held && this.time - this.heldAt >= f.glide.hold) { // no tap: a swing
      this.gliding = false;
      this.hook();
    }
  }

  // Sank too far. It costs what a scrape costs.
  skim() {
    const f = this.feel;
    if (this.bare) return this.end();
    this.say('scrape', Math.min(1, this.pace / f.mostPace));
    this.pace *= f.scrape;
    this.bare = this.pace < f.hitPace;
    this.skimmedAt = this.time;
    this.force = 1;
    this.taps = this.streak = 0;
    this.vx *= f.hitSpeed;
    this.y = this.land.ground(this.x) + BALL + 1;
    this.vy = this.vx * this.slope(this.x);
    this.pushing = f.glide.push;
  }

  // Seconds before and after the touch in which a hold makes a skip.
  get window() {
    const f = this.feel, share = Math.max(f.skipLeast, f.skipTight ** this.skips);
    return { early: f.skipEarly * share, late: f.skipLate * share };
  }

  // Where the ball will touch the land if nothing is done, within some seconds.
  // Gives the stretch of land over which a hold makes a skip, or null.
  landing(within) {
    if (!this.feel.skip || this.opening || this.hooked) return null;
    const o = Object.assign(Object.create(Run.prototype), this, { tell: null, combo: null, held: Boolean(this.feel.heavy && this.held), swing: { ...this.swing }, touch() { this.dead = true; this.into = this.incidence; }, breakThrough() { this.dead = this.through = true; }, end() { this.dead = true; } });
    const { early, late } = this.window, dt = STEP * 2;
    const past = [];
    for (let t = 0; t <= within && !o.dead; t += dt) {
      past.push(o.x);
      o.step(dt);
    }
    if (!o.dead || o.through) return null;
    return { x: o.x, steep: this.tooSteep(o.into, o.x), into: o.into, from: past[Math.max(0, past.length - Math.round(early / dt))], to: o.x + o.dash * late, time: past.length * dt };
  }

  // The rope is ready and pulls the moment the ball touches the land.
  arm() {
    this.armed = true;
    this.armedAt = this.time;
    this.bending = 0;
    this.rope = this.reach * this.feel.ropeTight;
    this.swing = this.begin(this.rope);
    this.anchor();
    this.say('hook', 0.5);
  }

  // From here it is a swing on the tightest rope that has just passed its bottom.
  // Letting go, in Fire: the path goes on exactly as it was. On the way up you
  // fly, the later the higher. On the way down it is a throw.
  cast() {
    const f = this.feel;
    const down = this.hooked && this.lowest < 0;
    if (this.hooked && !down) {
      const low = this.lowest < f.close && !this.scraped;
      this.judge(low ? true : null);
      this.say(low ? 'good' : 'cut', this.edge);
    }
    this.slung = down && this.angle < 0 && Math.max(...this.apart) > f.slingRest && this.time - this.heldAt > 0.06;
    this.held = this.hooked = this.diving = false;
    if (!this.slung) return;
    if (this.skid > 0) this.skip(); // let go as it hits
    else if (!this.armed && this.landing(this.window.early)) this.arm();
  }

  // The skip in Fire: off the land at once, always about as high.
  bounce(blow) {
    const f = this.feel, land = Math.atan(this.slope(this.x));
    this.armed = this.hooked = this.diving = this.scraped = false;
    this.skid = 0;
    this.edge = 1;
    this.skipped = true;
    const faster = 1 + (f.skipKick + (f.throwPay ? f.throwKick * blow : 0)) / this.speed;
    this.vx *= faster;
    this.vy *= faster;
    if (blow && f.throwPay) this.boost = Math.max(this.boost, f.throwBoost * blow);
    this.judge(true, blow ? Infinity : Math.max(this.pace, f.plainPace)); // the hottest fire takes throws
    this.skipped = false;
    // All of it goes forward: the rise is the same at any speed, and off a
    // climb it only clears the land, or the ball would fly up out of sight.
    const { speed } = this, rise = Math.min(0.4, (f.skipUp * (1 - f.throwFlat * blow)) / speed);
    const most = Math.asin(Math.min(1, Math.sqrt(2 * this.pull * f.skipMost) / speed));
    const up = Math.max(land + 0.06, Math.min(land + rise, most));
    this.vx = Math.cos(up) * speed;
    this.vy = Math.sin(up) * speed;
    this.say('skip', Math.min(1, this.skips / 6));
    if (blow) this.say('blow', blow);
  }

  skip() {
    this.pay();
    // Thrown or swung down into the land: it pays on top, more the harder it hits.
    let blow = 0;
    if ((this.feel.throwPay || this.feel.signs) && (this.slung || this.threw)) {
      const [soft, hard] = this.feel.throwHit, hit = this.speed * Math.sin(Math.max(0, this.into) / DEG);
      // A tap on the touch gets it all, one that is off little or none: [this many seconds, to that many].
      const off = this.armed ? this.time - this.armedAt : this.skid > 0 ? this.window.late - this.skid : 0, [all, none] = this.feel.throwSharp;
      const sharp = this.feel.throwPay ? Math.min(1, Math.max(0, (none - off) / (none - all))) : 1;
      if (this.feel.throwFall) { // it turns height into speed: no height, no throw
        const [least, most] = this.feel.throwFall;
        blow = sharp * Math.min(1, Math.max(0, (this.peak - (this.y - this.land.levelAt(this.x)) - least) / (most - least)));
      } else blow = sharp * (0.3 + 0.7 * Math.min(1, Math.max(0, (hit - soft) / (hard - soft))));
    }
    this.dropped = this.slung || this.threw;
    this.slung = this.threw = false;
    const f = this.feel;
    this.drop = this.peak - (this.y - this.land.levelAt(this.x));
    if (f.steep) {
      if (!this.skims && this.tooSteep(this.into)) return this.dig();
      this.soft = false;
      const t = Math.min(1, Math.max(0, (this.into - f.flattest) / (f.steep - f.flattest)));
      this.kick = f.flatPay[0] + (f.flatPay[1] - f.flatPay[0]) * t;
    }
    this.fell = 0;
    this.skips++;
    this.mostSkips = Math.max(this.mostSkips, this.skips);
    if (f.throwPay) this.kick = 1 + f.throwPay * blow;
    if (f.clean) return this.bounce(blow);
    if (f.skim && this.combo && items.stone(this)) return;
    this.along(this.speed + f.skipKick * (f.throwPay ? 1 : this.kick) + (f.throwPay ? f.throwKick * blow : 0));
    if (blow && f.throwPay) this.boost = Math.max(this.boost, f.throwBoost * blow);
    this.peak = f.throwFall ? 0 : this.y;
    this.skipped = true;
    this.edge = 1;
    this.say('skip', Math.min(1, this.skips / 6));
    if (blow) this.say('blow', blow);
    if (!this.held) this.release(); // a tap is enough
  }

  // How steeply the land climbs over the next moment, as an angle: what a flight
  // has to rise by just to stay off it. 0 on hills, which fall away again.
  get uphill() {
    const { climbs } = this.feel;
    if (!climbs) return 0;
    const far = this.dash * climbs.over, mean = ((this.land.ground(this.x + far) - this.land.ground(this.x)) / far) * this.stride;
    return Math.atan(mean) * Math.min(1, Math.max(0, (mean - climbs.from[0]) / (climbs.from[1] - climbs.from[0])));
  }

  // Degrees between the path and the land it is about to touch.
  get incidence() { return (Math.atan(this.slope(this.x)) - Math.atan2(this.vy, this.vx)) * DEG; }

  // After a hit, the next touch always lets you skip, so one mistake is never two.
  tooSteep(angle, x = this.x) {
    const f = this.feel;
    return f.steep > 0 && !this.soft && angle > (this.land.bareAt(x) ? f.steep : f.steepGrass);
  }

  // A tap where only a swing would do: the ball digs in and hops out slower.
  dig() {
    const f = this.feel, up = Math.atan(this.slope(this.x)) + f.hop / DEG, s = Math.max(2300, this.speed * f.digSpeed);
    this.say('dig', this.pace / f.mostPace);
    this.pace *= f.digPace;
    this.skips = this.streak = this.skid = this.bending = 0;
    this.armed = this.hooked = this.diving = this.skipped = false;
    this.freeAt = this.time;
    this.soft = true;
    this.dug = this.held; // this hold is spent
    this.peak = this.y;
    this.vx = Math.cos(up) * s;
    this.vy = Math.sin(up) * s;
  }

  // On the rope, moving along the land, at this speed.
  along(speed) {
    this.armed = this.diving = this.scraped = this.skipped = this.tapping = false;
    this.skid = this.bending = 0;
    this.hooked = true;
    this.tight = 1;
    this.rope = this.reach * this.feel.ropeTight;
    this.lowest = BALL;
    this.sure = this.time + 0.12;
    this.swing = this.begin(this.rope);
    this.swing.angle = Math.atan(this.slope(this.x)) + (this.scraped ? 0 : this.feel.glance / 2);
    this.swing.since = this.swing.load;
    this.vx = Math.cos(this.angle) * speed;
    this.vy = Math.sin(this.angle) * speed;
    this.anchor();
  }

  // The ball reaches the land.
  touch() {
    const { feel: f, swing } = this;
    if (this.breaking) return deeper.smash(this);
    if (f.heavy) return weight.touch(this);
    this.into = this.incidence;
    const snapping = this.snap > 0;
    this.skimmed = this.time;
    if (!this.skims) this.sharp = 1;
    this.snap = this.sink = 0;
    this.leap = this.first && Boolean(f.near);
    this.coming = false;
    this.first = false;
    this.y = this.land.ground(this.x) + BALL;
    if (this.opening || !(f.skip || this.lifting || (f.graze && this.hooked))) return this.end();
    if (this.armed || snapping) return this.skip();
    const land = Math.atan(this.slope(this.x)), s = this.speed;
    if (f.near && !this.hooked && this.time < this.sure) { // still leaving after a skip: this is no second touch
      const up = Math.max(Math.atan2(this.vy, this.vx), land);
      this.vx = Math.cos(up) * s;
      this.vy = Math.sin(up) * s;
      return;
    }
    if (this.lifting) { // a tap in time never touches down
      this.vx = Math.cos(land) * s;
      this.vy = Math.sin(land) * s;
      return;
    }
    if (this.hooked && (this.time < this.sure || ((f.clean || f.holds) && this.lowest >= 0))) { // the rope already pulls up: it slides along the land
      if (f.holds && this.time >= this.sure && !(f.near?.loose && this.fromFar)) this.scraped = true; // and is no low swing any more
      swing.angle = Math.max(swing.angle, land);
      return;
    }
    if (this.hooked && f.slingEarly && this.lowest < 0) { // thrown onto the land: letting go now skips
      this.hooked = this.diving = false;
      this.slung = true;
    } else if (this.hooked) { // the hold came too late to swing and too early to skip
      if (this.bare) return this.end();
      this.say('scrape', Math.min(1, this.pace / f.mostPace));
      this.pace *= f.scrape;
      this.bare = this.pace < f.hitPace;
      this.skips = 0;
      this.along(s * f.hitSpeed);
      this.scraped = true;
      return;
    }
    // No hold yet: a moment of skidding in which one still makes a skip.
    this.skid = this.window.late;
    this.bending = 0;
    this.vx = Math.cos(land + f.glance) * s;
    this.vy = Math.sin(land + f.glance) * s;
  }

  // Held all the way into the land: the rope takes over from there. Safe, and worth nothing.
  ride() {
    const angle = Math.atan2(this.vy, this.vx);
    this.slung = this.threw = false;
    this.along(this.speed);
    this.swing.angle = angle;
    this.scraped = true;
    this.skips = this.edge = 0;
  }

  // Skidded on without a hold: all pace is gone, or the run is over.
  tumble() {
    const f = this.feel, land = Math.atan(this.slope(this.x));
    if (this.bare) return this.end();
    this.say('tumble', Math.min(1, this.pace / f.mostPace));
    this.skips = this.streak = this.skid = 0;
    this.pace *= f.tumbleKeeps;
    this.bare = this.pace < f.hitPace;
    this.land.stretch = 1 + (f.paceSpeed * this.pace) / f.topSpeed;
    const s = Math.max(2300, Math.min(3600, this.speed * f.hitSpeed)), up = land + 0.5;
    this.dazed = true;
    if (f.throwFall) this.peak = 0;
    this.slung = this.threw = false;
    this.soft = true;
    const go = (angle) => {
      if (f.glance) { // it is in the air already, so the path bends up instead of kinking
        const now = Math.atan2(this.vy, this.vx);
        this.vx = Math.cos(now) * s;
        this.vy = Math.sin(now) * s;
        this.bendTo = angle;
        this.bending = 7;
        return;
      }
      this.vx = Math.cos(angle) * s;
      this.vy = Math.sin(angle) * s;
    };
    go(up);
    for (let more = 0.05; f.missAir && more < 0.6 && this.landing(f.missAir); more += 0.05) go(up + more);
  }

  hook() {
    this.pay();
    this.slung = this.threw = false;
    this.skipped = this.scraped = this.lifting = false;
    this.hooked = true;
    this.lowest = -1;
    this.bending = 0;
    this.diving = false;
    this.grab = null;
    this.drawn = this.stored = 0;
    this.taut = this.room();
    this.rope = this.reach;
    this.swing = this.begin(this.rope);
    if (!this.opening && !(this.tapping && this.falling) && !(this.feel.glide && this.gentle) && this.trace(this.rope) > this.feel.diveTo) {
      this.diving = true;
      this.breaking = Boolean(this.feel.lands) && deeper.canBreak(this);
      if (this.winds && this.feel.sling.reel) this.reachDown();
    }
    else this.catch();
    this.anchor();
    this.say('hook', 0.5);
  }

  catch() {
    this.diving = false;
    this.rope = this.opening ? 9000 : this.reach; // the opening one is as long as the land allows
    const full = this.rope;
    const shortest = full * (this.opening ? 0.01 : this.feel.ropeTight);
    while (this.rope > shortest && this.trace(this.rope) < 50) this.rope *= 0.92;
    this.tight = this.opening ? 0 : Math.min(1, (1 - this.rope / full) / (1 - this.feel.ropeTight));
    this.swing = this.begin(this.rope);
  }

  // The point in the sky the ball swings round.
  anchor() {
    const { angle } = this.swing;
    this.cx = this.x - Math.sin(angle) * this.rope * this.stride;
    this.cy = this.y + Math.cos(angle) * this.rope;
  }

  // The rope grabs the land ahead and hauls the ball down to it.
  reachDown() {
    const x = this.x + Math.max(1.15 * this.height * this.stride, 0.42 * this.dash); // far enough to get down there
    this.grab = { x, y: this.land.ground(x) };
  }
  haul(dt) {
    const { sling, fallWeight } = this.feel, { grab } = this;
    const to = Math.atan2(grab.y - this.y, (grab.x - this.x) / this.stride);
    if (grab.x < this.x || to < -1) return (this.grab = null); // too close below: it lets go
    const load = Math.min(1, (this.time - this.heldAt) / 0.07), angle = Math.atan2(this.vy, this.vx);
    const speed = this.speed + (sling.reel * load - this.pull * fallWeight * Math.sin(angle)) * dt;
    const turned = angle + Math.max(-1, Math.min(1, (to - angle) / 0.12)) * sling.turn * load * dt;
    this.vx = Math.cos(turned) * speed;
    this.vy = Math.sin(turned) * speed;
    this.x += this.dash * dt;
    this.y += this.vy * dt;
  }
  // The elastic rope: tied to the land from high up, the ball strains against it
  // and slows, and what it loses is stored. The higher, the more it can stretch.
  room() {
    const { sling } = this.feel;
    if (!sling?.elastic) return 0;
    const [none, all] = sling.elastic.from;
    return sling.elastic.most * Math.min(1, Math.max(0, (this.height - none) / (all - none)));
  }
  strain(dt) {
    const { draw } = this.feel.sling.elastic, load = Math.min(1, (this.time - this.heldAt) / 0.1);
    const less = Math.min(this.taut - this.drawn, draw * load * dt, this.speed - 2500), was = this.speed;
    if (less <= 0) return;
    this.drawn += less;
    this.stored += (was ** 2 - (was - less) ** 2) / 2;
    this.vx *= 1 - less / was;
    this.vy *= 1 - less / was;
  }
  // Drumming on the screen winds up nothing, as it throws nothing.
  get winds() { return Boolean(this.feel.sling) && Math.max(...this.apart) > this.feel.slingRest; }
  // How far the throw is wound up, 0 to 1.
  get wound() {
    const { sling } = this.feel;
    if (sling?.elastic) return this.diving ? this.drawn / sling.elastic.most : 0;
    return this.winds && this.diving ? Math.min(1, Math.max(0, (this.time - this.heldAt - sling.wind[0]) / (sling.wind[1] - sling.wind[0]))) : 0;
  }

  // Where on the land a wound-up throw goes, for the picture: null while there is none.
  get aim() {
    if (!this.winds || !this.diving) return null;
    if (this.grab) return this.grab;
    const { down, reel, elastic } = this.feel.sling;
    if (reel || (elastic && !this.drawn)) return null;
    const x = this.x + (this.height * this.stride) / Math.tan((down[0] + (down[1] - down[0]) * this.wound) / DEG);
    return { x, y: this.land.ground(x) };
  }

  // Heavier, but only in direction: the speed is what a normal fall would give.
  dive(dt) {
    const f = this.feel;
    if (this.taut && this.winds) this.strain(dt);
    const was = this.speed, y = this.y;
    const weight = f.glide ? f.fallWeight + (f.diveWeight - f.fallWeight) * Math.min(1, (this.time - this.heldAt) / 0.15) : f.diveWeight;
    if (this.grab) {
      this.haul(dt);
      this.swing.angle = Math.atan2(this.vy, this.vx);
      this.rope = this.reach;
      if (this.breaking) return deeper.watch(this); // this one goes through the ground
      if (this.vy < 0 && (this.trace(this.rope * f.sling.save) <= 60 || (f.near?.loose && this.first && this.late > 0))) { // as late as it can still save you
        this.catch();
        this.tight = 0; // it pays as a safe swing, not as a daring late one
      }
      return;
    }
    const steepest = f.steepThrow || f.places /* drops are steep */ ? Math.min(this.vy, -1.3 * this.vx) : -1.3 * this.vx; // a steeper fall goes on as it is
    this.vy = Math.max(this.vy - this.pull * weight * dt, steepest);
    this.x += this.dash * dt;
    this.y += this.vy * dt;
    const fair = Math.sqrt(Math.max(1, was ** 2 + 2 * this.pull * f.fallWeight * (y - this.y))) / this.speed;
    this.vx *= fair;
    this.vy *= fair;
    this.swing.angle = Math.atan2(this.vy, this.vx);
    this.rope = this.reach;
    if (this.breaking) deeper.watch(this);
    else if (this.vy < 0 && this.trace(this.rope) <= f.diveTo) {
      this.catch();
      if (this.stored) this.burst += Math.sqrt(this.speed ** 2 + 2 * this.stored) - this.speed; // held on: it gives back what it took, and no more
      this.stored = 0;
    }
  }

  // Calls see(x, y) along the swing a hold would give right now. Returns the
  // height at its bottom.
  plan(see) {
    const o = Object.assign(Object.create(Run.prototype), this, { tell: null, combo: null, held: false, hooked: false });
    o.press();
    for (let i = 0; i < 110 && !o.dead && o.lowest < 0; i++) {
      o.move(1 / 100);
      if (i % 3 === 0) see?.(o.x, o.y);
    }
    return o.dead ? 0 : o.lowest;
  }

  // Letting go just past the bottom cuts the upward arc: low, forward and
  // faster. Letting go late sends you up a little, more with pace.
  release() {
    const f = this.feel;
    this.kept = false;
    if (this.skims) { this.held = false; this.freeAt = this.time; return; }
    if (this.torn) { // too late to let go: it goes through
      this.held = false;
      return;
    }
    this.breaking = false;
    this.dug = false;
    this.freeAt = this.time;
    if (f.curve || f.heavy) {
      this.held = false;
      if (f.heavy) weight.letGo(this);
      return;
    }
    if (this.opening && this.hooked) { // a tap is enough to start
      this.held = false;
      return;
    }
    if (this.armed || this.snap) { // let go before the touch: the skip still comes
      this.held = false;
      return;
    }
    if (f.glide && !this.opening && (!this.hooked || this.lowest < 0)) { // before the bottom
      this.held = false;
      if (this.gliding) return;
      if (this.hooked && this.height < f.glide.near) return this.glide(); // a tap out of a fall catches it
      this.fumbled = this.hooked && f.oneGrab;
      this.hooked = this.diving = false;
      return;
    }
    if (f.clean) return this.cast();
    if (this.before && this.before.at === this.heldAt && this.time - this.heldAt <= f.near.quick[0]) return this.idle();
    if (f.near && this.early === this.heldAt && this.time - this.heldAt <= f.near.quick[this.lowest < 0 ? 0 : 1]) return this.tapped();
    if (this.maybeTap) {
      if (this.hooked) this.lift();
    } else if (this.hooked && !this.diving && this.lowest >= 0) {
      this.taps = 0;
      const land = Math.atan(this.slope(this.x + this.dash * 0.15));
      const past = (this.angle - land) * DEG;
      if (past < f.cutWindow || (f.near?.loose && this.skipped)) {
        // A swing leaves low and flat, a skip pops up, and a throw spends its height.
        const thrown = this.skipped && this.kick > 1 && !this.leap;
        const pops = this.skipped && f.skipAngle && !(f.holds && this.time - this.heldAt > f.holds[1]); // held on, it leaves like the swing it is
        let up = land + (pops || (this.skipped && thrown) ? (thrown ? f.throwAngle : f.skipAngle) : f.cutAngle) / DEG;
        if (f.rises) up = Math.min(up, (f.climbs ? this.uphill * (pops ? f.climbs.skip : 1) : 0) + Math.asin(Math.min(1, Math.sqrt(2 * this.pull * f.rises[pops && !thrown ? 1 : 0]) / this.speed)));
        if (f.near && this.skipped) up = Math.max(up, Math.atan(this.slope(this.x)) + f.throwAngle * (this.leap ? 2.5 : 1) / DEG); // never back into the land it just left
        this.bend(up);
        const low = this.lowest < f.close && !this.scraped;
        this.judge(low ? true : null, f.skipAngle && this.skipped && !thrown ? Math.max(this.pace, f.skipFull) : Infinity);
        this.say(low ? 'good' : 'cut', this.edge);
        if (f.items && this.skipped && !this.leap) items.leave(this, thrown); // now that all it pays is in its speed
        if (low && !this.skipped && this.fell > 0.25) this.say('plunge', this.fell);
      } else if (this.inBowl) this.throwUp();
      else if (f.ceiling) this.launch();
      else this.rise(null);
    } else if (this.hooked) {
      const { wound } = this;
      if (this.winds && this.diving && this.vy < 0 && !(f.sling.elastic && !this.drawn)) this.hurl(wound);
      else this.bend(Math.max(this.angle, f.spill / DEG));
      this.fumbled = f.oneGrab;
      this.threw = !this.opening && this.angle < 0 && Math.max(...this.apart) > f.slingRest && this.time - this.heldAt > 0.06;
      this.slung = this.threw && f.slingEarly > 0;
    }
    this.held = this.hooked = this.diving = false;
    if (this.slung && this.skid > 0) this.skip(); // let go as it hits
    else if (this.slung && !this.armed && this.landing(this.window.early)) this.arm();
  }

  // A tap a little before the touch: the rope never really pulled. The ball
  // comes down as it would have, and skips.
  tapped() {
    const f = this.feel;
    this.held = this.hooked = this.diving = false;
    this.fumbled = f.oneGrab;
    this.arm();
    this.bendTo = Math.min(this.angle, this.cameIn + Math.atan(this.slope(this.x)));
    this.bending = f.near.turn;
  }

  // A quick tap close above the land, but too early for a skip: the ball goes on as
  // if nothing had happened. Taps in a hurry are no swings, and the next one counts.
  idle() {
    const f = this.feel, { at, vx, vy, slung, threw, first, freeAt } = this.before, t = this.time - at;
    this.held = this.hooked = this.diving = this.breaking = false;
    Object.assign(this, { slung, threw, first, freeAt, lowest: -1, hushed: 0 });
    this.bendTo = Math.atan2(vy - this.pull * (vy < 0 ? f.fallWeight : 1) * t, vx);
    this.bending = f.near.turn;
  }

  // Holding on to the end: the rope throws you up, higher the faster you are.
  launch() {
    const f = this.feel, k = 1 + (f.launchPush * Math.min(1, this.pace)) / this.speed;
    this.vx *= k;
    this.vy *= k;
    this.bending = 0;
    this.owed = Math.min(f.launchCost, this.pace / 2);
    this.moves++;
    this.say('launch', Math.min(1, this.pace));
  }

  // Break: where the next bowl begins, seen from here.
  nextBowl(far) {
    const { deep } = this.feel.breaks;
    this.land.bowl = { from: this.x + far, to: 0, deep, long: 60000 };
  }
  get inBowl() { const b = this.land.bowl; return Boolean(b && b.to && this.x > b.from && this.x < b.to); }
  get roof() { return this.land.levelAt(this.x) + this.feel.breaks.roof; }
  get asks() { const { stage } = this.feel.breaks; return Math.max(1, stage[Math.min(this.floor, stage.length) - 1] - this.dents); } // the light this floor's ceiling needs
  get ready() { return this.awake >= this.asks; }
  watchBowl() {
    const f = this.feel, { bowl } = this.land;
    while (this.awake < 3 && this.pace >= f.wakes[this.awake]) this.awake++;
    while (this.awake && this.pace < f.wakes[this.awake - 1] - 0.08) this.awake--;
    if (!bowl.to) bowl.long = f.breaks.bowl * this.topSpeed * this.longest;
    else if (this.x > bowl.to && !this.thrown) this.nextBowl(f.breaks.again);
  }

  // Held on to the end of a swing in the bowl: up to the ceiling.
  throwUp() {
    this.through = this.ready;
    this.thrown = true;
    this.lifting = false;
    const up = 1.25 * Math.sqrt(2 * this.pull * Math.max(300, this.roof - this.y)), s = Math.hypot(this.vx, up);
    this.bendTo = Math.atan2(up, this.vx);
    this.bending = Math.max(3, Math.abs(this.bendTo - this.angle) / 0.08);
    this.vx = Math.cos(this.angle) * s;
    this.vy = Math.sin(this.angle) * s;
    this.moves++;
    this.say('launch', this.through ? 1 : 0.3);
  }

  // Not hot enough: it holds, but cracks.
  dent() {
    this.y = this.roof - BALL;
    this.vy = -0.2 * Math.abs(this.vy);
    this.bending = 0;
    this.dents++;
    this.say('dig', 1);
  }

  fallShort() {
    this.thrown = this.through = false;
    this.pace *= 1 - this.feel.shortCost;
    this.streak = 0;
    this.say('short', 0.5);
  }

  breakUp() {
    const f = this.feel, b = f.breaks, { x, roof } = this;
    this.say('burst', Math.min(1, this.floor / 6)); // while the old floor is still there to be seen
    this.floor++;
    this.dents = 0;
    const at = ([first, more, most]) => first + Math.sign(most - first) * Math.min(Math.abs(most - first), more * (this.floor - 1));
    this.land = Land.above(this.land, x, roof, { name: 'calm', tall: at(b.tall), wave: at(b.wave), every: 0 });
    this.nextBowl(b.floor);
    this.land.stretch = (this.topSpeed / f.topSpeed) * this.longest;
    this.y = this.land.ground(x) + BALL + 30;
    this.vy = this.pull * 0.4;
    this.vx = Math.max(this.vx, this.topSpeed * 0.9);
    this.hooked = this.diving = this.thrown = this.through = this.bare = false;
    this.bending = 0;
    this.bonus += Math.round(300 * this.floor * (1 + this.pace));
  }

  // Back down without having broken through.
  pay() {
    if (!this.owed) return;
    this.pace -= this.owed;
    this.owed = 0;
    this.say('short', 0.5);
  }

  breakThrough() {
    const f = this.feel, [first, more, most] = f.ceiling;
    const y = this.land.roofAt(this.x);
    this.floor++;
    this.say('burst', Math.min(1, this.floor / 6)); // while the old floor is still there to be seen
    this.land = Land.above(this.land, this.x, y, KINDS[(this.floor - 1) % KINDS.length]);
    this.land.drops = f.drops;
    this.land.ceiling = Math.min(most, first + more * (this.floor - 1));
    this.y = this.land.ground(this.x) + BALL + 30;
    this.vy = Math.max(this.vy, f.floorRise);
    this.hooked = this.diving = this.armed = false;
    this.bending = this.owed = 0;
    this.pace = Math.min(f.mostPace, this.pace + f.floorPace);
    this.boost = f.fireBoost;
    this.bonus += Math.round(300 * this.floor * (1 + this.pace));
  }

  // Up, but never far, and always onward: the speed that would have gone into
  // height is lost instead.
  rise(good) {
    const f = this.feel;
    const most = Math.sqrt(2 * this.pull * (f.lift[0] + (f.lift[1] - f.lift[0]) * Math.min(1, this.pace)));
    this.bend(Math.min(this.angle, Math.asin(Math.min(1, most / this.speed))));
    if (f.glide) this.turning = this.bending = Math.max(9, this.bending);
    this.judge(good);
  }

  // Turns the path towards an angle, as smoothly as the rope did.
  // Letting go of a wound-up throw: down at once, and faster.
  hurl(wound) {
    const { kick, down, turn, reel, elastic } = this.feel.sling, part = ([least, most]) => least + (most - least) * wound;
    this.burst += elastic ? Math.sqrt(this.speed ** 2 + 2 * elastic.gives * this.stored) - this.speed : part(kick);
    this.stored = 0;
    if (!reel) {
      this.bendTo = Math.min(this.angle, -part(down) / DEG);
      this.bending = turn;
    }
    this.say('hurl', wound);
  }
  bend(to) {
    if (this.feel.glide && this.swing) { // goes on turning as fast as the rope did
      const load = Math.min(1, this.swing.since / this.swing.load);
      this.turning = (this.speed / this.rope) * load * load * (3 - 2 * load);
    }
    this.bendTo = to;
    this.bending = Math.max(2, (this.speed / this.rope) * this.feel.bend);
  }

  move(dt) {
    const f = this.feel;
    if (this.hop) return items.ride(this, dt);
    if (this.skid > 0) {
      this.skid -= dt;
      if (f.glance) { // already on its way up: a late hold still makes a skip
        this.x += this.dash * dt;
        this.y = Math.max(this.y + this.vy * dt, this.land.ground(this.x) + BALL);
        if (this.skid <= 0) (this.skims ? items.lapse(this) : f.holds && this.held ? this.ride() : this.tumble());
        return;
      }
      const s = this.speed, land = Math.atan(this.slope(this.x));
      this.vx = Math.cos(land) * s;
      this.vy = Math.sin(land) * s;
      this.x += this.dash * dt;
      this.y = this.land.ground(this.x) + BALL;
      if (this.skid <= 0) this.tumble();
      return;
    }
    // Pressed for a skip but held on, with room left to swing: then it is a swing.
    if (f.holds && this.armed && !this.snap && this.held && this.time - this.heldAt > (f.near && this.first ? f.near.slow : f.holds[0]) && this.height > BALL + 60 && this.late < 1) {
      this.armed = false;
      this.hook();
    }
    if (f.heavy) return weight.weigh(this, dt);
    if (f.curve) {
      if (this.bare && this.time - this.skimmedAt > f.curve.heal) this.bare = false;
      return fly(this, dt);
    }
    if (this.gliding) return this.skate(dt);
    if (this.snap === 2 || (this.snap && this.climb <= 0 && this.time - this.skimmed > this.feel.snap.beat)) this.sinkDown(dt);
    else if (this.diving) {
      this.dive(dt);
      this.anchor();
    } else if (this.hooked) {
      const o = this.swing;
      Object.assign(o, { x: this.x, y: this.y, speed: this.speed });
      if (this.lowest >= 0) { // the rope pays out, so even a hard yank ends in a calm rise
        const long = (o.speed * f.payOut) / (f.cutWindow / DEG);
        if (long > this.rope) this.rope += (long - this.rope) * Math.min(1, dt * 16);
      }
      this.turn(o, this.rope, dt);
      this.x = o.x;
      this.y = o.y;
      this.vx = Math.cos(o.angle) * o.speed;
      this.vy = Math.sin(o.angle) * o.speed;
      this.anchor();
      if (this.lowest < 0 && this.angle >= 0) this.bottom(o.speed);
      if (this.hushed && this.time - this.heldAt >= f.tapTime) this.boom(this.hushed);
      if (this.hooked && this.angle * DEG > (this.inBowl ? f.breaks.throwTo : f.letGoAngle)) {
        this.hooked = false;
        if (this.inBowl) this.throwUp();
        else if (f.ceiling) this.launch();
        else if (f.clean) this.judge(null);
        else if (f.near?.loose && this.skipped) { // it was a skip, and a slow thumb does not undo that: it leaves as if let go
          this.hooked = true;
          this.release();
          this.held = true;
        } else {
          this.rise(false);
          this.say('slip', 0.5);
        }
      }
    } else {
      if (this.bending) {
        const now = Math.atan2(this.vy, this.vx), left = this.bendTo - now;
        this.turning += (this.bending - this.turning) * Math.min(1, dt * 15);
        const most = dt * (f.glide ? this.turning * Math.min(1, 0.15 + Math.abs(left) / 0.15) : this.bending); // eases in and out
        const s = this.speed, to = now + Math.max(-most, Math.min(most, left));
        this.vx = Math.cos(to) * s;
        this.vy = Math.sin(to) * s;
        if (Math.abs(left) <= most) {
          this.bending = 0;
          this.lifting = false;
          this.freeSince = this.time;
        }
      } else if (this.held && !this.armed && !this.snap && !this.dug && (this.tapping ? this.falling || this.time - this.heldAt >= f.tapTime : this.vy < 0)) return this.hook(); // the rope let go, the thumb did not: it hooks again
      else if (f.glide) { // the weight comes on smoothly, after a release and over the top
        const down = this.held ? 1 : Math.min(1, Math.max(0, -this.vy / (0.1 * this.pull)));
        this.vy -= this.pull * (1 + (f.fallWeight - 1) * down) * Math.min(1, (this.time - this.freeSince) / 0.08) * dt;
      } else this.vy -= this.pull * (this.vy < 0 || (f.near?.loose && this.climb < 0 && this.height < f.near.from) ? f.fallWeight : 1) * dt; // it also falls when the land comes up to it
      if (this.kept && this.vy < 0 && this.height < 3000 && this.late > 0) { // still held: the rope catches it in time
        this.kept = false;
        this.held = true;
        this.heldAt = this.time;
        return this.hook();
      }
      if (this.coming) this.vy = Math.max(this.vy, -f.near.open.most);
      if (f.near) this.follow(dt);
      this.x += this.dash * dt;
      this.y += this.vy * dt;
    }
    if (this.height <= BALL) this.touch();
  }

  // Over a crest the land falls away under a fast ball as quickly as the ball
  // falls, or quicker, so it hangs. Close above it, once the ball falls, the path
  // bends along with the land: coming down all the way, so the touch comes when it
  // would over even ground, and otherwise just enough that it never hangs.
  // It only turns, never sharply, so it gives no speed, and it never acts while the ball rises.
  follow(dt) {
    const { from, full, hang } = this.feel.near, share = Math.min(1, (from - (this.height - BALL)) / (from - full));
    if (share <= 0 || this.vy >= 0) return;
    const { speed, climb } = this;
    let away = Math.atan(this.slope(this.x)) - Math.atan(this.slope(this.x + this.dash * dt));
    if (climb >= 0) away -= (1 - hang) * this.pull * this.feel.fallWeight * dt / speed;
    if (away <= 0) return;
    const most = (this.feel.followMost * Math.PI / 180) * (dt / STEP); // past the edge of a step the land drops away at once, and the ball must not snap down after it
    const to = Math.atan2(this.vy, this.vx) - Math.min(most, away * share);
    this.vx = Math.cos(to) * speed;
    this.vy = Math.sin(to) * speed;
  }

  boom(speed) {
    this.hushed = 0;
    this.say('bottom', Math.min(1, speed / 3500));
    if (this.edge >= this.feel.razor) this.say('razor', this.edge);
  }

  bottom(speed) {
    const f = this.feel;
    this.lowest = Math.max(0, this.height);
    this.fromFar = this.first;
    this.first = false;
    if (f.throwFall) this.peak = 0;
    const low = Math.max(0, 1 - Math.max(0, this.lowest - BALL - 50) / (f.close - BALL - 50));
    this.edge = this.tight > 0 ? 0.4 + 0.6 * this.tight : 0.4 * low;
    if (f.shapes && !this.opening) {
      const [least, most] = f.fall;
      this.fell = Math.min(1, Math.max(0, (this.peak - (this.y - this.land.levelAt(this.x)) - least) / (most - least)));
      this.peak = this.y;
      this.soft = false;
    }
    if (this.fumbled) this.edge = 0;
    this.fumbled = false;
    if (this.maybeTap) this.hushed = speed; // it may still be a tap
    else this.boom(speed);
    if (this.opening) {
      this.opening = false;
      if (!this.held) this.release();
    }
  }
}
