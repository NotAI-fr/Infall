# How Infall works

[Back to the README](../README.md)

`Swing` in the code is the version the main game grew from.

The rules in full, the versions behind them, and the tools to change them.

## Rules and versions

- Hold and a rope hooks the sky from wherever you are. Hold too high and the ball drops first, then swings low. Let go just past the bottom.
- Three moves, each leaving the ball where another one is best:
  - Low swing: leaves low and fast. Every good one builds pace on top of the last, more the later you hold, and most when it carries on the speed of a skip or a throw, which would fade otherwise.
  - Skip: tap as the ball touches the land. An instant kick, and it pops up.
  - Throw: hold high up to drop, let go on the way down, then tap at the touch. It turns the height it used up into speed and leaves flat. From low down it is only a skip.
- No single move reaches the hottest fire. A test compares simulated players that use one move with ones that mix.
- Speed: low over the land the ball covers more of it, high up less. How high and how long it flies does not change with that.
- A miss costs half the pace and leaves time for a tap. A miss with little pace left ends the run.
- Combo (`game/combo.js`): linking different moves builds it, through five levels, fastest with all three, and so do quick skips low over the land. The same move over and over builds less each time, plain tapping hardly anything. No timer: only a miss breaks it. From the first level on, every link gives an extra kick at the hit, and the two highest levels open a fourth speed stage. Without a combo a run is exactly the same.
- The main game is `Winds` in `game/feel.js`: `Events` with the wind tunnel `hooked`. It was `Events` up to 0.80.0: `Loose` with three events. Before that it was `Loose` up to 0.63.0: `Close`, where a skip stays one however slow the thumb, taps in a hurry do nothing, a hold lasts through a break and the first fall shows the land sooner. Before that it was `Close` up to 0.61.1 and `Endless` up to 0.57.3: `Charged` with lands that keep coming.
- `Close` is `Endless` without the hover: once the ball falls, close above land that falls away, its path bends down along with it, so it never hangs and touches when it looks like it will. A skip that is just leaving the land is never a second touch. It only turns, and gives no speed. A quick tap up to 0.32 seconds early still skips instead of becoming a small swing, and up to 0.5 seconds early at the first landing of a run and after a break, where you see the land late, and more taps before the touch change nothing. Holding on swings as before. Numbers: `near`.
- `Charged` is `Lands` with charged ground.
- `Lands` is `Main` with charge, break and edge. The rules of those are in `game/depth.js`, their numbers in `lands`, and what each land is made of is in `LANDS` in `game/land.js`.
- `Main` was the main game up to 0.47.0. It is `Reel`: `Swing` with a throw that hauls the ball down (`sling`). Holding on turns it into a low swing.
  On top of that, flights on a climb start steeper (`climbs`), a hold never ends as only a skip or a miss (`holds`), and the combo's levels take less (`comboSteps`).
