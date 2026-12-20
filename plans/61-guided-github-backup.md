# A guided way to put a project on GitHub, for people who know nothing about git

Scope: project

## What it is about

The optional backup built earlier takes a git address, which assumes the person knows what a remote is. Rasmus's call (2026-12-20): the app does not assume that anyone knows git, and GitHub is the default it steers low-knowledge people to, while any host stays possible through the address field. The path must be as short as it can honestly be: make an account, sign in, and the project is backed up.

## What will change

A **Back up to GitHub** guide in the overview, in plain words, three steps, each shown only when needed:

1. **Get the GitHub command-line tool** if it is missing (`gh`, GitHub's own program, which holds the sign-in so the app never does). The app offers to install it with Homebrew where that exists, and otherwise opens its download page. Bundling it is part of [#37](37-bundling-uv-and-git-signing-auto-update-and-releas.md) (Downloadable builds).
2. **Sign in, creating the account if needed.** A button opens github.com/signup in the person's browser (nobody can make the account for them), then **Sign in** runs `gh auth login --web`: the app shows the one-time code, opens the device page, and waits until GitHub confirms. The sign-in asks for the `workflow` permission too, so a project that carries automation files can be pushed.
3. **Create the repository and push.** One button: a private repository named after the project (a taken name gets a suffix), the project's remote, the first push. Private is the default, since a person who does not know git should not publish by accident.

The address field stays for GitLab, Codeberg, a server of one's own or a folder. The app never reads or stores a token or password.

Added on Rasmus's word during the work: the guide first explains what a remote is and what it is for, and does not call it "backup" alone; and it walks the person through who may see it: private, private until ready then public, or public, with a button in the overview to make it public later, behind a confirmation that says what public means.

## How it will be checked

Tests with a stand-in `gh` for each state (missing, signed out, signed in, name taken, push refused), and the wording read through. Not checkable here: a real sign-in and a real repository, which need Rasmus's account and a launched app.

## Needs deciding

Whether to install `gh` through Homebrew without a prompt of its own beyond the button, or only open its download page. Default: the button installs through Homebrew when it exists, as one visible step.

## Outcome

Built in `app/src/main/github.ts` (state of `gh`, install through Homebrew, web sign-in with the one-time code shown in the app, private or public repository creation, reading and changing visibility), wired through `hemvist.ts` and the preload, and shown in the overview as an explanation, the three steps, the visibility choice and, for a private GitHub project, a make-public button. Tested with a stand-in `gh` (signed out, signed in, name taken, refusal, public flag, visibility); all 110 app tests pass. Not run: the screens themselves, and a real sign-in and repository, which need a launched app and Rasmus's account. A GitHub account cannot be created for the person: the guide opens github.com/signup and waits.
