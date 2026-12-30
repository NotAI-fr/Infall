// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen shows 1400 to 4200 units across.
// The swing is Razor from 0.13.0, which David likes: leave its numbers alone.
// What is marked "fix" takes out faults of 0.4.0: jerks, stalls and trips into the sky.

export const FEEL = {
  // Gravity
  gravity: 2400, // downward pull, units per second squared
  fallWeight: 1.8, // gravity multiplier on the way down
  heavier: 0, // 1: gravity grows with your cruising speed, so flights never get longer

  // Rope
  ropeGrip: 7000, // how hard the rope turns you; higher gives tighter swings
  ropeLoad: 0.2, // seconds the rope takes to load up before it pulls fully
  ropeMin: 420, // shortest and longest rope
  ropeMax: 2400,
  ropeTight: 0.3, // a late hook may tighten the rope to this share to skim the land
  letGoAngle: 33, // degrees upward where the rope lets go by itself (fix, was 65)
  diveTo: 230, // fix: a hold that would swing higher than this over the land dives first
  diveWeight: 4, // how sharply it dives, as a multiple of gravity; it adds no extra speed
  payOut: 0.28, // fix: past the bottom the rope pays out, so the cut window lasts this many seconds at any speed
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  cutAngle: 15, // the low forward angle, over the land, that a cut sends you off at
  bend: 1.3, // fix: letting go bends the path at this multiple of the turn the rope had, never at once
  spill: -15, // fix: letting go before the bottom levels the path to this many degrees, so a tap is no nosedive
  lift: [120, 900], // fix: a late release rises about this far at most, at no pace and at full pace
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 3500, // every run opens in a dive at this speed,
  startAngle: 42, // this many degrees down
  topSpeed: 2200, // cruising speed at no pace; anything above it fades, except in a dive
  paceSpeed: 2800, // full pace adds this much cruising speed
  fade: 1.5, // share of the extra speed that fades per second
  surge: 600, // burst of speed from a good cut, which then fades
  edgeSurge: 1700, // extra burst from a swing on the very edge

  // Edge: 0 for a swing that only just counts as low, 0.4 for one that skims
  // the land on a full rope, up to 1 for the latest hold that still saves you
  paceSafe: 0.4, // the pace that cuts with no edge can build up to; edge 1 leads to full pace
  fullPace: 9, // pace above this adds no cruising speed
  paceEdge: 1, // the pace that the riskiest swings can build up to
  paceCurve: 1, // above 1, more of that way is kept for the very edge
  paceStep: 0.3, // share of the way there that one good cut takes you
  paceHigh: 0.05, // pace lost by a swing that does not count as low
  paceBad: 0.5, // share of the pace lost by hanging on too long
  rest: 1.1, // seconds between two cuts for the full reward; faster ones earn a smaller share
  razor: 0.6, // from this much edge on, the game reacts: sparks, a hit, a sound of its own

  // Skipping: hold as the ball touches the land and it skips off like a stone.
  skip: 1, // 0 turns off skipping and hits, so touching the land ends the run
  skipEarly: 0.08, // a hold counts from this many seconds before the touch
  skipLate: 0.05, // to this many after it, while the ball skids
  skipTight: 0.88, // every skip in a row shrinks that window to this share
  skipLeast: 0.4, // but never below this share
  skipRest: 0.3, // seconds since you last let go before a hold can skip, so tapping wildly does not
  skipPause: 0, // seconds between two skips for the full reward; 0 takes that of rest
  skipKick: 700, // speed at once from a skip
  skipSurge: 500, // extra burst when you let go of one, on top of a full edge
  skipPace: 0.24, // pace from a skip; only skips take it past full
  mostPace: 1.8, // the most pace, 1 being full
  skipPoints: [0.5, 5], // points multiplier added per skip in a row, and the most it reaches
  cool: 0.09, // pace above full lost per second

  // Fire is what being fast looks like. It follows pace and has no meter of its own.
  fire: [0.6, 1, 1.4], // pace at which it lights, burns hotter, and hottest
  fireHold: 0.12, // pace must fall this far below a stage before that stage is lost
  fireBoost: 0.6, // seconds of thrust when a stage is reached, in which no speed fades
  fireThrust: 3200, // how hard it pushes, units per second squared

  wakes: [0.3, 0.55, 0.8], // the same for the light in the ball where there is no fire

  // Hits take the pace you built. A hit with nothing left to take ends the run.
  hitPace: 0.2, // this much pace, from a good cut or two, is enough to survive the next hit
  scrape: 0.5, // share of the pace kept when a hold comes too late to swing or skip
  hitSpeed: 0.7, // share of the speed kept in a hit; without a hold it takes all pace

  tumbleKeeps: 0, // unless this is set

  // Drops: now and then the land falls away, and a swing is the fast way down
  drops: null, // [height, height added as the land stretches with speed, length]
  swingKeeps: false, // a good low swing keeps the skips in a row and the pace past full

  places: null, // stretches made for one move, see land.js: hills between two of them, [at first, later on]

  // Core: the angle between your path and the land decides which move pays.
  // Shallower than this, a tap skips. Steeper, only a swing gets you through.
  steep: 0, // degrees; 0 lets every landing skip
  steepGrass: 55, // the same where grass grows, which is everywhere but at drops: there a tap nearly always works
  flattest: 14, // a landing this shallow gives the hardest kick,
  flatPay: [1.5, 1], // this share of a normal skip; at the limit, the second share
  digPace: 0.3, // share of the pace kept by a tap on a steep landing
  digSpeed: 0.55, // and of the speed
  hop: 26, // it hops out at this many degrees, high enough to get ready again
  fall: [900, 2800], // a good swing out of a fall this deep starts to pay more, and pays the most
  fallSurge: 1500, // extra burst then
  fallPace: 0.25, // and extra pace, also past full

  // Land made of shapes that each ask for a move: flats, a slope onto a shelf,
  // and drops. They stretch with your speed, so they take the same time.
  shapes: false,
  dropAngle: 41, // degrees you come in at, at the bottom of a drop

  // Floors: holding on to the end of a swing throws you up. High enough, and you
  // break through the ceiling into the next floor.
  ceiling: null, // [height over the valleys, added per floor, the most]
  launchPush: 0, // speed added by a launch at full pace
  launchCost: 0.35, // pace that a launch costs when it falls short of the ceiling
  floorPace: 0.15, // pace from breaking through
  floorRise: 2600, // upward speed, at the least, coming out of the new floor's ground
  floorSpeed: 120, // cruising speed added per floor

  // Break: a floor ends in a bowl under a cracked ceiling. Holding on to the end
  // of a swing there throws you up, and through if the ball burns hot enough. If not,
  // the ceiling holds but cracks, and asks for one stage less.
  // first, floor, again: distance to the bowl from the start, on later floors, and after a missed one
  // bowl: how many seconds it lasts. deep: how far it goes down. roof: height of the ceiling over the valleys
  // stage: the light the ball needs on each floor, 1 to 3. throwTo: degrees at which the rope throws
  // tall, wave: height and length of the hills: [first floor, change per floor, the furthest it goes]
  breaks: null,
  shortCost: 0.35, // share of the pace lost by a throw that does not get through

  // Chase: a front follows and ends the run when it reaches you.
  chase: null, // [its speed at the start, added per second, the most]
  chaseStart: 7000, // how far behind it begins
  chaseLag: 9000, // and the furthest it ever falls behind

  // Low: one move over calm land, with a view that never changes scale
  plain: false, // drawn by plain.js
  stride: 0, // how much more land a swing covers at the most pace, on top of what speed gives
  rush: false, // with posts, wind and spray that show the speed
  viewWide: 3300, // world units across an upright screen, always
  oneGrab: false, // letting go before the bottom costs the edge of the next swing, so tapping does not pay
  // Glide: near the land the ball sinks slowly along its shape and taps push it back up.
  // near: up to this height. sink: how fast it starts to sink, units per second squared. most: its fastest sinking
  // up: upward speed a tap leads to, less the higher you are. push: seconds that takes. hold: from this many seconds on a tap is a swing
  // breath: seconds between two taps for the full lift, half of it gives none
  // fast: cruising speed while gliding, as a multiple, since it has no bursts. heal: seconds of clean gliding after which a touch no longer ends the run
  glide: null,
  glideSink: 1, // multiplies sink and most
  // No rope: holding curves the path up, see fly.js. Null: a rope.
  // weight: multiplies gravity. ease: seconds the lift takes to come on. steepest: the climb, in
  // radians, that lift does not go beyond. drag: speed lost per second when holding on in a climb.
  // deep: height over which the thick air near the land thins out. thin: height from
  // which there is less and less air for lift. grip: how much it adds to lift.
  // carry: share of the weight it carries. damp: how fast it slows a fall. drive: how fast you get
  // back to cruising speed. least, full: the fall that starts to pay, and that pays in full.
  // hard: a fall onto the land that ends the run. bounce: upward speed after a scrape.
  // heal: seconds until a scrape is forgiven.
  curve: null,
  // Weight: holding makes the ball heavy, see weigh.js. Null: a rope.
  // ease: seconds the weight takes to come on. steepest: the dive, in radians, it does not go beyond.
  // light: seconds after a skip in which the end of a tap does not count as a hold.
  // soft: an impact, in units per second, that feels like nothing. hard: so much more is the hardest.
  // kick: what a skip pays out of a soft and out of the hardest landing. most: the pace those two can build up to. flop: share of the pace lost by the hardest landing without a tap.
  // slide: how much of its weight speeds it up downhill. rub: speed lost per second on the land. slowest: it never rides slower.
  // pay: points per second downhill. gain, lose: pace per second, by the slope downhill and always. hop: radians it leaves the land at when you let go.
  heavy: null,
  skipUp: 1600, // upward speed of a skip there, seen from the land
  heaviness: 0, // the extra weight while you hold, as a multiple of gravity
  shapely: 0, // above 0, hills that stretch with your speed also grow taller, so they stay slopes
  swingPace: 0, // pace a good low swing adds, each on top of the last, several times as much for the latest hold as for the safest; 0 goes by paceSafe and paceEdge
  swingCarry: 0, // and up to this many times more on top if you come in fast: it keeps what a kick gave, which fades otherwise
  rises: null, // [the most a low swing or a throw may rise at any speed, and a skip]
  swingFull: 1, // the pace that the latest swings alone can build up to there, half of it for the safest; past it you need the speed of a kick
  swingExtra: 1.3, // which begins at this many times cruising speed
  movePoints: 0, // points for any good move, times pace; 0 pays by how late the hold was, and skips the most
  throwFall: null, // [the fall that starts to pay, the one that pays in full]; null goes by throwHit
  skipAngle: 0, // the angle a skip leaves at, where it is not cutAngle,
  throwAngle: 0, // that of a skip out of the hardest throw,
  skipFull: 1, // and the pace that skips without a throw can build up to there
  swoop: null, // [how much land it covers right at the land, high up, both as a multiple, and the height over which that changes]
  glance: 0, // radians: a touch without a hold bounces off at once, this steep, and a late hold still skips; 0 skids along the land
  combo: false, // linked moves build a combo, see combo.js: heard and seen
  comboPays: false, // and it pays in speed, more with every level
  comboKick: 0, // speed that the best link adds at the hit, at the highest level
  comboPace: 0, // and pace
  comboSteps: undefined, // how much linking it takes to reach each level; the usual ones are in combo.js
  comboMost: 0, // how far past mostPace the two highest levels let pace go
  comboFire: 9, // pace that lights the fourth stage of the fire
  signs: false, // a skip, a throw into one and a miss each show in their own way, and the rope only shows while it pulls
  steepThrow: false, // a fall steeper than a dive stays as steep when you hold
  clean: false, // one gravity off the rope, no turning by itself, and a skip that leaves the land at once
  throwPay: 0, // how much more pace and points a skip out of the hardest throw gives, as a share
  fastest: 0, // the speed that nothing can take it far beyond; 0 for none
  skipMost: 900, // and the highest it may rise, whatever the land
  tapRest: 0.34, // the same for a tap that skips, where the ball is clean
  plainPace: 1.8, // the pace that skips without a throw can build up to
  throwKick: 0, // its extra speed at the touch,
  throwBoost: 0, // the seconds of thrust after it,
  throwSharp: [0.05, 0.16], // how exact the tap must be for all of it, and for any
  throwFlat: 0, // how much flatter it leaves
  throwHit: [2000, 5500], // and the softest and the hardest hit, as speed into the land
  slingRest: 0.42, // a throw needs one pause this long among the last three holds, so drumming is none
  lands: null, // one land below the other: how much combo fills the charge, how far it can grow (1 is full), the height a hold must start
  // from to go through, how many seconds above the land the rope tears, how long you must have held by then, how far down the next land is, the speed a full charge adds, and the seconds a land lasts
  climbs: null, // on land that climbs, a flight starts that much steeper. over: seconds of land it looks at, from: the slope where this begins, and where it is full, skip: the share a skip gets, so that skips there stay quick
  holds: null, // a hold is never only a skip. [seconds after which a press waiting for the touch swings instead, seconds after which a skip leaves like a swing]
  sling: null, // the harder throw being tried: a hold high up winds it, letting go hurls the ball down
  // wind: [seconds until it starts, seconds until it is full], kick: speed on letting go, at the least and when full,
  // down: how steep it then goes, in degrees, turn: how fast it gets there, in radians per second,
  // reel: the rope hooks the land ahead instead, and pulls this hard (units per second, per second) while you hold,
  // elastic: the rope stretches instead of winding up by time. from: [height at which it starts to, height at which it can stretch fully],
  // most: the speed it can take out of the ball, draw: how fast, gives: the energy it gives back on letting go, as a share of what it took
  // save: the share of the full rope that must still fit when it lets go of the land and swings you instead
  followMost: 1.5, // the most `near` turns a falling ball in one step, in degrees; the rope turns it up to about 3
  near: null, // close above the land. from, full: heights at which the fall starts to follow land that falls away, and fully does, so the ball never hovers over a crest
  // tap: how early a quick tap still skips, in seconds, first: the same out of the clouds or through the ground, where you see the land late, slow: and how long a touch there may last and still be a tap, quick: how short it must be, let go before the bottom of its swing and past it, idle: below this height a quick tap that comes too early does nothing at all, open: the start of a run, from: how high above the land it begins, most: the fastest it falls, view: how much more the picture shows, loose: see Loose, and the pause between two taps in a row of skips, turn: how fast the path goes back down after one, in radians per second
  slingEarly: 0, // how early a tap counts after letting go on the way down
  charged: null, // charged.js: every: one climb in so many has it. kick, pace: speed and pace for the first skip, twice that for the second and so on up to most. miss: what a miss leaves of the pace on top of the usual
  looksDown: false, // draw.js: the view follows long steep slopes down, and keeps every drop in mind, not only the last one built
  mirror: null, // skim.js: every: one long low place in so many has it. apart: seconds between two swings that count, at least. kick, pace: as for charged, for low swings in a row. least: what the highest of them still gets of it
  missAir: 0, // seconds in the air after a miss, at least
  space: false, // draw.js: the space look, with the ball as the only light. It needs mood
  mood: false, // draw.js: the colours of the whole scene follow the ball
  posts: false, // draw.js: posts and bold marks on the land, which show the speed
  spot: false, // plain.js: the shadow of the ball lies where it will land
  windFull: 15000, // speed at which the wind is seen and heard at its fullest
  curveLift: 0, // the strength of the lift
  airCushion: 1, // the strength of the thick air
  tapTime: 0, // a hold shorter than this many seconds is a tap, which lifts the ball a little; 0 turns taps off
  tapNear: 500, // only this near the land, and only while falling
  tapFall: 0.3, // out of a longer fall than this many seconds, a short hold past the bottom is still a swing
  tapLift: 0.2, // seconds the ball rises after a tap, the same at any speed
  traceRate: 50, // steps per second when a swing is worked out ahead; fast ones need more
  graze: false, // a hold that comes too late scrapes along the land for a share of the pace, and ends the run only with little pace left
  calm: 0, // low, even hills instead of the usual ones, this many times as long

  gameSpeed: 1, // speed of time itself

  // Sky
  highLine: 1300, // height of the high line above the valleys

  // View
  viewLow: 1950, // world units across the screen, at the least, in flight
  viewHigh: 4200, // and high up
  ahead: 0.45, // seconds of travel that always show in front of the ball in flight
  leadTime: 0.5, // the same right after a burst, which the camera makes good by moving, not by zooming out
  ballAt: 0.18, // where the ball is across the screen, as a share, when the camera is at ease
  viewMost: 1e9, // never wider than this, whatever the speed
  dive: 0.7, // the view closes in to this share of that at the bottom of a swing
  springs: null, // draw.js: how quickly the view follows a hit, widens with speed and height and comes back from it, closes in and opens again on the rope, lets the ball run ahead, and gets in front of it again, per second. null: a hit changes its size in a single picture, which looks like a jump
};

