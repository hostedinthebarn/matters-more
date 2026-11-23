# Which First

A free web app for deciding what matters most. Make a list, answer "which matters more?" two at a time, and get a ranked list you can export. It grew out of a Home Assistant panel; this version is for anyone.

**Status:** scaffold only. Not deployed. The repo is private until launch.

## Layout

An npm workspaces monorepo.

| Path | What |
|---|---|
| `packages/ranking-core/` | The ranking engine: pure TypeScript, no runtime dependencies. Shared with the Home Assistant panel. |
| `src/worker/` | (later) the Cloudflare Worker: `/api/*`, auth, limits. |
| `src/web/` | (later) the UI, served as static assets by the Worker. |
| `migrations/` | (later) D1 migrations. |
| `scripts/check-publish.mjs` | The deploy gate: file-type allowlist and secret scan over the build output. |
| `docs/adr/` | Architecture decisions. |
| `BASELINE.md` | The launch checklist, every line with evidence. |

Stack: Cloudflare Workers with D1, TypeScript, tested with Vitest.

## Develop

Node 22.18 or later.

```sh
npm ci
npm run typecheck
npm test
```

## Deploy

Not set up. Deploys go through `scripts/check-publish.mjs` on the build output, never the repo root, and the first deploy is run by Gary.

## Licence

MIT, see `LICENSE`.
