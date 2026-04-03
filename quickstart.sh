#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if ! command -v bun >/dev/null 2>&1; then
  echo "Error: bun is not installed."
  echo "Install Bun from https://bun.sh and run this script again."
  exit 1
fi

if [[ ! -d node_modules ]]; then
  echo "Installing dependencies..."
  bun install
fi

echo "Starting ProjectRadar on http://localhost:3000"
exec bun run dev
