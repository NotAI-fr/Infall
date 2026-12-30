# Changelog

## 0.81.0 - 2026-12-30

- A new wind tunnel in the main game. It never runs along the land any more: before it gets that low it opens, there is clear land to skip on, and the skip takes you up into the next part. The boost stays with you.
- In the lower half of the tunnel a hold swings you along the curve, in the upper half it throws.
- It slows down before it opens, so you land at a speed you can steer. A miss in it takes half the boost and only a little of your speed, and two in a row don't end the run.
- Best scores go on.
- On the page of the other wind tunnels, Boost, Gaps, Rush and Mixed take the same rule for a hold. Open keeps the old one, to compare.

## 0.80.0 - 2026-12-30

- The camera no longer jumps. Every hit, and every throw you let go of, changed the size of the whole view from one picture to the next, by up to 11%, so the land ahead leaped. Now a hit pushes the view: it goes as far, in about a tenth of a second.
- How the view closes in on the rope, how the ball runs ahead and how the camera gets in front again now start softly too, and take about as long as before.
- The new wind tunnels, on their page, have the same camera. The ball flies exactly as before.

## 0.79.0 - 2026-12-29

- The new wind tunnels, on their page, slow down before they open, so you come down on the land about as fast as anywhere else and can steer. Inside they are fast again.
- A miss in one takes half the boost and only a little of your speed, and two in a row don't end the run.
- The main game is the same as in 0.72.0.

## 0.78.0 - 2026-12-29

- New wind tunnels, on a page of their own. None of them runs along the land any more: before a tunnel gets that low it opens, there is clear land to skip on, and the skip takes you up into the next part. The boost stays with you.
- Open: the one of the main game, opened up like that.
- Hook: the same, and the rope measures from the tunnel instead of the land. In its lower half a hold swings along the curve, in its upper half it throws.
- Boost: bright stretches that are far faster. The low ones are for a swing, the steep ones for a throw, and each in a row throws you on harder.
- Gaps: it breaks off, and a crossing without touching the land pays, more each time.
- Rush: narrower and faster. In a run they only come in deeper lands.
- The main game is the same as in 0.72.0.

## 0.77.0 - 2026-12-29

- Items are paused, and Heavy, Light and all their code are out of the game: they changed how it moves too much. The last version with them is commit 56dfb0e.
- The game's code is exactly that of 0.72.0 again.

## 0.76.0 - 2026-12-29

- Both items, on the items page, are now bets: do their move well again and again and the ball stores more, swing to cash it in, make a mistake and it is gone.
- Light: skips can be missed again. Going up, holding is a swing. Coming down, pressing is a skip, and one too early, or none, loses what is stored but not your speed. Each clean skip comes a little sooner than the last, never quicker than about 0.6 seconds. There is no automatic push after five any more.
- Heavy: a throw into a well-timed skip bounces you higher every time, up to four, and each has to be timed closer. A miss or a plain skip ends the climb.
- The ball shows what is stored: Light lights a line for each skip and then fills up, Heavy's glowing rim gets thicker.
- The main game is the same as in 0.72.0.

## 0.75.0 - 2026-12-29

- Light, on the items page, is written again and much simpler. The ball flies as in the normal game, its skips just stay lower, about three quarters of a second each. A press between two of them books the next skip and never moves the ball.
- The closer to the ground you press, the more a skip pays. Speed builds steadily instead of in bursts, and a row of five timed well ends with a big push.
- In the wind tunnel Light's skips are as high as in the normal game, so you stay in it.
- Heavy changes one thing only: a throw into a skip slams and bounces you back up. Everything else is as in the normal game.
- Gone: the path drawn from touch to touch, the pull down at a press, the special end of a row, the aim into the tunnel, the held view, and the "No items" try-out with its snap.
- The main game is the same as in 0.72.0.

## 0.74.0 - 2026-12-29

- Light, on the items page, is rebuilt underneath. Low skips in a row stay, but during a row one rule alone moves the ball: clean small hops, each lower, quicker and harder than the last, and every press is the next skip. A press close to the touch pays the most.
- A row ends with the fling after the fifth skip, when you don't press, or where the land gets too rough for a hop. Then the ball is thrown clear of the land and everything is as in the normal game.
- The view stays calm during a row. Every skip used to kick the zoom and shake the picture.
- In the wind tunnel, a skip with Light takes you back up into the tunnel.
- Heavy's plain skips are as high as in the normal game.
- The page also has the normal game with a try-out, "No items": low over the ground, a press snaps the ball down into a skip.
- The main game is the same as in 0.72.0.

## 0.73.0 - 2026-12-29

- Items, on a page of their own: Heavy and Light. One lies on the land where you are about to come down. Touch it and the ball becomes it, until you take the other one.
- Heavy: a throw into a skip slams, pays more and bounces you back up for the next one. Low swings carry you higher. Plain skips stay flat and hardly pay.
- Light: every skip in a row is lower, quicker and harder than the last, and the fifth flings you up. Then it takes a throw or a low swing to start a new row. Throws pay nothing extra.
- The main game is the same as in 0.72.0.

## 0.72.0 - 2026-12-29

- An online leaderboard. Turn it on in the settings, pick a name, and your best run goes on the board. A new best goes up by itself, and later if you were offline.
- A button at the top left of the start and end screens opens it and shows your place. Tap a run to see it the way its own end screen showed it.
- It is off until you turn it on, and then only your name and your best run are sent. You can change the name or delete your entry at the bottom of the board.
- Runs with moved sliders don't count.
- The movement is the same as in 0.71.0.

## 0.71.0 - 2026-12-29

- Three events: once in a land at most, something happens to the world around you. A few words tell you just before, and none of them ends a run by itself.
- Low roof: another world hangs close overhead, in arches. Be low between them. Every gap you clear kicks harder than the last, and touching the roof only costs a little speed.
- High wind: a tunnel weaves ahead of you. Skip up into it and throw where it drops. The longer you stay in, the faster it drives you.
- Collapse: the ground behind you falls away. Outrun it and it throws you on. If it catches you, you lose a stage of speed.
- Your best score and settings carry over.

## 0.70.0 - 2026-12-29

