# Queue messages while the agent works

## What this is about

The message box could not send while a turn was running. Rasmus wants to queue a message and get it out of mind, as in the Claude app.

## What will change

Enter while the agent works queues the message; it shows above the box as **Queued**, with ✕ to take it back. When the turn ends, everything queued is sent as one message. After **Stop** or a failed turn nothing is sent by itself: the text returns to the box. While a plan waits, writing is still feedback on it. The queue is kept by `chat.ts` and works for every agent.

## How it is checked

Tests in `chat.test.ts`, `npm test`, `npm run typecheck`; Rasmus tries it after restarting Hemvist.

## Needs deciding

Nothing. Delivering a message into the middle of a turn is left out.

## Outcome

Done as planned. The queue is `queued` on the conversation (`chat.ts`), sent on a turn that ends normally; `takeQueued` hands it back to the box otherwise. Typecheck and tests pass; the screens have not been looked at or clicked through.
