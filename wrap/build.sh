#!/bin/sh
# Builds what the setup needs: install.exe, and in tools the setup itself and the
# empty shells it fills with the game. GitHub does this for every release.
# Needs Go, a JDK, and the Android SDK with platform 35.
set -eu
cd "$(dirname "$0")"
root=$(cd .. && pwd) out=${OUT:-$root/tools}
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work" "$root/wrap/"*/*.syso' EXIT

version=${VERSION:-$(sed -n 's/^## \([0-9.]*\) .*/\1/p' "$root/CHANGELOG.md" | head -1)}
# A PC game only updates itself while its files are still these.
files=$(cd "$root" && find index.html game -type f | LC_ALL=C sort | tr '\n' '\0' | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)
facts="-X main.version=$version -X main.official=$files"
cp -r android "$work/android"
if [ -n "${FEED:-}" ]; then # only for test/old.sh: updates come from a server on this computer, signed by its key
  facts="$facts -X main.latest=$FEED/latest -X main.files=$FEED/"
  sed -i "s#\"https://api[^\"]*\"#\"$FEED/latest\"#; s#\"https://github[^\"]*\"#\"$FEED/\"#; s/\(MAKER = \)\"[^\"]*\"/\1\"$SIGNER\"/" "$work/android/Updates.java"
  sed -i 's/<application /&android:usesCleartextTraffic="true" /' "$work/android/AndroidManifest.xml"
fi

build() { CGO_ENABLED=0 GOOS=$1 GOARCH=$2 go build -trimpath -ldflags "-s -w $5" -o "$4" "$3"; }
go run github.com/akavel/rsrc@v0.10.2 -arch amd64 -ico pc/infall.ico -o pc/icon_windows_amd64.syso
cp pc/icon_windows_amd64.syso installer/
build linux amd64 ./pc "$out/shell-linux" "$facts"
build windows amd64 ./pc "$out/shell-windows" "-H=windowsgui $facts"
build linux amd64 ./installer "$out/installer-linux" ''
build windows amd64 ./installer "$out/installer-windows" -H=windowsgui
build linux amd64 ./setup "$out/setup-linux" ''
build windows amd64 ./setup "$out/../install.exe" ''

PATH=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1):$PATH
jar=$ANDROID_HOME/platforms/android-35/android.jar
code=$(echo "$version" | awk -F. '{print $1 * 1000000 + $2 * 1000 + $3}')
aapt2 compile --dir "$work/android/res" -o "$work/res.zip"
aapt2 link -o "$work/app.apk" -I "$jar" --manifest "$work/android/AndroidManifest.xml" --version-code "$code" --version-name "$version" "$work/res.zip"
javac -Xlint:-options -Xlint:-deprecation --release 11 -classpath "$jar" -d "$work/classes" "$work"/android/*.java
d8 --release --min-api 26 --lib "$jar" --output "$work" $(find "$work/classes" -name '*.class')
(cd "$work" && zip -qX app.apk classes.dex)
zipalign -f 4 "$work/app.apk" "$out/shell-android"
for part in software.sslmate.com/src/go-pkcs12 github.com/pavlo-v-chernykh/keystore-go/v4 golang.org/x/crypto golang.org/x/sys golang.org/x/term; do
  echo "== $part"; cat "$(go list -m -f '{{.Dir}}' "$part")/LICENSE"
done > "$out/LICENSES"
cat "$(go env GOROOT)/LICENSE" >> "$out/LICENSES" 2>/dev/null || true
ls -l "$out" "$out/../install.exe"
