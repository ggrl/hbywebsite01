# Project state - 2026-12-20

## Working on
First complete version of website and CMS, merged into `main` (fast-forward to be35eea)
on 2026-12-20. Not pushed to origin.

## Verified
- `npm run verify` -> eslint clean, 90/90 tests pass (at the STATE.md commit).
- Headless Chrome (system Chrome via puppeteer-core from the session scratchpad, not a
  project dependency): every public and admin page at 375/768/1440 px without console
  errors or horizontal overflow; scripted CMS flow (create, edit, validate, reorder,
  delete in all four areas, multi-upload, logout) and its result on the public page.
- Lighthouse 13.9.1, seeded home: mobile 98/100/100/100, desktop 100/100/100/100
  (perf/a11y/best practices/SEO). Admin pages: accessibility 100.
- Logic and security reviews: NO-SHIP, fixed in b8b80e6, then SHIP. UX review fixed.
- After the merge, on `main`: verify 90/90; dev server serves /, /impressum,
  /datenschutz, /sitemap.xml, /robots.txt, /admin/anmelden (200) and 404 for unknown
  paths; home, admin dashboard and gallery admin without console errors.

## Not verified
- Never viewed in the user's own Chrome: the Claude in Chrome extension was not connected.
- Deployment (deploy/, README "Deployment") never run on a real VPS or behind Caddy.
- Backup restore only exercised in test/backup.test.js; the cron line never ran.
- Real phones: iOS Safari upload of HEIC photos (sharp rejects HEIC) untested.

## Unfinished / next step
- Push `main` to origin when the owner says so (not asked for yet).
- Open question to owner: manual order for prices inside a category (not in the brief,
  ADR 0002 says no).
- Before launch: checklist "Before going live" in README.md.

## Known issues & surprises
- Port 3000 on this machine is taken by another app; the local `.env` uses PORT=4310.
- Someone sharing the owner's IP can lock her out of the login for 15 minutes.
- Many-source brute force is only slowed by argon2 and the password length.
- A partly failed gallery upload answers 400; reloading re-posts the accepted photos.
- public/js/admin.js: after an aborted send the button stays disabled until reload.
- Unsplash (bot challenge) and the Pexels search (403) block automated downloads; mock
  photos come from Burst, see CREDITS.md.
- Every restart logs the CMS user out, by design (ADR 0003).
