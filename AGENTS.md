# AGENTS.md

@docs/STATE.md

When a piece of work is done or the session has run long, suggest `/save` to the user.

## Working principles

**Less is more.** Add nothing that no real, observed behaviour needs. Before adding
code, ask which behaviour breaks without it and whether a mechanism already exists.
Don't build defences for invented scenarios: mention the risk in one sentence instead.

**Facts only.** Don't state a cause or mechanism you haven't read: in the code, the
dependency's source, the docs, a log or a request you actually made. If you are
inferring, say so.

**Verify, don't trust.** A bug report describes what someone saw, not why it happened.
Agent reports (subagents, delegated agents) overstate and mark inferences as verified. A green
test suite only proves what somebody asserted. Be hardest on your own negative claims
("unreachable", "already covered", "can't happen"): believing one ends an investigation.

**Ask only what the system can't tell you.** Check the repo and the shell first. Ask
when two readings lead to materially different work, with the options and a
recommendation.

## How work ships

- Settled decisions live in `docs/adr/`. Follow them; to change one, write a new ADR
  that supersedes it. Never silently re-decide.
- Write the test first and watch it fail. A test you never saw fail proves nothing.
- Run the full verify command (see Project) before every commit. Never remove or
  weaken a check to make it pass.
- Substantial changes get two independent reviews before merge: a logic and a security review.
  Use the `herdr-delegate` skill for delegating or the `security-reviewer` agent for small checks. 
- After merging, check the running result, not just the pipeline.

## Writing

Plain language. No emoji. No en or em dashes: use a hyphen or a colon. Comments explain
a decision that is not obvious from the code, never restate what the line says.

## Project

Build a modern, premium website with a small custom CMS for a German hair salon called "Haarstyle by Yasemin".

Verify command: `npm run verify` (lint and the full test suite). Run it before every commit.

## Before you start
Propose a tech stack and project structure suitable for hosting on a small VPS. Present the plan and wait for my approval before writing code.

## Language
All public content and the entire CMS interface must be in German.

## Public website (one-page layout with smooth navigation, mobile first)
1. **Aktuelles** – news and general information (managed via CMS), newest first
2. **Team** – team members with photo, name, role and a short text (managed via CMS)
3. **Preise** – price list grouped by category (e.g. Damen, Herren, Farbe). (managed via CMS)
4. **Galerie** – photos of our work (managed via CMS), responsive grid with lightbox
5. **Kontakt** – address (google maps link), phone (click-to-call), opening hours, links to Facebook and Instagram. [Address/phone/hours/links: ... / placeholders]
6. Footer with **Impressum** and **Datenschutzerklärung** pages (placeholder text I will replace)

No online booking.

## CMS
Target users are non-technical. Keep it as simple as possible: large buttons, clear labels, confirmation before deleting, no features beyond the following:
- **News:** create, edit, delete (fields: title, text, date, optional image)
- **Team:** add, edit, remove members (fields: name, role, photo, short description), change order
-**Prices**: add, edit and remove prices  
- **Gallery:** upload and delete photos, change order, optional alt text
Uploaded images must be validated (type and size) and automatically resized/compressed for web use.
Everything else is not editable via the CMS.

## Authentication & security
- Single admin account; credentials set via environment variables or a setup script, never hardcoded
- Passwords hashed with argon2 or bcrypt
- Secure, HttpOnly, SameSite session cookies; CSRF protection; rate limiting on login
- Uploads stored outside executable paths; only image types accepted

## Legal / GDPR (Germany)
- Self-host all fonts and assets; no Google Fonts CDN or other third-party requests
- No tracking, no analytics, no external embeds, so no cookie banner is needed
- Link to Google Maps instead of embedding it

## Brand & design
Assets in /brand:
- logo-text.svg: logo with salon name, use in header/hero
- logo.svg: logo only, use where space is limited (e.g. mobile nav, footer)
- favicon.svg: favicon
Accent color: #571127 (deep bordeaux). Build a matching palette.
Target audience is mostly female. The look should feel elegant, modern and premium: high-quality image presentation, subtle animations. Ensure WCAG AA contrast.

## SEO & quality
- Semantic HTML, meta tags, Open Graph, schema.org HairSalon structured data
- Good Lighthouse scores (performance, accessibility, SEO)

## Deliverables
- Working project with a README (in German or English) covering local setup, deployment, setting the admin password, and backing up content and images

## Mock data
Except for the logos, fill the website with realistic, fictional German mock data so the design can be evaluated:
- 3–4 news posts, 4–5 team members, a complete price list (3–4 categories), 8–12 gallery images
- Fictional but plausible contact details and opening hours (no real address or phone number)
- Images: download freely licensed photos (e.g. Unsplash/Pexels) into the project and list their sources and licenses in a CREDITS file. Never hotlink external images. If downloading is not possible, create tasteful generated placeholders instead.
- Provide the mock data as a seed script, so it can be loaded and removed with a single command (documented in the README), leaving an empty CMS for real content.

## Tools & verification
Available: Node.js, npm, git, a browser via Chrome integration, Lighthouse (npx lighthouse).
- Commit to git after each completed milestone.
- After building each section, render it in the browser at 375px, 768px and 1440px width, take screenshots, check the console for errors, and fix any visual or functional issues before moving on.
- Test the full CMS flow in the browser: login, create/edit/delete news, team members, prices, upload and reorder photos, and confirm changes appear on the public site.
- Before finishing, run Lighthouse on the public site and fix issues until performance, accessibility and SEO are all ≥ 90.
- Work autonomously after the plan is approved. Only stop to ask if something is genuinely blocked.
