# AGENTS.md

Process rules — how to work here — live in the template folder:
[.template/AGENTS.md](.template/AGENTS.md). Read it first; it is the
canonical, tool-agnostic source. What this project is about lives in
[PROJECT.md](PROJECT.md).

## Project-specific rules

Rules that apply to this project only and add to the template's. Keep
process in `.template/`; keep substance in `PROJECT.md` and its
documents.

- This repo is the upstream template and is itself laid out as a project:
  everything reusable lives in `.template/`, and the root holds this
  repo's own content (`README.md`, `new-project.sh`, `PROJECT.md`).
  `.template/` must stay generic; verify changes as described in
  [PROJECT.md](PROJECT.md) before committing.
