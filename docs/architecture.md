# Matters More v1: architecture (no accounts)

- **Status:** proposed, for Gary's approval on Lyren GEN-275
- **Date:** 2026-12-15
- **Launch target:** Tue 2026-12-22 ⚠️ est. (New Year's goal-setting is the pitch)

## What v1 is

One page at `mattersmore.hostedinthebarn.com`. You type a list, answer "which matters more?" two at a time, and get your list ranked. You can copy or download the result.

There are no accounts, no sign-up, no email and no server-side data. The ranking runs in your browser, and your lists are saved in that browser's local storage after every answer, so a refresh or a closed tab loses nothing. Accounts (sync across devices, sign-in by magic link) are v2, on the design already agreed in the vault's gen-275.md and gen-294.md. See [ADR 0002](adr/0002-v1-without-accounts.md).

## Shape

```
packages/ranking-core   the engine (HL-4): pure functions, no I/O. Unchanged.
apps/web                the page: TypeScript, no framework, bundled by esbuild
  src/store.ts          local-storage load/save/migrate, export and import
  src/session.ts        one list's state: items, comparisons, next pair, undo
  src/ui/*.ts           list editor, pair screen, results, lists menu
  public/               index.html, CSS, icons, robots.txt, privacy/, terms/
dist/                   the build output: the only thing deployed
```

**Hosting:** Cloudflare Workers static assets (`assets.directory = "dist"`), with no Worker script, so there's no server code to secure. It's free, with no per-request cost for static assets (⚠️ est.: verify Cloudflare's static-asset terms at source before launch). Headers come from `public/_headers`.

## Data

The local-storage key is `mattersmore:v1`, holding one JSON document:

```json
{ "version": 1,
  "lists": [{ "id": "…", "name": "2027 goals", "createdAt": "…", "updatedAt": "…",
              "items": [{ "id": "i1", "text": "Run a half marathon" }],
              "comparisons": [{ "a": "i1", "b": "i2", "winner": "i1" }] }] }
```

- **Saved** after every answer, edit and undo. On load, `version` goes through a `migrate()` that has its own tests, so v2 can read v1 data.
- **Storage refused** (private mode, quota, disabled): the app still works for the session and shows a plain banner: "This browser isn't saving your list. Download it before you close the tab."
- **Losing data:** clearing browser data deletes the lists. The page says so beside the lists menu. **Download backup** saves a `.json` file and **Restore** reads it back, which is also how you move a list to another device until v2.
- **Caps** (protect the browser, not us): 100 items per list and 20 lists. Text is limited to 200 characters per item and rendered as text, never HTML.

## The ranking flow

1. **List:** type or paste items, one per line. Two or more are needed to start.
2. **Pairs:** "Which matters more?" with two big buttons, plus "About the same" (a tie) and **Undo** (`withoutPair`). Keys: ← and →, ↓ for a tie, and Backspace to undo. A progress line says how many answers are still useful, from `determined` / `nextPair`.
3. **Results:** shown when `nextPair` returns null (settled), or whenever you choose **See the ranking so far**. You get the ranked list with scores, **Copy** (plain numbered text), **Download** (`.txt` and `.csv`), and **Keep going** if it isn't settled.
4. You can edit the list at any time: adding an item keeps every answer, and removing one drops only its comparisons.

## Security and privacy

- **CSP:** `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`. `connect-src 'none'` makes "nothing leaves your browser" true by construction: the page can't send your list anywhere, even by mistake. Add HSTS, `X-Content-Type-Options` and `Referrer-Policy: no-referrer`.
- **No third parties:** no analytics, fonts, CDNs or Cloudflare Web Analytics (GEN-280: off, CSP strict).
- **Privacy page:** Counsel cuts the accepted GEN-276 text down for a no-data app. We receive nothing you type, and Cloudflare, as host, sees ordinary request data such as IP address and browser. The terms keep sections that still apply (MIT code, no warranty, the d/b/a party).

## Quality gates (from BASELINE.md)

- Typecheck, ESLint, Vitest with a 100% floor on `store.ts` and `session.ts`, the engine's own suite, and one Playwright end-to-end test covering type list → answer pairs → reload mid-way → still there → results → download.
- axe on all three screens and the legal pages, plus a Lighthouse check on mobile.
- `check-publish.mjs dist` before every deploy and in CI. After deploy, check from outside: real pages 200, a made-up path probed first, sensitive paths (`/package.json`, `/.git/config`, `/src/store.ts`) 404, and the check negative-tested.

## Launch and DNS

- **DNS (Gary's gate):** a custom domain for `mattersmore.hostedinthebarn.com` on the Worker. Mail records aren't needed in v1, because nothing sends email. ⚠️ UNVERIFIED: whether hostedinthebarn.com's zone is on Cloudflare; if not, a CNAME at the registrar is needed instead.
- **Before launch:** `robots.txt` disallows all, and a `noindex` meta tag is set from config (`launch.date`, Texas time). After the date, a build flips both. Per the merge-when-ready rule, nothing is held in a PR for the date.
- **Repo:** made public under MIT after the gate-3 payload scan, then the ruleset and secret scanning are turned on (they're unavailable while private).

## Not in v1

Accounts and sync, sharing a list, ranking together, Lyren export, multiple languages, and a native app. HL-11 (publishing ranking-core as a package) waits for v2; see [ADR 0003](adr/0003-ranking-core-stays-in-repo-for-v1.md).

## Work breakdown (Worker; ⚠️ est.)

| # | Task | Est. |
|---|---|---|
| 1 | Scaffold `apps/web`: esbuild, ESLint, Playwright, `wrangler.toml` assets-only, `_headers`, CI running check-publish on `dist` | 0.5 day |
| 2 | `store.ts` and `session.ts` with tests (save on every change, migrate, import/export, caps, storage refused) | 1 day |
| 3 | UI: list editor, pair screen with keys and undo, results with copy and download, lists menu, backup and restore | 1.5 days |
| 4 | Counsel's cut-down privacy and terms as static pages; footer links | Counsel 0.5 day, build 0.5 hr |
| 5 | e2e, axe, Lighthouse; the launch-date noindex flip | 0.5 day |
| 6 | Gary: DNS and first deploy; Primary: outside checks; repo public after scan | 1 hr |
