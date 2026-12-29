#!/bin/bash
# Makes the app with install.sh, installs it in an Android 15 emulator, plays it, updates it and
# checks that the best score is still there. Made for a GitHub machine, which has the SDK.
set -euo pipefail
sdk=$ANDROID_HOME image='system-images;android-35;default;x86_64'
export PATH=$sdk/platform-tools:$sdk/emulator:$sdk/cmdline-tools/latest/bin:$PATH
export ANDROID_AVD_HOME=$PWD/avd # avdmanager and the emulator do not agree on where to look by themselves
mkdir -p "$ANDROID_AVD_HOME"
sudo chmod 666 /dev/kvm
yes | sdkmanager "$image" emulator platform-tools >/dev/null || true
echo no | avdmanager create avd -n swing -k "$image" -d pixel_4a --force >/dev/null
emulator -avd swing -no-window -no-snapshot -no-boot-anim -gpu swiftshader_indirect >emulator.log 2>&1 &
trap 'code=$?; [ $code = 0 ] || tail -40 emulator.log; adb emu kill >/dev/null 2>&1 || true; exit $code' EXIT
timeout 90 adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done
sleep 15
for i in 1 2 3 4 5; do adb root >/dev/null && break; sleep 3; done # a new emulator sometimes drops the line once
sleep 3; adb wait-for-device; [ "$(adb shell id -u | tr -d '\r')" = 0 ]
adb shell settings put secure immersive_mode_confirmations confirmed # or Android's hint about full screen covers the game
app=fr.notai.infall

# With READY set to an app, that one is played instead of one made here.
make() { if [ -n "${READY:-}" ]; then mkdir -p dist; cp "$READY" dist/infall.apk; else printf '2\n\n' | PATH=/usr/bin:/bin ./install.sh; fi; }
play() {
  adb shell am start -W -n $app/.Game | grep 'Status: ok'
  sleep 8
  adb exec-out screencap -p > "$1-ready.png"
  for i in 1 2 3 4 5 6; do adb shell input tap 500 1500; sleep 0.3; done
  adb exec-out screencap -p > "$1-play.png"
}
best() { adb shell "grep -ac swing.best /data/data/$app/app_webview/Default/Local\ Storage/leveldb/*.log" | tr -d '\r' | awk -F: '{n += $NF} END {print n + 0}'; }

make
"$(ls -d "$sdk"/build-tools/*/apksigner | sort -V | tail -1)" verify --verbose dist/infall.apk 2>/dev/null | grep 'v2 scheme.*true' || { echo 'the signature is wrong'; exit 1; }
adb install dist/infall.apk
adb logcat -c
play first
heard=0
for i in $(seq 20); do # the machine can be slow to load the page, so play on until it is heard
  heard=$(adb shell dumpsys media.audio_flinger | grep -c "$(adb shell pidof $app | tr -d '\r')" || true)
  [ "$heard" = 0 ] || break
  adb shell input tap 500 1500; sleep 1
done
[ "$heard" != 0 ] || { adb logcat -d | grep -iE 'chromium|audio' | tail -30; echo 'no sound is playing'; exit 1; }
echo "sound after $i tries"
sleep 12 # with nobody holding, the run ends and the score is saved
adb exec-out screencap -p > first-over.png
adb shell input keyevent HOME; sleep 3
for i in $(seq 8); do # a slow machine plays slower, so wait for the run to end
  [ "$(best)" = 0 ] || break
  adb shell am start -W -n $app/.Game >/dev/null; sleep 2; adb shell input tap 500 1500; sleep 15; adb shell input keyevent HOME; sleep 3
done
[ "$(best)" -gt 0 ] || { echo 'no best score was saved'; exit 1; }

make # an update, signed with the same key
adb install -r dist/infall.apk
[ "$(best)" -gt 0 ] || { echo 'the update lost the best score'; exit 1; }
play update
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 3
adb exec-out screencap -p > sideways.png
if adb logcat -d | grep -E 'FATAL EXCEPTION|INFO:CONSOLE.*(Error|blocked by CORS)'; then exit 1; fi
adb logcat -d | grep 'INFO:CONSOLE' || true

# Taps what has this text on it, once it is on the screen.
touch_text() {
  for i in $(seq 25); do
    adb exec-out uiautomator dump /dev/tty > seen.xml 2>/dev/null || true
    at=$(grep -oiE "(text|content-desc)=\"($1)\"[^>]*bounds=\"[^\"]*\"" seen.xml | head -1 | grep -oE '[0-9]+' | tail -4 | xargs || true)
    if [ -n "$at" ]; then
      set -- $at; adb exec-out screencap -p > "update-$((++shot)).png"
      adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); return
    fi
    sleep 1
  done
  adb exec-out screencap -p > update-stuck.png; grep -oE 'text="[^"]+"' seen.xml; cat feed.log 2>/dev/null || true; echo "not on the screen: $1"; exit 1
}
shot=0

