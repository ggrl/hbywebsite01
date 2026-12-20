# 0004 Mock content is marked per row; an edit makes it real

Date: 2026-12-20. Status: accepted.

## Context

The brief asks for mock data that can be loaded and removed with one command, leaving
an empty CMS for real content. The owner may start by editing mock entries instead of
retyping them (for example the price list).

## Decision

- Every content table has a `seed` column. `npm run seed` inserts rows with `seed = 1`;
  `npm run seed:remove` deletes exactly those rows and their image files (src/seed.js).
- Every update in src/content.js sets `seed = 0`: an entry edited in the CMS is real
  content and survives `seed:remove`. Reordering does not count as an edit.
- A mock price category that holds a real price is kept; re-seeding reuses a category
  of the same name instead of creating a second one.

## Alternatives considered

- Wiping all content on `seed:remove`: simple, but destroys real content entered after
  seeding.
- Keeping edited mock rows marked as mock: `seed:remove` would delete the owner's edits
  and uploaded photos (logic review finding).

## Consequences

- Re-seeding after an edit adds the original mock entry again next to the edited one.
