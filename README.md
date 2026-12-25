# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

Status: comparing two bare versions, to keep the one that flows better. Switch between them with the buttons shown between runs.

**Rope.** Hold and a rope hooks the sky from wherever you are. Let go just past the bottom to cut the upward arc: you stay low and get faster. Let go late and you fly up and lose the chain. Touch the land and the run is over.

- The dotted line shows the swing a hold would give right now. It is bright when that swing passes low.
- The rope is bright while letting go would still cut the arc.

**Slopes.** Hold to get heavy and dive into valleys, let go to fly off crests. Landing along the slope adds speed. Slamming into a hillside ends the run.

In both, good moves in a row raise the top speed (the dots under the score), a bad one resets it, and one tap restarts.

The first idea, swinging between fixed points, is saved in commit `7e3b12c`.

## Hidden tuning panel

Tap the score at the top. Each version has its own numbers. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number for both versions
- `game/land.js`: generates the land
- `game/run.js`: the rules of both versions
- `game/draw.js`, `game/sound.js`, `game/panel.js`, `game/main.js`: screen, sound and vibration, tuning panel, input and timing
- `sim/`: simulated players that check the game is fair

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 300 runs of each version for each of four skill levels
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
