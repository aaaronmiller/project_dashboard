# Tasks: Live Monitoring & Session Histories

**Input**: Design documents from `/specs/003-live-monitoring-sessions/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependency additions for both features

- [x] T001 [P] Add `ws` and `@types/ws` to package.json for WebSocket support
- [x] T002 [P] Verify `bun:sqlite` availability in Bun runtime (built-in, no install needed)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T003 Create `src/server/monitor/` directory structure
- [x] T004 [P] Implement `RepoWatcher.ts` — `fs.watch` wrapper for `.git/refs/heads/`, `.git/refs/remotes/`, `.git/HEAD`, `.git/config` with 200ms debounce
- [x] T005 Implement `MonitorService.ts` — singleton with `watchProject()`, `unwatchProject()`, `getQuickStatus()`, `broadcastToClients()`, WebSocket and SSE client management
- [x] T006 [P] Implement `src/server/sessions.ts` — SQLite read functions: `getSessionSummaries()`, `getSessionTimeline()`, `getSessionStats()`, `searchSessions()` using `bun:sqlite`
- [x] T007 Add WebSocket server setup and upgrade handler to `src/server/index.ts`
- [x] T008 [P] Add REST endpoints stubs: `/api/monitor/*`, `/api/scan-live`, `/api/sessions/*`, `/api/sessions/search`

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel ✅

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel

---

## Phase 3: User Story 1 — Real-Time Git Status Monitoring (Priority: P1) 🎯 MVP

**Goal**: After scanning a folder, any git operation in a watched repo triggers a status update broadcast to connected WebSocket clients, updating the dashboard row within 2 seconds.

**Independent Test**: Scan a folder of git repos from a terminal, make a commit in one repo, verify the dashboard row updates the "Ahead" count and status badge within 2 seconds without user interaction.

### Tests for User Story 1 (OPTIONAL — only if tests requested) ⚠️

- [ ] T009 [P] [US1] Unit test for `RepoWatcher` — verify debounce coalesces multiple rapid events in `tests/unit/monitor/repoWatcher.test.ts`
- [ ] T010 [P] [US1] Unit test for `MonitorService.getQuickStatus()` — verify ahead/behind parsing in `tests/unit/monitor/monitorService.test.ts`
- [ ] T011 [US1] Integration test for WebSocket broadcast — connect client, trigger git event, verify message received in `tests/integration/wsBroadcast.test.ts`

### Implementation for User Story 1

- [x] T012 [US1] Implement `POST /api/monitor/watch` endpoint — accepts `{path, name}`, calls `monitor.watchProject()` (in `src/server/index.ts`)
- [x] T013 [US1] Implement `POST /api/monitor/unwatch` endpoint — accepts `{path}`, calls `monitor.unwatchProject()` (in `src/server/index.ts`)
- [x] T014 [US1] Implement `POST /api/monitor/quick-status` endpoint — lightweight ahead/behind check via `git rev-list --left-right --count` (in `src/server/index.ts`)
- [x] T015 [US1] Implement `POST /api/scan-live` endpoint — scans directory, starts watching all discovered git repos (in `src/server/index.ts`)
- [x] T016 [US1] Wire `watchProject()` calls into existing `scanProjectsStream` callback so scanned repos auto-enter watch mode (in `src/frontend/src/routes/App.svelte` via `liveUpdates.ts`)
- [x] T017 [US1] Add `MonitorService` cleanup on server shutdown (graceful close of all watchers) (in `src/server/index.ts` — SIGINT/SIGTERM handlers added)

**Checkpoint**: At this point, WebSocket clients receive `status_update` messages when watched repos change. US1 is independently testable via curl/wscat.

---

## Phase 4: User Story 2 — CLI Session History Browsing (Priority: P2)

**Goal**: User opens the Sessions tab, sees stats cards, a searchable sessions table, and can click into any session to see its full prompt timeline with frustration flags.

**Independent Test**: With the session database present, open the Sessions tab, verify stats load, sessions table displays, and clicking a session shows its timeline. Works without any WebSocket or monitoring functionality.

### Tests for User Story 2 (OPTIONAL — only if tests requested) ⚠️

- [ ] T018 [P] [US2] Unit test for `getSessionSummaries()` — verify SQL query returns correct aggregation in `tests/unit/sessions/queries.test.ts`
- [ ] T019 [P] [US2] Unit test for `searchSessions()` — verify LIKE query matches prompt content in `tests/unit/sessions/queries.test.ts`
- [ ] T020 [US2] Integration test for session API endpoints — call `/api/sessions`, `/api/sessions/:id`, `/api/sessions/search` and verify response shapes in `tests/integration/sessionsApi.test.ts`

### Implementation for User Story 2

- [ ] T021 [P] [US2] Implement `GET /api/sessions` endpoint — paginated session summaries with optional `?tool=` filter (in `src/server/index.ts`)
- [ ] T022 [P] [US2] Implement `GET /api/sessions/:sessionId` endpoint — full timeline with prompts and frustration flags (in `src/server/index.ts`)
- [ ] T023 [P] [US2] Implement `GET /api/sessions/stats` endpoint — aggregate statistics (in `src/server/index.ts`)
- [ ] T024 [P] [US2] Implement `GET /api/sessions/search?q=` endpoint — full-text prompt search (in `src/server/index.ts`)
- [ ] T025 [US2] Handle missing database gracefully — return `{ sessions: [], warning }` instead of 500 (in `src/server/sessions.ts`)
- [ ] T026 [US2] Create `SessionHistory.svelte` component with: stats cards, sessions table, session detail timeline view, search bar, pagination (in `src/frontend/src/lib/components/SessionHistory.svelte`)
- [ ] T027 [US2] Wire SessionHistory to API calls with loading states, error handling, empty states (in `src/frontend/src/lib/components/SessionHistory.svelte`)
- [ ] T028 [US2] Add tool badges (claude=blue, hermes=amber, qwen=green) with color-coded styling (in `src/frontend/src/lib/components/SessionHistory.svelte`)
- [ ] T029 [US2] Add frustration flag indicators — warning icons on table rows and timeline entries (in `src/frontend/src/lib/components/SessionHistory.svelte`)

**Checkpoint**: Sessions tab is fully functional. User can browse, search, and drill into session timelines. US1 and US2 are both independently working.

---

## Phase 5: User Story 3 — Live Auto-Watch + UI Polish (Priority: P3)

**Goal**: Scanned projects auto-enter watch mode. Dashboard shows a visible live/offline indicator. WebSocket auto-reconnects on disconnect. Tab navigation between Projects and Sessions.

**Independent Test**: Scan a folder, verify the header shows a green "Live" indicator. Disconnect the WebSocket (kill server), verify indicator goes grey. Restart server, verify auto-reconnect within 5s and indicator returns to green.

### Tests for User Story 3 (OPTIONAL — only if tests requested) ⚠️

- [ ] T030 [US3] Integration test for WebSocket auto-reconnect — disconnect client, restart server, verify reconnection in `tests/integration/wsReconnect.test.ts`

### Implementation for User Story 3

- [ ] T031 [P] [US3] Create `liveUpdates.ts` — WebSocket client store with `startLiveUpdates()`, `stopLiveUpdates()`, `watchProject()`, `unwatchProject()`, auto-reconnect with 3s backoff (in `src/frontend/src/lib/liveUpdates.ts`)
- [ ] T032 [US3] Add `SessionHistory` import and tab navigation to `App.svelte` — `activeTab` state, tab buttons, conditional rendering (in `src/frontend/src/routes/App.svelte`)
- [ ] T033 [US3] Add live connection indicator to header — green dot when connected, grey when offline, pulse animation (in `src/frontend/src/routes/App.svelte`)
- [ ] T034 [US3] Add `onMount`/`onDestroy` lifecycle — start WebSocket on mount, clean up on destroy (in `src/frontend/src/routes/App.svelte`)
- [ ] T035 [US3] Add tab bar styling — tab buttons with active state, hover effects, smooth transitions (in `src/frontend/src/routes/App.svelte`)
- [ ] T036 [US3] Wire `watchProject()` calls to scan callback — auto-watch each discovered git repo during scan (in `src/frontend/src/routes/App.svelte`)

**Checkpoint**: All three user stories are independently functional. Full feature set is complete.

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T037 [P] Add unit tests for `MonitorService` — test watch/unwatch lifecycle, broadcast, quick status (in `tests/unit/monitor/monitorService.test.ts`)
- [ ] T038 [P] Add contract tests for WebSocket message schema — verify `status_update` message structure (in `tests/contract/websocket.test.ts`)
- [ ] T039 [P] Add integration tests for all session API endpoints (in `tests/integration/sessionsApi.test.ts`)
- [ ] T040 Add `prefers-reduced-motion` support for live indicator pulse animation (in frontend CSS)
- [ ] T041 Performance: verify memory usage with 20 watched repos — should be <50MB additional
- [ ] T042 Add error boundaries for WebSocket failures — user-facing toast or banner
- [ ] T043 [P] Update CHANGELOG.md with new features
- [ ] T044 Run `quickstart.sh` validation to ensure dev server starts correctly

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - US1 (P1), US2 (P2), US3 (P3) can proceed sequentially in priority order
  - US3 depends on US1's backend (WebSocket server must exist before frontend connects)
- **Polish (Phase N)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) — no dependencies on other stories
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) — fully independent of US1/US3
- **User Story 3 (P3)**: Depends on US1 backend (WebSocket server) and US2 frontend component — layers polish on top

### Within Each User Story

- Tests (if included) MUST be written and FAIL before implementation
- Models before services
- Services before endpoints
- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel (T001, T002)
- All Foundational tasks marked [P] can run in parallel (T004, T006, T008)
- US1 and US2 backend endpoints (T012–T015, T021–T025) can run in parallel (different files, no dependencies)
- US2 frontend components (T026–T029) can run in parallel with US1 backend
- All tests marked [P] within a story can run in parallel

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test live git updates with a manual commit in a watched repo
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP: dashboard goes live!)
3. Add User Story 2 → Test independently → Deploy/Demo (sessions visible)
4. Add User Story 3 → Test independently → Deploy/Demo (polish + auto-watch)
5. Each story adds value without breaking previous stories

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- The session database path (`/home/cheta/tmp/session_audit.db`) should be configurable via `SESSION_DB_PATH` env var — currently hardcoded but designed for future flexibility
- WebSocket reconnection uses fixed 3s interval (not exponential backoff) — sufficient for single-user dashboard; can be upgraded later if needed
