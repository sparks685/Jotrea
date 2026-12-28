#!/bin/bash
# Run from artifacts/jotrea after android:prepare and signing in Android Studio.
set -euo pipefail
cd "$(dirname "$0")/.."
bundle=${1:-android/app/release/app-release.aab}
fail() { echo "Release check failed: $*" >&2; exit 1; }
[[ -f "$bundle" ]] || fail "provide the path to the signed .aab"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
unzip -p "$bundle" BUNDLE-METADATA/com.android.tools.build.obfuscation/proguard.map > "$work/map" || fail 'missing R8 mapping in bundle'
grep -q '^# compiler: R8' "$work/map" || fail 'missing R8 compiler metadata'
awk '$2 == "->" && $3 ~ /:$/ && $1 ":" != $3 {found=1} END{exit !found}' "$work/map" || fail 'no renamed classes'
node -e 'for (const p of require("./android/app/src/main/assets/capacitor.plugins.json")) console.log(p.classpath)' > "$work/plugins"
grep -q 'PurchasesPlugin$' "$work/plugins" || fail 'missing RevenueCat in Capacitor registry'
while IFS= read -r name; do
  grep -Fq "$name -> $name:" "$work/map" || fail "missing or renamed bridge: $name"
done < "$work/plugins"
for file in index.html assets/index-*.js assets/index-*.css; do
  for ref in android/app/src/main/assets/public/$file; do
    path=${ref#android/app/src/main/assets/public/}
    unzip -p "$bundle" "base/assets/public/$path" | cmp -s - "$ref" || fail "stale or missing $path; rerun android:prepare and rebuild"
  done
done
unzip -p "$bundle" 'base/assets/public/assets/index-*.js' > "$work/js"
unzip -p "$bundle" 'base/assets/public/assets/index-*.css' > "$work/css"
grep -Fq '.dark .jb.jb-intro .jb-primary' "$work/css" || fail 'missing dark Bloom setup fix'
for text in 'Unnamed check-ins' 'unnamed check-in' 'Your medication history, trackers and reminders in one place.' 'Good afternoon!' 'Start my ' 'day free trial' 'Check offer in Google Play'; do
  grep -Fq "$text" "$work/js" || fail "missing wording: $text"
done
echo 'R8 mapping, plugin names and synced web assets verified. Confirm version 1.5 (14) and DEX scores separately in Play Console.'