- Throw experiment, on its own page: `Fling`, `Reel` and `Slingshot` are `Swing` with a harder throw. That page is this code with `SHOWN = ['Swing', 'Fling', 'Reel', 'Slingshot']`.
- Charged ground: stretches of land where every skip kicks harder than the last and a miss costs more. The rules are in `game/charged.js`, the numbers in `charged` in `game/feel.js`. It never changes the shape of the land. A run lists the stretches in `run.land.charged`.
- Endless lands (`Steps`, `Basins` and `Deep` are the same game from land 3, 4 and 7): after Hills and Shelves come Steps, made for hard throws, and Basins, made for low swings, then mixes of two. Each deeper land needs more charge, builds its shapes closer and larger, and lifts the speed of a slow ball. Plans are in `game/land.js` (`planOf`), numbers in `Endless` in `game/feel.js`. A run names its land in `run.land.name`.
- Space look (`space: true`), the look of the main game since 0.58.0. `Space`, `Skim`, `Meteor`, `Orbit` and `Singularity` are `Endless` in that look from land 1 to 5 on, for looking at each world. The earned looks wait while it is on. It is drawn by `game/space.js`. The ball is the only light, and stars turn into streaks with speed. Each land has its own thing in the sky (`WORLDS`, `BODIES`). Streaks are shapes (`lance`), so they are as sharp as the screen; only soft light is painted once in `ready()` and copied. What hangs in the sky is made like the ball: a dark body, a sharp edge lit from one side, a tight glow outside it. `game/core.js` draws the charge as light that rises in the ground, and the break as one curve of speed: the world itself is stretched back into one point (`pull` in `space.js`), then lets go (times, `drag()` and `letGo()` in `game/depth.js`; only the clock and the picture bend, not the movement). The combo shows in the sky: `turn()` spins the rings, and more of them light up with each link.
- Events: a low roof, high wind or a collapse, at most one per land. `Roof`, `Wind` and `Collapse` bring only their own, early and again and again, for trying it. The rules are in `game/events.js`, the numbers in `events` in `game/feel.js`, the drawing in `game/draw-events.js`. A run names the event of its land in `run.land.event`. The low roof is saved in `versions/0.66.0-roof.js` and the wind in `versions/0.69.0-wind.js`, and all three as they went into the main game in `versions/0.71.0-events.js`. Tests hold the game to them. In the wind, `bends` there are the bends of the tunnel, each easing towards its `goal`, which is set anew when the ball leaves the land inside it, and `flow` is how much it drives you on, 0 to 1. It only changes `lofted` and `gust`, which stretch the way forward, never the height. Only the run itself may change it, never one that looks ahead (`run.combo` is null there).
- Other wind tunnels: `Hooked` is the one of the main game, saved in `versions/0.81.0-wind.js`, the others are not in it. `Open`, `Hooked`, `Boost`, `Gaps` and `Rapids` bring only their own, `Tunnels` all but `Open` in turn. In all but `Open` a hold swings or throws by where in the tunnel you are (`hooks`). Their numbers are in `TUNNELS` in `game/feel.js`, laid over those of the wind, and `run.land.event.w` holds the result. The rules are under "other tunnels" in `game/events.js`.
- Bolder lands, on their own page (`SHOWN = ['Wild', 'Cliffs', 'Ridges', 'Chutes', 'Mixed']`, from land 1, 5, 6, 7 and 8): Cliffs with huge falls and ramps, Ridges with tight even waves, Chutes with long rushes downhill and deep ravines, then random mixes of all places in sizes further apart. Shapes and rounds are in `game/land.js`.
- Mirrors, in the same version: still water where every low swing in a row pays more, the lower the more, until you touch it.
- Places (`PLACES` in `game/land.js`, how often in `places` in `game/feel.js`): stretches of land between the hills that suit one move. `shelf` climbs, so skips come quicker, `drop` is for a throw, `slide` for low swings. A run lists the ones it has in `run.land.places`.
- Signs: the ball's shadow lies straight under it and turns white while a tap skips. A skip sends a short white light ahead along the land, a throw a longer one in the colour of the fire. After a miss the ball's light goes out. The rope shows only while it pulls; lines behind the ball show a drop.
- Fire: what being fast looks like. It follows pace and has no meter of its own. It lights blood red, turns violet, then blue, and at the top all colour is gone. Each stage arrives with a burst of thrust. Losing pace shrinks it.
- Looks, away while the space look is on: Dusk is on from the start, five more are earned and picked between runs. Echo: 3 skips in a row. Storm: reach a new place. Exposure: the hottest fire. Grid: 5000 points in one run. Invert: 6 skips in a row. A look only changes the picture. The rules for making one are at the top of `game/looks/kit.js`.
- Hits: touching the land without a hold takes all your pace, holding too late takes half. The ball is then small and flickers if the next hit would end the run.
- A tap with two fingers pauses, or Esc or P on a keyboard. The game also pauses by itself when it is hidden or loses the focus, as under Android's notification shade. The run stays exactly as it was, a held rope included. A touch starts the way back: a line shows the next 0.6 seconds of flight and draws back into the ball in 1.2 seconds, and then time runs up to speed in 0.35 seconds. A second finger only counts if it comes with the first, stays beside it for 0.12 seconds or leaves before it, so playing with two thumbs in turn does not pause. `node test/pause.mjs` checks all of it in a browser.
- During play nothing is written on the screen. Only a focus writes: time nearly stops, the background blurs, and a sign and a few words say what is new (first full charge, last stage, a land you broke into). The first time it waits for a tap, later it is short and passes by itself. Touches made while time is slow are kept and used when it runs again. The rules are in `game/show.js`, and the touches in `hand()` in `game/main.js`.
- The view closes in at the bottom of every swing and opens in flight.
- The camera never jumps (`springs` in `game/feel.js`, on in `Events`, `Winds` and all versions made from it). Up to 0.79.0 a hit set `punch`, and with it the size of the view, in a single picture. Now the view follows such goals as a spring that never swings past them: as far, but over several pictures, the same at any frame rate. Anything new that moves the camera at a hit belongs behind a spring as well.
- A run starts high up: the ball hangs in space and dives through clouds onto the land, already fast (`game/dive.js`). Holding dives harder. Let go and tap as you land for a huge first skip and a head start on the combo. A miss there keeps the speed. One tap restarts, with a shorter dive.
- Rush, the version being tuned: the bounce of Low, a little gentler, with the same beat at every pace, but the faster you are the more land each swing covers (`stride`). The later you hold, the more pace you build, far past full on the very edge. Short taps near the land lift the ball a little and keep it gliding: they keep the pace, only swings build it. Holding too late scrapes the land and costs half the pace; it ends the run only when there is little left. Posts, stones at the camera, wind lines and spray come with speed.
- Low, with the numbers David tuned himself: only the swing. Hold on the way down, let go at the bottom. Gravity is strong and grows with your speed, so every flight is short and the beat stays the same. The land is low and even. The view (`game/plain.js`) never changes scale or moves the ball, so speed on screen is real speed. No skips, fire or looks, and a grab let go early earns nothing. Touching the land ends the run.
- Core: the way you come in decides the move. On grass you come in shallow, and a tap as you touch skips you on, harder the shallower you land. At a drop you come in steep onto bare rock, and only a swing turns the fall into speed, more the deeper you fell. A tap there digs in and costs speed, never the run. The sign is always the move: a lit tuft for a tap, the line of a swing for a hold. The land is made of flats, long slopes onto a shelf, and drops, and they stretch with your speed.
- Break: Rush with a goal. Each floor ends in a bowl under a cracked ceiling, with a shaft of light that shows the way from far off. Its colour is the one the ball must burn in: faint until it does, then bright. Holding on past the bottom of a swing there throws you up, and through. A ceiling that holds cracks and asks for one colour less. Every floor is faster and steeper. The numbers are in `breaks` in `game/feel.js`.
- Fire with switches (`Mix` in the code), off the page: exactly the physics of Old Fire, with what was changed since as switches under Advanced in the settings. With all of them off it is Old Fire, number for number, and a test proves it.
  - On at the start, because they fix a fault or only show what happened: a steady camera with the ball's shadow instead of grass, tap timing that never tightens, a tap right after a throw that always skips, and effects that tell a skip, a throw into one and a miss apart. With the last one the rope only shows while it pulls.
  - Off at the start, because they change how the ball or the land behaves: long rope, stronger throws, softer misses, big drops, heavier when fast, and even gravity. They are in `SWITCHES` in `game/feel.js`.
