# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. It takes a moment to load, then pulls you round.
- Low cut: let go just past the bottom, close to the land. You surge forward and score 1.
- Launch: let go later and you fly up. If you pass the dashed high line and catch the next swing, it pays more the higher you went.
- Both build the streak. A cut that wasn't low, or a launch that didn't reach the line, ends it.
- Heat: four good moves in a row set the ball on fire. It is faster, the cut is easier, points double, and touching the land once spends the heat instead of ending the run.
- Floors: launch high enough, usually in heat, and you smash through the ceiling into the next floor. Floors never run out. Each is worked out from its number: faster, taller hills, a tighter cut, a higher ceiling and more points per move, with its own gravity, land and colours.
- Hook late and the rope yanks tight to skim the land. Too late and you hit it, and the run is over. One tap restarts.
- The dotted line shows the swing a hold would give right now. The rope is bright while letting go would still cut the arc.

Status: tuning the feel. The look is a direction, not finished art. No music or APK yet.

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`.

## Hidden tuning panel

Tap the score at the top. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number (gravity, rope, speed)
- `game/floors.js`: the settings that make each floor: speed, gravity, hills, difficulty, colour
- `game/land.js`: generates the land of a floor
- `game/run.js`: the rules
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that check the game is fair

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 300 runs for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
