<div align="center">

<img src="docs/images/banner.webp" width="100%" alt="Swing: a glowing ball hangs from a rope in space, above the curve of a planet">

### A one-thumb game about speed, and wanting more of it.

Hook the sky. Swing low. Let go late.

**[Download](https://github.com/NotAI-fr/Swing/releases/latest)** &nbsp;·&nbsp; [How to play](#one-thumb-three-moves) &nbsp;·&nbsp; [Run it in a browser](#run-it-in-a-browser) &nbsp;·&nbsp; [Build your own](docs/install.md#build-your-own) &nbsp;·&nbsp; [Changelog](CHANGELOG.md)

<br>

<img src="docs/images/play.webp" width="100%" alt="The ball races over dark hills, dives, smashes through the ground and lands in the next land, still at full speed">

</div>

<br>

## One thumb, three moves

Your rope hooks onto the sky from wherever you are. What a touch does depends on when you make it.

<table>
<tr>
<td width="33%"><img src="docs/images/swing.webp" width="100%" alt="The ball drops, a rope catches it and it sweeps along just above the ground"></td>
<td width="33%"><img src="docs/images/skip.webp" width="100%" alt="The ball touches a hill and bounces off it with a flash"></td>
<td width="33%"><img src="docs/images/throw.webp" width="100%" alt="From high up, a rope hauls the ball down into the ground and it shoots off"></td>
</tr>
<tr>
<td valign="top"><b>Swing</b><br>Hold when you are low, let go just past the bottom. The later you dare to hold, the more speed.</td>
<td valign="top"><b>Skip</b><br>Tap as you touch the ground. An instant kick, and it pops you back up.</td>
<td valign="top"><b>Throw</b><br>Hold when you are high to haul yourself down, let go, tap as you land. Height becomes speed.</td>
</tr>
</table>

<br>

<div align="center"><i>Shown at half speed.</i></div>

<br>

Each move leaves you where another one works best. **Mix them** and a combo builds, and every link kicks harder. There is no timer on it. Only a miss breaks it.

A miss costs half your pace. Miss again with little left, and the run is over. One tap starts the next.

<br>

## Speed has a colour

<img src="docs/images/speed.webp" width="100%" alt="The ball at its four stages: ember, gold, blue and violet, each with a longer and brighter trail">

Ember, gold, blue, violet. The whole world follows the ball, so you never have to look at a meter. Violet only opens with a long combo.

<br>

## Then go through the floor

Clean links also charge the ball, and light gathers in the ground beneath you. Once it is full, hold from high up and **don't let go**. The rope tears, the ground breaks, and you fall into the next land without losing your speed.

| Land | Made of | Good for |
| :-- | :-- | :-- |
| **Hills** | Rolling ground, a bit of everything | Finding your rhythm |
| **Shelves** | Gentle climbs | Quick skips |
| **Steps** | Big drops | Hard throws |
| **Basins** | Deep bowls | Low swings |
| **Deeper** | Two kinds of land mixed, closer and larger | Whatever you can keep up with |

The lands are generated as you go, and they never run out.

<br>

<img src="docs/images/end.webp" width="100%" alt="The end screen: the score, and the whole run drawn as one line, with its fastest part in violet">

<div align="center"><i>Every run ends as one line. The bright part is where you were fastest.</i></div>

<br>

## Six looks

You start with Dusk and earn the rest by playing. A look changes the picture, never the game.

<table>
<tr>
<td width="33%"><img src="docs/images/look-dusk.webp" width="100%" alt="Dusk: layered hills and a large sun"></td>
<td width="33%"><img src="docs/images/look-echo.webp" width="100%" alt="Echo: glowing bands that repeat the shape of the ground"></td>
<td width="33%"><img src="docs/images/look-storm.webp" width="100%" alt="Storm"></td>
</tr>
<tr>
<td valign="top"><b>Dusk</b><br>Yours from the start</td>
<td valign="top"><b>Echo</b><br>Skip 3 times in a row</td>
<td valign="top"><b>Storm</b><br>Reach a new place</td>
</tr>
<tr>
<td width="33%"><img src="docs/images/look-exposure.webp" width="100%" alt="Exposure"></td>
<td width="33%"><img src="docs/images/look-grid.webp" width="100%" alt="Grid"></td>
<td width="33%"><img src="docs/images/look-invert.webp" width="100%" alt="Invert"></td>
</tr>
<tr>
<td valign="top"><b>Exposure</b><br>Reach blue</td>
<td valign="top"><b>Grid</b><br>Score 5000 in one run</td>
<td valign="top"><b>Invert</b><br>Skip 6 times in a row</td>
</tr>
</table>

<br>

## Get it

No ads, no accounts, no internet needed to play. New versions install from inside the game. Everything is on the [latest release](https://github.com/NotAI-fr/Swing/releases/latest).

| | Download | Then |
| :-- | :-- | :-- |
| **Android** 8 or newer | `.apk` | Open it on your phone or tablet |
| **Windows** 64-bit | `windows.zip` | Unpack it and open **Play Swing**, or **Install Swing** to add it to the Start menu |
| **Linux** 64-bit | `linux.tar.gz` | Unpack it and open **Play Swing**, or **Install Swing** to add it to the app menu |

On a computer, play with the mouse or the space bar. The game window uses a Chromium-type browser you already have, such as Chrome, Edge, Brave or Helium. [More on installing, settings and updates](docs/install.md)

### Run it in a browser

The whole game is `index.html` and the `game` folder, 1.7 MB with nothing to build. Download the code, open a terminal in its folder and start a web server:

```sh
python3 -m http.server 8000
```

On Windows, use `py` instead of `python3`. Then open `http://localhost:8000`. [Playing on a phone over Wi-Fi, or hosting it](docs/install.md#run-it-in-a-browser)

<br>

## Make it yours

**The cog**, at the top right between runs and in a pause, has the volume, and under Advanced the sliders for the feel. They work at once, and Reset takes you back.

To go further, every number behind the feel is in [`game/feel.js`](game/feel.js). `./install.sh`, or `install.exe` on Windows, then turns your version into an app for your phone or computer. Both are in the `folder.zip` of each release.

The game uses no libraries. Canvas draws it, Web Audio plays it, and the Vibration API is what you feel.

- [How Swing works](docs/development.md): the rules in full, every file, the sounds, and where the feel comes from
- [Install, build and share](docs/install.md): every way to run it, and to build your own app
- [Changelog](CHANGELOG.md): what changed in each version

<br>

<div align="center">
Lettering: <a href="game/Outfit-LICENSE.txt">Outfit</a>, SIL Open Font License. Recordings: SFX Kit by Wyzowl and VSCO 2 Community Edition by Versilian Studios, CC0.
</div>
