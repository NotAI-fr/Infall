# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold: hook the next point ahead and swing. Release: fly. Holding on the way down makes the ball heavier, so it gains speed.
- Clean catch: your path already runs along the rope's arc. All speed is kept, and each one in a row adds more. A bad catch jerks, loses speed and ends the chain.
- The rope lets go by itself once it has swung past the far side.
- Above the dashed high line time slows a little, and points rise the longer you stay up.
- Touch the ground and the run is over. One tap restarts.

The land is generated as you go, in four kinds: dunes, canyon, peaks and a long night descent. Each has its own hills, spacing of points and colours.

Status: tuning the feel. The look is a direction, not finished art. No music or APK yet.

## Hidden tuning panel

Tap the score at the top. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number (gravity, rope, speed)
- `game/course.js`: generates the land and points, and sets how it gets harder
- `game/physics.js`: the rules
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that check the game is fair

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 1000 runs for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
