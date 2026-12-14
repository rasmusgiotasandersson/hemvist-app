# Transparency by default

## What it is about

Rasmus decided on 2026-12-14 that a project's context is shared by default: anyone involved in a project gets its full context. Conversation transcripts, meeting transcripts and similar records go into the git repo by default, and only what is explicitly marked sensitive is treated differently. Until now the default was the opposite: `transcripts/` stays on the person's computer, kept out of git through the clone's `.git/info/exclude`, unless the `- Commit transcripts:` line in the person's own `~/.config/hemvist/person.md` says otherwise.

## Proposal

- **A project policy rather than a personal setting.** Who sees a project's records is the project's call, so the default lives in the kit and a project can change it in its root `AGENTS.md`. The `- Commit transcripts:` line in `person.md` and its setting in the app go away; a person keeps a record out of the repo by marking it sensitive.
- **Sensitive means a folder.** Anything marked sensitive goes in `transcripts/sensitive/` (and in general in any folder named `sensitive/`), which the repo's own `.gitignore` excludes, so the rule travels with the repo and holds for every agent and editor, not only the app. In the app, a conversation gets a **Sensitive** toggle that moves its two files there; a meeting transcript is marked by putting it there. Something that is sensitive by its nature, such as credentials or someone's health data, should not be in a transcript at all, and agents say so when they meet it.
- **Committed when you leave a conversation**, as now with the setting on: one commit per stretch of conversation, never per message. That leaves a window to mark it sensitive before it is shared, and the app shows that it will be shared until it is.
- **What exists today stays where it is.** Transcripts written under the old default were written on the understanding that they stay on this computer, so they are not committed by the switch; only conversations from then on are. The person can commit older ones by hand.
- **GDPR.** Hemvist cannot make a record compliant by itself; it can make the default safe to live with. The kit's rules tell agents that committed records are shared with everyone with access to the repo, so personal data of people outside the project (a customer on a recorded call) needs a lawful basis such as their consent, or the record goes under `sensitive/`; and that agents keep personal data in distillations to what the work needs. Not legal advice.

## Cost to weigh

Git history is permanent and copied to every clone. Something committed by mistake, or a request to erase someone's personal data, means rewriting history and every collaborator fetching it again; deleting the file is not enough. The commit-on-leaving window and the sensitive folder are the mitigation, not a cure.

## Needs deciding

1. Project policy in the kit (recommended) or a per-person setting as today.
2. A `sensitive/` folder excluded by `.gitignore` (recommended), or a marker inside each file, which is easier to miss and harder for tools other than the app to honour.
3. Whether transcripts written under the old default are left uncommitted (recommended) or committed with the switch.
