# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. It takes a moment to load, then pulls you round.
- Let go just past the bottom to cut the upward arc: you surge forward and stay low. Let go late and you fly up and lose the chain.
- Hook late and the rope yanks tight to skim the land. Too late and you hit it, and the run is over. One tap restarts.
- Good cuts in a row raise the cruising speed (the dots under the score).
- The dotted line shows the swing a hold would give right now. It is bright when that swing passes low. The rope is bright while letting go would still cut the arc.

Status: tuning the feel. The look is a direction, not finished art. No music or APK yet.

Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`.

## Hidden tuning panel

Tap the score at the top. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number (gravity, rope, speed)
- `game/land.js`: generates the land
- `game/run.js`: the rules
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that check the game is fair

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 300 runs for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