- On the events page, the wind tunnel looks and sounds as fast as it is. Its streaks used to drift along with you and so seemed slow. Now they tear past, faster than the land.
- The tunnel is made of rings that rush by, and light runs along its edges. All of it grows with the boost and stops when you fall out.
- The wind takes hold of you with a jolt, the view stays closer, and it never quite holds still in there.
- The wind gets louder and higher the longer you ride, and is gone when you leave.
- How the tunnel plays is saved as it is. The low roof, Collapse and the main game are the same as before.

## 0.69.0 - 2026-12-29

- On the events page, the wind no longer lifts you. In the tunnel, skips, swings and throws rise and fall as they do everywhere else. Before, a skip in there hung in the air almost twice as long.
- The tunnel is the fastest part of a run now, where it used to be slower than the land outside. It pushes forward only, from the moment you are in it, and harder the longer you stay.
- When you leave the land inside it, the bend ahead settles on the flight you just began. Some bends you fly, some fall away at the top of your flight and ask for a throw, some stay low. Each one comes down to the land, which lights up there.
- The view opens for as long as the tunnel lasts, so you see as far ahead in time as you are used to.
- The low roof, Collapse and the main game are the same as before.

## 0.68.0 - 2026-12-29

- On the events page, High wind is a tunnel now. It weaves ahead of you in bends that each follow one move: a low swing, a skip, or a skip with a throw back down. The longer you stay in it, the harder it drives you on, and at its end it rises high for one big throw.
- On a way down you can throw, then catch it with a swing or skip off the land and bounce back in. A short trip outside costs nothing. Stay out and the boost fades, and that is all it costs.
- The wind lifts you where the tunnel rises, never where it falls. The stream overhead and the speed it stored are gone.
- The low roof, Collapse and the main game are the same as before.

## 0.67.0 - 2026-12-29

- On the events page, High wind is something to ride now. The longer you stay in the stream, the more of it piles up in front of the ball, in up to three shells of light. A throw takes all of that down with it, and a clean skip or swing at the bottom keeps it as pace. Ride too long and it flickers and is gone, until you touch the ground again.
- The wind lifts and pushes smoothly. Before, it switched on and off many times a second near the top, your pace jumped as you crossed the line, and you got slower the longer you stayed in it.
- The low roof is saved as it is. Collapse and the main game are the same as before.

## 0.66.0 - 2026-12-29

- On the events page, hitting the low roof is no miss any more. You slide on along it and keep your speed, your combo and your colour. It costs a little pace and the growing kick, once per arch at most.
- Nothing ends a run under the low roof. Missing the ground there costs speed as always.
- The first low places have more room and get tighter from there. What they pay is a little smaller, now that a hit costs so little.
- High wind, Collapse and the main game are the same as in 0.64.0.

## 0.65.0 - 2026-12-29

- On the events page, the low roof hangs in arches now. A short arch fits a swing, a tall one a skip with a throw back down. Every low place you get under without a miss kicks harder than the last, and they hang a little lower as it goes on. Hitting the roof is still a miss.
- High wind, Collapse and the main game are the same as in 0.64.0.

## 0.64.0 - 2026-12-29

- Events, to try on a page of their own: about ten seconds in which a land changes which move is best. At most one per land, never the same twice in a row, announced ahead of the ball. None of them can end a run by itself.
- Low roof: another world hangs close overhead. Every clean move under it kicks harder than the last. Hitting it is a miss.
- High wind: a stream of light high above. Rise into it and it throws you higher and carries you forward, and the height is there to throw away again.
- Collapse: the land behind you falls away as fast as you have been going. If it catches you, you lose a stage. Outrun it and it throws you on.
- The main game is the same as in 0.63.0.

## 0.63.0 - 2026-12-28

- Everything carries the name Infall now: the downloads, Play Infall and Install Infall, the folders on your computer and the command, `infall`.
- On Android, Infall is a new app. Update installs it next to the old one, and its start screen then has a button that removes the old one. Best scores on Android start again.
- The Update button of older versions still works. On a computer it moves your best score and settings along and clears away what the old version put there. A shortcut you pinned yourself has to be pinned again.
- On a computer, the start screen no longer flickers after an update until you start a run or close the game.
- The game itself is the same as in 0.62.0.

## 0.62.0 - 2026-12-28

- The game is called Infall now.
- Holding on through a break works: the rope catches you and swings you clear of the next world. Before, the game forgot that your thumb was down, and you always hit the ground.
- A skip that counted no longer costs speed when your thumb is a little slow to let go.
- A quick tap that comes too early does nothing, where it used to become a small swing or an odd jump. The next one skips.
- An early tap also counts right after a throw or another skip.
- You see the ground sooner before the first skip of a run.
- The ball drops faster when the ground rises towards it, so it floats less.
- Your best score stays.

Also new since 0.60.1:

- The first minutes of play no longer stutter from the lit planets.
- A new end screen: the world you reached, your top speed, the most moves in a row, your time, and a line of your whole run in the colours of your speed.

## 0.61.1 - 2026-12-28

- On the end screen a long name such as Singularity no longer runs into the number next to it.
- The movement is the same as in 0.61.0.

## 0.61.0 - 2026-12-28

- A new end screen. The world you got to hangs over it, lit in the colour of your top speed, and the line of your run has the colour of your speed at every point.
- It shows the world you reached, your top speed, the most moves you linked in a row and your time. A number that beats your own best is in colour.
- A new best score says by how much.
- The movement is the same as in 0.60.2.

## 0.60.2 - 2026-12-28

- The first minutes of play no longer stutter from the lit planets. Every new shade of their light was painted as a big picture of its own in the middle of play, over 100 in the first two minutes, and it only went smoothly once they were all there. Now there are two pictures for all shades, made before the run.
- The other pictures are ready on the graphics chip before you start, and the light of Singularity is painted a little at a time, two worlds ahead.
- A phone that needs fewer pixels keeps that setting. Until now it tried more pixels at every start and stuttered until it gave up again. Now it tries once a week.
- It looks the same, and the movement is the same as in 0.60.1.

## 0.60.1 - 2026-12-28

