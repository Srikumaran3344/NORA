# NORA

Network for Optimised Resource Allocation is a surplus redistribution prototype with supplier, recipient, volunteer transporter and administrator views.

## Local demo behavior

The hosted website is accessible publicly, but its records are stored in localStorage in each browser profile for that site address. Changes are visible only in that browser, including when switching demo roles. They are not synchronized with other visitors, devices, browser profiles, or site addresses. Clearing site data resets the demo. There is no shared database, real sign-in, or production verification service.

Shops, organisations, neighbourhoods, accounts and leaderboard competitors are fictional examples. EXP, notifications, reports and moderation actions demonstrate workflows in that local workspace. EXP is not redeemable currency. Recipient accounts do not earn EXP.

## Reading the Community chart

The doughnut divides all accepted quantities into three non-overlapping portions. Packs, boxes, loaves, kits and custom quantities each count as units for this prototype; there is no conversion for weight, volume or package contents.

For example, suppose 100 units were accepted and 70 were reported used. If 60 of those used units came from suppliers who said they would otherwise discard them, the chart shows:

- Estimated waste saved: 60 units (60%).
- Other goods reported used: 10 units (10%).
- Not reported used: 30 units (30%), including remaining or disposed inventory.

The number beside the chart is 60 units saved, not 70 or 100. This is a self-reported estimate, not a measured environmental impact. The chart shows this labelled sample automatically when there are no accepted goods. Use Sample example or Your activity to switch views. Sample values never modify inventory or EXP; Your activity reflects your browser's records. Supplier and transporter EXP appear before the chart.

## Collection and inventory

Listings have a marked best-before/use-by/expiry date, a collection date range and daily opening/closing hours. Daily hours apply on every date in the range; overnight opening hours are not supported. Existing listings infer daily hours from their saved start/end times. Grouped tasks need overlapping dates and daily hours.

A red Highest priority flag highlights a marked date today or tomorrow, or the final collection deadline arriving in under an hour (not a daily shop closure that reopens tomorrow). This flag does not override availability or safety restrictions.

Inventory marked used needs only a quantity. Disposed inventory requires a reason.

## Run and build

Requires Node.js 20 or later.

```sh
npm start
npm test
npm run build
```

Open http://localhost:5173 for local use. The build copies nine public assets into dist/. Cloudflare Workers uses wrangler.jsonc; set the build command to npm run build and deploy command to npx wrangler deploy. Pushes deploy automatically when the Worker Git integration is connected and enabled.

## Prototype scope

Verification and handover checks are demonstrations. No real identity verification, cold-chain validation, live maps, automatic geographical distance estimates, shared accounts or shared network totals are implemented. Location matching uses recorded location text. A future backend is required for a multi-user service.

Red-flagged listings appear first, followed by the earliest effective deadline. “Collection closes” displays the final collection date and time; the red flag indicates urgency.

## AI assistance

ChatGPT was used to help with coding and implementation of this prototype.