# The leaderboard: the app may reach its server, and only that. It only looks, nobody joins.
adb shell settings put system user_rotation 0
adb shell am force-stop $app; adb shell am start -W -n $app/.Game | grep 'Status: ok'
sleep 8
touch_text 'Settings'
touch_text 'Online leaderboard[^"]*'
reached=
for i in $(seq 15); do
  sleep 1
  adb exec-out uiautomator dump /dev/tty > seen.xml 2>/dev/null || true
  if grep -q 'Your name' seen.xml && ! grep -qE 'Loading|be reached' seen.xml; then reached=yes; break; fi
done
adb exec-out screencap -p > board.png
[ -n "$reached" ] || { grep -oE '(text|content-desc)="[^"]+"' seen.xml; adb logcat -d | grep INFO:CONSOLE | tail; echo 'the leaderboard was not reached'; exit 1; }
echo 'reached the leaderboard'

# 0.57.0 from test/old.sh, from when the game had another name, updates itself: the button, Android's question whether it
# may install apps, and its install prompt. Not for a finished release, which has no old version.
if [ -f dist/old/first.apk ]; then
  adb uninstall $app >/dev/null
  node test/feed.mjs Swing-9.9.9.apk=dist/old/second.apk Infall-9.9.9.apk=dist/old/new.apk >feed.log 2>&1 & server=$!
  adb reverse tcp:8099 tcp:8099
  adb shell settings put system user_rotation 0
  version() { adb shell dumpsys package "$1" | sed -n 's/.*versionName=//p' | head -1 | tr -d '\r'; }
  old=fr.notai.swing # the id of the app up to 0.62.0
  adb install dist/old/first.apk
  [ "$(version $old)" = 0.0.1 ]
  adb shell am start -W -n $old/.Game | grep 'Status: ok'
  touch_text Update
  touch_text Settings
  touch_text 'Allow from this source'
  sleep 2; adb shell input keyevent BACK; sleep 3
  adb exec-out uiautomator dump /dev/tty > seen.xml 2>/dev/null || true
  # Some Androids close the game with that switch: then it takes the button once more.
  if ! grep -qiE 'text="(Update|Install)"' seen.xml || grep -q 'class="android.webkit.WebView"' seen.xml; then
    echo 'the button once more'
    adb shell am start -W -n $old/.Game >/dev/null; touch_text Update
    sleep 3
  fi
  touch_text 'Update|Install'
  for i in $(seq 20); do [ -z "$(version $app)" ] || break; sleep 1; done
  sleep 2; adb exec-out screencap -p > update-done.png
  [ "$(version $app)" = 0.0.2 ] || { grep -oE 'text="[^"]+"' seen.xml; echo 'it was not updated'; exit 1; }
  # Now the app with the new id is next to the old one, which it offers to remove.
  adb shell am start -W -n $app/.Game | grep 'Status: ok'
  asked=
  for try in 1 2 3 4; do # a slow machine loses touches while it is still loading the page
    sleep 8; adb logcat -c
    touch_text 'Remove the old version'; echo "touched at $at"; sleep 5
    adb logcat -d | grep -E 'ActivityTaskManager: START|FATAL|CONSOLE' | cut -c1-300 || true
    adb exec-out uiautomator dump /dev/tty > seen.xml 2>/dev/null || true
    if grep -q 'text="OK"' seen.xml; then asked=yes; echo "Android asks after touch $try"; break; fi
  done
  if [ -z "$asked" ]; then # is it the game or Android?
    grep -oE '(text|content-desc)="[^"]+"[^>]*bounds="[^"]*"' seen.xml | cut -c1-400
    adb shell dumpsys package $app | grep -A12 'requested permissions'
    adb shell am start -W -a android.intent.action.DELETE -d package:$old; sleep 3
    adb exec-out uiautomator dump /dev/tty | grep -oE 'text="[^"]+"'; echo 'Android did not ask'; exit 1
  fi
  touch_text OK
  for i in $(seq 20); do [ -n "$(version $old)" ] || break; sleep 1; done
  [ -z "$(version $old)" ] || { echo 'the old app is still there'; exit 1; }
  # Then there is one more update, by the new name.
  touch_text Update; touch_text Settings; touch_text 'Allow from this source'
  sleep 2; adb shell input keyevent BACK; sleep 3
  adb exec-out uiautomator dump /dev/tty > seen.xml 2>/dev/null || true
  if ! grep -qiE 'text="(Update|Install)"' seen.xml || grep -q 'class="android.webkit.WebView"' seen.xml; then
    adb shell am start -W -n $app/.Game >/dev/null; touch_text Update; sleep 3
  fi
  touch_text 'Update|Install'
  for i in $(seq 20); do [ "$(version $app)" = 0.0.2 ] || break; sleep 1; done
  [ "$(version $app)" != 0.0.2 ] || { echo 'the second update did not work'; exit 1; }
  echo "updated itself to $(version $app)"
  kill $server
fi
echo 'Android check passed'
