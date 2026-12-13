#!/usr/bin/env bash
# Turns on the call relay (Cloudflare TURN) so calls work on mobile data.
# Usage, in Cloud Shell:  bash ~/oc-trainer/tools/setup-relay.sh <TURN key ID>
# It asks for the TURN key's API token (paste it; nothing shows), then deploys the relay function.
set -euo pipefail
KEY_ID="${1:-}"
[[ "$KEY_ID" =~ ^[A-Za-z0-9]{16,64}$ ]] || { echo "Give the TURN key ID (letters and numbers) after the command."; exit 1; }
cd "$(dirname "$0")/.."
git pull -q || true
if grep -q '^CF_TURN_KEY_ID=' functions/.env; then sed -i "s/^CF_TURN_KEY_ID=.*/CF_TURN_KEY_ID=$KEY_ID/" functions/.env; else echo "CF_TURN_KEY_ID=$KEY_ID" >> functions/.env; fi
echo "Paste the TURN key's API token and press Enter (it won't show):"
firebase functions:secrets:set CF_TURN_TOKEN --project joe-oc-41439
firebase deploy --only functions:ice --project joe-oc-41439 --non-interactive
echo "Relay is on."
