#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$ROOT_DIR/server/.env"
PORT="${PORT:-3000}"
MINI_APP_URL="${MINI_APP_URL:-https://job-radar-portal.vercel.app}"

for command in npm docker; do
  if ! command -v "$command" >/dev/null 2>&1; then
    printf 'Missing required command: %s\n' "$command" >&2
    exit 1
  fi
done

if [[ ! -f "$ENV_FILE" ]]; then
  printf 'Create %s from server/.env.example and add your Telegram bot token first.\n' "$ENV_FILE" >&2
  exit 1
fi

if ! grep -Eq '^TELEGRAM_BOT_TOKEN=.+$' "$ENV_FILE"; then
  printf 'Set TELEGRAM_BOT_TOKEN in %s first.\n' "$ENV_FILE" >&2
  exit 1
fi

cd "$ROOT_DIR"
printf 'Starting PostgreSQL...\n'
docker compose up -d database

printf 'Building the Mini App and server...\n'
npm run build

export MINI_APP_URL PORT
printf 'Mini App URL: %s\n' "$MINI_APP_URL"
printf 'Running database migrations...\n'
npm run migrate

printf 'Starting Telegram bot and Mini App server. Press Ctrl+C to stop.\n'
npm run dev:server