// The same swing and skip, to play next to each other.
const DROPS = { drops: [2000, 700, 5500], swingKeeps: true };
// David's own slider settings of 0.22.0: "very low and kinda bounce and flow".
const LOW = { // hold and let go, nothing else
  skip: 0, fire: [], plain: true, traceRate: 200, calm: 1.15, oneGrab: true, highLine: 1e9, viewWide: 3960,
  startSpeed: 5600, topSpeed: 3520, paceSpeed: 3840, gravity: 4864, fallWeight: 2, heavier: 1, diveWeight: 5,
  ropeGrip: 13440, ropeMax: 3200, cutAngle: 17, surge: 1500, edgeSurge: 3250, rest: 0.9,
};
// The same bounce at every pace, but the faster you are, the more land each
// one covers. Only late holds lead past full pace.
// The base is David's own slider settings of 0.24.0, with a gentler turn
// upward (cutAngle was 16.15, bend 1.3, rest 0.9). Taps near the land keep it gliding.
const PLAINFIRE = { // what Weight and Fire share
  ...DROPS, plain: true, rush: true, spot: true, viewWide: 4000, windFull: 8500, shapely: 0.6, heavier: 0.25,
  skipEarly: 0.10, skipLate: 0.12, skipTight: 1, slingEarly: 0.24, missAir: 0.7, spill: -40, steepThrow: true, tumbleKeeps: 0.55,
};
const FIXED = { // Fire: the ball falls one way, the rope is long and pulls or is not there
  ...PLAINFIRE, signs: true, clean: true, gravity: 3400, fallWeight: 1, heavier: 0.4, diveWeight: 3.2, skipUp: 1900,
  fastest: 9800, plainPace: 1.05, topSpeed: 2700, skipKick: 400, skipSurge: 200, throwHit: [1000, 4500], ropeGrip: 9000, ropeMin: 1500, ropeMax: 4600, letGoAngle: 20, payOut: 0.45, traceRate: 200,
  paceSafe: 0.8, paceEdge: 1.4, surge: 900, throwPay: 1, throwKick: 1300, throwBoost: 0.3, throwFlat: 0.4,
};
const RUSH = {
  ...LOW, startSpeed: 6160, topSpeed: 3872, paceSpeed: 4224, gravity: 5350, ropeGrip: 14045, ropeMax: 3705,
  surge: 1650, edgeSurge: 3575, viewWide: 3366, cutAngle: 13.6, bend: 0.65, rest: 0.82, tapTime: 0.14,
  rush: true, stride: 0.8, graze: true, paceEdge: 1.8, paceCurve: 2, paceStep: 0.35, cool: 0.03, fullPace: 1, wakes: [0.35, 0.8, 1.35],
};
export const VERSIONS = {
  // Rush, smoother: the burst of a good release comes in over a tenth of a second,
  // an early hold no longer yanks the ball down, the rope takes the load more
  // softly and the weight comes on gradually. The bounce is as high as in Rush.
  Glide: {
    ...RUSH, tapTime: 0, diveWeight: 2.6, ropeTight: 0.38,
    cutAngle: 10.5, tapFall: 0.2, ropeGrip: 12400, ropeMax: 4200,
    glide: { near: 480, sink: 950, most: 520, up: 560, push: 0.16, hold: 0.2, breath: 0.4, fast: 1.3, heal: 2.5 },
  },
  Curve: { // Rush without a rope
    ...RUSH, tapTime: 0, topSpeed: 4500, heavier: 0.5, curveLift: 19000,
    curve: { weight: 1.5, ease: 0.07, steepest: 0.75, drag: 0.35, deep: 300, thin: 700, grip: 0.8, carry: 0.9, damp: 8, drive: 0.8, least: 600, full: 1500, hard: 900, bounce: 250, heal: 2.5 },
  },
  Rush: RUSH,
  Break: { // Rush with a goal: every floor ends in a bowl under a cracked ceiling
    ...RUSH, floorSpeed: 330,
    breaks: { first: 300000, floor: 340000, again: 120000, bowl: 3.2, deep: 800, roof: 2400, stage: [1, 2, 2, 3], throwTo: 48, tall: [0.6, 0.1, 1.1], wave: [1.15, 0.05, 0.9] },
  },
  Low: LOW, // what David tuned; leave it alone
  Core: { // shallow, tap; steep, swing
    swingKeeps: true, shapes: true, steep: 34, rest: 2, skipPause: 0.6, tumbleKeeps: 0.4,
    skipEarly: 0.11, skipLate: 0.09, skipTight: 0.97, skipLeast: 0.8,
  },
  Floors: { ...DROPS, ceiling: [3000, 250, 4200], launchPush: 900 }, // skips stay low, holding on goes up and through
  Chase: { ...DROPS, chase: [3600, 26, 6400] }, // slowing down is dangerous
  Drops: DROPS, // exactly 0.18.0
  Fire: {}, // exactly 0.15.0
  // Fire without what stood in its way: a view that never changes scale, the
  // shadow for the skip spots, one steady timing, and a miss that costs a stage.
  Fixed: FIXED,
  // Fire's flights and rope, with three moves that each leave the ball where
  // another one is best: a low swing builds pace, a skip kicks it up, a throw
  // turns that height back into speed.
  Swing: {
    // speed: faster low down than high up, on the same flights
    swoop: [1.35, 0.8, 900], topSpeed: 2600, cool: 0.03, fire: [0.5, 1, 1.35], fastest: 9500, traceRate: 60,
    // low swing: leaves low, and each good one builds on the last, most when it carries on a kick
    cutAngle: 12, rises: [420, 800], swingPace: 0.17, swingCarry: 3, swingExtra: 1.45, swingKeeps: true,
    // skip: an instant kick that pops it up
    skipAngle: 17, skipKick: 600, skipSurge: 300, skipPace: 0.09, skipFull: 0.8, skipPoints: [0, 1], movePoints: 14,
    // throw: pays by the height it uses up, and leaves flat
    throwAngle: 4, throwFall: [800, 1700], throwPay: 1, throwKick: 1300, throwBoost: 0.15, spill: -40,
    // presses count a little early and a little late, and nothing holds the ball down
    skipEarly: 0.12, skipLate: 0.10, skipTight: 1, slingEarly: 0.24, glance: 0.2, tumbleKeeps: 0.5, missAir: 0.7,
    viewHigh: 3000, ahead: 0.34, viewMost: 3400, leadTime: 0.38, ballAt: 0.25, combo: true, comboPays: true,
    comboKick: 1300, comboPace: 0.12, comboMost: 0.4, comboFire: 1.9, places: [2, 1], signs: true, spot: true, posts: true,
  },
  Mix: {}, // Old Fire again, with SWITCHES on top
  Weight: {
    ...PLAINFIRE, heaviness: 7, heavier: 0.4, rest: 0.85, paceSpeed: 2300, skipKick: 550, skipPoints: [0.25, 3], surge: 300, edgeSurge: 900, skipSurge: 500,
    heavy: { ease: 0.07, quiet: 0.32, throwLeast: 0.1, letGo: 0.7, air: [0.42, 0.55, 1.4], steepest: 0.75, light: 0.16, soft: 1500, hard: 2800, kick: [0.5, 1.6], most: [0.8, 2], flop: 0.35, slide: 0.8, rub: 0.3, slowest: 2300, pay: 0.03, gain: 2.6, lose: 0.3, hop: 0.12 },
  },
};

