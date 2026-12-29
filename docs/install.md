# Install, build and share

[Back to the README](../README.md)

## Download

Every [release](../../../releases) has the ready game for Android (`.apk`), Windows (`.zip`) and Linux (`.tar.gz`), and the whole folder for changing things and building your own.

On a PC, unpack the download. It has two programs.

- Play Infall: just plays. It adds nothing to the computer but a small folder with the best score and settings.
- Install Infall: puts it in the app menu or Start menu, for you only, without administrator rights. After that the download is no longer needed. The best score stays with every update.

The menu entry also has Settings (which browser draws the game, full screen, best score) and Uninstall, which asks whether to keep the best score. On Linux they are in its right-click menu, and on Windows under Infall settings and in the list of installed apps. In a terminal: `infall`, `infall settings`, `infall uninstall`, and `infall --fullscreen` or `--window`. The program is `~/.local/bin/infall`, or `%LOCALAPPDATA%\infall\Infall.exe`.

## Updates

When there is a newer release, an Update button is on the start screen, never during a run. It downloads inside the game.

- Android then shows its install prompt. The first time it also asks to allow Infall to install apps.
- On Windows and Linux the game replaces itself and starts again as the new one, wherever the program is.

When it opens, the game asks GitHub for the newest release. It sends nothing about you or the device, and it does without when there is no internet. The online leaderboard is off until you turn it on in the settings. Versions before 0.57.0 have no button: install the new download over them, by hand.

The button only comes for the official game. An Android app signed with another key, or a PC game with changed files, never looks for updates, so your own version is not replaced.

## Build your own

To change things, in the whole folder run `./install.sh`, or double-click `install.exe` on Windows. It asks where you want to play and does the rest. Nothing else has to be installed.

- On this computer: installs Infall as above.
- On an Android phone or tablet: makes the app, signs it, and gets it there by USB or over Wi-Fi.
- On another computer: makes the two programs for Windows or Linux.
- In a browser: serves the game to every device on the same Wi-Fi.

Changes in the folder `game` are in whatever you make next. Things to know:

- The game window needs a Chromium-type browser on the computer: Edge or Chrome on Windows, and on Linux your default browser if it is one, or Helium, Chromium, Chrome, Brave, Vivaldi or Edge. The window is separate from that browser's tabs, settings and extensions. With only Firefox the game opens full screen; with none of these, in a normal tab. 64-bit PCs only.
- Android needs version 8 or newer. It takes an update only if it is signed with the same key as before. The setup makes a key for you the first time and keeps it in `~/.local/share/infall` (on Windows `%LOCALAPPDATA%\infall`), so an app you build can update your own earlier one, but not the official one: remove that from the phone first. To use a key you already have: `./install.sh --key FILE` (`.jks`, `.keystore`, `.p12` or `.pfx`). The password is never saved.
- Windows may warn that it does not know the maker: choose More info, then Run anyway.

To make a release: run the Release workflow on GitHub, which builds everything, signs the Android app with the official key and prepares a draft. Then run the Publish workflow, which checks the signature, plays the app in an emulator and publishes the release.

How it works: `wrap/build.sh` builds the setup and small shells without a game in them, from the code in `wrap`. The setup adds the game files to a shell, and signs the Android one. The updates are in `wrap/pc/update.go` and `wrap/android/Updates.java`, and the button is in `game/update.js`. They take the files of the latest release by their names, `Infall-<version>.apk`, `-windows.zip` and `-linux.tar.gz`, and check them against the SHA-256 that GitHub lists. So keep those names, and keep the repository public. Versions before 0.63.0 look for other names: `wrap/bridge.sh` makes those downloads, and each release has them for as long as somebody may still need them.

## Run it in a browser

The whole game is `index.html` and the `game` folder, 1.8 MB together. There is nothing to install or build, and in a browser it never needs the internet. The other folders are for development.

On a computer with Python 3:

1. On GitHub choose Code, then Download ZIP, and unzip it.
2. Open a terminal in the unzipped folder, the one with `index.html` in it, and start a web server: `python3 -m http.server 8000`. On Windows it is `py -m http.server 8000`.
3. Open `http://localhost:8000` in a browser. Play with the mouse or the space bar.
4. To stop, press Ctrl+C in the terminal.

On a phone or tablet: keep that server running, with both devices on the same Wi-Fi. Find the computer's local IP address (`ip addr` on Linux, `ipconfig` on Windows, the Wi-Fi settings on a Mac) and open it on the phone with `http://` in front and `:8000` behind, for example `http://192.168.1.20:8000`. If it does not load, the computer's firewall is probably blocking port 8000.

On a website: upload `index.html` and the `game` folder, side by side, to any static host. A subfolder works too. Anyone with the address can then play it.

Opening `index.html` by double-clicking does not work: browsers refuse to load a page's scripts and sounds straight from the disk, so it needs a server, even a local one.
