# Rewrite the project's summary

The overview shows the first paragraph of `PROJECT.md`. Here it describes the repo only as the upstream of new projects and leaves out the desktop app, so it is out of date (Rasmus noticed, 2026-12-16).

**Change:** a new first paragraph saying what Hemvist is and what the repo holds. The layout detail moves to a second paragraph.

**Check:** the overview's own function (`summaryLine` in `app/src/main/projects.ts`) returns the new paragraph.
