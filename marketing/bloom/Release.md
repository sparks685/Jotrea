# Jotrea • December 26, 2026 • Combined candidate

**HOLD public submission, experiments and any increase in ad spend. GO for internal device testing.** No changes to campaigns, store consoles, production, pricing or trials. No evidence of a retention increase or a winning variant. The earlier release audit is a pre-feature baseline; this report supersedes its test counts.

## First-run release decision

**HOLD for public release.** Internal testing can proceed with fictional records. These are local results, not approval to upload, publish or spend.

### Follow-up on first-run findings

- **PASS — medication reselection in setup.** Changing products now requires a fresh dose selection, including overlapping amounts. Changing custom prescription details clears the amount and frequency. Same-product answers are preserved. Checked the switch in both phone themes and with automated tests; repeat on signed builds.
- **REVIEW — privacy.** The [published Section 4](https://jotrea.carrd.co/#text03) now distinguishes earlier versions and website events from the current native implementation. The policy still displayed September 13, 2026 when checked. Update the revision date to the actual publication date and verify native traffic and store disclosures before submission. No analytics settings changed.

### Evidence by area

- **PASS — preview and first use.** The stopped web and API services recovered on restart. The API health endpoint returned 200; no persistent startup failure reproduced. Inspected the light welcome at 320 × 568 and 390 × 844, dark tablet at 820 × 1080 and dark first stage at 375 × 667 with 120% text. After reducing repeated icons, Continue fit in that small viewport. The staged checks used disposable local state. Keyboard clearance and assistive technology still need native testing.
- **PASS — setup simulation.** Joti’s greeting, pharmacist attribution and tracking-only notice precede questions. No timer is required to save. Verified standard and custom summaries, historical weights, retry, notification denial and opt-out, dismissal, free records and the separate GLP-1 action. Reduced motion and haptic opt-out are tested in simulation.
- **PASS — store behavior in mocks.** Store amounts, annual comparison, unknown and unavailable trial status, eligible Apple trial and Play default offer, renewal copy, checkout cancellation, restore and expiry/renewal of saved looks. These do not establish the actual local price or eligibility of any customer.
- **PASS — policy destinations.** Public document headings matched the Privacy Policy and Terms links (#text03 and #text05). Apple’s standard EULA returned HTTP 200 and its license heading. Verify return from the external browser and actual license selection on iOS.
- **PASS — listing materials.** Reviewed both local descriptions and the contact sheet. Checked dimensions on all 18 PNGs. The weekly count-only pillbox is free; named entries, custom looks and monthly recaps are Plus. The panels show settled Home and tracking screens, not the new onboarding. No live store state was verified or changed.
- **PASS — reminder logic in simulation.** Includes scheduling, cancellation, calendar times and platform behavior. The setup example now refers to reviewing the log rather than taking medication. No physical notification was sent.
- **UNAVAILABLE — native and live evidence.** No current signed IPA, APK or AAB, connected phone/tablet, native traffic capture, store sandbox or live console review. Complete the device checklist below before release. A local web build is not a signed mobile binary.

## Verified here

- 631 Vitest + 28 Node checks passed; five offline package-checker tests passed separately; workspace type checking passed. Five capture and two scorecard checks also passed. Scope includes simulated onboarding/return, free history, setup and skip, cabinet review, local saves/remount, undo, correction and calendar rollover, celebration limits, monthly totals, expiry/restore and cancellation mocks, platform identifiers and deferred native review timing. This does not verify physical motion, delivery, billing or plugin execution.
- Root-base Vite production build copied to iOS and Android preparation completed. Each packaged assets directory matched its build. Both contain all 12 Joti images, monthly recap, welcome, local milestones and review bridge calls. Source checks cover explicit native registration. Neither JS bundle contained the GA loader. The browser preview logged Speed Insights debug mode; that is not a network audit of a signed app.
- All panels: the shared compiled UI in browser frames with isolated fictional data, November 14 demo date. Phone views are shared between stores, not iPhone or Android device proof. Tablet views use the wider layout. The garden panel was captured separately at its revised height to include the recap and every weekday. The appearances shown are free defaults. Panels 5–6 explicitly label Plus. Wardrobe and monthly recap appear in the copy, not as free screenshot promises. Each listing field passed its character cap.

## Joti and Plus

- Browser inspection: light 390px Plus, dark 820px Lilac garden, 320px example recap, 375px Home pillbox and 375px dark Plus in the app shell with Bloom animations off. Used isolated fictional state. Preview taps, member tools, separate counts, interrupted writes, motion preferences and store states were also tested in simulation. The final mobile web copies include the new greeting and Android retains its legacy gradient fallback.
- The Home panels show settled poses, not transitions. The existing pillbox, garden and separate tracker artwork, layout and captions at rest are unchanged. No panel shows the Plus purchase screen. Retained the existing captures; no store edits.
- On physical devices test the first hello, return, paw tap, garden focus and save with haptics and motion toggled independently. Confirm tap-only interactions never add records. Check large text and both legal links, including return to the selected plan, before approving checkout. Compare the browser preview with older Android WebView rendering in both themes.

## Setup and privacy evidence

- The four earlier five-second timeouts (Home section order, water goal, free export gate, historical starting weight) passed with one worker, in 489, 423, 409 and 1305 ms respectively. All 40 original tests across those files passed together; after adding recovery coverage, all 44 passed again in isolation. The full configuration now caps workers at two, with no timeout or assertion changes. This is consistent with contention, not proof of the earlier host conditions.
- Setup verifies the profile, initial measurements and tracker before notifying the app. A temporary, device-local rollback record restores prior values after interruption, before the router or subscription sync starts. Existing nonempty measurement history is not rewritten. Recovery restores prior records, not an unfinished questionnaire. Simulations cover quota failure, silent write loss, repeated taps, failure during rollback, retry, notification permission after retry, and restart after each record write. They do not simulate operating-system storage eviction.
- Local iOS and Android web copies: checked for the recovery marker, known analytics and capture/demo strings, local entry scripts and exact matches to the 12 Joti WebPs. No flagged analytics or demo markers were found; all 12 images matched on each platform. Speed Insights code remains present in both. Its presence alone proves neither collection nor absence of collection. No analytics settings were changed.
- **Unavailable:** current signed IPA and AAB/APK. The September Android archive is historical only: the checker correctly flagged missing recovery code and 0/12 matching Joti images. Do not use that file as candidate evidence. No device traffic or sandbox purchase was observed.

### Repeat locally

From the workspace root run `pnpm run typecheck` and `pnpm --filter @workspace/jotrea test`. Then from `artifacts/jotrea` with the intended production build configuration:

```sh
NODE_ENV=production pnpm exec vite build --base /
pnpm exec cap copy ios
diff -qr dist/assets ios/App/App/public/assets
pnpm android:prepare
diff -qr dist/assets android/app/src/main/assets/public/assets
python3 -B scripts/test_release_check.py
python3 scripts/release_check.py
# On the release host only, substitute actual local paths:
python3 scripts/release_check.py --ios /path/to/candidate.ipa --android /path/to/candidate.aab
```

Python 3.11+. Five tests use disposable synthetic archives or missing paths. The checker reads locally, does not install or extract packages and prints SHA-256 for supplied archives. Record hashes beside verified build numbers. Exit 1 = finding/unreadable input, 2 = unavailable evidence, 0 = static checks only. Stop on any finding or missing input. It checks Capacitor identity, native identity indicators, some signing metadata, native analytics indicators and web assets. These heuristics are **not** signature verification, a full SDK inventory, proof of matching builds or runtime privacy certification. Confirm identifiers and signing separately in Xcode and Android build tools. Use the exact candidate on each device.

## Required before release • all pending

Record build, device, OS, tester, outcome and evidence for each check. Use a fresh install and a test upgrade with disposable records, never a real patient account. Stop on discrepancies.

1. On the Mac verify the iOS RevenueCat public SDK configuration in the release build environment before rebuilding. From artifacts/jotrea run `NODE_ENV=production pnpm exec vite build --base /` then `pnpm exec cap sync ios`. Open ios/App/App.xcworkspace, build and sign for an iPhone and iPad. Verify launch, no black flash, opaque status area while scrolling and availability of the manual JotreaReview bridge. On the Android host run `pnpm android:prepare`, open Android Studio, resolve Play Review 2.0.2, build the signed candidate and verify plugin availability, launch and system-bar contrast. Obtain separate permission for any test-track upload.
2. During setup, choose a dose, go back, switch to a different product with an overlapping amount, and verify that no dose is selected and saving is disabled. Complete standard and custom setup on small screens with large text, keyboard and both themes. Try Maybe later and confirm no repeat prompt. Enable Bloom again under Settings → Appearance. Review a four-entry routine, log separately and together, undo and correct times. Confirm the GLP-1 button opens the correct independent form and Bloom never writes a dose. Verify no charge or subscription requirement for core history.
3. Test haptics off/on, reduced motion, screen readers, seasonal toggle and a single celebration after recording. Confirm weekly totals on Sunday, dismissal, Monday rollover and previous-week navigation. Test monthly navigation, preview, save, reset, expiry and renewal. In airplane mode close and reopen and compare records. With VoiceOver and TalkBack, verify storage warnings are announced and Retry is reachable. Interrupt the setup save, relaunch under low storage, restore space without clearing data, then retry. Verify one current weight and at most one earlier starting weight, or unchanged existing history. Verify profile and tracker after another launch. A partial save is a release blocker.
4. Test reminder denial, permission grant, time changes, early log cancellation and actual background delivery on both devices. Android delivery is best effort. Verify exports, Health permission on supported iOS devices, and Android reviewer access separately.
5. In Apple sandbox and Play license testing, use eligible and returning accounts for monthly and annual plans. Compare local currency, period, renewal terms and any trial against the final system confirmation. A two-week offer configuration does not prove eligibility. Cancel, restore active and absent purchases, expire, reopen offline and renew. Confirm free history and recovered Plus selections. Use no real transactions. Follow Native-review.md separately; TestFlight does not show the request.
6. Inspect actual signed artifacts and test network traffic at cold start, setup, logging, Plus and background/foreground. Check the local Speed Insights script path and any remote destinations. Confirm private records, screen names and milestone flags are not forwarded; verify SDK disclosures with the owner. Clear disposable data through Settings and verify deletion. No owner access to device flags or variant-level retention is assumed.

## Before a store test

Approve the final signed app and copy, confirm feature availability and required store reviews, and obtain explicit owner approval for submission and separately for each experiment. Confirm the published baseline matches A; otherwise do not launch this comparison. Agree on one locale, goals, powered sample sizes, fixed dates, exclusions and authorization for any aggregate sources. Use Experiment.md and Scorecard.html. Keep ad budgets, bids and all non-test variables unchanged. No attribution or new analytics is authorized. Score each store separately. The fictional example (4/20 vs 7/22) is inconclusive, not a recommendation to spend. Hold A when data are insufficient. Approval is needed before changing any live listing.
