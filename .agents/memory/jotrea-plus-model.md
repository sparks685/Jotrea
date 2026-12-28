---
name: Jotrea Plus model
description: Approved free-versus-paid product boundaries and launch pricing for Jotrea Plus.
---

Keep basic medication tracking, complete in-app history, weight and symptom logging, and basic reminders free. Jotrea Plus adds external PDF/CSV export, multiple medications, a Medication Cabinet with additional reminders, Apple Health/HealthKit sync, private Visit Notes, and provider visit summaries. Advanced Trends is intentionally excluded from v1.1 until it materially exceeds the free charts.

Launch pricing is $4.99 monthly or $39.99 annually, with a 14-day free trial.

**Why:** The free core builds trust and preserves access to essential personal records inside Jotrea, while Plus charges for private visit organization, external sharing, native integrations, and higher-value reporting.

**How to apply:** Use these boundaries for RevenueCat entitlements, paywalls, App Store products, screenshots, and marketing copy. Never restrict in-app history; gate every PDF/CSV export at tap time while leaving its button visible.
A configured introductory offer is not proof that a particular customer can redeem it.
**Why:** Both Apple products had two weeks free configured, yet the annual sandbox sheet showed only the renewal price. The reason was not verified.
**How to apply:** Never infer eligibility from the offer setup alone. Compare the paywall to the actual store confirmation on eligible and returning test accounts before submitting.

Make “free” prominent in Jotrea marketing and call out the Plus trial clearly to eligible users.
**Why:** The owner sees “free” as a major marketing angle and wants users to notice when a trial is available.
**How to apply:** Distinguish always-free tracking from a time-limited Plus trial. Match trial duration, renewal price and billing period to the actual selected store offer.

Google Play Console showed both annual and monthly offers active on 2026-12-27, each with a 14-day free phase and new-customer eligibility set to “Never had any subscription” in Jotrea.
**Why:** Both Google test checkouts showed regular pricing starting immediately despite that configuration. Prior subscription history was not established.
**How to apply:** Check the account’s actual checkout offer separately from the configured trial. Do not assume that installing the app or using reviewer access consumed a trial.

On 2026-12-27, after the Play Billing Lab trial test, the same Odin showed both 14-day badges without a rebuild. Google Play checkout then showed a 3-minute test trial before billing for both annual and monthly plans.
**Why:** This supports eligibility-dependent display, not a finding that a prior trial was used.
**How to apply:** Both rows can say “Starting today” because test periods are accelerated. Check the free phase and cancellation cutoff. Checkout display alone does not verify entitlement activation or production eligibility.

For TestFlight trial testing, install first, sign out of Media & Purchases (not iCloud), sign in to the Sandbox Apple Account under Developer settings, and open Jotrea directly from the Home Screen.
**Why:** The owner confirmed this worked on December 28, 2026. Both 14-day badges and the annual trial banner appeared without a rebuild after regular pricing had appeared.
**How to apply:** Do not sign back into Media & Purchases to reopen TestFlight mid-test. Distinguish app offer display from Apple checkout terms and entitlement activation.

The December 28, 2026 annual Apple sandbox purchase did not start a trial despite the 14-day badge.
**Why:** Apple's sheet showed only regular pricing and RevenueCat recorded INITIAL_PURCHASE with NORMAL at $39.99. The tester had prior history; the cause was not established.
**How to apply:** Check the account on Apple's actual confirmation sheet, not just Developer settings. On December 28, 2026 the owner confirmed the regular account was still being used. Switching to a fresh sandbox tester brought back both badges and Apple's annual checkout explicitly showed “2-week free trial” with deferred billing. This confirms the offer, not activation; do not infer a trial from a badge alone.

RevenueCat can show multiple Apple sandbox testers’ transactions on the same anonymous Jotrea customer profile.
**Why:** On December 28, 2026, after the tester switch, the profile with the expired annual subscription recorded “Converted from a trial” for Monthly at $4.99.
**How to apply:** Use the product-specific transaction history to confirm an accelerated trial even if Plus already shows regular access. A shared profile alone does not establish the Apple account or a plan switch.
