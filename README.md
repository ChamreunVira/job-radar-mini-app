# Job Radar Portal

A Telegram bot and Mini App that collects internship and junior IT jobs from websites and Telegram channels, then sends them to students on a schedule each person chooses. There are help a lot of students that study in Cambodia uni make it easy way to find thire dream job with notification provide by telegram bot fasted notice.

## Table of Contents

- [Overview](#overview)
  - [Features](#features)
  - [How It Works](#how-it-works)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Configuration](#configuration)
  - [Running Locally](#running-locally)
  - [Local Telegram Setup](#local-telegram-setup)
- [Usage](#usage)
  - [Bot Commands](#bot-commands)
  - [Adding Sources](#adding-sources)
- [Deployment](#deployment)
  - [Telegram Serverless](#telegram-serverless)
- [Development](#development)
  - [Available Commands](#available-commands)
  - [Design Decisions](#design-decisions)
- [Known Limitations and Roadmap](#known-limitations-and-roadmap)

---

## Overview

### Features

- **Bot:** `/start`, `/jobs`, `/pause`, `/resume`, plus job alerts and morning digests.
- **Mini App:** job feed, job details with a link to the original post, filters, schedule and sources.
- **Many users:** every site is scanned once; each user has their own filters and schedule.

### How It Works

<p align="center">
  <img src="./architecture.svg" alt="Architecture diagram: websites and Telegram channels are scanned by scanSources into PostgreSQL; sendDueNotifications matches each user's filters and sends Telegram messages; the Express API serves the React Mini App" width="900">
</p>

## Project Structure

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
tgcloud/
  schema.js                   Telegram Serverless SQLite schema
  endpoints/                  Mini App backend functions
  handlers/                   Telegram update handlers
  tasks/                      scheduled scans, alerts and cleanup
  lib/                        Serverless-compatible domain and data code
```

Files named `*.test.ts` sit next to the code they test.

## Getting Started

### Prerequisites

- Node.js 20.6 or newer
- Docker (or any PostgreSQL 14+)

### Installation

```bash
npm install
docker compose up -d        # starts PostgreSQL
```

### Configuration

Copy the example environment file and fill it in:

```bash
cp server/.env.example server/.env
```

| Variable             | Description                                                             |
| -------------------- | ----------------------------------------------------------------------- |
| `TELEGRAM_BOT_TOKEN` | Bot token from [@BotFather](https://t.me/BotFather)                     |
| `MINI_APP_URL`       | Public HTTPS address of the Mini App                                    |
| `ADMIN_TELEGRAM_IDS` | Telegram user IDs allowed to add and remove sources                     |
| `ALLOW_DEV_AUTH`     | Set to `true` to use the web app in a normal browser during development |

> **Warning:** Never enable `ALLOW_DEV_AUTH` in production. Inside Telegram, the app is verified with Telegram's signature instead.

### Running Locally

```bash
npm run migrate             # create the database tables
npm run dev:server          # terminal 1
npm run dev:web             # terminal 2
```

To try the web app in a normal browser, set `ALLOW_DEV_AUTH=true` in `server/.env` and open <http://localhost:5173>.

### Local Telegram Setup

1. Talk to [@BotFather](https://t.me/BotFather), send `/newbot` and copy the token into `TELEGRAM_BOT_TOKEN`.
2. Set `MINI_APP_URL` to your deployed HTTPS Mini App URL. The startup script defaults to `https://job-radar-portal.vercel.app`; set `MINI_APP_URL` in your shell to override it.
3. Put your own Telegram ID in `ADMIN_TELEGRAM_IDS` (ask [@userinfobot](https://t.me/userinfobot)). Admins can add and remove sources.

## Usage

### Bot Commands

| Command   | Description                         |
| --------- | ----------------------------------- |
| `/start`  | Start the bot and open the Mini App |
| `/jobs`   | Show the latest matching jobs       |
| `/pause`  | Pause alerts and digests            |
| `/resume` | Resume alerts and digests           |

### Adding Sources

#### Telegram channel

In the **Sources** tab, paste `t.me/channel_name`. It works immediately for public channels.

#### Website

Paste the link of the page that lists jobs. The scraper needs to know where things are on the page, so the source shows **Needs setup** until you give it CSS selectors.

To find them, open the site in your browser, right-click a job, choose _Inspect_, and locate the selectors.

- **Starter sites:** Khmer24 Jobs, BongThom Jobs and CamHR Jobs are added by database migrations. BongThom and CamHR are configured for JavaScript rendering. Khmer24 currently shows a Cloudflare verification page to the scraper, so it remains unconfigured until the site permits automated access.
- **Configure selectors:** admins can open **Set up website selectors** under any website in the Sources tab. Tailwind utility classes are regular HTML classes and work in CSS selectors; prefer stable class combinations or attributes over styling-only classes. Turn on **Run page JavaScript before scraping** for client-rendered listings. Use **Test selectors** to check the live page and preview up to three matches before saving. The API also accepts a `PATCH /api/sources/:id` request with a `selectors` object.
- **Local PostgreSQL backend:** run SQL such as the following:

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

| Selector      | Required | Purpose                                                                                    |
| ------------- | -------- | ------------------------------------------------------------------------------------------ |
| `listItem`    | Yes      | Each job entry on the listing page                                                         |
| `title`       | Yes      | Job title                                                                                  |
| `link`        | Yes      | Link to the job's own page                                                                 |
| `company`     | No       | Company name                                                                               |
| `location`    | No       | Job location                                                                               |
| `description` | No       | Selector on the job's own page; enables the duties, requirements and how-to-apply sections |

When a site changes its design, the scan fails with a clear message (shown as **Retrying** in the app). Update and test the selectors; no code change is needed. JavaScript rendering uses headless Chromium and still checks the listing URL against `robots.txt` before loading it. Some sites may block automated requests with an access challenge; the scraper does not bypass those challenges.

> **Note:** Check each site's terms of use and `robots.txt`, keep the scan interval polite, and always keep the link to the original post.

## Deployment

### Vercel Frontend and EC2 Backend

The root `vercel.json` builds the Vite app from `web/`, serves its SPA entry point, and proxies `/api/*` to `https://job-api.chamreunvira.me/api/*`. Keep the Vercel project root set to this repository; Vercel reads the build output and rewrite settings from that file.

### EC2 Backend CI/CD

The `Backend CI/CD` workflow runs the server tests and TypeScript build for pull requests and pushes that change backend files. A push to `main` deploys a versioned backend release to `/var/www/job-portal`, applies pending database migrations, restarts `job-alert-bot` under PM2, and checks that the API responds. The EC2 `.env` stays on the instance.

The backend runtime requires Node.js `^22.17`, `^24`, or `>=26` because the JavaScript-rendered scraper uses `@sparticuz/chromium`. Deployment checks `/usr/bin/node` and stops with an actionable error if the host runtime is unsupported.

Add the repository Actions secret `EC2_SSH_KEY` with the EC2 private key. You can set it with `gh secret set EC2_SSH_KEY < /path/to/key-aws.perm`, or add it under **Settings → Secrets and variables → Actions** on GitHub. The host, user, and pinned EC2 host keys are kept in the workflow/repository configuration.

### Telegram Serverless

The `tgcloud/` folder is the production backend port. It replaces the Express process, long polling, PostgreSQL connection and process timers with Telegram Serverless endpoints, handlers, its built-in SQLite database, and scheduled tasks. The Express backend remains available for local development.

1. Enable **Serverless** for your bot in [@BotFather](https://t.me/BotFather), then get its separate CLI access token from **Serverless → CLI Access**.
2. Add your numeric Telegram user ID to `ADMIN_TELEGRAM_IDS` in `tgcloud/lib/config.js` before deploying. The list controls who can add or remove shared sources.
3. Sign in with `npm run telegram:login` and the Serverless CLI access token. This is **not** the bot API token in `server/.env`.
4. Build and deploy with `npm run deploy:telegram`.
5. Apply the database schema with `npm run telegram:migrate`, then review and confirm the migration.
6. Use the URL printed by `push` in BotFather's **Main Mini App** or **Menu Button** settings. Open the Mini App from Telegram; local Express credentials are not used there.

**Good to know:**

- The first deploy creates a fresh Telegram Serverless database. Existing PostgreSQL records are not copied automatically.
- Admins configure website selectors in the **Sources** tab. Saving selectors clears the setup error and puts that source back into the scan queue.
- The website scraper supports common tag, class, ID, attribute and descendant selectors. It does not include Cheerio's full CSS selector engine because Serverless modules cannot load npm packages.
- A Telegram channel source can be scanned from its public web preview.

## Development

### Available Commands

| Command                   | What it does                                                              |
| ------------------------- | ------------------------------------------------------------------------- |
| `npm test`                | Unit tests (pure logic, no database needed)                               |
| `npm run typecheck`       | TypeScript check for server and web                                       |
| `npm run smoke -w server` | End-to-end check; needs the database from `.env` and **wipes its tables** |
| `npm run build`           | Builds the web app and the server                                         |
| `npm start -w server`     | Runs the built server (it also serves the built web app)                  |

### Design Decisions

Why the code looks the way it does:

- **Pure functions for rules.** Classifying a job, matching filters, deciding "is it time to notify" and checking Telegram's signature take plain inputs and return plain outputs, so they are fully unit tested without a database or network.
- **Scrapers are replaceable.** Every scraper implements `SourceScraper`. A new kind of source is one new class plus one line in `createScraper.ts`.
- **Selectors are data.** Site layouts live in the database, not in code.
- **Failures are visible.** A scan that finds zero jobs counts as a failure and is shown to users, so the app never silently goes stale.
- **No duplicate messages.** `deliveries` records what each user received; the same job from two sites is merged by a title + company hash.
- **Validated edges.** Environment variables, API bodies and Telegram data are checked with zod or HMAC before use.
- **Polite scraping.** Own user agent, `robots.txt`, timeouts, pauses between requests, and a cap on new jobs per scan.

## Known Limitations and Roadmap

**Limitations**

- Matching runs in JavaScript over the last 300 jobs. That is fine for thousands of jobs; move the filters into SQL if you grow far beyond that.
- The local Express backend uses long polling. Telegram Serverless handles Telegram updates through its own handlers.
- Telegram Serverless has no foreign key enforcement or automatic task retries. The port explicitly deletes related rows and records deliveries only after Telegram accepts a message.
- The Serverless HTML parser supports common CSS selector forms, not every selector Cheerio accepts. Review selectors after moving sources.

**Next steps**

- The Mini App is English only. Add i18n (Khmer); all texts live in `web/src/components`.
