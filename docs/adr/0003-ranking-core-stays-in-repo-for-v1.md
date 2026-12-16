# 3. ranking-core stays a workspace package here for v1; publishing waits

- **Status:** proposed (approved with the architecture on GEN-275)
- **Date:** 2026-12-15

## Context

`packages/ranking-core` (HL-4) is the engine. Lyren's pairwise prioritization (HL-5) has a copy, with a note recording its source commit. HL-11 would publish the engine as a versioned GitHub Packages package that both repos depend on. That means a read token in Lyren's CI and deploy, set up under the deploy rules.

## Decision

For v1, which-first is the engine's source of truth, and the web app imports it as an npm workspace. Nothing is published. HL-11 waits until v2 starts or until the engine changes, whichever comes first. Until then, an engine fix is copied to Lyren by hand, and the copy's note is updated with the commit.

## Consequences

- Nothing on the launch path needs a package registry or a CI token.
- There is a risk of drift between the two copies. It is small, because the engine is pure functions and has been stable since 11/23. Anyone changing it must open the matching Lyren change, and the PR template's checklist will say so.
- HL-11 should be re-dated to v2, not closed: the shared package is still the plan.
