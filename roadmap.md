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
- [x] Reproduced published TON provider 429 errors; added finalized TON Center fallback for manual and shop payments with shared batch reads and strict payment matching.
- [x] Run payment regression tests: 50 tests pass across wallet, horse purchases, shop, checkout and TON matching; live provider history validates but does not match the pending fee.
- [~] Individual transaction review deferred: the user declined to provide its link; do not request it again for this review.
- [ ] Stabilize live TON confirmation: public providers intermittently return 429; reliable provider access/capacity is not supplied. Latest signed check returned 503 with four pending failures, without changing settled payments.

## Automatic manual fulfillment requests
- [x] Automatically notify the community owner and verified admins; recipient selection and retry tests pass.
- [x] Shared automatic TON reconciliation keeps fulfillment manual; rollback-only database checks verified delivery and refunds.
- [x] Existing real Telegram notification receipts verified; 198 tests pass and live signed reconciliation preserves settled records.
- [ ] Run retry checks while the app is closed: requires an external scheduler calling the protected job endpoint; none is connected.

## Final requested release
- [x] Published the restored row and verified it on the live site; updated and read back Telegram menu/webhook links, verified START and TON manifest. All 203 tests pass; live confirmation succeeded once but fails intermittently due to provider 429 responses, tracked above.
- [x] Restored the home horse heading row exactly as before; desktop/mobile checked, payment and START changes untouched.
- [x] Removed the selected heading row; desktop and mobile rendering checked without runtime errors.
- [x] Fix START photo delivery: actual welcome photo delivered to the verified community owner using the public-image fallback.
- [x] Published changes; Telegram START command, webhook and menu links verified. Published reconciliation returned 200 with four pending checks and no failed checks; settled payments and sent notifications unchanged.

## Fee payment stability (Dec 8)
- [x] Stop the 0.22 TON fee and horse payments from hanging: rate-limited reads retry, checks time out, player checks stay pending instead of erroring, abandoned requests stop polling, live ones recheck every 6s. 208 tests pass; a real past 0.22 payment confirms 6/6 from the sandbox.
- [x] Published; Telegram menu button, webhook and START commands re-set and read back on the published origin; unsigned webhook returns 401.
- [x] Game shop follows the same rule: busy providers keep the order pending, abandoned orders stop polling. 209 tests pass.
- [ ] Remaining: published full scan succeeded 7/10 (was mostly failing); keyless TON providers still rate-limit. A free TON Center key saved as TONCENTER_API_KEY (already supported in code) removes this; waiting on the user.
