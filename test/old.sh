#!/bin/bash
# Makes an old version of the game, 0.0.1, that looks for updates on this computer instead of
# at GitHub, for test/window.mjs and test/android.sh. The new one is what is in tools and dist.
# Run wrap/build.sh and test/setup.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
word=throwaway
keytool -genkeypair -alias test -dname CN=Test -validity 9999 -storepass $word -keystore "$work/key.p12" -storetype PKCS12 -keyalg RSA -keysize 2048 2>/dev/null
signer=$(keytool -exportcert -alias test -keystore "$work/key.p12" -storepass $word 2>/dev/null | sha256sum | cut -d' ' -f1)
for age in new old; do
  mkdir "$work/$age"
  cp -r index.html game install.sh "$work/$age"
done
cp -r tools "$work/new"
OUT=$work/old/tools VERSION=0.0.1 FEED=http://127.0.0.1:8099 SIGNER=$signer sh wrap/build.sh > /dev/null
rm -rf dist/old; mkdir -p dist/old
for age in new old; do
  printf "2\n$word\n\n" | HOME=$work PATH=/usr/bin:/bin "$work/$age/install.sh" --key "$work/key.p12" > /dev/null
  cp "$work/$age/dist/swing.apk" "dist/old/$age.apk"
done
for n in 1 2; do printf "3\n$n\n" | "$work/old/install.sh" > /dev/null; done
mv "$work/old/dist/Swing-linux" dist/old/linux; mv "$work/old/dist/Swing-windows" dist/old/windows
ls dist/old
