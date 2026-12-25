# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. It takes a moment to load, then pulls you round.
- Every run opens in a steep, fast dive. A tap is enough: that first rope holds itself to the bottom.
- Low cut: let go just past the bottom, close to the land. You surge forward and the ball heats up. The lower and closer to the bottom, the more.
- Launch: let go a little later and you fly up. Height comes from speed, so slow launches are only a hop. An arrow shows where it would send you and how strong it is.
- Hanging: dragging the ball further up the arc loses speed and heat.
- Fire: the ring around the ball shows its heat and reacts to every release: white for a gain, red for a loss. A full ring lights the fire, then takes it to level 2 and 3, shown as dots. Each level is faster, pays more, and has its own flame, streaks, screen edges and sound. Heat fades slowly, and a burning ball survives a touch of the land.
- Floors: only a burning ball breaks the ceiling. Launch into it to reach the next floor, which also refuels the fire. Floors never run out. Each is worked out from its number: faster, taller hills, a tighter cut, a higher ceiling and more points per move, with its own gravity, land and colours.
- Hook late and the rope yanks tight to skim the land. Too late and you hit it, and the run is over. One tap restarts.
- The dotted line shows the swing a hold would give right now. The rope is coloured while letting go would still cut the arc.

Status: tuning the feel. The look is a direction, not finished art. No music or APK yet.

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`.

## Hidden tuning panel

Tap the score at the top. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number (gravity, rope, speed)
- `game/fire.js`: how heat is earned, burns and is lost
- `game/floors.js`: the settings that make each floor: speed, gravity, hills, difficulty, colour
- `game/land.js`: generates the land of a floor
- `game/run.js`: the rules
- `game/shatter.js`: the old floor breaking apart
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that check the game is fair

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 300 runs for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
