# Rename "kit" to "Hemvist core"

## What it is about

The `.hemvist/` folder every project carries is called "Hemvist core" ("the core" for short), replacing "the kit". Rasmus asked for it on 2026-12-18.

## What changes

Current documents, the text the app shows, and code names (files, identifiers). Records of past work (`DECISIONS.md`, `DONE.md`, `plans/`, `scratch/`, transcripts) keep the word they were written with. Names that only contain the letters, such as `StarterKit` and `webkit`, stay. The folder stays `.hemvist/`.

## How it is checked

The quick tests, the flow test, the app's tests and type check, and a search for leftovers.

## Outcome

Renamed in the core, the current documents, the app's text and code names, including four files (`core.ts`, `coreupdate.ts` and its test, `core_bridge.py`, `migrate_core.py`). The brand direction mockups in `brand/directions/` also keep the old word, as records of past design work. Projects made earlier keep "kit" in their own starter text (root `AGENTS.md` and the like), which a core update does not rewrite.
