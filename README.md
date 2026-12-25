# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. Hold too high and the ball dives first, then swings low. Hold late and the rope tightens until it just skims the land. Too late is the end of the run.
- Let go just past the bottom to cut the arc: low, forward and faster.
- Edge: the later you dare to hold, the bigger the burst, the points and the pace. The line ahead of the ball shows the swing you would get. Dotted is safe, solid is on the edge and gets thicker towards too late, and no line means it is too late.
- Pace: good cuts build it, shown as dots under the score. It raises your speed, up to more than twice the start. How close you go decides how much you can build. Letting go late costs a little of it, hanging on until the rope lets go costs half.
- The view closes in at the bottom of every swing and opens in flight.
- A run opens in a dive, and one tap is enough: the first rope holds itself to the bottom. One tap restarts.
- Razor, Wild and Earlier, at the top between runs. Wild is the same game, faster and zooming harder. Earlier is version 0.4.0 exactly as it was, to compare.

Status: tuning the feel of the plain swing. Fire, floors and the four looks are left out until it is right; they are in commit `33b01fe`. No music or APK yet.

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`; Skim and Swoop are commit `441438c`.

## Hidden tuning panel

Tap the top of the screen during a run. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number, and what Wild changes
- `game/run.js`: the rules
- `game/land.js`: generates the land
- `game/draw.js`, `game/sound.js`: screen and camera, sound and vibration
- `game/main.js`, `game/panel.js`, `game/choice.js`: input and timing, tuning panel, choice between runs
- `first/`: version 0.4.0, only there to compare
- `sim/`: simulated thumbs, from exact to sloppy

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 40 runs for each kind of thumb, for both versions
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright)
