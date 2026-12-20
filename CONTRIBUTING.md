# Contributing

Hemvist is the desktop app in this repository; Hemvist core, the shared way of working every project carries, is [hemvist-core](https://github.com/rasmusgiotasandersson/hemvist-core). Changes to the rules, scripts, hook or starter files go there; changes to the app go here.

- **Work is planned in the repo.** `PLAN.md` lists what is under way, each item with a page in `plans/`. For anything beyond a small fix, open an issue or a draft pull request saying what you want to change before building it.
- **Run the checks** before proposing a change: `npm run typecheck` and `npm test` in `app/`. [PROJECT.md](PROJECT.md), "Verifying a change", has the rest.
- **A change to what the app does** comes with its description: the behaviour in [app/WORKSPACE.md](app/WORKSPACE.md) and a new file in `app/src/main/` in the list in [app/README.md](app/README.md).
- **Do not edit `.hemvist/`** here: it is a pinned copy of the core.
- **Commits:** one logical change each, a plain message saying what changed. This is an open-source project with one maintainer, Rasmus Andersson, who decides what is merged.
- Your contributions are licensed under the repository's [MIT licence](LICENSE).
