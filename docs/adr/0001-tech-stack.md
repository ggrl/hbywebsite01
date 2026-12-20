# 0001 Tech stack: Fastify, SQLite, server-rendered pages

Date: 2026-12-20. Status: accepted.

## Context

A one-page website plus a small CMS (news, team, prices, gallery) for one salon,
hosted on a small VPS. One admin user, a few hundred visitors a day at most. The
operator is not technical, so deployment and backup must stay simple.

## Decision

- Node.js 22 LTS, plain JavaScript (ES modules), no front-end build step.
- Fastify as the web server, Eta templates rendered on the server with auto-escaping.
- SQLite via better-sqlite3: one database file.
- sharp for image validation and resizing, argon2id for the admin password.
- Hand-written CSS and a small amount of plain JavaScript; self-hosted fonts.
- All runtime data (database and uploaded images) lives in one `data/` directory,
  which is the only thing to back up.
- Hosting: a systemd service behind Caddy (automatic HTTPS). No Docker.

## Alternatives considered

- Next.js or Astro: a build pipeline and client-side JavaScript that a single page
  and four CRUD screens do not need.
- WordPress: PHP, plugins and a large attack surface to patch for a tiny feature set.
- Docker: adds a layer to operate on a single small server without a real gain.

## Consequences

- No framework conventions to lean on: the project structure in the README is the map.
- better-sqlite3, sharp and argon2 ship native binaries; `npm ci` on the server must
  run on the same OS and CPU architecture as production.