- The first colour of your speed is a deep blood red, in place of the brighter crimson of 0.60.0.
- The movement is the same as in 0.60.0.

Also new since 0.57.0:

- A new look: space. Five worlds, Moon, Skim, Meteor, Orbit and Singularity, with black planets that answer to your combo.
- Speed goes from blood red to violet to blue, and at the top all colour is gone.
- A black and white title that shows how deep you have been.
- Much smoother on phones: the graphics chip draws the game now.
- The ball no longer hangs over land that falls away under it, and a quick tap a little too early still skips.
- Tap with two fingers to pause. The game also pauses by itself when you switch apps or pull down the notifications.
- A settings cog in place of Tune.
- The earned looks are away for now. What you have earned is kept.

## 0.60.0 - 2026-12-28

- New colours for your speed: crimson, violet, blue, and then all colour is gone and the world is black and white.
- The planets are black with one sharp lit edge, like the ball. Meteor is cracked by its hits.
- Orbit is an eclipse, with arcs of light that race round it and grow with your combo.
- The light of Singularity bends round the whole hole.
- The title is all black and white, and the ball takes on its colour as it falls. It shows how deep you have been: a dawn, an eclipse once you have reached Orbit, and a black hole once you have reached Singularity.
- The fall ends at the edge of the first world. It sinks under the ball like cloth, lets go and whips past you.
- The movement is the same as in 0.59.0.

## 0.59.0 - 2026-12-28

- Tap with two fingers to pause, in a run and in the fall before it. On a keyboard, Esc or P.
- The game pauses by itself when you switch apps, pull down the notifications or go to another window.
- Going on takes a touch. A line of light shows where the ball is about to fly and draws back into it, and when it is gone the run goes on. If you were on the rope when it paused, the rope waits for your thumb.
- A settings cog in place of Tune. The volume comes first, the feel sliders are under Advanced.
- The name and description of the next world only show when you break through. They also showed when a world ended by itself.
- The movement is the same as in 0.58.0.

## 0.58.1 - 2026-12-28

- On lands with steps, a ball falling just past an edge no longer snaps down after the ground. It still comes down without hanging.

## 0.58.0 - 2026-12-28

- The game is drawn by the graphics chip now, with WebGL. It looks the same and plays the same. Measured on a Redmi A5 over 5.5 seconds of fast play each: 6 and 9 late pictures instead of 51 and 53. After breaking through a land, 4 and 5 instead of 88 and 89. In the opening, none.
- Messages that slow time down, also the ones after breaking through, cost a weak phone much less to draw. That is where the last late pictures came from.
- On a device without a graphics chip the game can use, everything is drawn the old way.
- The game has a new look: space. The ball falls out of open space onto glowing worlds, and stars and streaks tear past as you speed up.
- The worlds are named after the move they favour: Moon, Skim, Meteor, Orbit and, from the fifth on, Singularity.
- Every hit of a combo shows in the sky: rings spin and light up, cracks open, flares shoot out. A miss leaves them dark.
- The light in the ground rises as you charge. Breaking through stretches the whole world back as time slows, and then it lets go.
- A new title: black and white, with planets bigger than the screen and only the ball in colour.
- The earned looks are away for now. What you have earned is kept.
- The ball no longer hangs over land that falls away under it. Once it falls, it touches the ground when it looks like it will.
- A quick tap up to 0.32 seconds early skips instead of becoming an accidental swing. At the first landing of a run and after breaking through it may be up to half a second early.
- A skip can no longer graze the ground as it leaves and count as a miss. That happened most at the first landing of a run and after breaking through.
- Messages after breaking through never start close to the landing.
- Everything else moves as before, and the best score stays.
- With the lag fixes of 0.57.1 to 0.57.3, which were never released on their own.

## 0.57.3 - 2026-12-28

- A phone that shows 1 picture in 10 too late now gets fewer pixels. Before, it took 1 in 5, and a Redmi A5 stuttered just below that. Measured on that phone: at half the detail, 8 late pictures in 5.5 seconds instead of 43. The game goes down in steps, and not as far as half.

## 0.57.2 - 2026-12-28

- After a late picture the game makes up the lost time smoothly, over the next few pictures. In 0.57.1 that time was dropped, so after a few hitches the ball landed later than your thumb expected.
- The movement is the same as in 0.57.0.

## 0.57.1 - 2026-12-28

- Far less work for the phone at the start, its landing, the focus moments and breaking through. The greying and blurring there came with 0.56.0 and made every picture up to three times as heavy. They look the same as before.
- Everything else is lighter to draw too, most of all the background.
- When a picture comes late, the ball flies on from where you saw it instead of skipping ahead.
- Taps and holds count from the moment your thumb moved. After a hitch they used to count too early, so a well-timed landing skip could miss.
- If a phone still needs fewer pixels, the game changes to them in the air and never at a landing, and remembers it for the next time.
- The movement is the same as in 0.57.0.

## 0.57.0 - 2026-12-28

- Updates inside the game: when a newer version is out, an Update button is on the start screen. It downloads without a browser. On Android the system's install prompt follows, and the first time Android also asks to allow Infall to install apps. On Windows and Linux the game replaces itself and starts again. The best score stays.
- The game asks GitHub for the newest version when it opens, and needs the internet for nothing else. Offline it plays as before.
- 0.56.1 and older cannot do this yet, so this version has to be installed by hand once more.
- The movement is the same as in 0.56.1.

## 0.56.1 - 2026-12-27

- New app icon on Android, Windows and Linux: the ball from the start screen in black and white, with glowing spikes.

## 0.56.0 - 2026-12-27

- New start: the ball hangs in space and dives through clouds onto the land, already fast. Hold to dive harder, let go and tap as you land for a huge first skip. One tap restarts.
- New end screen: your whole run as one line, with its hottest parts glowing.
- Breaking through: the old ground is a thick layer you go through and leave above you, with the hole you made.
- Focus moments for the first full charge, the last stage and new lands: time slows, the background blurs and a few words say what is new. The first time they wait for a tap.
- Taps and holds made while time is slow are kept instead of lost.
- Text and signs are always as sharp as the screen, also when the game lowers its detail.
- New app icon on Android, Windows and Linux, with a single-colour version for Android's themed icons.
- The movement is the same as in 0.55.0.

