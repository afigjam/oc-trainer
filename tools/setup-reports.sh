#!/usr/bin/env bash
# Sends Joe's "this question is wrong" reports to a private GitHub repo for Claude's nightly check.
# Usage, in Cloud Shell:  bash ~/oc-trainer/tools/setup-reports.sh <owner/repo>
# It asks for the GitHub token (paste it; nothing shows), then deploys the reports function.
set -euo pipefail
REPO="${1:-}"
[[ "$REPO" =~ ^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$ ]] || { echo "Give the private repo after the command, like afigjam/oc-reports."; exit 1; }
cd "$(dirname "$0")/.."
git checkout -q -- functions/.env 2>/dev/null || true
git pull -q || true
if grep -q '^GH_REPORTS_REPO=' functions/.env; then sed -i "s#^GH_REPORTS_REPO=.*#GH_REPORTS_REPO=$REPO#" functions/.env; else echo "GH_REPORTS_REPO=$REPO" >> functions/.env; fi
echo "Paste the GitHub token and press Enter (it won't show):"
firebase functions:secrets:set GH_REPORTS_TOKEN --project joe-oc-41439
firebase deploy --only functions:reports --project joe-oc-41439 --non-interactive
echo "Reports are on."
