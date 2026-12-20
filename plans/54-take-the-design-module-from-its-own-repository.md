# Take the design module from its own repository

Scope: project

## What it is about

Modules became repositories of their own in the core (the core's plan #2, Modules as repositories of their own; `DECISIONS.md` of 2026-12-20). The app's repository adopts `design`, the module it uses for `brand/`, from `hemvist-module-design` instead of from the core's folder, which the core no longer carries.

## What will change

`module.py add design` reviews and installs it at `modules/design/` with its pin in `modules.toml`; the references in `AGENTS.md` and `brand/brand.md` follow; `PROJECT.md` says what modules are now; [#40](34-classify-work-by-reach-project-specific-module-or.md) (Module library and sources), which this makes mostly real, is reworded to what is left (a registry, cooling-off, hook points); the decision is logged here too.

## How it is checked

The module's own test (`test_contrast.py`) runs in the hook; links check clean.
