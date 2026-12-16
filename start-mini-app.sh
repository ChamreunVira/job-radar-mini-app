#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$ROOT_DIR/server/.env"
PORT="${PORT:-3000}"
TUNNEL_LOG="$(mktemp)"
TUNNEL_PID=""

cleanup() {
  if [[ -n "$TUNNEL_PID" ]]; then
    kill "$TUNNEL_PID" 2>/dev/null || true
    wait "$TUNNEL_PID" 2>/dev/null || true
  fi
  rm -f "$TUNNEL_LOG"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

for command in npm docker cloudflared; do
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

printf 'Starting temporary HTTPS tunnel...\n'
cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" >"$TUNNEL_LOG" 2>&1 &
TUNNEL_PID=$!

MINI_APP_URL=""
for _ in $(seq 1 60); do
  MINI_APP_URL="$(sed -nE 's#.*(https://[[:alnum:]-]+\.trycloudflare\.com).*#\1#p' "$TUNNEL_LOG" | head -n 1)"
  [[ -n "$MINI_APP_URL" ]] && break
  if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    cat "$TUNNEL_LOG" >&2
    printf 'Cloudflare tunnel exited before it provided a URL.\n' >&2
    exit 1
  fi
  sleep 1
done

if [[ -z "$MINI_APP_URL" ]]; then
  cat "$TUNNEL_LOG" >&2
  printf 'Timed out waiting for the Cloudflare HTTPS URL.\n' >&2
  exit 1
fi

export MINI_APP_URL PORT
printf 'Mini App URL: %s\n' "$MINI_APP_URL"
printf 'Running database migrations...\n'
npm run migrate

printf 'Starting Telegram bot and Mini App server. Press Ctrl+C to stop.\n'
npm run dev:server
