# project-template

The starting point for a new Hosted in the Barn project. Use **Use this template** on GitHub, then work through the `project-baseline` skill (in the vault, `shared/claude-skills/project-baseline/`) phase by phase.

## What's here

| File | Why |
|---|---|
| `BASELINE.md` | The baseline checklist. Every line gets evidence or "N/A: reason" before launch. |
| `CLAUDE.md`, `CONTEXT.md` | Stubs: a lean orientation file and the project's terms. |
| `docs/adr/0001-record-architecture-decisions.md` | The first ADR; copy it for each decision that is hard to reverse. |
| `scripts/check-publish.mjs` | The deploy gate: a file-type allowlist and a secret scan over the build output. Run it before every deploy and in CI. |
| `.env.example` | Variable names only. Real values are set with the platform's secret command. |
| `.github/workflows/secret-scan.yml` | gitleaks over the full history on every push and PR. Private repos on our plan get no GitHub secret scanning, so this is the check. |
| `.github/dependabot.yml` | Weekly, grouped updates for npm and GitHub Actions. |
| `.github/pull_request_template.md` | The proof lines every PR fills in. |
| `SECURITY.md` | How to report a problem privately. |

## After creating a project from this

1. Replace this README with the project's own: what it is, how to set it up, how it deploys.
2. Fill in `CLAUDE.md` and `CONTEXT.md`, and pick a `LICENSE` (none is set here on purpose).
3. Point `scripts/check-publish.mjs` at the real build output and trim `ALLOWED` to the types the project ships.
4. Add the project's own CI (typecheck, lint, tests). Workflow files are written by Primary (ADR 0002 in agent-messaging); there is no deploy workflow here, because a first deploy is Gary's.
5. Delete the `ecosystem` blocks in `dependabot.yml` that don't apply.