- `Fire` in the code is the untouched original (0.15.0): skips stand on lit grass, the timing tightens with every skip in a row, and swings alone build up to full pace. Wave (0.33.0, the movement of Tiny Wings) is only in `versions/`. Fixed (0.31.0), Weight, Curve, Glide, Rush, Low, Break, Drops, Core, Floors and Chase are off the page and still in `game/feel.js`.
- Weight, dropped: no rope. Hold and the ball is heavy, let go and it is light, tap as it touches and it skips. The physics are in `game/weigh.js`.
- Floors: a layer of land hangs above. Hold on to the end of a swing and the rope throws you up, higher the more pace you have. Its cracks light up at full pace. Break through and you are on the next floor, with more pace. Fall short and the launch costs pace. Floors differ in their land: mixed, short hills for skipping, one drop after another, or long heavy hills. The ceiling gets higher and the ball faster with every floor.
- Chase: a dark front follows, faster as the run goes on, and ends the run when it reaches you. It comes in from the left edge with a heartbeat that quickens.

The movement of 0.35.0 is locked: two tests fail if it changes. The combo pays on top of it.

## Leaderboard

One board with the best run of each player, off until a player turns it on in the settings and picks a name. `game/online.js` talks to the server, `game/board.js` draws the list and a tapped run, the latter with the end screen's own `drawCard()`. The game never waits for the server: the best run that counts is kept on the device and sent when there is a connection. A run counts in the main game with no slider moved from its fall to its end.