## 0.55.0 - 2026-12-27

- The download for Windows and Linux has two programs: Play Infall just plays, Install Infall puts it in the menu, for you only and without administrator rights. Installing a newer one keeps the best score
- Settings: which browser draws the game, full screen, and resetting the best score. Uninstall asks whether to keep the score. Both are with the menu entry, and as `swing settings` and `swing uninstall`. The game itself is unchanged

## 0.54.0 - 2026-12-27

- `./install.sh`, or `install.exe` on Windows, asks where you want to play and does the rest. It replaces `make.py` and needs no Python. An Android app made there is signed with a key of your own, made for you the first time
- Releases hold the ready game for Android, Windows and Linux, and the whole folder to change and build yourself. The game itself is unchanged

## 0.53.4 - 2026-12-27

- `make.py` packs the game: an app for Android phones and tablets, a game in its own window for Windows and Linux, or web files. It needs only Python 3. On Windows, `make.bat` runs it
- The README says how to run the game on anything with a browser. The game itself is unchanged

## 0.53.3 - 2026-12-27

- Mirrors: low swings less than 0.4 s apart count as one, so hammering over a mirror does not climb the row

## 0.53.2 - 2026-12-27

- The glide over mirrors is a little louder. On real mirrors, at real speed, it stood out less than in the test before

## 0.53.1 - 2026-12-27

- Five buttons between runs fit side by side on a narrow phone

## 0.53.0 - 2026-12-27

- Bolder lands, on their own page: Cliffs, with falls four times as deep as any drop and ramps that end over nothing; Ridges, tight even waves for throwing and skipping in turn; Chutes, long rushes downhill with deep ravines. After those, every land is a random mix of all places, in sizes further apart, and never repeats the land before it
- Mirrors: still water on long low land, where every low swing in a row pays more, the lower the more. A touch starts the row again. Never on charged ground
- In these lands the view follows long steep slopes down, so the bottom shows earlier. The main game is unchanged

## 0.52.2 - 2026-12-27

- The sound for mirrors, which come next: a smooth, bright glide that swells up behind the swing's own hit, a step higher with every low swing in a row, up to five. A touch starts the row again. Nothing plays it yet

## 0.52.1 - 2026-12-27

- Drawing for what comes next. The hills behind you have shapes for three new lands: ramps over a sheer drop for cliffs, narrow even peaks for ridges, long slopes into a ravine for chutes. A land without a shape of its own is drawn as hills
- Mirror ground, for low swings: still water in the land that shows the sun and the ball's light, brighter the lower you pass and clearer with every good swing in a row. A touch breaks the picture. No land has it yet. The main game is unchanged

## 0.52.0 - 2026-12-27

- The new lands are in the main game, with charged ground on every climb in Steps and Basins and in the mix of those two. Its numbers are saved in `versions/0.52.0-endless.js`, and tests fail if its movement or its lands change

## 0.51.0 - 2026-12-27

- New lands, as versions next to the main game: Steps, a staircase of drops made for hard throws, Basins, wide bowls made for low swings, and after those lands that keep coming, each a mix of two and each asking for more
- `Steps`, `Basins` and `Deep` start further down, to try them quickly. The main game is unchanged

## 0.50.1 - 2026-12-27

- In the default look the hills behind you take the shape of the land you are in: round hills, long level ledges for shelves, stairs for steps, wide bowls for basins. A mix of two lands has one shape in front and the other behind. One shape turns into the next when a land changes. Colour still shows speed
- Hills looks as it did, and lands without a name are drawn as hills. How the ball moves is unchanged

## 0.50.0 - 2026-12-27

- Charged ground is in the main game. Its numbers are saved in `versions/0.49.2-charged.js`, and a test fails if its movement changes

## 0.49.2 - 2026-12-27

- Charged ground has its own drawing, in the version `Charged` only. Five smooth strands run through the land and reach out ahead of it, so you see it coming. Each skip in a row lights one more. Short filings of light float over the land, turn towards the ball and are thrown up at every skip. After a miss they are gone and the strands go dark
- The rules, how the ball moves and the main game are unchanged

## 0.49.1 - 2026-12-27

- The hits on charged ground, measured in real runs: the later ones had less body than a plain skip and were louder than a throw on a phone. Now each keeps the push of the skip under it, they rise evenly, and none is louder than a throw

## 0.49.0 - 2026-12-27

- Charged ground, a version of its own next to the main game: stretches of land where every skip in a row kicks harder and a miss costs more. Swinging across is safe. Its drawing is a stand-in. The main game is unchanged

## 0.48.1 - 2026-12-27

- The sound for charged ground, which comes next: five hits, one for each skip in a row, every one higher and heavier, the fifth just under a big throw. Nothing plays them yet

## 0.48.0 - 2026-12-27

- Lands is the main game: charge the ball with clean links and smash through into the next land. The game before it stays saved as `Main`, `versions/0.46.0-main.js`

## 0.47.0 - 2026-12-27

- New colours in the default look: sky, hills, land and the light in the ground share one set of colours, led by the ball: cool and calm while it sleeps, then crimson, amber, blue and violet with its stages. A miss drains the whole scene to ash
- The hills are round like the land you ride, and lean with it on climbs and drops
- Cracks run the way you came in, further for a harder hit. The land breaks along the pull of the rope, with slabs of crust tipping off the rift
- The drawing before it is kept as the version `Before`. How the ball moves is unchanged

## 0.46.2 - 2026-12-27

- Lands becomes the main game next. Its numbers are saved, and a test fails if its movement changes, breaks included. Nothing in the game is different yet

## 0.46.1 - 2026-12-27

- David likes 0.46.0. Its numbers are saved, and a test fails if its movement changes. Nothing in the game is different

## 0.46.0 - 2026-12-27

- A low swing on a climb takes off as clearly as anywhere. It used to leave almost along the land, because its height was limited without counting the climb. Throws there gain the same, skips a little
- A hold is a swing. Right after a throw it was always taken for a skip. Held all the way into the land, it was a miss: now the rope takes over from there, which is safe and pays nothing. A skip that is held on to leaves low and flat, like a swing
- The stage past blue comes within reach of a good run: the higher levels of the combo take less, and each link gives more pace. It still takes a long combo, and a miss still ends it
- Reel is kept as it was. The main game and Lands use the new version, `Main`

