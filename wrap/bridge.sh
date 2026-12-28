#!/bin/sh
# Versions 0.57.0 to 0.62.0 look for an update by the name the game had then. This puts the
# same programs into downloads with that name: wrap/bridge.sh 0.63.0 FOLDER, after the setup
# made dist/Infall-windows and dist/Infall-linux. A release without them leaves those
# versions where they are, so keep them for as long as somebody may still have one.
set -eu
to=$(mkdir -p "$2" && cd "$2" && pwd)
cd "$(dirname "$0")/.."
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
cp "dist/Infall-windows/Play Infall.exe" "$work/Play Swing.exe"
cp "dist/Infall-linux/Play Infall" "$work/Play Swing"
rm -f "$to/Swing-$1-windows.zip"
(cd "$work" && zip -q "$to/Swing-$1-windows.zip" 'Play Swing.exe')
tar -czf "$to/Swing-$1-linux.tar.gz" -C "$work" 'Play Swing'
