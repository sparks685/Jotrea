---
name: Xcode 27 archive compatibility
description: Known working baseline for Jotrea native dependency upgrades.
---
Keep the iOS 15 pod floor and RevenueCat compatibility fix until a replacement is verified on the Mac.

**Why:** The owner confirmed an Xcode 27.3 archive succeeded with both fixes. The next Capacitor purchases bridge patch (11.3.3) still uses the affected Swift source.

**How to apply:** Before upgrading the bridge, check the resolved iOS SDK for RevenueCat/purchases-ios #6949 and verify a fresh archive, not just a successful sync.

Preserve scene-based startup during Capacitor upgrades.

**Why:** An archive passed upload but TestFlight crashed at launch on iOS 27.3.1 with `NoSceneLifecycleAdoption`. The owner confirmed the scene lifecycle fix worked on the physical iPhone from Xcode and reported success in TestFlight.

**How to apply:** Check cold launch on device and independently in TestFlight; archiving alone does not verify startup.
