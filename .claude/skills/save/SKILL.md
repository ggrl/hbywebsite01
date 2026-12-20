---
name: save
description: Update docs/STATE.md with the verified current state of the project so the next session can continue, and commit finished work. Run after finishing a piece of work, before ending a session, or when the conversation has grown long and muddled.
disable-model-invocation: true
---

# /save - hand over to the next session

The next session starts with no memory of this one. It loads `docs/STATE.md`
(imported in CLAUDE.md) and trusts it without checking. So that file must be
**current, short and true**.

When a conversation has run long and lost the thread: save, start fresh, and let
STATE.md reload the context. That is cheaper than struggling on.

## Step 1 - verify before you write anything down

```bash
git status --short
git log --oneline -5
# then the project's verify command (see CLAUDE.md)
```

**Only write down what you can point at.** If you did not run a check, do not say it
passed. A failing test goes in the note - a note that records only successes teaches
the next session a lie, and it will act on it.

## Step 2 - overwrite `docs/STATE.md`

Replace the whole file. It describes the project **now**, not its history - the
history lives in git. Carry over items from the old file that are still true, drop
the ones that are resolved. Keep it under ~40 lines.

```markdown
# Project state - <date>

## Working on
<one or two sentences>

## Verified
- <command> -> <result>

## Not verified
- <what, and why not>

## Unfinished / next step
- <concrete next action, naming the files>

## Known issues & surprises
- <things noticed but deliberately not fixed>
```

"Not verified" is the section people skip and the one that matters most. "The checks
pass but nobody has opened this in a browser" is worth more to the next session than
three paragraphs of description.

## Step 3 - if a decision was made, record it separately

A decision is a ruling you would otherwise re-litigate in three weeks: a choice
between two designs, a rule about how something works, something ruled out on purpose.

Those go in `docs/adr/` as their own short file - context, decision, alternatives
considered, consequences. **A decision that lives only in a state file gets
overwritten, and then quietly re-decided differently.**

## Step 4 - commit finished work

The commit message is now the history, so put the *why* there, not just the what.

```bash
git switch -c <branch-name>   # only if you are still on the main branch
git add <the specific files>  # never `git add -A`
git commit -m "<what changed and why>"
```

Commit STATE.md together with the work it describes. Do not commit half-finished work
just to have saved - leave it uncommitted and say so under "Unfinished".

## What this skill may NOT do

- Push, publish or deploy. Those are the user's decision, not a side effect of saving.
- Report work as done that was not verified.
- Quietly fix something noticed on the way. Write it under "Known issues" and leave it.