// The throw experiment, on a page of its own: Swing with a harder throw.
VERSIONS.Fling = { ...VERSIONS.Swing, sling: { wind: [0.05, 0.34], kick: [500, 2200], down: [20, 46], turn: 9 } };
VERSIONS.Slingshot = { ...VERSIONS.Swing, sling: { down: [16, 50], turn: 9, elastic: { from: [900, 2400], most: 2600, draw: 9000, gives: 3.2 } } };
// The throw David picked: the main game in 0.45.0.
VERSIONS.Reel = { ...VERSIONS.Swing, sling: { wind: [0.05, 0.3], kick: [650, 2300], down: [0, 0], turn: 6, reel: 400, save: 0.5 } };
// Reel, with the faults out that David found in it: a hold always swings,
// climbs do not run along under the ball, and a good run gets past blue.
VERSIONS.Main = { ...VERSIONS.Reel, climbs: { over: 0.7, from: [0.06, 0.16], skip: 0.35 }, holds: [0.09, 0.17], comboSteps: [3, 6, 10, 15, 23], comboPace: 0.2, mood: true };
// Charge and break, on a page of its own: Main, and lands below each other.
VERSIONS.Lands = { ...VERSIONS.Main, lands: { full: 10, most: 2, from: 950, snap: 0.13, sure: 0.27, deep: 7000, push: 900, lasts: 45 } };
VERSIONS.Charged = { ...VERSIONS.Lands, charged: { every: 2, after: 2, kick: 700, pace: 0.12, room: 0.1, most: 5, miss: 0.5 } }; // Lands with stretches where skips in a row kick harder

