# A conversation takes only its own claims and commits

A conversation with a running agent took up a plan item that another session had claimed, and showed "From the plan" for unrelated work. The app looked at every commit in the project since the conversation's last message, whoever made it. Rasmus reported it on 2026-12-16.

## What changes

- The app can tell which commits a conversation's own agent made, and only those become its claim or its commit entries.
- The wrong link is removed from the conversation that reported it.

## How it is checked

A test with two conversations: one claims an item while the other sits idle, and only the claiming one takes it, with only its own commits listed.

## Outcome

Done in the commit that adds this section. Each conversation's agent runs with `GIT_REFLOG_ACTION=hemvist/<conversation id>`, which git writes in its local log of ref moves (the reflog) for every commit the agent makes, and nothing in the history. Claims and commit entries now come only from commits carrying that stamp (`app/src/main/chat.ts`). Checked with a test of two conversations, and once with the real Claude Code program. An agent that drops the variable from its commands gets no claims or commit entries; Codex is untested. Commits made from a conversation handed to the phone carry no stamp. The wrong link on the reporting conversation is in its transcript, outside this commit. Three kit-update tests in `app/src/main/kitupdate.test.ts` fail, without this change too.
