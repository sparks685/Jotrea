# Jotrea | Offline store experiment checklist

Planning only. No live test, uploads, paid traffic or measured results. Open [Comparison.jpg](Comparison.jpg) locally. Each pair shows the same format, A above B. The contact sheet is for review only.

| Position | A · Joti first | B · Tracker first |
| --- | --- | --- |
| 1 | Pillbox — “Daily check-ins with Joti” | Dose log — “Track your GLP-1 doses” |
| 2 | Dose log — “See your next tracked dose” | Pillbox — “Daily check-ins with Joti” |
| 3–6 | Garden → Weight → Visit Notes (Plus) → Provider Visit Summary (Plus) | Identical to A |

A shows a reason to check in daily but may look like a general habit app. B makes the tracker easier to identify at a glance but delays the companion until the second frame. Test **the opening pair**, not the headline alone: both order and copy change. Neither opening implies that Jotrea recommends a dose. These are shared web renders with fictional records, not native-device evidence.

## Before any separately authorized test

- [ ] View each first panel alone at phone size for five seconds. Ask “What can you record?” Then reveal the pair. Can viewers distinguish a check-in from a dose record and tell who supplies the schedule? Record misunderstandings, not just preferences.
- [ ] Confirm Bloom is in the release, artwork and captions are visible, and paid features remain labelled. Check that A matches the actual default listing. If it does not, pause: a different baseline would test more than this pair.
- [ ] Plan independent concurrent randomized A/B comparisons within each store, not a before/after or an Apple vs Google comparison. Use one matching English locale and 50:50 eligible traffic. Hold icon, video, listing text, app version, pricing and promotion constant. Avoid overlapping tests.
- [ ] Per store, record baseline conversion, minimum useful lift (percentage points), maximum tolerable D7 decline (points), sample target per arm, evidence threshold and end date before starting. Size for both outcomes if measurable. Cover at least two full weeks; do not stop on an early lead. If underpowered at the deadline, report inconclusive.

## Store setup to verify

- [ ] **Apple · App Store Connect → Product Page Optimization.** Original A vs one screenshot treatment B, 50% to treatment. Match iPhone (1320 × 2868) and iPad (2064 × 2752) sets in numeric order. Check eligibility and review requirements. Record the reported conversion metric, unique impressions, lift and confidence. If downloads include redownloads, label this a download proxy, not first installs.
- [ ] **Google · Play Console → Store listing experiments.** Plan a localized screenshot-only experiment, current A vs one B with half the audience. Use Google-Play phone panels (1080 × 1920). Check that first-time installers are the selected acquisition outcome. Record visitor counts if available, installer estimates and interval. A retained installer can simply still have the app installed; it is not evidence of a return session.

## Score separately for each store

1. **Install conversion (primary):** unique first-time installers ÷ unique eligible exposed visitors in that arm, using the same attribution window. If these counts aren't available, use only the labelled store metric above with its exact denominator or reported relative lift. Never invent a rate from scaled estimates.
2. **Day-7 return (separate guardrail):** among unique new users who first opened in that arm and have a complete observation window, what fraction reopened 168 to <192 hours after first open? Count each once. Wait for the last cohort to mature and reporting to settle. A weekly interval captures the tracker use case. This describes acquired cohorts, not a causal effect on the same users.

- [ ] Verify that authorized, privacy-safe reporting actually links each arm to first opens and returns. Do not assume either console exposes that link. If absent, enter **N/A** for arm-level return. Overall D7 is context only; never assign it to a variant or infer it from downloads. No medication data or new tracking needed for this plan.
- [ ] Fill in counts, rates, B minus A in percentage points and uncertainty for each outcome where available. Note exact metric, dates and exclusions. Do not pool stores or combine outcomes into one score.

| Store | Outcome | A n/N (%) | B n/N (%) | Difference and interval | Conclusion |
| --- | --- | --- | --- | --- | --- |
| Apple | Conversion | — | — | — | Not run |
| Apple | D7 return | — | — | — | Not run |
| Google | Conversion | — | — | — | Not run |
| Google | D7 return | — | — | — | Not run |

- [ ] Favor B only if conversion clears the agreed lift and evidence thresholds and the return interval rules out an unacceptable loss. If conversion rises but return falls beyond tolerance, keep A and investigate expectations. If return is unavailable, report only the acquisition result; leave retention unresolved. If evidence is mixed or insufficient, keep A pending further evidence. No automatic rollout.
