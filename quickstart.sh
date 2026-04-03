#!/usr/bin/env bash
set -euo pipefail

# ── Color helpers (semantic mapping per cli-tui-styling skill) ──
RED='\033[38;2;255;85;85m'
GREEN='\033[38;2;80;250;123m'
YELLOW='\033[38;2;241;250;140m'
CYAN='\033[38;2;139;233;253m'
MAGENTA='\033[38;2;255;121;198m'
WHITE='\033[38;2;248;248;242m'
GRAY='\033[38;2;98;114;164m'
INDIGO='\033[38;2;129;140;248m'
BOLD='\033[1m'
DIM='\033[2m'
RESET='\033[0m'

ok()   { echo -e "  ${GREEN}${BOLD}✓${RESET}  ${GRAY}$1${RESET} ${WHITE}$2${RESET}"; }
info() { echo -e "  ${CYAN}●${RESET}  ${GRAY}$1${RESET} ${WHITE}$2${RESET}"; }
warn() { echo -e "  ${YELLOW}${BOLD}⚠${RESET}  ${YELLOW}$1${RESET}"; }
err()  { echo -e "  ${RED}${BOLD}✗${RESET}  ${RED}$1${RESET}"; }
sep()  { echo -e "  ${INDIGO}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"; }

# ── Setup ──
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# ── Banner ──
echo ""
echo -e "  ${INDIGO}${BOLD}󰊢  ProjectRadar${RESET}"
echo -e "  ${DIM}Git project monitoring & session history${RESET}"
echo ""
sep

# ── Prerequisites ──
if ! command -v bun >/dev/null 2>&1; then
  err "Bun is not installed"
  echo -e "  ${GRAY}Install from ${CYAN}https://bun.sh${GRAY} and try again${RESET}"
  echo ""
  exit 1
fi

BUN_VER="$(bun --version)"
ok "Bun" "$BUN_VER"

NODE_VER="$(node --version 2>/dev/null || echo 'N/A')"
info "Node" "$NODE_VER"

# ── Dependencies ──
if [[ ! -d node_modules ]]; then
  echo ""
  echo -e "  ${INDIGO}${BOLD}⠋${RESET} ${WHITE}Installing dependencies...${RESET}"
  if bun install 2>&1 | tail -3; then
    ok "Dependencies" "installed"
  else
    err "Dependency install failed"
    exit 1
  fi
else
  ok "Dependencies" "already installed"
fi

# ── Database check ──
SESSION_DB="${SESSION_DB_PATH:-/home/cheta/tmp/session_audit.db}"
if [[ -f "$SESSION_DB" ]]; then
  DB_SIZE=$(du -h "$SESSION_DB" 2>/dev/null | cut -f1)
  ok "Session DB" "$DB_SIZE"
else
  warn "Session DB not found" "$SESSION_DB"
  info "Tip" "Run the session auditor to create it"
fi

# ── Port check ──
PORT="${PORT:-3000}"
if lsof -Pi :"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
  warn "Port $PORT already in use"
  echo -e "  ${GRAY}Set ${CYAN}PORT=3001${GRAY} to use a different port${RESET}"
  echo -e "  ${GRAY}  ${MAGENTA}export PORT=3001 && ./quickstart.sh${RESET}"
  echo ""
  exit 1
fi

echo ""
sep
echo ""
echo -e "  ${INDIGO}${BOLD}→${RESET} ${WHITE}Starting server on ${CYAN}${BOLD}http://localhost:${PORT}${RESET}"
echo -e "  ${DIM}WebSocket: ws://localhost:${PORT}/ws${RESET}"
echo -e "  ${DIM}Press Ctrl+C to stop${RESET}"
echo ""

# ── Start ──
exec bun run dev
