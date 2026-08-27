#!/usr/bin/env bash
set -euo pipefail

: "${BOT_TOKEN:?Set BOT_TOKEN first}"
: "${WORKER_URL:?Set WORKER_URL first}"

curl -sS "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook?url=${WORKER_URL}/telegram"
echo