The server is in `server/`: a Cloudflare Worker (`board.js`) with a D1 database, both on the free plan. `rules.js` says which names and runs it takes. There are no passwords: joining gives the device a random key, and the server keeps only its hash. Whoever loses the key, by removing the game for example, cannot get the entry back. Its address is in `game/online.js` and `wrap/android/Game.java`.

With Node.js and a sign-in by `npx wrangler login`, in `server/`:

- Try it on your computer: `npx wrangler d1 migrations apply infall --local`, then `npx wrangler dev`
- Put a change online: `npx wrangler d1 migrations apply infall --remote`, then `npx wrangler deploy`
- Delete an entry: `npx wrangler d1 execute infall --remote --command "DELETE FROM players WHERE name = 'the name'"`

## Where the feel comes from

- Speed that falls and climbs with the arc, and paths that never stop dead: Jamie Fristrom on the swinging of [Spider-Man 2 and Energy Hook](https://code.tutsplus.com/swinging-physics-fur-spielerbewegungen-wie-in-spider-man-2-und-energy-hook--gamedev-8782t), and Ryan Smith of Insomniac on [carrying momentum from one move into the next](https://www.gamesradar.com/it-took-three-whole-years-for-insomniac-to-get-marvels-spider-mans-web-swinging-just-right)
- Taps that count a little early and a little late: Maddy Thorson on [Celeste](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html)
- Where the ball sits on the screen: Itay Keren, [Scroll Back](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers)
- Posts and bold marks in the land: Shawn Hargreaves on [speed in racing games](https://www.shawnhargreaves.com/blog/vrrroom-whoosh.html)
- Our own guesses: the exact numbers, and how the three moves pay

## Saved versions

Saved numbers of versions David liked are in `versions/`. Saved earlier ideas: swinging between fixed points is commit `7e3b12c`; the version with the Slopes mode is commit `f6b6ed1`; Skim and Swoop are commit `441438c`; Wild, and 0.4.0 playable on the page, are commit `987ebd7`; Razor, playable on the page, is commit `b913d1f`; the first kind of fire is commit `33b01fe`; Flow, where a skip needed a long hold, is commit `8ea12bc`.

## Tuning

**The cog**, at the top right between runs and in a pause, opens the settings: the volume, and under Advanced the feel sliders. 100 is the start value. Changes act at once and are remembered on this device. Copy gives all of it as text, Reset goes back to 100.

## Files

- `game/feel.js`: every feel number, and what sets the versions apart
- `game/weigh.js`: the physics of Weight: heavy, light and the skip
- `game/fly.js`: the physics of Curve: weight, lift and air
- `game/run.js`: the rules
- `game/combo.js`: the combo, which counts what a run reports
- `game/land.js`: generates the land
- `game/draw.js`: screen and camera
- `game/glass.js`: a pen for the graphics chip (WebGL). It takes the same calls as a canvas pen, collects the whole picture as triangles and sends it off in one go
- `game/sound.js`, `game/sounds.json`: sound and vibration, and the recordings it plays
- `sound/`: makes `game/sounds.json`
- `game/dive.js`: the start, from space to the land
- `game/pause.js`: the pause, and the line of light that counts down to going on
- `game/board.js`, `game/online.js`: the leaderboard, and the way to its server
- `game/show.js`: focus moments, the way through the ground, and the end screen
- `game/type.js`, `game/font.js`: all writing, in the Outfit font (SIL Open Font License, `game/Outfit-LICENSE.txt`)
- `game/shatter.js`: a ceiling or the ground breaking
- `game/looks/`: the looks, how each is earned, and the picker
- `game/backdrop.js`: the layers behind the land in the default look, shaped like the land you are in, and the shock of each hit that runs through them
- `game/mood.js`: one set of colours for the whole scene, led by the ball. The version `Before` shows the colours up to 0.46.0
- `game/skim.js`: the rules of mirrors
- `game/events.js`: the rules of events: low roof, high wind and collapse
- `game/draw-events.js`: draws them in the space look
- `game/mirror.js`: draws them, still water that shows the ball's light
- `game/field.js`: charged ground, its strands and filings of light
- `game/charge.js`: the light in the ground that shows the charge, the land splitting open and the fall into the next one
- `game/ball.js`: the ball, its trail and the land it chars, in every view and look
- `game/heat.js`: the colours of its light, stage by stage
- `game/clock.js`: how much time each picture and each touch counts for. A single late picture counts for about two ordinary ones, so the ball never jumps ahead. A touch counts from the moment it was made
- `game/main.js`, `game/panel.js`, `game/choice.js`: input and timing, sliders, choice between runs
- `install.sh`, `wrap/`: the setup, and the shells it puts the game into
- `sim/`: simulated thumbs, from exact to sloppy

There are no libraries in the game. It uses what the browser has built in: Canvas, Web Audio and Vibration.

## Sound

Everything is in D major and on one pulse. Speed is a pulse of bowed strings and piano that quickens with you, with air tearing past on its beats; holding the rope makes it climb. A skip, a throw and a low swing are each one punch, which restarts the pulse and picks its chord. Every combo link adds a chime a step higher. A miss lets the pulse slow, sink and go dark, then it is almost silent for a moment. Breaking through the ground tears the rope, goes silent, hits, and leaves only air until the landing brings the pulse back.

The sounds load in the background while the page opens. The game never waits for them. In the sliders, Wind is the sound of speed and Effects is everything you do.

The recordings are public domain (CC0): SFX Kit by Wyzowl (npm `@fastmotion/sfx`), and cello, piano and bass drum from VSCO 2 Community Edition by Versilian Studios (npm `@minicut/music-samples-1` and `-2`). To change a sound, unpack those packages into the folders named at the top of `sound/dsp.py` and run `SOUNDS=<that folder> python3 sound/build.py` (needs numpy and ffmpeg).

## Drawing on a weak phone

The game is drawn with WebGL, on a canvas over `#game`. The drawing code does not notice: `g` is a `Glass` with the calls of a canvas pen. The earned looks, and devices with no graphics chip to use, draw on `#game` itself as before.

- `Glass` leaves out shadows, filters, radial fades and all ways of mixing but `source-over` and `lighter`. Paint such things once on a canvas of their own and copy it with `drawImage`
- the chip keeps its own copy of every canvas it draws. After painting on one again, set `canvas.fresh = true`. One that is painted again in most pictures also gets `canvas.alone = true`, before it is first drawn
- never keep a picture per colour when the colour changes smoothly, as each new shade is painted and handed to the chip in the middle of play. Paint it once in white and copy it with `g.tinted(picture, color, ...)`
- pictures up to 440 pixels a side share one texture and cost the least
- the layer for words (`#ink`) is only as tall as the words need, and every layer over the whole screen counts
- before the game's canvas is copied, call `canvas.flush?.()`
- on a processor that only imitates a chip it is not used. `GLASS=1 node test/browser.mjs` uses it all the same

Things that looked harmless and made the game stutter, so keep them out of a run:

- a blend mode over the whole screen (`saturation` cost as much as ten full-screen fills). `pale()` in `game/mood.js` takes the colour out of the colours before they are used
- copying the game's canvas while it is being drawn. What has to be blurred is painted small in the first place, `soften()` in `game/show.js`
- changing the size of a canvas near a landing. It happens at the first touch, and in a run only on the way up
- painting what is covered anyway. Each layer in `game/backdrop.js` ends where the one in front hides it

The earned looks still use the first two in a focus, because their colours are not known to it.

## Commands (Node 22)

- `npm test`: the automatic tests
- `npm run simulate`: 40 runs for each kind of thumb, for every version
- `node test/browser.mjs`: plays the real page in a browser (needs Playwright). `LOOK=storm` in front plays it in that look, `VERSION=Floors` that version
- `bash test/setup.sh`: goes through the setup with throwaway keys, after `sh wrap/build.sh` (needs Go, a JDK and the Android SDK)
- `node test/camera.mjs`: plays with a clock of its own and measures how far the camera jumps from picture to picture (needs Playwright). `VERSION=Loose` in front measures the old camera
- `node test/window.mjs dist/Infall-linux`: plays the packed game in its window. GitHub does this on Windows and Linux, and `test/android.sh` in an Android emulator, when the setup changes
