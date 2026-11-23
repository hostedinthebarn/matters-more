# <Project name>

<One paragraph: what it is, who it's for, who pays.>

## Orientation

- **Stack:** <e.g. Cloudflare Workers + D1 + R2, TypeScript>
- **Repo:** hostedinthebarn/<name> (<public|private>)
- **Vault folder:** projects/<name>/
- **Lyren epic:** <ref>
- **Live at:** <URL, or "not deployed">
- **Deploy:** <the one command or workflow, and who runs it>

## Rules for this repo

- Every change goes through a PR; CI must be green.
- Deploys go through `scripts/check-publish.mjs`. Never deploy the repo root.
- Decisions that are hard to reverse get an ADR in `docs/adr/`.
- Terms are in `CONTEXT.md`. Keep this file to orientation and pointers.
