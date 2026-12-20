# Haarstyle by Yasemin

One-page website with a small CMS for the hair salon "Haarstyle by Yasemin". The public
site and the CMS are in German. The owner edits four things in the CMS: news (Aktuelles),
team, prices and gallery. Everything else (address, phone, opening hours, legal texts,
hero photo) lives in the code and is changed by whoever maintains the server.

- Node.js 22, Fastify, server-rendered Eta templates, SQLite (better-sqlite3)
- Images: validated and resized with sharp, stored as WebP in three sizes
- No build step, no tracking, no cookies for visitors, no third-party requests
- Decisions: [docs/adr/](docs/adr/)

## Local setup

Requirements: Node.js 22.9 or newer, npm, git.

```bash
npm ci
cp .env.example .env
npm run set-password      # choose the admin username and password
npm run seed              # optional: load the mock content
npm run dev               # restarts on file changes
```

Open http://localhost:3000 for the website and http://localhost:3000/admin for the CMS.
If port 3000 is taken, set `PORT` and `SITE_URL` in `.env`.

Run the checks (lint and all tests) before every commit:

```bash
npm run verify
```

## Mock content

```bash
npm run seed          # load 4 news posts, 5 team members, 16 prices, 11 gallery photos
npm run seed:remove   # remove them again
```

Mock rows are marked in the database. `seed:remove` deletes exactly those rows and their
image files and leaves everything entered in the CMS alone, so it can be run after real
content has been added. A mock entry that was edited in the CMS counts as real content and
stays, and so does a mock price category that holds a real price. Running `seed` again
replaces the untouched mock entries without duplicating them; for an edited one, the
original mock version is added again next to it. The photos are
stock photos (see [CREDITS.md](CREDITS.md)); the team photos show models, not real staff.

## The admin login

There is one admin account. Username and password are set with:

```bash
npm run set-password
```

The script asks for a username and a password (at least 12 characters, typed twice,
not shown on screen), and writes the username and an argon2id hash of the password into
`.env`. The password itself is stored nowhere. Then restart the website
(`sudo systemctl restart haarstyle` on the server): the new password applies from the
restart on. Every restart ends all open logins, so after a password change nobody stays
logged in with the old one. The downside: after an update the owner logs in again.

Login protection: 5 login attempts within 15 minutes from one address (for IPv6: one /64
network) block further attempts from there for 15 minutes, even with the right password.
A successful login resets the count.

## Changing what the CMS does not cover

| What | Where |
| --- | --- |
| Address, phone, opening hours, Facebook and Instagram links | `src/salon.js` |
| Impressum and Datenschutzerklärung (placeholder texts!) | `src/views/public/impressum.eta`, `src/views/public/datenschutz.eta` |
| Hero texts | `src/views/public/index.eta` |
| Hero photo, logos | replace the file in `brand/`, then run `node scripts/brand-assets.js` |
| Colours, fonts, layout | `public/css/site.css` (website), `public/css/admin.css` (CMS) |

## Before going live

- [ ] Replace the placeholder texts in Impressum and Datenschutzerklärung with checked texts.
- [ ] `src/salon.js`: the real address, phone number and opening hours. The phone number in
      the code is a reserved fictional number and the street is made up.
- [ ] `src/salon.js`: the real Facebook and Instagram page addresses. They point to the
      homepages of Facebook and Instagram until then.
- [ ] Replace `brand/hero.jpg` with a photo from the salon and run `node scripts/brand-assets.js`.
- [ ] `npm run seed:remove`, then enter the real team, prices, news and photos in the CMS.
- [ ] `.env`: `NODE_ENV=production` and `SITE_URL` set to the real address.
- [ ] Set up the nightly backup and an off-site copy (see Backups).

## Deployment on a small VPS

Tested target: Debian 12 or Ubuntu 24.04, 1 GB RAM is enough. The app runs as a systemd
service on 127.0.0.1:3000; Caddy in front of it handles HTTPS and compression.

### 1. Server preparation (as root)

```bash
apt update && apt install -y git curl
# Node.js 22 LTS from NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
# Caddy: see https://caddyserver.com/docs/install#debian-ubuntu-raspbian
useradd --system --home /srv/haarstyle --shell /usr/sbin/nologin haarstyle
```

Point the domain's DNS A (and AAAA) record to the server.

### 2. Install the app

```bash
git clone <repository-url> /srv/haarstyle
cd /srv/haarstyle
npm ci --omit=dev
cp .env.example .env
nano .env            # NODE_ENV=production, SITE_URL=https://ihre-domain.de, PORT=3000
npm run set-password
mkdir -p data
chown -R haarstyle:haarstyle /srv/haarstyle
chmod 600 .env
```

