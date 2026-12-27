---
name: Store capture provenance
description: Keep store-listing captures grounded in real UI and distinguish browser captures from native verification.
---

Use actual rendered shared-app UI rather than redrawing simplified screens for store screenshots. Browser platform shims can expose platform-specific presentation for isolated marketing captures, but do not establish that the submitted native bundle looks or behaves identically.

**Why:** Existing Apple marketing compositions were simplified HTML, while the Google Play guidelines supplied by the user call for footage of the app itself. The development proxy can also inject a blue banner into otherwise valid captures.

**How to apply:** State capture provenance, use fictional data in isolated browser storage, inspect every output for injected preview banners, and never treat marketing capture success as physical Android verification.
For multi-screen capture sheets prefer isolated frames serving the compiled web bundle instead of loading multiple Vite clients. **Why:** Concurrent preview clients triggered an intermittent runtime overlay and blank frames. The preview can also return the SPA HTML fallback for newly copied WebP files despite the artwork existing on disk. Verify the response type and the actual rendered bear before exporting.

Allow the readiness monitor a full stable second **after** all six frames have rendered. The preview screenshot may fire earlier than this even when every asset loaded. **Why:** captures can contain the white diagnostic cover instead of app UI. **How to apply:** for a temporary isolated capture server, delaying the load event with a local nonvisual resource gives the monitor time without removing or weakening its checks. Keep demo assets out of release builds.

For the Home layout with the medication card above Bloom, allow a phone viewport around 980 CSS pixels tall so all four check-in slots are visible. **Why:** the shorter legacy capture clips the slots. Vite rewriting compiled modules can also trigger an invalid-token overlay; keep the compiled capture isolated from Vite transforms and out of release builds.