// What was changed on Fire since 0.15.0, each part on its own. With all of them
// off, Mix is exactly Fire. on: how it starts. Some parts only work together,
// so they share a switch. A later one wins where two set the same number.
export const SWITCHES = [
  // These fix faults or show what happened. The ball flies as in Fire.
  { id: 'steady', name: 'Steady camera', on: true, set: { plain: true, rush: true, spot: true, viewWide: 4000, windFull: 8500 } },
  { id: 'timing', name: 'Steady tap timing', on: true, set: { skipEarly: 0.10, skipLate: 0.12, skipTight: 1 } },
  { id: 'sling', name: 'Easy tap after a throw', on: true, set: { slingEarly: 0.24 } },
  { id: 'signs', name: 'Skip and throw effects', on: true, set: { signs: true } },
  // These change how the ball or the land behaves.
  { id: 'rope', name: 'Long rope', on: false, set: { ropeGrip: 5000, ropeMin: 1000, ropeMax: 4600, traceRate: 200 } },
  { id: 'throws', name: 'Stronger throws', on: false, set: { throwPay: 1, throwKick: 900, throwBoost: 0.15, throwHit: [1000, 4500], steepThrow: true, spill: -40 } },
  { id: 'misses', name: 'Softer misses', on: false, set: { tumbleKeeps: 0.55, missAir: 0.7 } },
  { id: 'drops', name: 'Big drops', on: false, set: DROPS },
  { id: 'heavier', name: 'Heavier when fast', on: false, set: { heavier: 0.25, shapely: 0.6 } },
  { id: 'even', name: 'Even gravity', on: false, set: { clean: true, gravity: 3400, fallWeight: 1, heavier: 0.4, diveWeight: 3.2, skipUp: 1900, letGoAngle: 20, payOut: 0.45, traceRate: 200, fastest: 9800 } },
];
// The numbers of a version before the sliders. on: { id: whether that switch is on }.
export function numbers(name, on = {}) {
  const base = { ...FEEL, ...VERSIONS[name] };
  if (name === 'Mix') for (const s of SWITCHES) if (on[s.id] ?? s.on) Object.assign(base, s.set);
  return base;
}

