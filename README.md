# Matters More

A free web app for deciding what matters most. Make a list, answer "which matters more?" two at a time, and get a ranked list you can export. It grew out of a Home Assistant panel; this version is for anyone.

**Status:** v1 is live at https://mattersmore.hostedinthebarn.com (no accounts, lists in local storage; `docs/architecture.md`).

## Layout

An npm workspaces monorepo.

| Path | What |
|---|---|
| `packages/ranking-core/` | The ranking engine: pure TypeScript, no runtime dependencies. Shared with the Home Assistant panel. |
| `apps/web/` | The page (v1): TypeScript, no framework, esbuild. `src/store.ts` and `src/session.ts` hold the data logic (100% coverage floor), `src/ui/` the screens, `public/` the static files and the legal pages, `config.json` the limits, launch date and origin. |
| `dist/` | The build output, and the only thing deployed (git-ignored). |
| `wrangler.toml` | Workers static assets, `dist` only, no Worker script. |
| `scripts/check-publish.mjs` | The deploy gate: file-type allowlist and secret scan over the build output. |
| `scripts/verify.mjs` | The check of the live site after a deploy. |
| `docs/adr/` | Architecture decisions. |
| `BASELINE.md` | The launch checklist, every line with evidence. |

Stack: Cloudflare Workers static assets (no server code), TypeScript, esbuild, Vitest, Playwright. D1 and accounts arrive in v2.

## Develop

Node 22.18 or later.

```sh
npm ci
npm run lint          # typecheck + ESLint
npm test              # Vitest (engine, store, session, build checks)
npm run coverage      # the same, with the 100% floor on store.ts and session.ts
npm run build         # apps/web -> dist/
npm run check-publish # the deploy gate on dist/
npm run e2e           # builds, serves dist/ locally with the production headers, runs Playwright (one worker) and axe
npm run lighthouse    # mobile Lighthouse on the built pages (needs Chrome; set CHROME_PATH if not found)
```

`node apps/web/scripts/serve.mjs` serves a fresh build on http://127.0.0.1:4173 to look at it.

Before the launch day in `apps/web/config.json` (`launch.date`, Texas time), every page is `noindex` and `robots.txt` disallows all; from the day on, a build is indexable and writes `sitemap.xml`. From that day the build also needs `legal.lastUpdated` set (the date on the privacy and terms pages), and fails without it.

## Deploy

`npm run deploy` builds `dist/`, runs `check-publish` on it, then uploads `dist/` (never the repo root) to the host in `apps/web/config.json` (`site.origin`) as a Workers custom domain. It ends with `scripts/verify.mjs`, which checks the live site from outside. Merging to `main` runs it once the tests pass. To run it by hand, log in to Cloudflare first (`npx wrangler login`).

- `npm run deploy -- --noindex` deploys a hidden build (every page noindex), for checking the live site before launch.
- `npm run deploy -- --dry-run` does everything but the upload; CI runs it.

`node scripts/verify.mjs` runs the outside check on its own: every built file must be live and identical, and a made-up path and the source and config paths must be 404.

## Licence

MIT, see `LICENSE`.
