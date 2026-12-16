CREATE TABLE users (
  id          BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL UNIQUE,
  first_name  TEXT NOT NULL,
  timezone    TEXT NOT NULL DEFAULT 'Asia/Phnom_Penh',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per user: everything the user can customise.
CREATE TABLE subscriptions (
  user_id             BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  levels              TEXT[] NOT NULL DEFAULT '{Intern,"No experience",Junior}',
  categories          TEXT[] NOT NULL DEFAULT '{Software,"IT Support"}',
  locations           TEXT[] NOT NULL DEFAULT '{}',  -- empty = any location
  include_keywords    TEXT[] NOT NULL DEFAULT '{}',  -- empty = no requirement
  exclude_keywords    TEXT[] NOT NULL DEFAULT '{senior}',
  delivery_mode       TEXT NOT NULL DEFAULT 'digest' CHECK (delivery_mode IN ('digest', 'instant')),
  check_every_minutes INT NOT NULL DEFAULT 60,
  digest_time         TIME NOT NULL DEFAULT '07:30',
  quiet_from          TIME NOT NULL DEFAULT '22:00',
  quiet_to            TIME NOT NULL DEFAULT '06:30',
  daily_cap           INT NOT NULL DEFAULT 10,
  alerts_paused       BOOLEAN NOT NULL DEFAULT FALSE,
  disabled_source_ids BIGINT[] NOT NULL DEFAULT '{}',
  last_processed_at   TIMESTAMPTZ
);

-- Sources are shared by all users, so each site is scanned only once.
CREATE TABLE sources (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('html', 'telegram_channel')),
  url          TEXT NOT NULL UNIQUE,
  selectors    JSONB,  -- CSS selectors, only used by 'html' sources
  enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ok', 'failing')),
  last_scan_at TIMESTAMPTZ,
  last_error   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE jobs (
  id          BIGSERIAL PRIMARY KEY,
  source_id   BIGINT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  url         TEXT NOT NULL UNIQUE,         -- link to the original post
  dedupe_hash TEXT NOT NULL UNIQUE,         -- same title + company posted on two sites counts once
  title       TEXT NOT NULL,
  company     TEXT,
  location    TEXT,
  level       TEXT NOT NULL,
  category    TEXT NOT NULL,
  tags        TEXT[] NOT NULL DEFAULT '{}',
  description TEXT,
  posted_at   TIMESTAMPTZ,
  scraped_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX jobs_scraped_at_index ON jobs (scraped_at DESC);

-- Remembers what each user already received so nobody gets the same job twice.
CREATE TABLE deliveries (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id  BIGINT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);

CREATE TABLE saved_jobs (
  user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id   BIGINT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);
