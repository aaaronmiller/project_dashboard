# Feature Specification: Live Monitoring & Session Histories

**Feature Branch**: `003-live-monitoring-sessions`
**Created**: 2026-04-03
**Status**: Draft
**Input**: User description: Add real-time git status monitoring via WebSocket/file watchers and surface CLI agent session histories from the SQLite audit database.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Real-Time Git Status Monitoring (Priority: P1)

As a developer managing 50+ git repositories across multiple machines, I want the dashboard to automatically detect and broadcast git status changes (commits, pushes, branch switches, new ahead/behind counts) the moment they happen — without me clicking "Scan" again. This replaces the current snapshot-only model where status is stale until the next manual scan.

**Why this priority**: Without live updates the dashboard is a glorified `git status` wrapper — the core value proposition of a "monitor" is that it monitors *continuously*, not on demand. This is what makes the product feel alive.

**Independent Test**: After scanning a folder of git repos, any git operation (commit, push, pull, branch switch) performed in one of those repos from a terminal should cause the corresponding row in the dashboard to update within 2 seconds — no user interaction required.

**Acceptance Scenarios**:

1. **Given** a folder has been scanned and projects are displayed, **When** a new commit is made in one of those repos from the CLI, **Then** that project's "Ahead" count updates in the dashboard within 2s and the row shows a "live" indicator.
2. **Given** a project is being watched, **When** the user switches branches in the terminal, **Then** the Branch column updates automatically within 2s.
3. **Given** a project has no remote configured, **When** the user adds a remote, **Then** the status badge changes from "No Remote" to "Clean" within 5s.
4. **Given** multiple repos change simultaneously (bulk push), **Then** all affected rows update independently without blocking or UI stutter.

---

### User Story 2 — CLI Session History Browsing (Priority: P2)

As a developer who works with multiple AI agents (Claude, Hermes, Qwen) across different projects, I want to browse a unified timeline of all my agent sessions — seeing which project was being worked on, how many prompts were exchanged, whether the session was productive or frustrating, and drill into individual prompt transcripts.

**Why this priority**: The session_audit.db already contains 1,073 parsed prompts across multiple agents, but it's only accessible via SQLite CLI. Surfacing this data visually provides immediate value: pattern recognition (which projects generate frustration?), tool usage analytics, and context recovery.

**Independent Test**: User opens the Sessions tab, sees stats cards (total sessions, prompts, frustration rate), a searchable/filterable table of sessions sorted by recency, and can click any session to see its full prompt timeline with timestamps, truncated prompt text, file references, and frustration flags.

**Acceptance Scenarios**:

1. **Given** the session database exists, **When** the user opens the Sessions tab, **Then** they see summary statistics, a sessions table, and can filter by agent tool (claude/hermes/qwen).
2. **Given** a sessions table is displayed, **When** the user clicks a session row, **Then** a detailed timeline view opens showing all prompts in chronological order with timestamps, tool names, truncated prompt text, and frustration indicators.
3. **Given** the user is on the Sessions tab, **When** they type a search query, **Then** matching prompts are displayed with highlighted results and the count updates.
4. **Given** a session has frustration flags, **When** viewing the timeline, **Then** frustrated prompts are highlighted with a warning indicator and the session row shows a frustration count badge.

---

### User Story 3 — Live WebSocket Updates with Auto-Watch (Priority: P3)

As a user who wants the dashboard to "just work," I want scanned projects to automatically enter watch mode so that I get live status updates without any manual configuration. I also want a visible indicator showing whether the live connection is active.

**Why this priority**: This is the polish layer on top of Stories 1 and 2 — it ties live monitoring into the existing scan flow and makes the feature discoverable and understandable through UI indicators. Without this, users must manually configure watching.

**Independent Test**: After clicking "Scan" on a folder, all discovered git repos should appear with a live indicator (green dot). If the WebSocket connection drops, the indicator should go grey with an "Offline" label. Reconnecting should restore the indicator automatically.

**Acceptance Scenarios**:

1. **Given** the user scans a folder, **When** the scan completes, **Then** all git repos show a live status indicator and the header shows a "Live" badge.
2. **Given** the live connection is active, **When** the WebSocket disconnects (server restart), **Then** the indicator changes to "Offline" and the dashboard continues to function in snapshot mode.
3. **Given** the connection was lost, **When** the server comes back, **Then** the dashboard automatically reconnects and indicators return to "Live" within 5s.

---

