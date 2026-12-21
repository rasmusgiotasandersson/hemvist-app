# The overview's blurb comes from the README

Scope: project

## What it is about

Rasmus, 2026-12-21: the short blurb at the top of a project's overview was stale after the README was rewritten, because it was taken from the first paragraph of `PROJECT.md`. Two places said "what this is", with nothing linking them. He wants the first thing a Hemvist user sees to never be stale.

## What will change

`summaryLine` in `app/src/main/projects.ts` reads the project's `README.md` first: its tagline (a bold-only line right under the title, if there is one) and its first prose paragraph, without markup, skipping images and badges. Without a README, or one with no prose, it falls back to `PROJECT.md` as before. The behaviour is described in `app/WORKSPACE.md` (Start page).

## How it is checked

Tests in `projects.test.ts` for the README case (tagline plus paragraph), badges skipped, and the fallback; `npm test` and `npm run typecheck`.
