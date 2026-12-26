# Swing

A one-thumb momentum game for a phone. Private, no ads, accounts or internet.

- Hold and a rope hooks the sky from wherever you are. Hold too high and the ball dives first, then swings low. Hold late and the rope tightens until it just skims the land. Too late is the end of the run.
- Let go just past the bottom to cut the arc: low, forward and faster.
- Edge: the later you dare to hold, the bigger the burst, the points and the pace. The line ahead of the ball shows the swing you would get. Dotted is safe, solid is on the edge and gets thicker towards too late, and no line means it is too late.
- Skipping: hold as the ball touches the land and it skips off like a stone, with the rope loading as it goes. Let go when the rope is thickest for the full burst. A tap is only a hop: it keeps your speed and builds nothing. Light gathers in the ground where the ball will touch.
- Chains: skips and swings on the edge build on each other. Every skip makes the next one harder to time, and a normal swing in between makes it easier again.
- Pace: good cuts and skips build it, and it raises your speed. Skips and swings on the edge take it past full: the world goes dark, the edge of the land burns, and it drains unless you keep going.
- Fire: what being fast looks like. It follows pace and has no meter of its own. It lights, turns gold, then blue, and each stage arrives with a burst of thrust. Losing pace shrinks it.
- Looks: Dusk is on from the start, five more are earned and picked between runs. Echo: 3 skips in a row. Storm: reach a new place. Exposure: the hottest fire. Grid: 5000 points in one run. Invert: 6 skips in a row. A look only changes the picture. The rules for making one are at the top of `game/looks/kit.js`.
- Hits: touching the land without a hold takes all your pace, holding too late takes half. The ball is then small and flickers if the next hit would end the run.
- During a run nothing is written on the screen. The score shows between runs.
- The view closes in at the bottom of every swing and opens in flight.
- A run opens in a dive, and one tap is enough: the first rope holds itself to the bottom. One tap restarts.
- Flow, Fire and Razor, at the top between runs. Fire is version 0.15.0, where a tap is a full skip. Razor has no skipping or fire, and there touching the land ends the run.

Status: tuning the feel of the plain swing. Floors and the first kind of fire are left out until it is right; they are, with the older looks, in commit `33b01fe`. No music or APK yet.

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`; Skim and Swoop are commit `441438c`; Wild, and 0.4.0 playable on the page, are commit `987ebd7`.

## Hidden tuning panel

Tap the top of the screen during a run. Changes apply at once and stay on that phone. Copy puts the numbers on the clipboard.

## Files

- `game/feel.js`: every feel number, and what sets Flow, Fire and Razor apart
- `game/run.js`: the rules
- `game/land.js`: generates the land
- `game/draw.js`, `game/sound.js`: screen and camera, sound and vibration
- `game/looks/`: the looks, how each is earned, and the picker
- `game/heat.js`: the colours of the fire
- `game/main.js`, `game/panel.js`, `game/choice.js`: input and timing, tuning panel, choice between runs
- `sim/`: simulated thumbs, from exact to sloppy

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 40 runs for each kind of thumb, for both versions
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright). `LOOK=storm` in front plays it in that look
