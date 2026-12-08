# Manual fulfillment rule check

Rule: horse purchase and withdrawal requests notify the community owner and verified administrators automatically. Payment must be confirmed before horse delivery. Actual horse delivery and withdrawal transfers remain manual. Existing paid, sent, refunded and completed records are not rewritten.

| Place read or exercised | Outcome |
| --- | --- |
| Wallet payment / withdrawal screen | Mainnet fee check; withdrawal calls server reservation; no automatic payout. Existing conditions unchanged. |
| Horse collection purchase screen | Unique request, mainnet wallet approval and periodic payment check; waits for manual delivery. |
| Manual request server functions | Signed Telegram identities validated on every player action; browser cannot choose player identity. |
| Manual request creation / payment matching | Owner and protected role recipients; exact amount, destination, unique comment and completed TON event required. |
| Notification delivery | Separate created / paid / reserved phases; existing sent claims not resent; failed deliveries release claims for retry. |
| Manual request history | Checks pending payments and retries notifications automatically while app is open. |
| Admin overview | Runs the same bounded check every dashboard refresh; completion still requires the existing authorized admin action. Permissions unchanged. |
| Scheduled request callback | Authenticated callback exercised with actual credentials: four real pending checks, no unmatched payment confirmed; unsigned and malformed calls rejected. External scheduler not configured. |
| Database confirmation | Existing payment proof and player binding read; stores paid state but does not deliver horses. Unchanged. |
| Database withdrawal | Existing fee, horse and balance checks read; reserves the correct asset, prohibits duplicates. Unchanged. |
| Database fulfillment / rejection | Existing manual completion read; horse requires paid status, rejected withdrawal restores reserved balance once. Unchanged. |
| Database notification claims | Existing per-request, phase, recipient idempotency read. Sent notices unchanged. |
| Game shop | Separate automatic game-upgrade delivery, not horse fulfillment; uses the same strict TON provider fallback as manual payments. |
| Legacy mining payment actions | Read: records pending receipts only, does not grant payment or horse ownership. No active purchase screen calls these legacy actions. |
| START welcome | Worker self-image fetch failure reproduced in a regression test; approved public-image fallback added without falling back to text. |

Validation: 198 tests passed; latest changed modules rechecked (13 tests). Real callback returned 200, four pending checks and zero confirmations; paid/closed requests and sent notification rows compared before and after and unchanged. A new funded wallet purchase and manual withdrawal completion through signed Telegram UI have not been performed.

Published follow-up: TON API returned 429 from the published worker. Both manual and shop payments now share a finalized TON Center fallback. Five new regression tests pass; a real TON Center transfer matched the same primary-provider event ID without writing any payment record.

Final live verification: after the provider-fallback release, the authenticated published callback returned 200 with four pending checks, zero confirmations and zero failures. Paid/closed records and sent notification rows were unchanged. Home label removal was verified on desktop/mobile and on the published page; the Telegram menu and webhook both use the approved published origin.
