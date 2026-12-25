# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold: hook the next point ahead and swing. Release: fly.
- Clean catch: your path already runs along the rope's arc. All speed is kept. A bad catch jerks and loses some.
- Holding while above the next point dives until the rope can hook.
- Above the dashed high line time slows a little, and points rise the longer you stay up.
- Touch the ground and the run is over. One tap restarts.

Status: rough version, for tuning the feel. No art or music yet.

## Hidden tuning panel

Tap the score at the top. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number (gravity, rope, speed)
- `game/course.js`: places the points and sets how it gets harder
- `game/physics.js`: the rules
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that check the game is fair

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 1000 runs for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
