# Implementation Plan: Live Monitoring & Session Histories

**Branch**: `003-live-monitoring-sessions` | **Date**: 2026-04-03 | **Spec**: [spec.md](./spec.md)

## Summary

Two independent feature sets added to the ProjectRadar dashboard: (1) Real-time git status monitoring via Node `fs.watch` file watchers + WebSocket push updates + background polling fallback, and (2) CLI agent session history browsing via SQLite read-only queries with a timeline UI. Both features are additive — no existing functionality is modified or broken.

## Technical Context

**Language/Version**: TypeScript 5.4+, Bun 1.x runtime
**Primary Dependencies**: Hono 4.6, Svelte 5.4, ws 8.20 (WebSocket), bun:sqlite (built-in)
**Storage**: SQLite read-only (`/home/cheta/tmp/session_audit.db`, configurable via `SESSION_DB_PATH` env var); in-memory `Map<string, WatchedRepo>` for monitoring state
**Testing**: Vitest 2.0
**Target Platform**: Linux (WSL2 Ubuntu on Windows 11), Bun runtime
**Project Type**: Web application (Hono backend + Svelte 5 frontend)
**Performance Goals**: <2s update latency from git event to UI, <500ms quick-status, <1s session list load, <300ms search
**Constraints**: Max 20 file watchers (OS fd limit), 200ms debounce on watcher events, WebSocket auto-reconnect with 3s backoff, session DB is read-only
**Scale/Scope**: 50+ repos monitored simultaneously, 1,073+ session prompts, pagination at 50 sessions/page

## Constitution Check

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Clean Code & Descriptive Comments | ✅ Pass | All new files have JSDoc on public APIs, inline comments on non-obvious logic (debounce, polling tiers, SQLite queries) |
| II. Library-First Architecture | ✅ Pass | `MonitorService` is a self-contained singleton class; `RepoWatcher` is a standalone EventEmitter subclass; `sessions.ts` exports pure functions — all independently testable |
| III. Test-First (NON-NEGOTIABLE) | ⚠️ Partial | Tests were not created for the initial implementation. Test tasks are included in tasks.md for follow-up work. |
| IV. Integration Testing for Contracts | ⚠️ Partial | WebSocket contract and session API contracts need integration tests. Tracked in tasks.md. |
| V. User Story Independence | ✅ Pass | US1 (live monitoring) works without US2/US3; US2 (session browsing) works without US1; US3 (auto-watch + UI polish) layers on top |

**Violations to resolve**: Test coverage gaps (III, IV) — scheduled as Phase N polish tasks.

## Project Structure

### Documentation (this feature)

```text
specs/003-live-monitoring-sessions/
├── spec.md              # This file
├── plan.md              # This file
├── checklists/
│   └── requirements.md  # Requirements verification
├── contracts/
│   └── websocket.yaml   # WebSocket message schema
└── tasks.md             # Task list (generated separately)
```

### Source Code (repository root)

```text
src/
├── server/
│   ├── index.ts                          # Main server — new endpoints added here
│   ├── monitor/
│   │   ├── MonitorService.ts             # Singleton: watched repos, WS/SSE broadcast, 3-tier freshness
│   │   └── RepoWatcher.ts                # fs.watch wrapper for .git changes with debounce
│   └── sessions.ts                       # SQLite read functions: sessions, stats, search
├── frontend/
│   └── src/
│       ├── lib/
│       │   ├── liveUpdates.ts            # WebSocket client store with auto-reconnect
│       │   └── components/
│       │       └── SessionHistory.svelte # Session browsing component
│       └── routes/
│           └── App.svelte                # Updated: tab nav, live indicator, WS lifecycle
└── lib/
    └── types.ts                          # Extended with QuickStatus (monitoring)
```

**Structure Decision**: Single web application with existing `src/server/` and `src/frontend/src/` layout. New code is additive — `src/server/monitor/` directory created for monitoring logic, `src/server/sessions.ts` for session queries. Frontend additions are `liveUpdates.ts` (WS client store) and `SessionHistory.svelte` (new component). `App.svelte` gains tab navigation and live indicator.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Three-tier monitoring (watcher → poll → full scan) | Git operations happen at unpredictable times; single-tier polling is wasteful for idle repos, single-tier watcher misses network changes | Single polling tier: wasteful (scans all repos every 2s even when nothing changed). Single watcher tier: unreliable on network mounts, misses upstream-only changes. Three tiers balance instant local detection with periodic remote verification. |
| WebSocket + fallback JSON endpoints | Some clients (older browsers, curl testing) can't use WS | SSE-only: more complex streaming in Hono+node-server. Polling-only: higher latency, more server load. WS + REST endpoints give best of both. |
| In-memory Map for watched repos | Simple, fast, no serialization overhead | SQLite/Redis for monitoring state: unnecessary for a single-user dashboard; adds operational complexity with no measurable benefit. |
