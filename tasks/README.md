# Task queue

One markdown file per task: write the prompt as you would say it to an agent (a bug, a prod issue, a feature, a question). The folder a file sits in is its state. Everything here but this file is ignored by git.

| Folder | Meaning |
| --- | --- |
| `backlog/` | Parked. Never read. Keep reminders and not-yet tasks here. |
| `todo/` | Queued. Move a file here to have it worked on the next run. |
| `wip/` | Being worked now. |
| `blocked/` | Needs you: the questions are at the end of the file. |
| `done/` | Finished: the summary and the branch to review are at the end of the file. |

```
node scripts/tasks.mjs             # what is in each state
node scripts/tasks.mjs run         # triage the new todos, then work the queue until empty
node scripts/tasks.mjs run --once  # work one task and stop
node scripts/tasks-board.mjs --open # the board: write tasks, run, answer, watch (localhost:5191)
```

- **Names:** a title is optional, and a file name may hold spaces or symbols. Two tasks never share a name: a new file with one already taken is renamed with a number.
- **Blocked:** write your answers under the questions and move the file back to `todo/`. The same agent session carries on.
- **Done:** the agent's work is on a `task/<name>` branch, never on main. Review with `git diff main...task/<name>`, take it with `git merge task/<name>`. To ask for more, add a note to the file and move it back to `todo/`.
- **Order:** triage writes `order` and `after` at the top of each file. Edit them to overrule it.
- **Large tasks:** triage splits a task too big for one session into pieces, each its own file, and files the parent under `done/` as split. A worker may also queue follow-up tasks after its own.
- **Usage:** a run is never billed: agents use the Claude subscription only, and the runner refuses to run while extra usage is turned on for the account. It will not start a task when a usage window is at 90% or more (`TASKS_USAGE_LIMIT=0.9`); `run --force`, or "Run anyway" on the board, overrules that. `TASKS_BUDGET_USD=5` also caps each agent call at that much usage, counted at API rates.
- An agent works from the last commit: it cannot see uncommitted work in the main tree.
- **Model:** each task is worked by Opus 5.6 unless you pick Fable 5.2 for it, when writing it or later in its sheet. The choice is a `model:` line at the top of the file, and pieces split from a task keep it.

## From the phone

The same board is served away from the Mac by a small Worker (`packages/tasks`), which signs you in with a passkey (Face ID). The phone can always write tasks, answer blocked ones and ask for a run; the Mac does the work, and picks up what was asked the next time it is awake. Only the Mac calls out, so nothing on the internet can reach it.

```
node scripts/tasks-board.mjs --cloud-setup   # deploy the Worker and pair this Mac with it
node scripts/tasks-board.mjs --install       # keep the board and its sync running from login
node scripts/tasks-board.mjs --phone-setup   # a one-time link: open it on the phone, tap "Set up this device"
```

- The link works once and for 15 minutes. `--phone-setup --reset` also drops every passkey already added (a lost phone).
- A session lasts a day; "Lock" on the page ends it.
- The Mac's address and sync key are in `tasks/.sync.json`. Deleting it stops the sync.

Sleep: a run keeps the Mac awake until it ends. "Keep Mac awake" on the board does the same with no run going, until it is switched off, so requests from the phone are picked up at once; switched on from the phone, it takes hold the next time the Mac is awake. The screen still turns off, and a closed lid still sleeps the Mac. Leave the lid open and the power in for a long queue. Asleep, nothing is lost: tasks and requests wait on the Worker.

How it works, and the settings, are in the header of [scripts/tasks.mjs](../scripts/tasks.mjs).
