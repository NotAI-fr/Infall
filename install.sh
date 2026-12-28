#!/bin/sh
# Puts Infall on this computer, a phone or tablet, or another computer. It asks what to do.
here=$(dirname "$0")
tool=tools/setup-linux
if [ ! -f "$here/$tool" ]; then
  echo 'This copy is only the source. Download the ready-made one,'
  echo 'the folder.zip of the latest release, from the page this came from.'
  exit 1
fi
chmod +x "$here/$tool" 2>/dev/null
exec "$here/$tool" "$@"
