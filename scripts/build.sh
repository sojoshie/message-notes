#!/bin/zsh
# Builds Message Notes into build/. Needs a Mac with Apple's command line tools (xcode-select --install).
#
#   scripts/build.sh                      build/Message Notes.app and build/demo.html
#   scripts/build.sh --dmg                also build/Message Notes.dmg, ready to share
#   scripts/build.sh --test               build/test/Message Notes.app, which the tests can drive
#   scripts/build.sh --page my.json       only build/my.html, a browser copy with that training inside
set -e
cd "$(dirname "$0")/.."
OUT=build FLAGS=() DMG=
case "$1" in
  --dmg) DMG=1 ;;
  --test) OUT=build/test FLAGS=(-D SELFTEST) ;;
  --page) mkdir -p build; python3 scripts/assemble.py "build/${2:t:r}.html" "$2"; echo "Made build/${2:t:r}.html"; exit ;;
  "") ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
VERSION=$(<VERSION)
TMP=$(mktemp -d)
APP="$OUT/Message Notes.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$TMP/icon.iconset"

python3 scripts/assemble.py "$APP/Contents/Resources/index.html"
[[ $OUT == build ]] && python3 scripts/assemble.py build/demo.html examples/sample-training.json
cp "src/phone/Message Notes.js" "$APP/Contents/Resources/scriptable.js"
sed "s/VERSION/$VERSION/g" src/mac/Info.plist > "$APP/Contents/Info.plist"

# One binary for Apple silicon and Intel; the icon is drawn by a small program.
PIDS=()
for ARCH in arm64 x86_64; do
  swiftc -O $FLAGS -target $ARCH-apple-macos13 -o "$TMP/$ARCH" src/mac/main.swift src/mac/pdf.swift src/mac/talk.swift & PIDS+=$!
done
{ swiftc -o "$TMP/icon" src/mac/icon.swift && "$TMP/icon" "$TMP/icon.iconset" &&
  iconutil -c icns -o "$APP/Contents/Resources/icon.icns" "$TMP/icon.iconset" } & PIDS+=$!
for P in $PIDS; do wait $P; done
if [[ $OUT == build/test ]]; then swiftc -o build/test/phone-host tests/phone/host.swift; fi
lipo -create "$TMP/arm64" "$TMP/x86_64" -output "$APP/Contents/MacOS/MessageNotes"
codesign --sign - --force "$APP"
echo "Made $APP ($VERSION)"

if [[ -n $DMG ]]; then
  mkdir "$TMP/dmg"
  cp -R "$APP" "src/mac/Read me first.txt" "$TMP/dmg/"
  ln -s /Applications "$TMP/dmg/Applications"
  hdiutil create -quiet -ov -volname "Message Notes" -srcfolder "$TMP/dmg" -format UDZO "$OUT/Message Notes.dmg"
  echo "Made $OUT/Message Notes.dmg"
fi
