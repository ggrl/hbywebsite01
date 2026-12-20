# 0003 Every server start ends all CMS sessions

Date: 2026-12-20. Status: accepted.

## Context

The admin password hash is read from `.env` once, when the server starts. After
`npm run set-password` the old password keeps working until the restart, and a login
made in that gap would survive the restart (logic review finding). Sessions live in
SQLite and would otherwise last up to 7 days.

## Decision

`createAuth()` (src/auth.js) deletes all rows from `sessions` when the server starts.
The restart that activates a new password therefore also ends every login made with
the old one. set-password does not touch the database.

## Alternatives considered

- Tie each session to a fingerprint of the password hash it was created under: keeps
  sessions across normal restarts, but needs a schema change and more code.
- Re-read `.env` on every login: the new password would apply at once, but the server
  would depend on a file it otherwise reads only at startup.

## Consequences

- Every restart logs the CMS user out: updates, crashes with auto-restart, and every
  `node --watch` reload during development.
- Do not remove the deletion to make restarts more convenient without replacing it with
  one of the alternatives above.
