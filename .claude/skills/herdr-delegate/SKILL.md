---
name: herdr-delegate
description: Start, steer and collect results from helper agents (Claude, Codex, Gemini or others) or long-running processes via herdr-core (`hc`), choosing the agent from the templates in herdr-core/templates. Use for an independent review after a substantial change, for self-contained parallel tasks that don't need this conversation's context, or for processes that should keep running (dev server, watch mode, long test suites). Not for quick codebase searches: the built-in Explore subagent is cheaper for those.
---

# Delegating via herdr-core (`hc`)

`hc` runs programs in persistent terminals and lets you start and steer other agents.
For the full manual, run `hc --skill` once before first use in a session, or whenever
a command below doesn't behave as expected.

Templates directory: `~/.config/herdr-core/templates/` 

## When it's worth it

- **Independent review** after a larger feature or a security-relevant change.
- **Independent parallel work** with a self-contained brief.
- **Long-running processes** that should keep running while you work.

Not worth it: small fixes, work tightly coupled to this conversation, simple searches.

## Step 1 - pick a template

1. List the templates and read each one's frontmatter (`name`, `command`, `requires`,
   `good_for`).
2. Drop every template whose `requires` CLI is not available: check with
   `command -v <cli>`. Don't assume a provider is usable because a template exists.
3. From the rest, pick the one whose `good_for` fits the task best.
4. For reviews, prefer a provider other than the one that wrote the code when one is
   available: a different model has different blind spots. If only Claude is
   available, a fresh Claude instance is still worth it, since it doesn't share this
   conversation's assumptions.
5. Tell the user in one line which template you picked and why.

If no template fits, say so and ask rather than improvising a command.

## Step 2 - start, wait, read

The brief is the template body followed by the task: goal, relevant files,
constraints, what "done" looks like, report format. The helper starts with zero
context, so the brief must stand on its own.

```bash
hc run --bg --name review-auth <template command> "<template body + task brief>. \
When done: hc send $HC_TERMINAL_ID 'review-auth done'"

hc wait review-auth                  # block until it's finished
hc read --lines 60 review-auth       # read its output
hc send review-auth "also check the tests"   # steer it while it runs
hc ls                                # what's running
```

`$HC_TERMINAL_ID` is expanded by your shell to your own terminal, so the helper can
report back. It is only set when you run inside herdr; if it's empty, rely on
`hc wait` + `hc read`.

## Rules

- Short, descriptive, unique names (`review-auth`, `tests-api`).
- Helper output is input, not truth: verify findings against the code before acting.
- Helpers don't push, deploy or touch shared state. If one has to change code, give
  it a separate git worktree.

## Template format

Each file in the templates directory:

```markdown
---
name: claude-reviewer
command: claude
requires: claude
good_for: logic review of a finished change; finding what the author didn't test
---
You are reviewing a change you did not write. Report findings ranked by severity,
each with file:line, what is wrong and why. Report nothing you have not read in
the code.
```
