#!/bin/bash
# Goes through install.sh the way a person does, with throwaway keys of every kind.
# Run wrap/build.sh first. Needs a JDK and the Android SDK.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
signer=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)
word='Geh eim"nis$7'
mkdir -p "$work/home/Projects/some app" "$work/swing"
cp -r index.html game tools install.sh CHANGELOG.md "$work/swing"
setup() { env -u XDG_DATA_HOME HOME="$work/home" PATH=/usr/bin:/bin "$work/swing/install.sh"; }
print() { "$signer" verify --print-certs --min-sdk-version 26 "$1" 2>/dev/null | sed -n 's/.*SHA-256 digest: //p' | head -1; }
make() { keytool -genkeypair -alias mine -dname CN=Test -validity 9999 -storepass "$word" -keypass "$word" "$@" 2>/dev/null; }

make -keystore "$work/rsa.jks" -storetype JKS -keyalg RSA -keysize 2048
make -keystore "$work/rsa.p12" -storetype PKCS12 -keyalg RSA -keysize 4096
make -keystore "$work/ec.keystore" -storetype PKCS12 -keyalg EC -groupname secp256r1
make -keystore "$work/legacy.pfx" -storetype PKCS12 -keyalg RSA -keysize 2048 -J-Dkeystore.pkcs12.legacy=true
app=$work/swing/dist/swing.apk
for key in rsa.jks rsa.p12 ec.keystore legacy.pfx; do
  rm -rf "$work/home/.local" "$work/home/Projects/some app/"* "$app"; cp "$work/$key" "$work/home/Projects/some app/"
  # Android, I have a key, the first one found, a wrong password, the right one, Enter to stop
  printf '2\n1\n1\nwrong\n%s\n\n' "$word" | setup > "$work/said"
  want=$(keytool -exportcert -alias mine -keystore "$work/$key" -storepass "$word" 2>/dev/null | sha256sum | cut -d' ' -f1)
  [ "$(print "$app")" = "$want" ] || { cat "$work/said"; echo "$key: not signed with it"; exit 1; }
  ! grep -rqF "$word" "$work/said" "$work/home/.local" "$work/swing" || { echo 'the password was kept'; exit 1; }
  echo "$key: ok"
done
printf '2\ny\n%s\n\n' "$word" | setup > "$work/said"; grep -q 'Signing with your key' "$work/said" # remembered
rm -rf "$work/home/.local"

# Without a key: one is made, and used again
printf '2\n2\n\n' | setup > /dev/null; first=$(print "$app")
printf '2\ny\n\n' | setup > /dev/null; [ -n "$first" ] && [ "$(print "$app")" = "$first" ]
"$(dirname "$signer")/zipalign" -c 4 "$app"
rm -rf "$work/out"; unzip -q "$app" -d "$work/out"
diff -r game "$work/out/assets/game"; cmp index.html "$work/out/assets/index.html"
echo 'own key: ok'

# Over Wi-Fi: the page, the app, the game, and nothing else
(printf '2\ny\n'; sleep 4; echo) | setup > "$work/said" & sleep 2
at=$(grep -o 'http://[0-9.:]*' "$work/said" | head -1)
curl -sf "$at/" | grep 'Download the app' >/dev/null; curl -sf "$at/swing.apk" | cmp - "$app"
curl -sf "$at/play/" | cmp - index.html; curl -sf "$at/play/game/sounds.json" | cmp - game/sounds.json
for no in CHANGELOG.md play/CHANGELOG.md play/../install.sh play/game/ game/main.js; do [ "$(curl -s --path-as-is -o /dev/null -w '%{http_code}' "$at/$no")" != 200 ] || { echo "$no is given away"; exit 1; }; done
wait; echo 'Wi-Fi: ok'

# Other computers, a release without a sign-in, and this computer
printf '3\n1\n' | setup > /dev/null; printf '3\n2\n' | setup > /dev/null; ls "$work/swing/dist/Swing.exe" "$work/swing/dist/swing" > /dev/null
printf '5\ny\n' | setup > "$work/said"; grep -q 'To do it by hand' "$work/said"
printf '1\nn\n' | setup > /dev/null
game=$work/home/.local/share/swing-game/swing
grep -q "Exec=\"$game\"" "$work/home/.local/share/applications/swing-game.desktop"
mkdir -p "$root/dist"; cp "$game" "$root/dist/swing"; cp "$app" "$root/dist/swing.apk"
! grep -aq "$work/home" "$game" "$app" || { echo 'a path from this computer is in the game'; exit 1; }
echo 'Setup check passed'
