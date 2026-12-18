#!/usr/bin/env bash
set -Eeuo pipefail

readonly PROJECT_ROOT="/var/www/job-portal"
readonly SERVER_DIR="$PROJECT_ROOT/server"
readonly RELEASES_DIR="$PROJECT_ROOT/releases"

release_id="${1:?Usage: deploy-backend-ec2.sh <commit-sha> <archive-path>}"
archive="${2:?Usage: deploy-backend-ec2.sh <commit-sha> <archive-path>}"
script_path="$(readlink -f "$0")"

if [[ ! "$release_id" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Invalid release id: expected a full Git commit SHA." >&2
  exit 2
fi
if [[ ! -f "$archive" ]]; then
  echo "Backend archive not found: $archive" >&2
  exit 2
fi

release_dir="$RELEASES_DIR/$release_id"
previous_release="$(readlink -f "$PROJECT_ROOT/current" 2>/dev/null || true)"
switched=0

rollback_on_error() {
  local status=$?
  if (( status != 0 && switched == 1 )); then
    echo "Deployment failed; restoring the previous backend." >&2
    if [[ -n "$previous_release" && -d "$previous_release" ]]; then
      ln -sfn "$previous_release" "$PROJECT_ROOT/current.rollback"
      mv -Tf "$PROJECT_ROOT/current.rollback" "$PROJECT_ROOT/current"
      pm2 delete job-alert-bot >/dev/null 2>&1 || true
      pm2 start "$PROJECT_ROOT/ecosystem.config.cjs" --update-env || true
    else
      rm -f "$PROJECT_ROOT/current"
      pm2 delete job-alert-bot >/dev/null 2>&1 || true
      if [[ -f "$SERVER_DIR/dist/index.js" ]]; then
        pm2 start "$SERVER_DIR/dist/index.js" \
          --name job-alert-bot \
          --cwd "$SERVER_DIR" \
          --node-args="--env-file=$SERVER_DIR/.env" || true
      fi
    fi
    pm2 save || true
  fi
  rm -f "$archive" "$script_path"
  exit "$status"
}
trap rollback_on_error EXIT

mkdir -p "$RELEASES_DIR" "$release_dir"
tar -xzf "$archive" -C "$release_dir"
test -f "$release_dir/server/dist/index.js"
test -f "$release_dir/server/dist/migrate.js"

node_version="$(node -p 'process.versions.node')"
if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit((major === 22 && minor >= 17) || major === 24 || major >= 26 ? 0 : 1)'; then
  echo "Unsupported Node.js $node_version. @sparticuz/chromium supports Node.js ^22.17, ^24, or >=26; upgrade /usr/bin/node before deploying." >&2
  exit 1
fi

install -m 0644 "$release_dir/package.json" "$PROJECT_ROOT/package.json"
install -m 0644 "$release_dir/package-lock.json" "$PROJECT_ROOT/package-lock.json"
install -m 0644 "$release_dir/server/package.json" "$SERVER_DIR/package.json"
npm ci --prefix "$PROJECT_ROOT" --omit=dev --workspace=server --include-workspace-root=false --install-strategy=hoisted --no-audit --no-fund

ln -sfn "$PROJECT_ROOT/node_modules" "$release_dir/server/node_modules"
install -m 0644 "$release_dir/deploy/ecosystem.config.cjs" "$PROJECT_ROOT/ecosystem.config.cjs"

if ! (cd "$release_dir/server" && node --input-type=module -e 'await import("@sparticuz/chromium"); await import("puppeteer-core")'); then
  echo "The release cannot resolve its Chromium scraper dependencies from $release_dir/server." >&2
  exit 1
fi

node --env-file="$SERVER_DIR/.env" "$release_dir/server/dist/migrate.js"

ln -sfn "$release_dir" "$PROJECT_ROOT/current.next"
mv -Tf "$PROJECT_ROOT/current.next" "$PROJECT_ROOT/current"
switched=1

pm2 delete job-alert-bot >/dev/null 2>&1 || true
pm2 start "$PROJECT_ROOT/ecosystem.config.cjs" --update-env
pm2 save

status=""
for _ in {1..15}; do
  status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/api/me || true)"
  [[ "$status" == "401" ]] && break
  sleep 2
done
if [[ "$status" != "401" ]]; then
  echo "Backend health check failed: expected HTTP 401, received ${status:-no response}." >&2
  pm2 logs job-alert-bot --lines 30 --nostream >&2 || true
  exit 1
fi

switched=0
rm -f "$archive" "$script_path"
find "$RELEASES_DIR" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' \
  | sort -rn \
  | awk 'NR > 5 { sub(/^[^ ]+ /, ""); print }' \
  | while IFS= read -r old_release; do
      [[ "$old_release" == "$release_dir" ]] || rm -rf -- "$old_release"
    done

echo "Backend $release_id deployed and healthy under PM2."