## 0.45.1 - 2026-12-27

- Breaking through: the rope's strain rises faster and louder, so it is heard in the shorter hold before the tear

## 0.45.0 - 2026-12-27

- Reel, the throw David picked, is in the main game, moving exactly as on the throw page: a hold from high up hauls the ball down to the land ahead, letting go gives the kick, and holding on turns into a low swing
- Reel and the main game before it are saved, each with a test that fails if its movement changes
- Lands uses Reel too. Only a full charge changes it: a hold from high up that is not let go breaks through instead of swinging. The rope tears a little later, so there is time to let go, and time hangs for a moment before the smash
- The browser check now really plays the versions that are off the main page

## 0.44.2 - 2026-12-27

- Breaking through the ground: everything goes quiet for a real moment after the rope tears, and the smash is the loudest sound in the game, also on a phone speaker. The pulse no longer comes back before a long fall has ended
- The chord of a full charge is softer

## 0.44.1 - 2026-12-27

- The charge is light that rises through cracks from deep in the ground. How high it stands under the ball is how full the charge is. Full, it reaches almost to the surface and turns white-hot inside, and any more makes it brighter
- A hold that will break through looks different from a throw: the rope turns the colour of that light and trembles, and the land splits open where it is tied
- Breaking through: the rope tears and whips back, the old land flies up in pieces, and rock and light rush past while you fall

## 0.44.0 - 2026-12-27

- Lands, a version to try on a page of its own. Clean links charge the ball, and light in the cracks of the ground shows how full it is. Once it is full, hold from high up and do not let go: the rope tears and you go through the ground, into the next land far below
- Letting go is always a throw and keeps the charge, so it never happens by accident. A longer wait makes a bigger break, up to double, and a miss takes all of it
- The combo stays alive through the fall, and a tap at the landing pays like a full throw
- Two lands take turns: the hills, and shelves for quick skips. A land that is not broken ends at an edge after about 45 seconds
- Sounds for breaking through the ground: a chord when the charge is full, a rope that strains higher until it tears, a moment of nothing, the smash with pieces raining past, and only air until the landing brings the pulse back. Going over an edge into the next land is a soft drop
- A wound-up throw has a sound of its own

## 0.43.0 - 2026-12-27

- Slingshot, a fourth throw to try on the throw page. From high up the rope is elastic: while you hold, the ball strains against it and slows, and letting go gives that back with more. The higher you are, the further it stretches. Near the land it is the usual throw

## 0.42.0 - 2026-12-27

- Two harder throws to try, on a page of their own. The play page keeps today's throw
- Fling: a hold high up ties the rope to the land ahead and winds up. Letting go hurls the ball down there, steeper and faster the longer you held
- Reel: the rope grabs the land ahead and pulls the ball down towards it while you hold. Letting go gives the kick
- In both a rope down is a throw and a rope up is a swing, and holding on still ends in a swing

## 0.41.0 - 2026-12-27

- Land that suits one move each, between the hills. A climb, where the land rises to meet the ball and skips come in quick succession. A drop, with height to throw yourself down. A long gentle slide for low swings
- They come in changing order and size, about every second hill at first and closer together later. Every kind comes up before one returns, and a drop often follows a climb
- A fall steeper than usual keeps its line when you hold. Beside the new drops it bent all at once
- The version David likes is saved with its combo, and two tests fail if its movement changes

## 0.40.0 - 2026-12-26

- The combo pays in speed. From its first level on, every clean link gives an extra kick right at the hit, harder with every level and for a better link. Plain repeated taps get next to nothing
- A fourth speed stage beyond blue. Only the two highest levels of a combo let you get fast enough for it
- A miss takes the whole bonus away, and with it that stage
- Going back and forth between two moves builds the combo half as fast as using all three, and the same move over and over builds less each time
- Without a combo the ball moves exactly as in 0.35.0. A test compares them

## 0.39.0 - 2026-12-26

- New sounds, made from recorded strings, piano, drums and impacts. They replace all the old ones
- Speed is a driving pulse that quickens with you, with air tearing past on its beats, clear on a phone speaker from slow to top speed. Holding the rope makes it climb
- A skip, a throw and a low swing are each one punch, and the pulse starts over on it. Letting go of a skip no longer plays the sound of a swing as well
- Every combo link is a chime that climbs, and a new level rings out above the notes before it
- A miss has no hit in it: the pulse slows, sinks and goes dark, and then it is almost silent for a moment
- A fourth speed stage has its sound ready
- The volume sliders work as before. Wind is the sound of speed
- In the stage beyond blue the view opens up a little, so the next touch stays in sight. The camera is unchanged in every other stage
- Nothing about movement or timing changed

## 0.38.2 - 2026-12-26

- The shock of a hit shows at once: the whole background jumps on the same frame, and the wave runs through it on top, faster than before
- It hits like weight and no longer like a spring: up, down, and still. A skip snaps, a big throw or swing heaves longer and settles once
- A look for a fourth stage beyond blue, in every look: violet with a white-hot middle, four strands, and the black ball lights up white while the world goes nearly black. The rules do not reach it yet

## 0.38.1 - 2026-12-26

- New skip indicator, the same in every look and without an outline. While the ball falls, the land under it warms up from high above, dull and wide first, then hotter and tighter. It flashes white-hot only while a tap skips, at the same moments as before. While the ball rises or swings the land stays cold

## 0.38.0 - 2026-12-26

- The world takes every hit. Each skip, throw and good low swing sends one shock from the ball through the ground, the hills and the sky, repeated moves included. Its size is how hard the hit was, and the combo multiplies it
- The background is one stack of layers now, from inside the land up to the sky, and all of it moves by that one rule. In a combo the hills also stand taller and keep rolling
- A miss makes the world flat and still for a moment, and the next hit is small again
- The stones, the slabs, the lines in the hills and their sounds are gone. The chord of a new level sounds on the hit itself
- The surface of the land never moves. Nothing about movement, timing or the camera changed
- The default look is about a fifth lighter to draw than in 0.37.0
- The hint before a run fits narrow screens