`npm ci` must run on the server itself: better-sqlite3, sharp and argon2 contain
compiled parts for the server's system.

### 3. Service and web server

```bash
cp deploy/haarstyle.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now haarstyle
systemctl status haarstyle           # should say "active (running)"

cp deploy/Caddyfile /etc/caddy/Caddyfile
nano /etc/caddy/Caddyfile            # replace ihre-domain.de
systemctl reload caddy
```

Check https://ihre-domain.de and https://ihre-domain.de/admin. Logs:
`journalctl -u haarstyle -f`.

In production the session cookie is marked `Secure` and only works over HTTPS. The app
trusts the client address forwarded by a proxy only when the request comes from the same
machine (Caddy).

### 4. Updates

```bash
cd /srv/haarstyle
sudo -u haarstyle git pull
sudo -u haarstyle npm ci --omit=dev
systemctl restart haarstyle
```

## Backups

All content is in one directory, `data/`: the database `site.db` and the folder
`uploads/` with the images. The code can always be cloned again; `data/` and `.env`
cannot.

Create a backup (safe while the website is running):

```bash
npm run backup                         # -> backups/haarstyle-backup-<date>.tar.gz
npm run backup -- /var/backups/haarstyle
```

Nightly backup with 30 days of history. It runs as the app user, not as root:

```bash
mkdir -p /var/backups/haarstyle
chown haarstyle:haarstyle /var/backups/haarstyle
chmod 700 /var/backups/haarstyle
crontab -u haarstyle -e
```

```cron
15 3 * * * cd /srv/haarstyle && /usr/bin/node --env-file=.env scripts/backup.js /var/backups/haarstyle && find /var/backups/haarstyle -name 'haarstyle-backup-*.tar.gz' -mtime +30 -delete
```

Backup files are readable only by their owner and contain no login sessions, so a copied
backup cannot be used to open the CMS. After a restore, log in again.

A backup on the same server does not help if the server is lost. Copy the files to
another place regularly, for example from your own computer:

```bash
scp root@ihre-domain.de:/var/backups/haarstyle/haarstyle-backup-*.tar.gz ~/Backups/haarstyle/
```

Keep a copy of `.env` somewhere safe as well (it holds the login hash).

### Restore

```bash
systemctl stop haarstyle
cd /srv/haarstyle
mv data data-old
mkdir data
tar -xzf /var/backups/haarstyle/haarstyle-backup-<date>.tar.gz -C data
chown -R haarstyle:haarstyle data
systemctl start haarstyle
```

Try a restore once on a local copy, so it is known to work before it is needed.

## Security and privacy notes

- Admin password hashed with argon2id, never stored in plain text or in the code.
- Session cookie: HttpOnly, SameSite=Strict, Secure and `__Host-` prefixed in production;
  sessions are stored in the database and end on logout or after 7 days.
- Every form that changes data carries a CSRF token tied to the session.
- Uploads: the file type is decided by decoding the image (JPEG, PNG, WebP only, at most
  15 MB each, at most 20 per upload); the stored files are freshly encoded WebP without
  metadata (no EXIF, no GPS) with random names, kept in `data/uploads`, never executed and
  served only as images.
- Only form submissions are accepted as request bodies (no JSON).
- All text from the CMS is escaped; news text is plain text, no HTML.
- Content-Security-Policy allows only resources from the site itself.
- Fonts and images are self-hosted. Google Maps, Facebook and Instagram are plain links.
  No cookie banner is needed because the public site sets no cookies.
- The server log (journald) contains request lines with IP addresses. Limit how long it
  is kept, for example `MaxRetentionSec=14day` in `/etc/systemd/journald.conf`, and state
  that period in the Datenschutzerklärung.

## Project structure

```
brand/           logos and hero photo (sources)
deploy/          Caddyfile and systemd unit
docs/            STATE.md (current state), adr/ (decisions)
public/          CSS, JavaScript, fonts and generated images, served under /assets/
scripts/         set-password, seed, backup, brand-assets
seed/            mock content (data.js) and its photos
src/
  app.js         server setup, security headers, template rendering
  auth.js        login, sessions, CSRF, login rate limit
  content.js     database queries for news, team, prices, gallery
  images.js      upload validation and resizing
  salon.js       contact details and opening hours
  routes/        public pages and the CMS (routes/admin/)
  views/         templates (public/ and admin/)
test/            node:test suites, run with npm test
data/            database and uploads (created at runtime, not in git)
```
