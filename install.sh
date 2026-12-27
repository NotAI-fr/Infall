#!/bin/sh
# Puts Swing on this computer, a phone or tablet, or another computer. It asks what to do.
cd "$(dirname "$0")" || exit 1
tool=tools/setup-linux
if [ ! -f "$tool" ]; then
  echo 'This copy is only the source. Download the ready-made folder here:'
  echo 'https://github.com/NotAI-fr/Swing/releases'
  exit 1
fi
chmod +x "$tool" 2>/dev/null
exec "./$tool"