## 0.37.0 - 2026-12-26

- The combo is now a streak you hold, in the default look. Each clean link tears a stone from the land, and it follows the ball. The same move again adds none
- A new level is a moment of its own: the stones fly to the hills, and a great slab slams down there, shakes the hills and stays. There are five
- A miss shatters every stone and brings the slabs down
- Combo sounds: a stone knocks for every one you hold, higher each time. A new level lands with a heavy slam and its chord. A break ends in crumbling stones
- The slabs take the place of the stones that floated over the hills
- Nothing about movement, timing or the camera changed

## 0.36.1 - 2026-12-26

- The background shows the combo in the default look. With each level the hills stand taller, the sun swells and one more line of light lies in the hills; from the third level on, stones lift off them. Each link sends a jolt from the ball through the hills, harder for a bigger one. A miss drops all of it at once
- The skip indicator no longer stays white in the air after a skip. It is white only while a tap skips
- Nothing about movement, timing or the camera changed

## 0.36.0 - 2026-12-26

- Combo, first step: linking different moves builds it, and so do quick skips low over the land. The same move again builds it a little, plain tapping hardly at all. There is no timer, only a miss breaks it. The notes climb with it, big links strike harder, and it falls away on a break. It has no effect on speed, movement or points

## 0.35.2 - 2026-12-26

- New charring: while the ball is awake, each skip, throw or late low swing cracks the ground open. The cracks shoot ahead under the surface, glow in the colour of the stage and burn out black
- The bright lines along the ground are gone. Only a thin edge stays, so the land shows in the dark
- The skip indicator is a thin line that snaps to a white bar with a dark outline while a tap skips. It is drawn on top of everything, and nothing else white runs along the ground ahead of the ball
- Nothing about movement, timing or the camera changed
- 0.35.0 is a version David likes: its numbers are saved in `versions/`, and two tests fail if its numbers or its movement change

## 0.35.1 - 2026-12-26

- The Storm look is about a fifth lighter to draw at full speed. Its sky now darkens by itself with every stage, and its lines are a little further apart

## 0.35.0 - 2026-12-26

- New version `Swing`, built on Fire and the only one on the page: low swing, skip and throw each leave the ball where another move is best
- Low swings build on each other, more the later the hold. A skip pops up. A throw turns height into speed
- Speed rises towards the land and eases with height, without changing how long the ball flies
- The view stays closer, and the ball sits further in, so its trail shows
- A touch without a tap bounces off at once instead of sliding, and costs half the pace instead of all of it. Taps count a little earlier and later, and the timing no longer tightens
- The lit grass is gone: the ball's shadow turns white while a tap skips. Skip, throw and miss each have their own sign
- Posts and marks in the land show the speed
- The awakening grows with speed again: orange drags one strand and lights the land, gold adds a second and lightning to the ground, blue a third with rays, and each stage makes the world darker. Reaching one pulls the light in, blows it out and spreads the new dark from the ball

## 0.34.0 - 2026-12-26

- Fire is back on the page as the only version, exactly as it was in 0.15.0
- The hill game of 0.33.0 is gone: it was Dune, not this game. Its numbers are in `versions/`

## 0.33.0 - 2026-12-26

- New base with the movement of Tiny Wings, taken from a published rebuild of it: sliding, diving, flying, hills and zoom together. Sources are in the README
- Speed rises and falls all the time, and a run opens with a long slope and a launch
- The view is about half as wide as before and opens only for speed and height
- Nothing holds the ball to the land any more. In 0.32.0 a skip or a miss pinned it there for up to 0.12 seconds
- A tap at the touch still skips, harder the harder it lands. A rope swings a held ball onto the land when it would hit hard
- One version on the page, with no choice and no feel switches, only the volume. Fire and Old Fire are saved in the code

## 0.32.0 - 2026-12-26

- Fire has the physics of Old Fire again. The even gravity of 0.31.0 had cut the time in the air after a skip by about a third
- Every change made to Fire since 0.15.0 is now a switch of its own in Tune, remembered and included in Copy. Those that change how the ball or the land behaves start off
- With every switch off, Fire is Old Fire step for step
- 0.31.0 is off the page and saved in the code

## 0.31.0 - 2026-12-26

- Fire is the core. Weight is off the page and saved in the code
- Fire: off the rope there is one gravity. Letting go no longer bends, flattens or lifts the path, and a skip leaves the land at once instead of hanging on a tiny rope
- The rope is longer and hooks further ahead. It only shows while it pulls; a drop from high up shows lines above the ball instead
- A rope that already pulls slides along the land instead of scraping, so staying low is safe once the swing turns up. Low swings build more pace
- A throw into a skip pays more, the harder it lands and the closer the tap is to the touch. Only throws lead to the hottest fire
- A tap soon after a swing is no longer ignored, a skip off a climb no longer flies out of sight, and top speed has a limit so you can see what comes
- A skip, a throw and a miss each have their own light on the land, sound and vibration

## 0.30.0 - 2026-12-26

- A miss no longer snowballs. The ball bounces for at least 0.7 seconds, and in Weight a hasty press during that bounce no longer slams it back down
- Weight: a throw is one motion. Hold to drop, let go as it lands, and it skips. Holding on still rides the land
- Fire: a tap soon after a throw was ignored or grabbed the rope. It now skips, up to 0.24 seconds early. A steep throw keeps its angle instead of flattening out, and there is as much time after it as in Old Fire
- The shadow stays straight under the ball and closes in as it drops. It no longer jumps to a predicted spot or vanishes
- A heavy ball turns white and trails lines
- After a ride or a skip the ball stays in the air long enough for the next tap
- Drumming on the screen does not pay in Weight or Fire

## 0.29.0 - 2026-12-26

