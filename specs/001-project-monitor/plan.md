# Implementation Plan: Project Monitor Dashboard

**Branch**: `001-project-monitor`
**Date**: 2026-03-05
**Spec**: [/specs/001-project-monitor/spec.md](../spec.md)

**Input**: Feature specification from `/specs/001-project-monitor/spec.md`

## Summary

Build **ProjectRadar** - a full-stack web application for monitoring and synchronizing multiple Git repositories. The system consists of a **Hono backend API** that scans project folders and executes Git operations via `Bun.spawn`, paired with a **SvelteKit 5 frontend** using runes for reactive state. Users enter a folder path, scan to see project metadata (file counts, sizes, Git status), and can commit & push changes. When push conflicts occur, the system offers to push to a backup branch instead, preserving the remote's main branch. The stack uses Bun runtime, Tailwind CSS v4 for styling, Lucide icons, and shadcn-svelte UI primitives with custom cyberpunk-minimal dark theme and microanimations.

**Technical approach derived from research**:
- Testing: Vitest (Bun-native, fast)
- Streaming: Server-Sent Events or chunked JSON for progressive scan results
- Git commands: `Bun.spawn` with array args (no shell concatenation) + path validation
- State management: Svelte 5 runes ($state, $derived, $effect)
- API: RESTful with Hono; optional streaming endpoint
- Animations: CSS keyframes + svelte/transition + svelte/animate

---

## Technical Context

**Language/Version**: TypeScript 5.x (via Bun)
**Primary Dependencies**:
- Backend: Hono, Bun.spawn (built-in)
- Frontend: SvelteKit 5, Tailwind CSS v4, shadcn-svelte, Lucide Svelte
- Testing: Vitest, @testing-library/svelte
**Storage**: File system (no database, in-memory state only)
**Testing**: Vitest (unit + integration tests for API routes)
**Target Platform**: Localhost (single-user developer tool)
**Project Type**: Web application (full-stack: backend API + SPA frontend)
**Performance Goals**:
- Scan 100 projects in ≤ 5 seconds (SC-001)
- API response time < 100ms per operation
**Constraints**:
- All Git operations via Bun.spawn array form (security)
- node_modules excluded from file count, measured separately
- Path validation to prevent directory traversal
- No authentication, single-user only
- Must run with `bun run dev` / `bun run start`

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Constitution Version**: 1.0.0 (ratified 2026-03-05)

| Principle | Compliance | Notes |
|-----------|------------|-------|
| I. Clean Code & Descriptive Comments | ✅ PASS | All code will include clear comments; complexity justified if used |
| II. Library-First Architecture | ✅ PASS | Backend and frontend are separate, cohesive modules with CLI fallback potential |
| III. Test-First Development | ✅ PASS | Tests will be written per user story; TDD enforced |
| IV. Integration Testing for Contracts | ✅ PASS | API contracts defined in OpenAPI; integration tests for all endpoints |
| V. User Story Independence | ✅ PASS | 3 user stories (P1-P3) are independently testable and deliverable |
| Technology & Compliance | ✅ PASS | Dependencies declared; linting/formatting mandatory; security via spawn array |
| Development Workflow | ✅ PASS | Spec → plan → tasks → implementation; review and validation gates included |
| Complexity Justification | ✅ PASS | No unjustified complexity; research documented decisions; all major choices justified |

**Gate Status**: ✅ **PASS** - All constitutional principles satisfied. No violations requiring justification.

---

## Project Structure

### Documentation (this feature)

```text
specs/001-project-monitor/
├── spec.md                 # Feature specification (complete)
├── plan.md                 # This file
├── research.md             # Phase 0 output (completed)
├── data-model.md           # Phase 1 output (completed)
├── quickstart.md           # Phase 1 output (completed)
├── contracts/
│   └── openapi.yaml        # API contract (OpenAPI 3.0)
└── checklists/
    └── requirements.md     # Spec validation checklist (complete)
```

### Source Code (repository root)

