# Yumarib POS v57: Dashboard Sync now for every user (30 Dec 2026)

Request: every user should be able to sync from their Dashboard too, not only Admin.

## Change
- Dashboard header now has a visible **Sync now** button plus a status line with the last successful cloud sync time. It renders for every signed-in user and role (admin and staff); there is no role check on the button, its render, or its click handler.
- Button states: `Sync now` → `Syncing...` (disabled) → `Synced. Last successful cloud sync: ...`, or `Sync failed: ... Tap Sync now to retry.`
- Click runs the same safe `syncCloud()` merge as Admin Sync now (init cloud first, pull/merge all machines, upload only if dirty). Manual sync bypasses auto-sync backoff.
- No overlap: a second tap while syncing, or a tap while auto-sync/upload/connect is already running, does not start another sync and says so.
- Pauses safely with a clear message while printing or while charging a sale; auto-sync then picks it up. Offline or old-tab taps show failure on the Dashboard and keep the red warning banner.
- Auto-sync success/failure also updates the Dashboard status line, and the red failure banner behaviour is unchanged.
- Version bumped to v57 (APP_VERSION, Admin text, service worker cache, one-time dirty-flush seed) so old tabs are blocked and stuck data flushes once.

## Preserved
- 10-second auto-sync, including hidden/background tabs.
- Recovery merge import, payment-ledger debt merge (no resurrection), tombstones, atomic generation manifest.
- Blank Select split payment, per-machine auto-print toggle, print-first Charge, v54 performance work.

## Tests
- `node tests/test-v53.js`, `test-v54.js`, `test-v55.js`, `test-v56.js`, `test-v57.js` all pass.
- test-v57 covers: button inside Dashboard view, no role gate, admin and staff rendering + click success, failure state, printing/charging pause, offline failure + red banner, busy and double-click no-overlap.

## Shop test still required before merge
- Reload PC and boss/staff phone, confirm Admin shows v57.
- As staff (non-admin), open Dashboard, tap Sync now, confirm Synced + last-sync time updates and fresh PC sale appears.
- Confirm debt clearing stays cleared and receipt printing still works.
