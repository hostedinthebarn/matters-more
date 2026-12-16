# 2. v1 has no accounts: lists live in the browser

- **Status:** proposed (Gary chose the direction on 2026-12-15; the architecture is approved on GEN-275)
- **Date:** 2026-12-15

## Context

The app's pitch is New Year's goal-setting, so it has to be public by about 12/22. The agreed design (gen-275.md, 11/20 to 11/24) was "free, with accounts": magic-link sign-in through Resend, Turnstile, rate limits, a sign-up breaker, account deletion and export, an inactivity purge, and SPF, DKIM and DMARC records. None of that was built by 12/15, and it is most of the ⚠️ est. 7-day build. The ranking engine is finished (HL-4).

## Decision

v1 ships with no accounts and no server-side data. The engine runs in the browser, and lists are saved to local storage after every change. A JSON download and restore covers backup and moving devices. Accounts come in v2 on the design already agreed. Gary, 2026-12-15: "yes, go no-accounts for v1 - can we at least keep it in local storage so the page doesn't lose everything".

## Consequences

- Launch needs no mail records, Resend quota, rate limits, database, backups or account-deletion flow, and has no personal data to protect.
- A strict CSP with `connect-src 'none'` makes "your list never leaves your browser" verifiable, and that becomes part of the pitch.
- Clearing browser data loses lists. The page says so and offers a backup download.
- Counsel's accepted GEN-276 pages describe accounts, so a cut-down version is needed before launch. The full version returns with v2.
- v2 must import v1's local data on first sign-in (`migrate()` and the export format are the contract).