```text
# Full-stack web application (backend + frontend)

/
├── package.json
├── bun.lockb
├── tsconfig.json
├── tailwind.config.js
├── vite.config.ts
├── src/
│   ├── server/
│   │   ├── index.ts          # Hono app entry; serves static frontend + mounts API
│   │   ├── routes/
│   │   │   ├── scan.ts       # POST /api/scan (batch or streaming)
│   │   │   └── git.ts        # POST /api/git/* operations (commit-push, fetch, branches, push-new-branch)
│   │   └── middleware/
│   │       └── validation.ts # Path validation, error handling
│   ├── lib/
│   │   ├── git.ts            # All Git command execution via Bun.spawn
│   │   ├── fs.ts             # File system utilities (walk, count, size)
│   │   └── types.ts          # Shared TypeScript types (Project, GitStatus, etc.)
│   └── frontend/
│       ├── src/
│       │   ├── app.html
│       │   ├── app.css       # Global styles + Tailwind imports
│       │   ├── app.ts        # SvelteKit entry
│       │   ├── routes/
│       │   │   ├── +layout.svelte
│       │   │   └── +page.svelte          # Main dashboard component
│       │   └── lib/
│       │       ├── components/
│       │       │   ├── PathBar.svelte
│       │       │   ├── ProjectCard.svelte
│       │       │   ├── BranchSelector.svelte
│       │       │   ├── StatusBadge.svelte
│       │       │   ├── CommitPanel.svelte
│       │       │   ├── BulkActionBar.svelte
│       │       │   └── SkeletonCard.svelte
│       │       ├── stores/
│       │       │   ├── projects.svelte.ts   # $state<Project[]>
│       │       │   └── scan.svelte.ts       # $state<scanStatus>
│       │       └── api.ts                  # Typed fetch wrappers
│       └── static/            # Static assets (if any)
├── tests/
│   ├── unit/
│   │   ├── git.test.ts
│   │   └── fs.test.ts
│   └── integration/
│       └── api.test.ts
└── .env.example              # Environment variable template (empty for local-only)
```

**Structure Decision**: Full-stack web app with Hono backend and SvelteKit frontend, both served from single Bun process. Backend exposes REST API, frontend consumes via fetch. This matches the "web application" pattern and provides clean separation of concerns. The frontend accesses backend via relative paths; in dev, Vite proxies; in prod, Hono serves static files.

---

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

N/A - All constitutional gates passed. No complexity violations.

---

## Phase 0: Research (Complete)

Research already completed and documented in `research.md`:

- Testing framework choice: Vitest
- Streaming scan implementation: ReadableStream + SSE/chunked JSON
- Svelte 5 runes patterns for component state
- Git command security: Bun.spawn with array args + path validation
- API design: RESTful with Hono

All findings integrated into Technical Context above.

---

## Phase 1: Design & Contracts

### Data Model (Completed)

See `data-model.md` for full entity definitions:

- `Project` (folder metadata + optional `gitStatus`)
- `GitStatus` (branch info, commit counts, conflict state)
- `ChangedFile` (individual file status)
- `CommitResult`, `PushResult`, `ProjectStatus` (status label enum)

### API Contracts (Completed)

OpenAPI 3.0 specification in `contracts/openapi.yaml` includes:

- `POST /api/scan` → `ProjectStatus[]`
- `POST /api/git/commit-push` → `GitActionResult`
- `POST /api/git/fetch` → `GitActionResult`
- `GET /api/git/branches?path=` → `BranchListResponse`
- `POST /api/git/push-new-branch` → `GitActionResult`

All request/response schemas defined with TypeScript-compatible types.

### Quickstart (Completed)

User-facing getting started guide in `quickstart.md`.

### Agent Context Update

After plan approval, run:
```bash
.specify/scripts/bash/update-agent-context.sh claude
```
To add these technologies to agent-specific context:
- Bun
- Hono
- SvelteKit 5 with Runes
- Tailwind v4
- shadcn-svelte
- Vitest

---

## Re-evaluated Constitution Check (Post-Design)

✅ All gates remain PASS. Design aligns with spec and principles.

- User story independence preserved (each story can be tested separately)
- No unnecessary complexity: streaming optional (can use batch scan first); architecture clean (backend/frontend separation)
- Test-first: integration tests will cover all API endpoints; unit tests cover git and fs lib functions
- Clean code: TypeScript strict mode, clear separation of concerns (lib/, routes/, components/)

---

## Next Steps

1. Generate tasks via `/speckit.tasks` (Phase 2)
2. Execute tasks via `/speckit.implement` or manual development
3. Validate against constitution and spec
