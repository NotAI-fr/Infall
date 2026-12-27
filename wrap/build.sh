#!/bin/sh
# Builds the empty shells in wrap/shells, which make.py fills with the game.
# Only needed after a change in wrap/android or wrap/pc.
# Needs Go, a JDK, and the Android SDK with platform 35 and build-tools 35.0.1.
set -eu
cd "$(dirname "$0")"
out=$PWD/shells
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

for os in linux windows; do
  flags='-s -w -buildid='
  [ $os = windows ] && flags="$flags -H=windowsgui"
  CGO_ENABLED=0 GOOS=$os GOARCH=amd64 go build -trimpath -ldflags "$flags" -o "$out/$os" pc/main.go
done

PATH=$ANDROID_HOME/build-tools/35.0.1:$PATH
jar=$ANDROID_HOME/platforms/android-35/android.jar
aapt2 compile --dir android/res -o "$work/res.zip"
aapt2 link -o "$work/app.apk" -I "$jar" --manifest android/AndroidManifest.xml --version-code 1 --version-name 1 "$work/res.zip"
javac -Xlint:-options -Xlint:-deprecation --release 11 -classpath "$jar" -d "$work/classes" android/Game.java
d8 --release --min-api 26 --lib "$jar" --output "$work" $(find "$work/classes" -name '*.class')
touch -t 202601010000 "$work/classes.dex"
(cd "$work" && zip -qX app.apk classes.dex)
zipalign -f 4 "$work/app.apk" "$out/android"
ls -l "$out"
