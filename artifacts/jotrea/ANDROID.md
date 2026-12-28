# Jotrea Android

Package: `com.sparky.jotrea`. Android release: version name **1.5**, version code **14**
(`@workspace/jotrea` package version **1.5.0**).
This is the existing Capacitor app, not an Expo or React Native rewrite.

## Mac prerequisites

- Node.js 22 and pnpm (the repository pins pnpm).
- Android Studio, Android SDK Platform 36 (plain API 36), and its SDK build tools.
- Android Gradle Plugin 8.9.2 with the existing Gradle 8.11.1 wrapper.
- JDK 21 (select Android Studio's bundled JDK 21 in Gradle settings, or install/select JDK 21).

## Get the changes without losing local iOS work

From the existing repository root, first run `git status`. Preserve any intentional
local changes, including Xcode changes, before pulling. Do not use `git reset --hard`,
`git clean`, or overwrite the iOS folder. If your working tree is clean, use
`git pull --ff-only`; if Git reports conflicts or local changes, stop and resolve
those rather than discarding them. Changes must first be pushed to your Git remote.

## Configure the Mac build key once

Replit Secrets do not transfer through Git. In `artifacts/jotrea/.env.local`, add:

```dotenv
VITE_REVENUECAT_ANDROID_API_KEY=YOUR_GOOGLE_PLAY_PUBLIC_SDK_KEY
```

Replace the placeholder with the **public** `goog_…` SDK key for Jotrea Android in
RevenueCat. Preserve existing entries, especially the iOS SDK key. This file is
ignored by Git. Do not use service-account JSON or RevenueCat secret API keys.
Vite embeds public SDK keys at build time; editing the value requires rebuilding.

## Prepare and open

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm --filter @workspace/jotrea android:prepare
pnpm --filter @workspace/jotrea android:open
```

`android:prepare` checks that the Android SDK key is present, builds web assets
with the native root base path, then syncs **Android only**. It does not sync or
modify the iOS project. Repeat it after web code changes before running Android.

The preparation step also adds theme-opacity CSS fallbacks for Android WebViews
without `color-mix` support. Always use `android:prepare`, not a plain Vite build
followed by sync, for Android releases. The fallback retains live light/dark theme
variables and runs only in browsers without color mixing; modern rendering is
unchanged. Its regression checks run with:

```bash
node --test scripts/android-css-compat.test.mjs
```

Android system bars follow Jotrea's Light, Dark, or System selection. The
Android-only Capacitor bridge stores the selection natively and reapplies it
when the app resumes or the device changes dark mode (including while the
WebView is paused). On API 24–25 the navigation bar stays dark for legible
white system icons; API 26+ uses dark icons on a light bar and light icons on
a dark bar. Capacitor's automatic WebView margins handle Android 15/16
edge-to-edge insets; older versions retain their normal system-window layout.
The launch splash stays unchanged. Check status and navigation bars in all
three theme settings, including gesture and three-button navigation, on an
API 24/25 device, API 26–34 device, and API 35/36 device. Switch OS dark mode
while System is selected and while an explicit theme is selected, and resume
after backgrounding. Web tests/static checks cannot verify OEM bar rendering.

Before public release, verify selected dose and injection-site text, dashboard
icons, and modal backdrops on both an older WebView and the current Pixel emulator,
in light and dark themes. Build success alone does not verify device rendering.

In Android Studio, let Gradle sync finish, then run on an emulator or Android phone.
The generated native project requires Android 7/API 24 or later, meeting Google Play automatic protection's minimum SDK requirement.
The configuration targets Android 16/API 36 to meet the Google Play new-app
requirement effective August 31, 2026. Build 1 targeted API 35 and was rejected;
use build 2 or later for the replacement upload. Installing an emulator image
does not install the SDK Platform package used to compile the app.

## Create the Google Play bundle

In Android Studio choose **Build → Generate Signed App Bundle / APK → Android App Bundle**.
Select the **same existing upload keystore used for version code 4**, choose **release**, and finish the wizard.
Keep the keystore and passwords securely backed up outside Git; do not upload them
to chat. Enable Play App Signing during the Play Console release flow.
The output is normally `android/app/release/app-release.aab` (use the wizard's
actual destination). Confirm the code exceeds every prior upload in Play Console. Test the signed bundle on an internal track before promoting it to production.
Increment `versionCode` in `android/app/build.gradle` for each subsequent upload.

## Scope and remaining release checks

- Android selects the Google Play RevenueCat SDK key; iOS continues using its own key.
- Apple Health stays iOS-only. Health Connect is not implemented or bundled on Android.
- Essential manual tracking remains available; Android PDF/CSV sharing uses the native share sheet.
- Automatic Android backups are disabled for the local health-tracking data.
- Android reminders are best-effort. No exact-alarm special access is requested;
  battery management can delay delivery, as disclosed in Settings.
- Check first-run notification permission, reminders, reboot behavior, keyboard,
  system back navigation, status/navigation bar insets, PDF/CSV sharing, and offline
  persistence on a device. Companion medications must never schedule notifications.
- Configure Google Play subscriptions/base plans/offers and RevenueCat entitlement/
  offering mappings, then test purchase, restore, cancellation, and expiry using
  Play internal testers who are also billing license testers.
- Reviewer access, Play declarations, listing, and closed-testing requirements
  are separate release steps. Follow [Reviewer access setup](REVIEWER_ACCESS.md)
  after the backend endpoint has been deployed and tested; do not put a reviewer
  code in this repository or in a `VITE_` variable.

The Replit web build and Capacitor sync do not compile or sign an Android binary.
An Android Studio/Gradle build and on-device checks are required before release.
## Optimized release check (1.5, build 14)

Only release builds run R8 and resource shrinking. From `artifacts/jotrea`, after
preparing Android and generating the signed bundle, run:

```bash
bash scripts/verify-android-release.sh android/app/release/app-release.aab
```

Use the actual output path if different. Archive the exact bundle and matching
`android/app/build/outputs/mapping/release/mapping.txt` privately before cleaning
or rebuilding. The script checks the embedded mapping, native plugin names and
synced web assets, not signature validity, billing behavior or Google's DEX score.

On internal testing, check **14 (1.5)** in App Bundle Explorer, not the live build 13
bundle. Review all available DEX metrics and edge-to-edge notices. Update over
the existing test install without clearing data. Check cold launch, records,
notification icon and delivery, export/share and dark navigation after rotation.
Test both plans with a trial-eligible and a returning license tester. The trial
button must match a free phase in the Play sheet (test time is accelerated).
Stop if a trial CTA opens immediate billing. Also verify restore and cancellation.
