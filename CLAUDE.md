# Which First

A free web app with accounts: make a list, answer pairwise "which matters more?" questions, get a ranked list. A funnel and proof for Hosted in the Barn, not income.

## Orientation

- **Stack:** Cloudflare Workers + D1, TypeScript, Vitest, npm workspaces
- **Repo:** hostedinthebarn/which-first (private until launch, then public MIT after a payload scan)
- **Brief:** Lyren GEN-275 (vault: projects/agent-messaging/exec/reports/cto/tasks/gen-275.md)
- **Ranking engine:** `packages/ranking-core/`, Lyren HL-4
- **Live at:** not deployed
- **Deploy:** not set up; the first deploy is Gary's

## Rules for this repo

- Every change goes through a PR; CI must be green.
- The name stays out of public places until launch.
- Deploys go through `scripts/check-publish.mjs`. Never deploy the repo root.
- Decisions that are hard to reverse get an ADR in `docs/adr/`.
- Terms are in `CONTEXT.md`. Keep this file to orientation and pointers.
