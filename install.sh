#!/bin/sh
# Puts Swing on this computer, a phone or tablet, or another computer. It asks what to do.
here=$(dirname "$0")
tool=tools/setup-linux
if [ ! -f "$here/$tool" ]; then
  echo 'This copy is only the source. Download the ready-made folder here:'
  echo 'https://github.com/NotAI-fr/Swing/releases'
  exit 1
fi
chmod +x "$here/$tool" 2>/dev/null
exec "$here/$tool" "$@"