- Weight, a new version without a rope: hold and the ball is heavy, let go and it is light, tap as it touches and it skips. Throws, rides, launches and double taps come from that one rule
- The harder a skip lands, the harder it kicks, and only hard ones lead to the hottest fire
- Fire has a steady view, the ball's shadow closing in on the landing spot instead of grass, and a tap window that never shrinks and allows for a slightly late press. Flights are lower
- In both, a miss costs about one stage of fire, and a second one while slow ends the run
- The original Fire is unchanged, as Old Fire
- Sliders for heaviness when held and skip kick (Weight), and the tap window (both)
- Curve, Glide, Rush and Low are off the page, and still in `game/feel.js`

## 0.28.0 - 2026-12-26

- Curve, a new version without a rope, on the same land. Holding bends the ball's path up, letting go lets it fall
- It runs on three forces: weight, a lift that needs speed, and air that is thick near the land and thin high up. A fast ball sinks slowly close to the land, and holding on in the sky only makes you slow
- The later and lower you pull out of a fall, the more speed it gives, at the bottom itself
- A shallow landing scrapes, a steep one ends the run
- Sliders for curve strength and ground cushion
- Break is off the page until rope or no rope is decided. Glide, Rush, Low and Fire are unchanged

## 0.27.0 - 2026-12-26

- Quieter: the start volume is about a third of what it was, and several sounds at once no longer add up
- Volume, effects and wind sliders at the top of Tune, the same for every version
- Glide, a new version next to Rush and the default. Near the land the ball sinks slowly along its shape, and a tap lifts it softly instead of kicking it up
- Tapping too often lifts less each time, and a longer hold becomes a swing. Sinking too far scrapes, as a late hold does
- In Glide, an early hold no longer yanks the ball down, the burst of a release comes in over a tenth of a second, and the weight comes on gradually
- A Glide sink slider sets how fast the ball sinks
- Rush, Break, Low and Fire play as before. Drops is off the page, and still in `game/feel.js`

## 0.26.0 - 2026-12-26

- Break, a new version next to Rush: the same swing with a goal. Each floor ends in a bowl under a cracked ceiling, announced from far off by a shaft of light on the horizon
- The light has the colour the ball must burn in to get through: faint until it does, bright once it does
- In the bowl, holding on past the bottom of a swing throws you up. Letting go low stays low, and another bowl comes later
- Hot enough, the old floor shatters and you come out on the next one, which is faster and has steeper hills. Not hot enough, the ceiling holds and costs a third of your pace, but cracks and asks for one colour less
- Rush, Low, Drops and Fire are unchanged

## 0.25.0 - 2026-12-26

- Rush now has the numbers David tuned himself, saved in `versions/0.24.0-rush.js`. They are the new 100 of the sliders
- A gentler bounce: the ball turns upward about a quarter less sharply after a swing and rises about 15 percent less
- Taps: a short hold near the land, on the way down, lifts the ball a little for the same time at any speed. Good timing keeps it gliding just above the land. Taps keep the pace, only swings build it
- A slider for the tap lift, shown where there are taps

## 0.24.0 - 2026-12-26

- Low now has the numbers David tuned himself, saved in `versions/0.22.0-low.js`. They are the new 100 of the sliders
- Rush, the new default: the same bounce as Low, with the same height and beat at every pace. The faster you are, the more land each swing covers, up to about 4.5 screens a second. Late, low holds are what gets you there
- In Rush a hold that comes too late scrapes along the land and costs half the pace. It ends the run only when there is little pace left
- Rush shows its speed: faint posts, dark stones at the camera, wind lines and spray that come with speed, and wind that is louder near the land
- Fixed in Low: at high speed the rope was measured too coarsely, so well-timed holds could hit the land
- Core is off the page and stays in the code

## 0.23.0 - 2026-12-26

- A new ball: a dark disc with a rim of light. The rim is dragged into the trail like in a long exposure, and a tilted ring of dust around it fills up as you get faster
- The fire is now light that wakes up inside the ball: orange, gold, then blue. Each stage bursts, dying light sputters, and land you skim while awake is left charred
- Low shows the same stages from its pace. It is only a picture: the swing, the rules and the sliders are unchanged
- One ball and one trail in every look

## 0.22.0 - 2026-12-26

- Six sliders under Tune: weight, rope pull, speed, bounce height, burst and zoom. They act at once while the run goes on, are remembered per version, and can be copied or reset
- They replace the hidden panel, so a tap at the top of the screen no longer pauses the run

## 0.21.0 - 2026-12-26

- Low, the new default: one move, hold on the way down and let go at the bottom. No skips, grass, fire or placed shapes
- Strong gravity that grows with your speed: about 0.9 seconds from swing to swing at any speed, much closer to the ground
- A view that never zooms or shifts the ball, over calm land with even bands, so speed on screen is real speed
- A round ball that does not stretch, a trail that does not depend on even frames, and a shadow that shows the height
- Quick grabs earn nothing, so tapping cannot beat swinging
- Floors and Chase are off the page and stay in the code. Core, Drops and Fire play exactly as before

## 0.20.0 - 2026-12-26

- Core, the new default: shallow landings skip on a tap, steep ones onto rock need a swing. The deeper the fall, the bigger the burst
- The land places its shapes on purpose: flats, a long slope onto a shelf for two quick skips, and drops
- Only the sign for the right move shows: lit grass for a tap, the line of a swing for a hold
- A wrong tap digs in: a dull thud and lost speed. After any hit the next touch can always be a skip
- Fire, Drops, Floors and Chase play exactly as before

## 0.19.1 - 2026-12-26

- After a burst the camera gets in front of the ball again as soon as the rope lets go, so the next piece of land shows in time. It does not zoom out for it

## 0.19.0 - 2026-12-26

- Floors: hold on to the end of a swing to be thrown up, and break through the ceiling into the next floor when you have the pace. Falling short costs pace
- Chase: a front follows you, so slowing down is dangerous
- Drops is saved as a version David likes. Drops and Fire play exactly as in 0.18.0
- Razor is off the page and stays saved

## 0.18.0 - 2026-12-26

- Flow is gone. Fire is the default again and plays exactly as in 0.15.0
- A tuft of lit grass shows where the ball will touch, and shoots up white while a hold works
- Drops: Fire with big drops in the land, seen well ahead, where swinging down is faster than waiting for the ground. A good low swing keeps the skips in a row there
- Echo and Invert are earned by 3 and 6 skips in a row again

