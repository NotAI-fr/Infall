# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. Hold too high and the ball dives first, then swings low. Hold late and the rope tightens until it just skims the land. Too late is the end of the run.
- Let go just past the bottom to cut the arc: low, forward and faster.
- Edge: the later you dare to hold, the bigger the burst, the points and the pace. The line ahead of the ball shows the swing you would get. Dotted is safe, solid is on the edge and gets thicker towards too late, and no line means it is too late.
- Skipping: hold as the ball touches the land and it skips off like a stone, with a burst of speed. A tuft of lit grass stands where it will touch, and shoots up white while a hold works. It gets narrower with every skip in a row.
- Pace: good cuts and skips build it, and it raises your speed. Only skips take it past full: the world goes dark, the edge of the land burns, and it drains unless you keep skipping.
- Fire: what being fast looks like. It follows pace and has no meter of its own. It lights, turns gold, then blue, and each stage arrives with a burst of thrust. Losing pace shrinks it.
- Looks: Dusk is on from the start, five more are earned and picked between runs. Echo: 3 skips in a row. Storm: reach a new place. Exposure: the hottest fire. Grid: 5000 points in one run. Invert: 6 skips in a row. A look only changes the picture. The rules for making one are at the top of `game/looks/kit.js`.
- Hits: touching the land without a hold takes all your pace, holding too late takes half. The ball is then small and flickers if the next hit would end the run.
- During a run nothing is written on the screen. The score shows between runs.
- The view closes in at the bottom of every swing and opens in flight.
- A run opens in a dive, and one tap is enough: the first rope holds itself to the bottom. One tap restarts.
- Rush, the version being tuned: the bounce of Low, a little gentler, with the same beat at every pace, but the faster you are the more land each swing covers (`stride`). The later you hold, the more pace you build, far past full on the very edge. Short taps near the land lift the ball a little and keep it gliding: they keep the pace, only swings build it. Holding too late scrapes the land and costs half the pace; it ends the run only when there is little left. Posts, stones at the camera, wind lines and spray come with speed.
- Low, with the numbers David tuned himself: only the swing. Hold on the way down, let go at the bottom. Gravity is strong and grows with your speed, so every flight is short and the beat stays the same. The land is low and even. The view (`game/plain.js`) never changes scale or moves the ball, so speed on screen is real speed. No skips, fire or looks, and a grab let go early earns nothing. Touching the land ends the run.
- Core: the way you come in decides the move. On grass you come in shallow, and a tap as you touch skips you on, harder the shallower you land. At a drop you come in steep onto bare rock, and only a swing turns the fall into speed, more the deeper you fell. A tap there digs in and costs speed, never the run. The sign is always the move: a lit tuft for a tap, the line of a swing for a hold. The land is made of flats, long slopes onto a shelf, and drops, and they stretch with your speed.
- Break: Rush with a goal. Each floor ends in a bowl under a cracked ceiling, with a shaft of light that shows the way from far off. Its colour is the one the ball must burn in: faint until it does, then bright. Holding on past the bottom of a swing there throws you up, and through. A ceiling that holds cracks and asks for one colour less. Every floor is faster and steeper. The numbers are in `breaks` in `game/feel.js`.
- Fire (`Fixed` in the code), the core of the game. Three moves: tap as you touch the land to skip, hold to swing low, let go on the way down to throw and tap at the touch. Off the rope the ball always falls the same way, and letting go never bends its path. A hold from high up drops it hard, with lines above it, until the rope can swing it low. The rope only shows while it pulls. It is long and hooks far ahead. Low swings build pace, skips kick, and a throw into a skip kicks harder the harder it lands and the closer the tap is to the touch. Only throws lead to the hottest fire.
- Signs in Fire: a skip sends a short white light ahead along the land, a throw into one a wide light in the colour of the fire with wind and a deep hit, a miss only throws up earth and puts the ball's light out. The shadow stays straight under the ball. A miss costs about one stage of fire and always leaves time for the next tap, and a second one while slow ends the run.
- Old Fire, next to it, is the original with its grass and moving view. Weight, Curve, Glide, Rush, Low, Break, Drops, Core, Floors and Chase are off the page and still in `game/feel.js`.
- Weight, dropped: no rope. Hold and the ball is heavy, let go and it is light, tap as it touches and it skips. The physics are in `game/weigh.js`.
- Floors: a layer of land hangs above. Hold on to the end of a swing and the rope throws you up, higher the more pace you have. Its cracks light up at full pace. Break through and you are on the next floor, with more pace. Fall short and the launch costs pace. Floors differ in their land: mixed, short hills for skipping, one drop after another, or long heavy hills. The ceiling gets higher and the ball faster with every floor.
- Chase: a dark front follows, faster as the run goes on, and ends the run when it reaches you. It comes in from the left edge with a heartbeat that quickens.

Status: Fire is the core, and is being tuned until it feels right. After that: land shapes one at a time, then items and events. No music or APK yet.

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`; Skim and Swoop are commit `441438c`; Wild, and 0.4.0 playable on the page, are commit `987ebd7`; Razor, playable on the page, is commit `b913d1f`; the first kind of fire is commit `33b01fe`; Flow, where a skip needed a long hold, is commit `8ea12bc`.

## Tuning

**Tune**, at the top right, opens the sliders below the running game. Volume, effects and wind at the top are the same for every version. Below them are weight, speed, bounce height, burst and zoom, and what belongs to the version: for Fire rope pull and the tap window. 100 is the start value of the version. Changes act at once and are remembered per version on this device. Copy gives them as text, Reset goes back to 100. What each slider scales is in `SLIDERS` in `game/feel.js`.

## Files

- `game/feel.js`: every feel number, and what sets the versions apart
- `game/weigh.js`: the physics of Weight: heavy, light and the skip
- `game/fly.js`: the physics of Curve: weight, lift and air
- `game/run.js`: the rules
- `game/land.js`: generates the land
- `game/draw.js`, `game/sound.js`: screen and camera, sound and vibration
- `game/shatter.js`: the ceiling breaking
- `game/looks/`: the looks, how each is earned, and the picker
- `game/ball.js`: the ball, its trail and the land it chars, in every view and look
- `game/heat.js`: the colours of its light, stage by stage
- `game/main.js`, `game/panel.js`, `game/choice.js`: input and timing, sliders, choice between runs
- `sim/`: simulated thumbs, from exact to sloppy

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 40 runs for each kind of thumb, for every version
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright). `LOOK=storm` in front plays it in that look, `VERSION=Floors` that version
