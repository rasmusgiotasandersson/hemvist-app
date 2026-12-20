# Readiness for making the repositories public

Scope: project

## What it is about

What can be done before Rasmus makes `hemvist-app` and `hemvist-core` public, without needing a call from him (his instruction on 2026-12-20: do everything that needs no further input, merge as you go).

## What will change

1. `people/rasmus.md`: two stale lines (this repo is not the upstream of his projects any more; work is merged by the agent, not held for his look).
2. `CONTRIBUTING.md` and `SECURITY.md` in both repositories, short, in the repository's own terms.
3. `PROJECT.md`: the two long vendor-terms bullets under "Open for the app" cut to what changes what the app does.
4. `app/package.json`: `repository`, `bugs` and `homepage` pointing at `hemvist-app`.
5. `scratch/` stays: its tracked files are small and `PROJECT.md` cites the ACP prototype as evidence.
6. Third-party notices: the source repository redistributes no dependency (npm installs them), so none is needed until a build is distributed; noted in the plan of the downloadable builds.
7. The app's overview warns when a project's core is outside the contract numbers the app supports (`coreContract()` already answers it): a separate item, done in its own working copy.

## How it is checked

`npm test` and `npm run typecheck` in `app/`, the commit hook in both repositories.
