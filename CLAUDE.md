# Matters More

A free web app (v1: no accounts, lists saved in the browser; accounts in v2): make a list, answer pairwise "which matters more?" questions, get a ranked list. A funnel and proof for Hosted in the Barn, not income.

## Orientation

- **Stack:** v1: Cloudflare Workers static assets, TypeScript, esbuild, Vitest, npm workspaces (D1 arrives with accounts in v2)
- **Architecture:** `docs/architecture.md` (v1), ADRs in `docs/adr/`
- **Repo:** hostedinthebarn/which-first (private until launch, then public MIT after a payload scan)
- **Brief:** Lyren GEN-275 (vault: projects/agent-messaging/exec/reports/cto/tasks/gen-275.md)
- **Ranking engine:** `packages/ranking-core/`, Lyren HL-4
- **Web app:** `apps/web/` (build: `npm run build`; limits, launch date and origin in `apps/web/config.json`). Legal pages are Counsel's text from GEN-557, in `apps/web/public/privacy/` and `terms/`; change them only through Counsel.
- **Live at:** https://mattersmore.hostedinthebarn.com
- **Deploy:** merging to `main` deploys, once CI passes (`deploy` job in `ci.yml`). By hand: `npm run deploy`

## Rules for this repo

- Every change goes through a PR; CI must be green.
- The name stays out of public places until launch.
- Deploys go through `scripts/check-publish.mjs`. Never deploy the repo root.
- Decisions that are hard to reverse get an ADR in `docs/adr/`.
- Terms are in `CONTEXT.md`. Keep this file to orientation and pointers.
