---
name: Pillbox concept
description: Owner's goals for exploring repeat use in Jotrea.
---
Joti is the honey bear with two little sage-green leaves on a plain cream T-shirt, not growing from his head.
**Why:** The owner selected the honey bear from six designs and wanted the shirt to echo the Jotrea logo.
**How to apply:** Use the chosen portrait (`generated-artifacts/Joti-Honey-Bear.png`, or top middle of `attached_assets/generated_images/joti-six.png`) for future concepts. Selection alone does not authorize app changes.

The owner meant Monday through Sunday and favors a premium-looking, playful pillbox with positive reinforcement.
**Why:** The goal is to make Jotrea worth returning to daily or weekly beyond paid acquisition.
**How to apply:** Celebrate keeping records, never taking medication. Keep the bear and garden optional, and preserve the distinction between a count-only check-in and a dose record. The user wants people to enjoy coming back without losing access to the weekly tracker.

Preserve Joti’s animated reactions in the optional Bloom experience.
**Why:** After testing on the Odin 2, the owner called the animations “a fantastic touch” and described Jotrea as a “hero app that users can use daily and weekly.”
**How to apply:** Keep feedback reversible when a check-in is undone. The owner confirmed the corrected state persisted on reopening the Odin app without adding a dose record.

Check the contrast of both first-run and returning Bloom setup prompts on iOS and Android, separately from the configured pillbox.
**Why:** The owner saw an invisible setup label on both iPhone and AYN Odin even though the control remained clickable. Text-presence tests alone miss this. In this workspace Vitest's CSS raw import did not apply the styles to jsdom; reading the stylesheet directly enabled computed contrast checks.
**How to apply:** Keep foreground/background pairs together and verify contrast on the rendered controls. Use a clean test profile rather than erasing an existing user's saved routine.
