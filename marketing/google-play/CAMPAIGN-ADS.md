# Jotrea Google App campaign artwork

Three benefit concepts, each exported as square (1200×1200), landscape
(1200×628), and portrait (1200×1500) PNGs. Upload the nine individual PNGs
under Google Ads → Ad assets → Images. Do not upload the contact sheet.

## Concepts

- **Simple:** GLP-1 tracking. Made simple.
- **History:** Your dose history. All together.
- **Symptoms:** Track how you feel.

These are creative hypotheses, not proven conversion winners. Review campaign
performance before declaring a winner; a high ad-strength score alone is not
evidence of profitable acquisition.

## Source and accuracy

The compositions use the approved Jotrea icon and crops of existing,
browser-rendered shared-app screenshots with fictional demo records from
`marketing/google-play/raw/`. They are not newly captured native-device images.
The app UI is not AI-generated or redrawn. Crops omit unrelated interface
sections but preserve the visible contents. No adherence, medical-outcome,
privacy, rating, or customer-count claims are added.

## Re-export

With the mockup-sandbox workflow running:

```sh
node marketing/google-play/export-campaign-ads.mjs
```

Outputs and verification metadata go to the ignored
`generated-artifacts/jotrea-google-ads/` directory. React artwork sources are
in `artifacts/mockup-sandbox/src/components/mockups/jotrea-ads/`.

Google specification reference:
https://support.google.com/google-ads/answer/17091671

PNG/JPG, maximum 5 MB per image. Google may crop or combine images with other
assets. Technical compliance does not guarantee policy approval.