## 0.17.0 - 2026-12-26

- 0.15.0 is saved as a version David likes, and stays on the page as Fire
- Flow, the new version: the touch loads the rope and the swing after it pays out. A tap only hops
- Swings on the edge count in the same chain as skips, and any normal swing widens the skip window again
- Light gathering in the ground replaces the outlined stretch
- Echo and Invert are earned by chains of 4 and 9
- Skip (0.14.0) is gone from the page

## 0.16.0 - 2026-12-26

- Five looks to earn, worn between runs: Echo, Storm, Exposure, Grid and Invert. Dusk, the plain one, is on from the start
- None of them blinds: large areas stay dark, only thin things are bright, and nothing flashes over the whole screen
- The world shows how fast you are: it takes the colour of the fire, and each stage sends a wave through it. Losing pace puts it out
- The rope, the line ahead, the lit ground, the fire and the ball are the same in every look

## 0.15.0 - 2026-12-26

- Fire is back, as what being fast looks like. No heat, streak or timer of its own: it follows the pace you built
- Three stages, orange, gold and blue, each reached with a burst of thrust, its own flame, sound and vibration
- Skip (0.14.0) and Razor (0.13.0) stay to compare

## 0.14.0 - 2026-12-26

- Razor is the base. Its numbers are saved, and its swing is unchanged
- Skipping, David's find: hold as the ball touches the land to skip off it, faster. The lit ground shows where, and shrinks with every skip in a row
- Skips take pace past full, which darkens the world and drains again
- A hit takes the pace you built instead of ending the run. A second one before you have rebuilt some ends it
- No score, dots or other text during a run
- Wild and Earlier are gone from the page

## 0.13.0 - 2026-12-25

Started again from the code of 0.4.0, which still felt better than 0.12.0.

- Fixed in the swing of 0.4.0: letting go snapped the path up by up to 20 degrees at once, holding early or while rising climbed and nearly stopped, and late releases shot into the sky
- Edge: the later you hold, the bigger the burst, the points and the pace, right next to too late. The line ahead of the ball shows how close you are
- Pace replaces the chain. Speed can now build to more than twice the start
- The view dives in at the bottom of a swing and opens in flight
- A swing on the edge throws up dust and sparks, with its own sound and vibration
- Hills grow longer with speed, so slopes do not jump out
- Grass on the land shows the speed near the ball
- Two strengths: Razor and Wild. Earlier stays to compare
- Fire, floors, the four looks and slow motion are left out for now

## 0.12.1 - 2026-12-25

- Exposure paints its haze as flat strips instead of one huge soft light, so it runs much smoother

## 0.12.0 - 2026-12-25

- One game again, built on 0.4.0, which David picked: its close, swooping view, its steady hard rope and a hold that acts at once. Skim and Swoop are gone, and Swoop's numbers are saved in `versions/`
- From Swoop: heavier falls, paths that bend instead of kink, launches whose height comes from speed
- Hold timing matters again: early swings high, late swings low. The dotted line shows the swing you would get
- A hold far too late scrapes and is forgiven once. A good cut makes up for it
- Heat comes almost only from low, well-timed cuts, and strong fire burns down faster
- Surges depend more on how good the cut was
- Ceilings and hills are sized for the new speeds
- New default look, Dusk: the layered art of 0.4.0 with five places, a flame, a lit edge of the land and the next floor hanging above

## 0.11.0 - 2026-12-25

- The swing is rebuilt to be heavier and faster to look at. 0.9.0 had pulled the view back so far that everything crossed the screen at almost half the speed of 0.4.0, with about 40% of its visible pull
- Closer view that stays steady, and widens only as far as needed to show half a second ahead
- Heavier falls, a rope that pulls sooner and harder, and shorter flights after a low cut
- Letting go bends the path smoothly instead of kinking it
- Three swings to compare: Skim, Swoop and Earlier (0.4.0 as it was). Low and Deep are gone
- Fire adds less speed than before, so the land stays readable at full fire
- Speed lines and background move with the land at any zoom. Dust when skimming, and the ball stretches with speed
- Echo: marks in the land no longer shimmer, and its copies rise less so the ground reads lower. Exposure: lines of light stay on the land

## 0.10.0 - 2026-12-25

- Three looks that change how the whole game is drawn. Echo is on at first. Reaching floor 3 earns Invert, reaching full fire earns Exposure
- Pick a look between runs, at the top. What you earned and chose stays on the phone
- Fire reads from the world in each look: copies of the land light up in Echo, stripes fill the land in Invert, lines of light gather in Exposure
- The surface of the land is always drawn over the effects

## 0.9.0 - 2026-12-25

- A hold always catches: the rope fits its length to the land, so a run never ends while you are on it. Before, most crashes did
- New camera: the land stays at one height and the view reaches about 1 second ahead instead of 0.6
- Two swings to compare, Low and Deep
- No text, numbers, ring, arrow, dashed line or screen edges during a run. Fire shows in the ball, trail, rope, sky and the lit edge of the land
- The next floor can be seen above the ceiling
- Touching the land on fire costs one level, not all but one
- Simulated players now see only what is on screen

## 0.8.0 - 2026-12-25

- Fire is easier to light: okay releases give more, letting go slightly before the bottom counts, heat fades much slower and mistakes cost less
- A ring around the ball shows the way to the next level and reacts to every release
- Fire levels differ far more in speed, flame, wind streaks, screen edges and sound
- A level up has its own moment: short slow motion, a wave, its name, a surge and a rising chord

## 0.7.0 - 2026-12-25

- New fire: heat shows on the ball and comes only from low, well-timed cuts. Hanging never adds any. Three levels, burns down, refuelled by cuts and by breaking through
- Only a burning ball breaks the ceiling
- Launches: height comes from speed, with a release just after the cut. Dragging the ball up the arc now costs speed and heat. Arcs grow as you get faster
- An arrow shows where a launch would send you; a word at the ball says what each move was
- Every run opens in a steep, fast dive down a mountainside
- Breaking through shatters the old floor like glass: the picture cracks, hangs in slow motion and flies apart with the new floor behind it
- The ceiling starts to crack where you are about to hit it
- Shockwave, falling glass sound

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
