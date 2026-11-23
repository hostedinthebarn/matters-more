# Baseline checklist

Every line needs **evidence** (a link, a command and its output, a screenshot path) or **N/A: reason**. "Done" with no proof doesn't count. The full reasoning is in the CTO's MKT-92 note in the vault (`projects/agent-messaging/exec/reports/cto/tasks/mkt-92.md`).

## Repo and process

| Check | Evidence |
|---|---|
| Repo in the `hostedinthebarn` org; LICENSE chosen | |
| README with setup and how it deploys; SECURITY.md; lean CLAUDE.md; `docs/adr/` started | |
| `main` is PR-only by ruleset, required check names set after the first green run. ⚠️ Rulesets need GitHub Pro/Team on **private** repos (the org is on Free, checked 2026-11-16): a private repo can't enforce this, so note "N/A: private on Free" and keep to PRs by habit | |
| Public repo: secret scanning and push protection on. Private repo: the gitleaks workflow passes (no GitHub secret scanning on our plan) | |
| Dependabot on (weekly, grouped); actions pinned to commit SHAs; CodeQL where available (⚠️ check the plan for private repos) | |
| Lyren epic and vault project folder exist; project listed in `projects/_index` | |

## Code quality

| Check | Evidence |
|---|---|
| Typecheck, lint and unit tests run in CI, with a stated coverage floor (Cookoff Champs holds 100%) | |
| One end-to-end test of the main path | |
| Python: uv and `.venv`, lockfile committed. JS: lockfile committed, `npm ci` in CI | |
| `.gitignore` covers env files and local state | |

## Secrets and config

| Check | Evidence |
|---|---|
| `.env.example` holds names only | |
| Real secrets set with the platform's secret command, never typed into a shell line or committed | |
| Anything ever web-reachable or printed in a transcript has been rotated | |

## Deploy (Gary's rules, built in)

| Check | Evidence |
|---|---|
| Deploy source is a build output directory, never the repo root | |
| `check-publish` (allowlist + secret scan) runs before every deploy and in CI, and aborts on any hit | |
| After deploy, from the public internet: real pages 200; sensitive paths 404/403 (or a body byte-identical to the app shell on a single-page app); a made-up path probed first; the check negative-tested with a real file listed as sensitive | |
| Remote database migrations applied by Gary before the merge; a rollback step written down | |

## Runtime

| Check | Evidence |
|---|---|
| Security headers (CSP, HSTS, the standard set) | |
| Rate limits on login and write endpoints; bot check on public forms | |
| `/api/health` (or equivalent) | |
| Free-tier limits written down with the number that pages; cloud-usage covers R2 | |
| Accessibility checks (axe) on public pages | |
| Backup and restore of D1 and R2, with the restore tried once | |

## Business

| Check | Evidence |
|---|---|
| Domain registered, DNS on Cloudflare | |
| SPF, DKIM and DMARC for any sending domain | |
| Terms, privacy and refund pages from Counsel (publishing waits for the LLC where a party is named) | |
| Search Console and analytics, where the product is public | |