### Edge Cases

- **What happens when >20 repos are being watched?** — File watchers are limited to 20 repos; additional repos fall back to 30s polling to avoid OS file descriptor exhaustion.
- **How does the system handle a corrupted or missing session database?** — The Sessions tab shows a graceful empty state with the path of the expected database and a hint to run the session auditor. No crash or 500 error.
- **What happens when rapid git events fire (e.g., git gc rewriting refs)?** — A 200ms debounce window coalesces multiple file watcher events into a single broadcast.
- **How does the dashboard handle a repo where the .git directory is on a network mount (NFS/SMB)?** — `fs.watch` is unreliable on network filesystems; the watcher silently falls back to 2s polling.
- **What happens when a user switches between Projects and Sessions tabs?** — Both tabs maintain independent state; switching tabs does not trigger a data reload. The WebSocket connection persists in the background.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST monitor `.git/refs/heads/`, `.git/refs/remotes/`, `.git/HEAD`, and `.git/config` for file changes and emit events within 200ms of detection.
- **FR-002**: System MUST maintain a 2-second polling fallback that compares current commit hash and ahead/behind counts against cached values, broadcasting only on change.
- **FR-003**: System MUST expose a WebSocket endpoint at `/ws` that broadcasts `status_update` messages containing full `Project` objects to all connected clients.
- **FR-004**: Users MUST be able to start/stop watching individual repositories via `POST /api/monitor/watch` and `POST /api/monitor/unwatch`.
- **FR-005**: System MUST provide a `POST /api/monitor/quick-status` endpoint returning `{ currentBranch, currentCommit, aheadCount, behindCount, hasChanges }` in under 500ms.
- **FR-006**: System MUST expose `POST /api/scan-live` which scans a directory, returns all projects, AND starts watching every discovered git repo automatically.
- **FR-007**: System MUST read the SQLite session database at `/home/cheta/tmp/session_audit.db` (configurable via `SESSION_DB_PATH`) and return paginated session summaries.
- **FR-008**: System MUST expose `GET /api/sessions` (list), `GET /api/sessions/:id` (timeline), `GET /api/sessions/stats` (aggregate stats), and `GET /api/sessions/search?q=` (full-text search).
- **FR-009**: Session timeline MUST display prompts in chronological order with tool name, timestamp, truncated prompt text (200 chars), file path reference, and frustration pattern tags.
- **FR-010**: System MUST handle the case where the session database does not exist by returning `{ sessions: [], warning: "..." }` rather than a 500 error.
- **FR-011**: Frontend MUST display a live connection indicator (green dot when connected, grey when offline) and auto-reconnect WebSocket with exponential backoff.
- **FR-012**: System MUST support tab-based navigation between "Projects" and "Sessions" views without page reload or state loss.

### Key Entities

- **WatchedRepo**: `path`, `name`, `watcher` (file watcher or null), `pollTimer`, `lastFullStatus` (Project), `lastQuickStatus` (QuickStatus), `addedAt` (timestamp). Maps to in-memory monitoring state.
- **QuickStatus**: `projectPath`, `projectName`, `currentBranch`, `currentCommit`, `aheadCount`, `behindCount`, `hasChanges`, `timestamp`. Lightweight snapshot for polling tier.
- **SessionSummary**: `session_id`, `tool`, `prompt_count`, `first_seen`, `last_seen`, `project_path`, `frustration_count`, `avg_tokens`. Aggregated session metadata.
- **SessionPrompt**: `id`, `tool`, `prompt`, `timestamp`, `session_id`, `project_path`, `token_estimate`, `file_path`, `frustration_patterns[]`. Individual prompt record with frustration analysis.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Git status updates appear in the dashboard within 2 seconds of a commit/push/branch-switch in the terminal, verified by manual test.
- **SC-002**: WebSocket connection survives server restart and auto-reconnects within 5 seconds without user action.
- **SC-003**: Monitoring 20 repos simultaneously uses less than 50MB additional memory on the server (measured via `process.memoryUsage()`).
- **SC-004**: Sessions list loads in under 1 second for 1,073 records; session detail (timeline) loads in under 2 seconds.
- **SC-005**: 90% of users can locate and open a specific session from the list within 3 clicks.
- **SC-006**: Quick-status endpoint responds in under 500ms for repos with remotes (ahead/behind calculation requires network round-trip).
- **SC-007**: Search across 1,073 prompts returns results in under 300ms for any query.
