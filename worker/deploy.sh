#!/usr/bin/env bash
# Deploy the AI proxy with only a Cloudflare API token (no browser login).
# usage: ./deploy.sh /path/to/token-file /path/to/gemini-key-file
set -eu
TOKEN_FILE="${1:?usage: ./deploy.sh <token-file> <key-file>}"
KEY_FILE="${2:?usage: ./deploy.sh <token-file> <key-file>}"
export CLOUDFLARE_API_TOKEN="$(cat "$TOKEN_FILE")"
ACC=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" https://api.cloudflare.com/client/v4/accounts \
  | python3 -c 'import json,sys;d=json.load(sys.stdin);r=d.get("result") or [];print(r[0]["id"] if r else "")')
[ -z "$ACC" ] && ACC=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" https://api.cloudflare.com/client/v4/memberships \
  | python3 -c 'import json,sys;d=json.load(sys.stdin);r=d.get("result") or [];print(r[0]["account"]["id"] if r else "")')
[ -z "$ACC" ] && { echo "FAIL: token rejected or no account access"; exit 1; }
export CLOUDFLARE_ACCOUNT_ID="$ACC"
echo "account: $ACC"
cd "$(dirname "$0")"
npx --yes wrangler@latest deploy --config wrangler.toml
npx --yes wrangler@latest secret put GEMINI_API_KEY --config wrangler.toml < "$KEY_FILE"
echo "OK deployed + secret set"
npx --yes wrangler@latest deployments --config wrangler.toml 2>/dev/null | head -5 || true
