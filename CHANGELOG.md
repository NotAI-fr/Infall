# Changelog

## 0.6.0 - 2026-12-25

- Endless floors: break through the ceiling with speed and height. Each floor is generated from settings (speed, gravity, hills, difficulty, points, colour), not made by hand
- Every floor has its own colours, which drift as you travel
- A run starts on floor 1

## 0.5.0 - 2026-12-25

- Land much gentler and longer, and a cut is never aimed into a hill, so no slope jumps out
- Heat: four good moves in a row set the ball on fire (faster, easier cuts, double points, survives one touch of the land)
- Going up pays: launches over the high line score by height and keep the streak
- Far fewer points for just covering distance
- Higher speeds, longer swings, a wider range of zoom
- The numbers of 0.4.0 are saved in `versions/0.4.0.js`

## 0.4.0 - 2026-12-25

David chose Rope and dropped Slopes. This round is flow, speed and weight.

- Hills about twice as long, nearly alike in sets of five; each kind of land lasts about 20 seconds and turns slowly into the next
- The rope loads up before it pulls; a late hook yanks it tight
- A good cut gives a surge that then fades, and a dive keeps all the speed it gains
- The camera lags behind surges, swoops in when low and widens when high; it no longer pulls back just because you are fast
- Bigger ball, marks in the land that stretch with speed

## 0.3.0 - 2026-12-25

Fixed points interrupted speed instead of rewarding it, so they are gone. Two bare versions to compare:

- Rope: hooks the sky anywhere; letting go just past the bottom keeps you low and makes you faster
- Slopes: hold to dive into valleys, let go to fly off crests
- A switch between them, with separate tuning numbers and best scores
- The points version stays saved in commit `7e3b12c`

## 0.2.0 - 2026-12-25

After David's first play: too samey, too plain, circling, no weight.

- Points about twice as far apart, and the rope lets go after the swing, so holding no longer goes in circles
- Holding on the way down makes the ball heavier; stronger gravity overall
- Clean catches in a row build speed, a bad one ends the chain
- Four kinds of generated land with their own rhythm; a run starts in a different one each time
- First visual direction: flat layered landscapes that change colour along the run
- Camera, dust, wind, trail, low thumps and vibration follow speed and pull

## 0.1.0 - 2026-12-25

First rough playable version.

- Hold to hook and swing, release to fly, one tap to restart
- Clean and bad catches, dive, high line with slight slow motion and rising points
- Endless course that slowly gets harder, with every gap crossable from a dead stop
- Simple sounds and vibration
- Hidden panel with sliders for gravity, rope and speed
- Simulated players that check fairness