// Lands that keep coming: Steps for throws, Basins for low swings, then mixes, each harder. The last three start further down.
VERSIONS.Endless = { ...VERSIONS.Charged, lands: { ...VERSIONS.Lands.lands, endless: true, lift: { per: 130, upTo: 1000 }, more: [1.5, 12] } };
// Endless without the hover: the ball always comes down on land close below it, and a tap a little early skips instead of swinging.
VERSIONS.Close = { ...VERSIONS.Endless, near: { from: 800, full: 500, hang: 0.6, tap: 0.32, first: 0.5, slow: 0.2, quick: [0.15, 0.1], turn: 9 }, space: true }; // drawn in the space look
VERSIONS.Loose = { ...VERSIONS.Close, near: { ...VERSIONS.Close.near, loose: 0.12, idle: 600, open: { from: 5600, most: 5200, view: 0.7 } } }; // Close, where a skip stays one however slow the thumb, and an early tap counts right after a throw or another skip too
// Loose with events, the main game from 0.71.0 to 0.80.0. wait: seconds into a land until one is on its way. shows: how many seconds ahead it is told.
VERSIONS.Events = { ...VERSIONS.Loose, springs: { hit: 35, wide: 19, back: 5, in: 24, out: 15, ahead: 19, front: 26 }, events: {
  kinds: ['roof', 'wind', 'collapse'], wait: [5, 11], latest: 28, lasts: 13, least: 4500, shows: 2.2,
  roof: { low: [1250, 700], arch: 1000, high: 2000, round: 1.4, short: 1.05, long: 1.5, tall: 4500, kick: 180, pace: 0.03, most: 5, cost: 0.06 },
  wind: { low: 200, wide: 420, fly: [1.5, 1000, 0.5], throw: [1.1, 1100, 0.65], quick: [0.75, 350, 0.5], falls: 0.5, tallest: 1700, least: 1.12, most: 1.3, surge: 1.25, grows: 5, fades: 1.8, grace: 0.5, pace: 0.14, kick: 800, last: 2200 },
  collapse: { lag: 0.27, slow: 0.82, fast: 1, holds: 1.1, kick: 1800, pace: 0.3 },
} };
for (const [name, kind] of [['Roof', 'roof'], ['Wind', 'wind'], ['Collapse', 'collapse']]) VERSIONS[name] = { ...VERSIONS.Events, events: { ...VERSIONS.Events.events, kinds: [kind], wait: [1.5, 3], again: 3 } }; // one of them, early and again and again
// Other wind tunnels. `hooked` is in the main game, the rest are for a page of their own. Each lays its numbers over those of the wind. clear: how far above the land they open. lowest: no bend is lower. steep: from lower than this none asks for a throw.
// calm: what the drive falls to where they open, eases: how many seconds before. keeps: what a miss leaves of your speed. hooks: see footing in events.js.
const OPEN = { calm: 0.82, eases: 0.35, keeps: 0.85, clear: 90, lowest: 620, steep: 900, rise: [1.5, 1000, 0.5], hooks: 300 };
const TUNNELS = {
  open: { ...OPEN, round: ['fly', 'throw', 'fly', 'throw', 'fly'], hooks: 0 }, // a hold as it was up to 0.80.0, to compare
  hooked: { ...OPEN, round: ['fly', 'throw', 'fly', 'throw', 'fly'] },
  boost: { ...OPEN, round: ['fly', 'throw', 'fly', 'rise', 'throw'], lanes: { low: [0.18, 0.26], tall: 480, wide: 300, share: 0.52, push: 0.3, kick: 900, pace: 0.05, most: 4 } },
  broken: { ...OPEN, round: ['fly', 'throw', 'fly', 'far', 'rise', 'throw', 'fly', 'far'], far: [2.2, 1000, 0.4], falls: 0.62, gaps: { short: [0.52, 0.72], long: [0.2, 0.62], far: 1.15, kick: 1100, pace: 0.06, most: 4 } },
  rapids: { ...OPEN, deep: 3, round: ['fly', 'throw', 'throw', 'fly', 'throw'], wide: 310, falls: 0.45, least: 1.35, most: 1.6, grows: 3, kick: 1100 },
};
VERSIONS.Tunnels = { ...VERSIONS.Wind, events: { ...VERSIONS.Wind.events, wind: { ...VERSIONS.Wind.events.wind, ...TUNNELS, tunnels: ['hooked', 'boost', 'broken', 'rapids'] } } };
for (const [name, tunnel] of [['Open', 'open'], ['Hooked', 'hooked'], ['Boost', 'boost'], ['Gaps', 'broken'], ['Rapids', 'rapids']]) VERSIONS[name] = { ...VERSIONS.Tunnels, events: { ...VERSIONS.Tunnels.events, wind: { ...VERSIONS.Tunnels.events.wind, tunnels: [tunnel] } } };
// Events with that tunnel, the main game since 0.81.0: it opens before it gets to the land, and in its lower half a hold swings.
VERSIONS.Winds = { ...VERSIONS.Events, events: { ...VERSIONS.Events.events, wind: VERSIONS.Hooked.events.wind } };
for (const [name, start] of [['Steps', 3], ['Basins', 4], ['Deep', 7]]) VERSIONS[name] = { ...VERSIONS.Endless, lands: { ...VERSIONS.Endless.lands, start } };
// Bolder lands after Basins, then random mixes of all of them, with mirrors for low swings.
VERSIONS.Wild = { ...VERSIONS.Endless, lands: { ...VERSIONS.Endless.lands, endless: 'wild' }, mirror: { every: 2, apart: 0.4, kick: 700, pace: 0.12, least: 0.4, room: 0.1, most: 5 }, looksDown: true };
for (const [name, start] of [['Cliffs', 5], ['Ridges', 6], ['Chutes', 7], ['Mixed', 8]]) VERSIONS[name] = { ...VERSIONS.Wild, lands: { ...VERSIONS.Wild.lands, start } };
VERSIONS.Space = { ...VERSIONS.Endless, space: true }; // for looking at each world: Endless in the space look, from the start of each
for (const [name, start] of [['Skim', 2], ['Meteor', 3], ['Orbit', 4], ['Singularity', 5]]) VERSIONS[name] = { ...VERSIONS.Space, lands: { ...VERSIONS.Space.lands, start } };
VERSIONS.Before = { ...VERSIONS.Lands, mood: false }; // Lands with the colours it had up to 0.46.0
export const SHOWN = ['Winds']; // the buttons between runs, the first one on at the start

