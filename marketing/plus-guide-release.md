# Jotrea — Plus guide release

Draft only. Keep `com.sparky.jotrea` on both stores. These increments use the native projects, not live store records. Before signing, check the latest App Store Connect builds and every Play track for higher or already used numbers.

| Store | Previous in source | Candidate | Release label |
| --- | --- | --- | --- |
| App Store | 1.1 (6) | 1.2 (7), Debug and Release | Jotrea 1.2 |
| Google Play | 1.3 (9) | 1.4 (10) | 1.4 (10) – Plus guide |

## App Store — What’s New (English US)

Tap Explore Jotrea Plus on Home for a quick guide to subscription features. See where to save questions for your next visit, export reports, set extra reminders and sync weight with Apple Health. You can compare plans or keep tracking for free.

## Google Play — release notes

```text
<en-US>
Open Explore Jotrea Plus on Home to see where to find Visit Notes, visit summaries, PDF and CSV exports, and extra medication reminders. Compare subscription plans or keep tracking for free.
</en-US>
```

## Check the web assets before packaging

Verified for these candidates: the iOS and Android copies each matched their respective production `index.html` and assets byte-for-byte. Both contained the Home trigger, plans button and guide styles. The copied files are generated locally, so repeat this check on the signing machines.

From `artifacts/jotrea`, run each platform's block separately. Android preparation replaces `dist` with Android-compatible styles, so rebuild before copying to iOS again. Never include a reviewer code in a client build.

```bash
set -e
check_copy() {
  cmp dist/index.html "$1/index.html"
  diff -qr dist/assets "$1/assets"
  for dir in dist "$1"; do
    grep -Fl 'Explore Jotrea Plus' "$dir"/assets/*.js
    grep -Fl 'See Plus plans' "$dir"/assets/*.js
    grep -Fl '.plus-guide-body' "$dir"/assets/*.css
  done
}
# iPhone
NODE_ENV=production pnpm exec vite build --base /
pnpm exec cap copy ios
check_copy ios/App/App/public
# Android — requires the Google Play public SDK key per ANDROID.md
pnpm android:prepare
check_copy android/app/src/main/assets/public
```

These checks cover Capacitor web assets only. On the signing machines, clean-build and confirm the candidate versions and guide in the actual installed apps. Do not submit as part of this check.

## Device checks — pending on both platforms

Use disposable test installations with synthetic records only. Reinstalling can erase local history; Restore Purchases restores access, not records.

- **iPhone:** Use a physical iPhone with a development-signed build and an Apple Sandbox tester, not a local StoreKit simulation. Verify the Apple purchase sheet and Apple subscription management.
- **Android:** Use a physical phone with a Google Play license tester, the registered package and Play test payment method. Verify the Google Play sheet and Play subscription management. Do not activate reviewer access. If a real charge is shown, stop.

Run every row separately on each device. Record device, OS, build, date and pass/fail with any error; do not record account or payment details.

| Check | Expected result | iPhone | Android |
| --- | --- | --- | --- |
| Confirmed Free | Home → Explore Jotrea Plus opens manually. Apple Health appears only on iPhone. Keep tracking for free dismisses without checkout. On a fresh install without opening manually, log a test dose and return to Home without touching the screen; the guide opens once, not during logging or on subsequent visits. | Pending | Pending |
| Plans and cancellation | See Plus plans shows monthly and annual options. Compare price, currency, duration and any eligible trial with the store sheet. Cancel before confirmation: remain Free, able to retry. | Pending | Pending |
| Purchase | Complete each plan separately with eligible test accounts. Confirm active access on Plus and in Settings, PDF export unlocked, Home guide hidden. Relaunch online: access returns without manual restore. | Pending | Pending |
| Restore active | On a fresh test install using the same store account, if Free, open Settings → Jotrea Plus → Explore → Restore Purchases. Verify active access, export and relaunch without a second charge. If already restored automatically, record that separately and exercise Restore Purchases on the Plus screen immediately after a successful purchase. | Pending | Pending |
| Restore without access | With a non-subscriber, tap Restore Purchases. Confirm no unlock. Repeat offline, check for a visible error, then reconnect and retry. | Pending | Pending |
| Expiry | After sandbox expiry, reopen online. Confirm Free status, export locked, guide available manually and existing in-app history readable. Restore must not unlock an expired plan. | Pending | Pending |
