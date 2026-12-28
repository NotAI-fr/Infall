#!/bin/bash
# Makes older versions of the game that look for updates on this computer instead of at GitHub,
# for test/window.mjs and test/android.sh, in dist/old. The first is the code of 0.57.0, which
# knows the game by its old name. The second is the code of today. The new one is what is in
# tools and dist. Run wrap/build.sh and test/setup.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
word=throwaway
keytool -genkeypair -alias test -dname CN=Test -validity 9999 -storepass $word -keystore "$work/key.p12" -storetype PKCS12 -keyalg RSA -keysize 2048 2>/dev/null
signer=$(keytool -exportcert -alias test -keystore "$work/key.p12" -storepass $word 2>/dev/null | sha256sum | cut -d' ' -f1)
git rev-parse -q --verify v0.57.0 > /dev/null || git fetch -q --depth 1 origin tag v0.57.0
mkdir -p "$work/first" "$work/second" "$work/new"
git archive v0.57.0 | tar -x -C "$work/first"
for age in second new; do cp -r index.html game install.sh "$work/$age"; done
cp -r tools "$work/new"
export FEED=http://127.0.0.1:8099 SIGNER=$signer
VERSION=0.0.1 sh "$work/first/wrap/build.sh" > /dev/null
OUT=$work/second/tools VERSION=0.0.2 sh wrap/build.sh > /dev/null
rm -rf dist/old; mkdir -p dist/old
for age in first second new; do
  printf "2\n$word\n\n" | HOME=$work PATH=/usr/bin:/bin "$work/$age/install.sh" --key "$work/key.p12" > /dev/null
  cp "$work/$age/dist"/*.apk "dist/old/$age.apk"
done
for age in first second; do
  for n in 1 2; do printf "3\n$n\n" | "$work/$age/install.sh" > /dev/null; done
  for system in linux windows; do mv "$work/$age/dist/"*-$system "dist/old/$age-$system"; done
done
sh wrap/bridge.sh 9.9.9 dist/old/bridge
ls dist/old
