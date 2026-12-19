#!/bin/sh
# Build Daddy for macOS with Node 22, check the signature, reset the microphone permission and open the app.
# Run: ./build-mac.sh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
APP="out/Daddy-darwin-arm64/Daddy.app"

echo "Node: $(node -v)"
# The .dmg step can fail if appdmg is missing; the app is still built, so don't stop on it.
npm run make || echo "npm run make reported an error (often only the .dmg step); checking the app..."

if [ ! -d "$APP" ]; then
  echo "Build failed: $APP not found"; exit 1
fi

if codesign --verify --deep --strict "$APP" 2>/dev/null; then
  echo "Signature ok"
else
  echo "Signature invalid, re-signing locally..."
  codesign --force --deep --sign - "$APP" && codesign --verify --deep --strict "$APP" && echo "Signature ok" || { echo "Re-signing failed"; exit 1; }
fi

# The new signature makes macOS treat the app as new: clear the old microphone answer so it asks again.
osascript -e 'quit app "Daddy"' 2>/dev/null
tccutil reset Microphone com.electron.daddy

echo "Opening $APP (click Allow when macOS asks for the microphone)."
echo "If system audio is silent: System Settings > Privacy & Security > Screen & System Audio Recording, turn Daddy off and on, then reopen."
open "$APP"