export const LABELS = { Swing: 'Swing', Reel: 'Reel', Main: 'Swing', Lands: 'Swing', Charged: 'Swing', Endless: 'Swing', Close: 'Swing', Loose: 'Swing', Events: 'All', Winds: 'All', Roof: 'Low roof', Wind: 'High wind', Collapse: 'Collapse', Tunnels: 'Mixed', Open: 'Open', Hooked: 'Hook', Boost: 'Boost', Gaps: 'Gaps', Rapids: 'Rush', Steps: 'Steps', Basins: 'Basins', Deep: 'Deep', Wild: 'Top', Cliffs: 'Cliffs', Ridges: 'Ridges', Chutes: 'Chutes', Mixed: 'Wild', Space: 'Moon', Skim: 'Skim', Meteor: 'Meteor', Orbit: 'Orbit', Singularity: 'Singularity', Before: 'Old colours', Mix: 'Fire with switches', Fire: 'Fire' };

// The sliders: what you feel, as a percentage of the numbers of the version.
// scale lists which numbers a slider multiplies, and by which power of it.
// needs: a number without which the slider does nothing, and stays hidden. not: numbers with which it does nothing.
// Speed takes gravity and the rope along, so the beat of the swings stays.
export const SLIDERS = [
  { id: 'weight', name: 'Weight', min: 50, max: 200, scale: { gravity: 1 } },
  { id: 'pull', name: 'Rope pull', min: 50, max: 200, scale: { ropeGrip: 1, ropeMax: -1 }, not: ['curve', 'heavy'] },
  { id: 'throw', name: 'Heaviness when held', min: 40, max: 180, scale: { heaviness: 1 }, needs: 'heavy' },
  { id: 'timing', name: 'Tap window', min: 50, max: 160, scale: { skipEarly: 1, skipLate: 1 }, needs: 'skip' },
  { id: 'kick', name: 'Skip kick', min: 40, max: 250, scale: { skipKick: 1, skipSurge: 1 }, needs: 'heavy' },
  { id: 'curve', name: 'Curve strength', min: 60, max: 180, scale: { curveLift: 1 }, needs: 'curve' },
  { id: 'air', name: 'Ground cushion', min: 0, max: 200, scale: { airCushion: 1 }, needs: 'curve' },
  { id: 'speed', name: 'Speed', min: 60, max: 200, scale: { startSpeed: 1, topSpeed: 1, paceSpeed: 1, fastest: 1, gravity: 1, ropeGrip: 1, ropeMax: 1, curveLift: 1 } },
  { id: 'height', name: 'Bounce height', min: 40, max: 150, scale: { cutAngle: 1, skipUp: 1 }, not: ['curve'] },
  { id: 'lift', name: 'Tap lift', min: 40, max: 200, scale: { tapLift: 1 }, needs: 'tapTime' },
  { id: 'sink', name: 'Glide sink', min: 40, max: 250, scale: { glideSink: 1 }, needs: 'glide' },
  { id: 'burst', name: 'Burst', min: 0, max: 250, scale: { surge: 1, edgeSurge: 1 } },
  { id: 'camera', name: 'Zoom out', min: 60, max: 150, scale: { viewWide: 1, viewLow: 1, viewHigh: 1, ahead: 1 } },
];
// Puts base, changed by the sliders, into feel. set: { id: percentage }.
export function tune(feel, base, set) {
  Object.assign(feel, base);
  for (const { id, scale } of SLIDERS) for (const key in scale) feel[key] *= ((set[id] ?? 100) / 100) ** scale[key];
}
