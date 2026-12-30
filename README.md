<div align="center">

<img src="docs/images/banner.webp" width="100%" alt="Infall: a glowing ball hangs from a rope under a black hole, high above the edge of a planet">

### A one-thumb game about speed, and wanting more of it.

Hook the sky. Swing low. Let go late.

**[Download](../../releases/latest)** &nbsp;·&nbsp; [How to play](#one-thumb-three-moves) &nbsp;·&nbsp; [The worlds](#five-worlds) &nbsp;·&nbsp; [Run it in a browser](#run-it-in-a-browser) &nbsp;·&nbsp; [Build your own](docs/install.md#build-your-own)

</div>

<br>

<img src="docs/images/run.avif" width="100%" alt="The ball falls out of space onto a red world, races past an eclipse, breaks through the ground and reaches top speed beside a black hole">

<br>

## One thumb, three moves

Your rope hooks onto the sky from wherever you are. What a touch does depends on when you make it.

The next three clips run at half speed. The dot in the corner is your thumb.

<br>

### Swing

**Hold when you are low. Let go just past the bottom.** The later you dare to hold, the more speed you leave with.

<img src="docs/images/swing.avif" width="100%" alt="Two low swings in a row: the rope catches the ball just above the ground, and its colour jumps from red to violet to blue">

<br>

### Skip

**Tap as you touch the ground.** An instant kick, and it pops you back up.

<img src="docs/images/skip.avif" width="100%" alt="The ball touches the ground, kicks off it with a flash and flies on, twice in a row">

<br>

### Throw

**Hold when you are high to haul yourself down, let go, then tap as you land.** All that height becomes speed.

<img src="docs/images/throw.avif" width="100%" alt="From high above a drop the rope hauls the ball down the slope, and it shoots off along the ground">

<br>

## Mix them

Each move leaves you where another one works best. Link different ones and a combo builds: every hit kicks harder, and the planets answer.

There is no timer on it. Only a miss breaks it.

<img src="docs/images/combo.avif" width="100%" alt="Skips, a throw and low swings follow each other at full speed while the rings of a huge planet light up">

A miss costs half your pace. Miss again with little left, and the run is over. One tap starts the next.

<br>

## Until the colour is gone

Blood red, violet, blue. The whole world takes on the colour of your speed, so there is no meter to look at.

Beyond blue, all colour drains away. Only a long combo gets you there.

<img src="docs/images/top.avif" width="100%" alt="At a hit the blue world turns black and white, and the stars become long white streaks">

<br>

## Break through the ground

Clean links also charge the ball, and light rises in the ground beneath you. Once it is full, hold from high up and **don't let go**. The world bends, tears, and drops you into the next one with your speed intact. Keep holding, and the rope swings you clear of the new ground.

<img src="docs/images/break.avif" width="100%" alt="The rope pulls the ball into the ground, which stretches and lets go, and a new world with a ringed planet opens below">

<br>

## Then the world turns on you

At most once in a land, something happens to it. A few words tell you just before.

<br>

### Low roof

**Another world hangs close overhead.** Fly in its arches and be low between them. Every gap you clear kicks harder than the last.

<img src="docs/images/event-roof.avif" width="100%" alt="A black world with a glowing edge hangs down from above, and the ball flies through the arches between it and the ground">

<br>

### High wind

**A tunnel of wind weaves ahead.** Low in it a hold swings you along the curve, high in it a hold throws you down the drops. Where it opens, skip back up. The longer you ride, the faster it drives you.

<img src="docs/images/event-wind.avif" width="100%" alt="The ball races through a weaving tunnel of light with rings rushing past, from violet to blue until all colour is gone">

<br>

### Collapse

**The ground behind you falls away.** Stay low and outrun it.

<img src="docs/images/event-collapse.avif" width="100%" alt="The land cracks and drops away in pieces right behind the ball, until it reaches solid ground">

<br>

## Five worlds

Each one is built for a different way of moving. The lands are generated as you go, and they never run out.

<br>

<img src="docs/images/world-moon.webp" width="100%" alt="Moon: a ringed black planet with a violet edge">

**1. Moon.** Rolling hills and a bit of everything. Find your rhythm.

<br>

<img src="docs/images/world-skim.webp" width="100%" alt="Skim: a planet inside wide blue rings">

**2. Skim.** Gentle climbs. Stay low and chain quick skips.

<br>

<img src="docs/images/world-meteor.webp" width="100%" alt="Meteor: a cracked planet over a red land">

**3. Meteor.** Big drops. Throw yourself down them.

<br>

<img src="docs/images/world-orbit.webp" width="100%" alt="Orbit: an eclipse with arcs of light around it">

**4. Orbit.** Deep bowls under an eclipse. Swing low.

<br>

<img src="docs/images/world-singularity.webp" width="100%" alt="Singularity: a black hole with light bent around it, all in black and white">

**5. Singularity.** Everything at once, closer and larger the deeper you go.

<br>

## See how far you got

<img src="docs/images/end.webp" width="100%" alt="The end screen: the score, the run as one line in the colours of its speed, and the world, top speed, moves in a row and time">

Every run ends as one line in the colours of your speed. Each step down is a world you broke into.

<br>

## Get it

No ads, no accounts, no internet needed to play. There is an online leaderboard, off until you turn it on in the settings and pick a name. New versions install from inside the game. Everything is on the [latest release](../../releases/latest).

| | Download | Then |
| :-- | :-- | :-- |
| **Android** 8 or newer | `.apk` | Open it on your phone or tablet |
| **Windows** 64-bit | `windows.zip` | Unpack it and open **Play Infall**, or **Install Infall** to add it to the Start menu |
| **Linux** 64-bit | `linux.tar.gz` | Unpack it and open **Play Infall**, or **Install Infall** to add it to the app menu |

On a computer, play with the mouse or the space bar. Two fingers pause the game on a touch screen, Esc on a keyboard. The game window uses a Chromium-type browser you already have, such as Chrome, Edge, Brave or Helium. [More on installing, settings and updates](docs/install.md)

### Run it in a browser

The whole game is `index.html` and the `game` folder, 1.8 MB with nothing to build. Download the code, open a terminal in its folder and start a web server:

```sh
python3 -m http.server 8000
```

On Windows, use `py` instead of `python3`. Then open `http://localhost:8000`. [Playing on a phone over Wi-Fi, or hosting it](docs/install.md#run-it-in-a-browser)

<br>

## Make it yours

**The cog**, at the top right between runs and in a pause, has the volume, and under Advanced the sliders for the feel. They work at once, and Reset takes you back.

To go further, every number behind the feel is in [`game/feel.js`](game/feel.js). `./install.sh`, or `install.exe` on Windows, then turns your version into an app for your phone or computer. Both are in the `folder.zip` of each release.

The game uses no libraries. WebGL draws it, Web Audio plays it, and the Vibration API is what you feel.

- [How Infall works](docs/development.md): the rules in full, every file, the sounds, and where the feel comes from
- [Install, build and share](docs/install.md): every way to run it, and to build your own app
- [Changelog](CHANGELOG.md): what changed in each version

<br>

<div align="center">
Lettering: <a href="game/Outfit-LICENSE.txt">Outfit</a>, SIL Open Font License. Recordings: SFX Kit by Wyzowl and VSCO 2 Community Edition by Versilian Studios, CC0.
</div>
