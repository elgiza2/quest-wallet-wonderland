# Repository import
- [x] Import inspected source and preserve framework versions.
- [x] Compare connected database and apply source compatibility updates.
- [x] Verify assets, routes, tests, and Telegram configuration.
- [x] Report data, credentials, and cutover blockers in handoff.
- [x] Explain that bot cutover changes which published site the bot opens; no bot changes made.

## Waiting on user or external setup
- [ ] Existing source records: CSV/JSON table and user exports are not included.
- [x] Bot cutover: published destination, signed webhook validation, START command and Telegram menu URL verified.
- [ ] Live rewarded ads: Monetag callback secret is not configured.
- [ ] Signed player/admin and TON payments: require real Telegram /start receipt and wallet interaction from the user.
- [ ] Daily posts schedule: external scheduler configuration is not supplied.

## Current changes
- [x] Make the selected home horse panel very transparent.
- [x] Publish the current app and update Telegram /start webhook and app links: live scripts contain the new origin, webhook and menu confirmed, and 19 targeted tests pass.

## Payment verification fix
- [ ] Reproduce and fix the affected payment: blocked on the user's TON transaction link; current pending fee comments have no matching confirmed transfer in the receiver's retrieved history.
- [x] Run payment regression tests: 50 tests pass across wallet, horse purchases, shop, checkout and TON matching; live provider history validates but does not match the pending fee.
- [ ] Verify the user's affected payment end-to-end after identifying its transaction and request.

## Automatic manual fulfillment requests
- [ ] Automatically notify the community owner and verified admins of horse purchases and withdrawal requests.
- [ ] Keep TON confirmation automatic and fulfillment manual; preserve balance reservation and refunds.
- [ ] Verify delivery with Telegram and run request/payment regression tests.

## Final requested release
- [ ] Fix START welcome delivery, publish these changes and verify Telegram links.
