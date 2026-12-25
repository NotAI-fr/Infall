# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. It pulls at once, so when you hold decides the swing: early swings high, late swings low. The dotted line shows the swing you would get now.
- Every run opens in a steep, fast dive. A tap is enough: that first rope holds itself to the bottom.
- Low cut: let go just past the bottom, close to the land. You surge forward and the ball heats up. The lower and closer to the bottom, the more.
- Launch: let go a little later and you fly up. Height comes from speed, so slow launches are only a hop. On fire, a short buzz marks where launching starts.
- Hanging: dragging the ball further up the arc loses speed and heat.
- Fire: the ball, its trail, the rope and the world heat up together, each look in its own way. Three levels, each faster and paying more. Heat fades slowly, and touching the land while burning costs one level instead of the run.
- Floors: only a burning ball breaks the ceiling. Launch into it to reach the next floor, which also refuels the fire. Floors never run out. Each is worked out from its number: faster, taller hills, a tighter cut, a higher ceiling and more points per move, with its own gravity, land and colours.
- A late hold tightens the rope to skim the land. Far too late, the ball scrapes along it, loses speed and heat and blinks dark. A good cut makes up for it; scraping again first ends the run, unless the ball is burning. Touching the land without a rope ends the run. One tap restarts.
- The rope is bright and thick while letting go would still cut the arc.
- Nothing is written on the screen during a run. Score, floor and best show after it.
- New and Earlier, at the top between runs. Earlier is version 0.4.0 exactly as it was, to compare. The phone can also be turned sideways.
- Looks: Dusk is on at first and Echo is free. Reach floor 3 to earn Invert and full fire to earn Exposure. A look never changes how the game plays.

Status: tuning the feel. The looks are first versions, not finished art. No music or APK yet.

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`; Skim and Swoop are commit `441438c`.

## Hidden tuning panel

Tap the top of the screen during a run. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number (gravity, rope, speed)
- `game/fire.js`: how heat is earned, burns and is lost
- `game/floors.js`: the settings that make each floor: speed, gravity, hills, difficulty, colour
- `game/land.js`: generates the land of a floor
- `game/run.js`: the rules
- `game/camera.js`: what is on screen, shared with the simulator
- `game/shatter.js`: the old floor breaking apart
- `game/looks/`: the looks, one file each, and in `index.js` how each is earned. `kit.js` says what a look must draw
- `game/picker.js`: the rows of swings and looks between runs
- `first/`: version 0.4.0, only there to compare
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that see only what is on screen, a moment late, with an imprecise thumb

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 100 runs for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright). `LOOK=echo`, `LOOK=invert` or `LOOK=exposure` in front measures that look
