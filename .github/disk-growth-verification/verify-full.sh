
#!/usr/bin/env bash
set -euo pipefail
cd "$1"
export TMPDIR="$2/os-temp"
mkdir -p "$TMPDIR"
proxy=http://127.0.0.1:19285
export HTTPS_PROXY="$proxy" HTTP_PROXY="$proxy" https_proxy="$proxy" http_proxy="$proxy"
export NEXT_TELEMETRY_DISABLED=1 NODE_DISABLE_COMPILE_CACHE=1 NPM_CONFIG_OFFLINE=true
export NPM_CONFIG_USERCONFIG="$2/absent-npmrc" NPM_CONFIG_GLOBALCONFIG="$2/absent-global-npmrc"
export GIT_OPTIONAL_LOCKS=0
python3 "$2/fonts-proxy.py" client "$2/fonts-outside.sock" &
relay=$!
trap 'kill "$relay" 2>/dev/null || true' EXIT
for _ in {1..35}; do
  if curl -fsS --max-time 2 --proxytunnel --proxy "$proxy" 'https://fonts.googleapis.com/css2?family=Geist' >/dev/null; then break; fi
  sleep 0.2
done
kill -0 "$relay"
test "$(ip -o link show | wc -l)" -eq 1
if curl --noproxy '*' -fsS --max-time 2 'https://fonts.googleapis.com/css2?family=Geist' >/dev/null 2>&1; then
  echo 'Direct outbound traffic reached Google Fonts'
  exit 1
fi
if curl --proxy "$proxy" --proxytunnel -fsS --max-time 2 'https://example.invalid/' >/dev/null 2>&1; then
  echo 'Proxy allowlist probe failed'
  exit 1
fi
if find . -maxdepth 1 -type f -name '.env*' ! -name '*.example' | grep -q .; then
  echo 'Credential files are outside the approved input'
  exit 1
fi
test ! -e tmp/quarantine-repair/real-offline-replay.json
test ! -e tmp/six-pack-offer-refresh-tests
test ! -e .next
npm run verify:full
test ! -e tmp/six-pack-offer-refresh-tests
test -z "$(find tmp/tst -mindepth 1 -print -quit)"
test -z "$(git status --porcelain)"
