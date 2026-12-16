# Job Alert Bot

A Telegram bot and Mini App that collects internship and junior IT jobs from websites and Telegram channels,
then sends them to students on a schedule each person chooses.

- **Bot:** `/start`, `/jobs`, `/pause`, `/resume`, plus job alerts and morning digests.
- **Mini App:** job feed, job details with a link to the original post, filters, schedule and sources.
- **Many users:** every site is scanned once; each user has their own filters and schedule.

## How it works

```
 websites / Telegram channels
            │  (scraped every 15 min, politely, obeying robots.txt)
            ▼
   ┌─────────────────┐   classify level + category   ┌────────────────┐
   │  scanSources    │ ────────────────────────────▶ │   PostgreSQL   │
   └─────────────────┘                               └───────┬────────┘
                                                             │
   ┌──────────────────────┐   match each user's filters      │
   │ sendDueNotifications │ ◀────────────────────────────────┤
   └──────────┬───────────┘                                  │
              ▼                                              ▼
       Telegram messages                        Express API  ◀──▶  Mini App (React)
```

## Folder guide

```
server/
  migrations/                 SQL files that create the tables
  scripts/smoke-test.ts       end-to-end check against a real database
  src/
    index.ts                  starts API, bot and scheduler
    config.ts  db.ts          settings and database access
    types.ts                  the shared vocabulary (Job, Source, Subscription ...)
    scheduler.ts              runs the repeating tasks
    modules/
      jobs/                   classify, match, parse description, repository
      sources/                scrapers, robots.txt, scanning, repository
      notifications/          schedule rules, message format, sending
      users/                  users and their settings
    http/                     Express app, auth, routes, validation
    telegram/                 bot commands and Mini App signature check
web/
  src/components/             one file per screen or control
  src/hooks/                  data loading and settings state
  src/lib/                    API client, types, small helpers
```

Files named `*.test.ts` sit next to the code they test.

## Quick start

You need Node.js 20.6 or newer and Docker (or any PostgreSQL 14+).

1. `npm install`
2. `docker compose up -d` (starts PostgreSQL)
3. `cp server/.env.example server/.env` and fill it in (see "Telegram setup" below)
4. `npm run migrate`
5. `npm run dev:server` in one terminal and `npm run dev:web` in another

To try the web app in a normal browser, set `ALLOW_DEV_AUTH=true` in `server/.env` and open http://localhost:5173.
**Never enable this in production.** Inside Telegram the app is verified with Telegram's signature instead.

### Telegram setup

1. Talk to [@BotFather](https://t.me/BotFather), send `/newbot` and copy the token into `TELEGRAM_BOT_TOKEN`.
2. Copy `server/.env.example` to `server/.env`, fill in `TELEGRAM_BOT_TOKEN`, then run `./start-mini-app.sh`. The script starts PostgreSQL, builds the Mini App, opens a temporary HTTPS tunnel, runs migrations, and starts the bot and server. It prints the Mini App URL when ready.

   You need Docker and `cloudflared` installed. Set `PORT` in your shell if you want to use a port other than `3000`.

   To start the pieces manually, Mini Apps need a public HTTPS address. For local testing:
   - Run `npm run build` once so the backend can serve the Mini App files.
   - Start a temporary tunnel with `cloudflared tunnel --url http://localhost:3000` and leave that terminal open.
   - Copy the `https://....trycloudflare.com` address printed by cloudflared into `MINI_APP_URL` in `server/.env`.
   - Start or restart the backend with `npm run dev:server`. It reads `MINI_APP_URL` at startup and sets the bot's
     Mini App menu button to that address.
   - Open the bot in Telegram and send `/start`.

   The tunnel URL only works while both the tunnel and backend are running. A new temporary tunnel can get a new
   address; update `MINI_APP_URL` and restart the backend whenever that happens. This is for local testing, not a
   permanent deployment.
3. Put your own Telegram id in `ADMIN_TELEGRAM_IDS` (ask [@userinfobot](https://t.me/userinfobot)). Admins can add and remove sources.

## Adding sources

**Telegram channel:** in the Sources tab paste `t.me/channel_name`. It works immediately for public channels.

**Website:** paste the link of the page that lists jobs. The scraper then needs to know where things are on the page,
so the source shows **Needs setup** until you give it CSS selectors. Open the site in your browser,
right-click a job, choose *Inspect* and find the selectors, then run:

```sql
UPDATE sources SET status = 'pending', selectors = '{
  "listItem":    ".job-card",
  "title":       ".job-card h3",
  "link":        ".job-card a",
  "company":     ".company-name",
  "location":    ".job-location",
  "description": ".job-description"
}' WHERE name = 'example.com';
```

Only `listItem`, `title` and `link` are required. `description` is the selector on the job's own page; it enables the
duties, requirements and how-to-apply sections. When a site changes its design the scan fails with a clear message
(shown as **Retrying** in the app), and you only update the selectors. No code change is needed.

> I could not check the live layout of Khmer24, BongThom or CamHR, so no selectors for them are included.
> Check each site's terms of use and robots.txt, keep the scan interval polite, and always keep the link to the original post.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests (pure logic, no database needed) |
| `npm run typecheck` | TypeScript check for server and web |
| `npm run smoke -w server` | End-to-end check; needs the database from `.env` and **wipes its tables** |
| `npm run build` | Builds the web app and the server |
| `npm start -w server` | Runs the built server (it also serves the built web app) |

## Design decisions (why the code looks like this)

- **Pure functions for rules.** Classifying a job, matching filters, deciding "is it time to notify" and checking Telegram's
  signature take plain inputs and return plain outputs, so they are fully unit tested without a database or network.
- **Scrapers are replaceable.** Every scraper implements `SourceScraper`. A new kind of source is one new class plus one line in `createScraper.ts`.
- **Selectors are data.** Site layouts live in the database, not in code.
- **Failures are visible.** A scan that finds zero jobs counts as a failure and is shown to users, so the app never silently goes stale.
- **No duplicate messages.** `deliveries` records what each user received; the same job from two sites is merged by a title + company hash.
- **Validated edges.** Environment variables, API bodies and Telegram data are checked with zod or HMAC before use.
- **Polite scraping.** Own user agent, robots.txt, timeouts, pauses between requests, and a cap on new jobs per scan.

## Known limits and next steps

- Matching runs in JavaScript over the last 300 jobs. That is fine for thousands of jobs; move the filters into SQL if you grow far beyond that.
- The bot uses long polling. Switch to webhooks if you deploy to a platform that sleeps idle servers.
- The Mini App is English only. Add i18n (Khmer) next; all texts live in `web/src/components`.
- Selectors can only be edited with SQL for now; a small admin form in the Sources tab would be a good next feature.
