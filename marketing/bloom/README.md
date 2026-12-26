# Jotrea Bloom listing review

Use only with a release that includes Bloom. No live metadata or listing images have been changed. Upload the six numbered PNGs in order for each platform; the preview sheet is for review only. Copy each matching text file into its field without the filename. Retain the existing privacy and subscription links and confirm the approved product name before submission.

All 18 panels use browser renders of the shared production web bundle with isolated fictional data, not device or simulator captures. Phone panels use the same platform-neutral views for Apple and Google. iPad panels use tablet-width views with outer gutters cropped. Images are scaled, cropped and captioned. No native billing, Health permissions, notification delivery or haptics were tested by these captures.

01. Joti holds a seven-day pillbox above four daily check-in periods.
02. The dose tracker shows the scheduled date and a separate dose log button with Bloom hidden.
03. A morning check-in and the weekly flower garden appear on Home.
04. Weight entries appear on a trend chart.
05. Jotrea Plus Visit Notes shows a saved appointment note and follow-up.
06. Jotrea Plus Provider Visit Summary shows tracker details and recorded symptoms.

Size references: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/ and https://support.google.com/googleplay/android-developer/answer/9866151?hl=en

## Regeneration from the repository root
With a fresh root-base Vite production build and preview running, run `node marketing/bloom/prepare.mjs`. Capture `/capture.html` at 1944x2316 and `/capture.html?tablet` at 2304x2048 as phone.jpg and tablet.jpg in generated-artifacts/store. Inspect for missing artwork or development banners. Remove the temporary public/capture.html, public/fictional.html and public/store-assets under artifacts/jotrea immediately after capture and before building again. Run `python marketing/bloom/export.py` with ImageMagick 7 and DejaVu Sans installed. Recheck crops if the layout changes.

## Offline comparison
[Compare the two openings](Comparison.jpg) and use the [experiment checklist](Experiment.md). With the same capture sheets, run `python marketing/bloom/export.py --compare` from the repository root. This refreshes the review image and builds `generated-artifacts/store/comparison/Jotrea-Comparison.zip` with both six-panel sequences per format and the checklist, without replacing the standard listing exports. Without the flag, the original Joti-first workflow remains the default.
