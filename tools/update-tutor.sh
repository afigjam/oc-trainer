#!/usr/bin/env bash
# Puts the latest tutor and problem reports live. In Cloud Shell:  bash ~/oc-trainer/tools/update-tutor.sh   (no keys needed)
set -euo pipefail
cd "$(dirname "$0")/.."
git checkout -q -- functions/.env 2>/dev/null || true
git pull -q
(cd functions && npm install --silent --no-audit --no-fund)
firebase deploy --only functions:tutor,functions:reports --project joe-oc-41439 --non-interactive
echo "Done. The tutor is updated to $(grep '^TUTOR_MODEL=' functions/.env | cut -d= -f2)."
