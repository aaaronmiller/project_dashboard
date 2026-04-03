# Implementation Plan: Compact Table UI

**Branch**: `002-compact-table-ui` | **Date**: 2026-04-03 | **Spec**: [spec.md](../spec.md)

## Summary

Replace the bulky card-based dashboard with a compact dark-mode table layout. Each project renders as a single row with sortable columns (Name, Status, Branch, Ahead, Behind, Changes, Modified, Size, Actions). Inline per-row commit/push and sync buttons replace the dangerous bulk "Push All" button. Default scan path set to `/home/cheta/code`. Backend sync endpoint already exists but has a critical duplication bug.

## Technical Context

**Language/Version**: TypeScript 5.x (via Bun 1.x)
**Primary Dependencies**: Hono 4.6, @hono/node-server 1.10, Svelte 5.4, Tailwind CSS 4
**Storage**: localStorage (settings), no server-side persistence
**Testing**: Vitest 2 + @testing-library/svelte 5
**Target Platform**: Linux (WSL2 Ubuntu), served via Bun
**Project Type**: Web application (single-page dashboard)
**Performance Goals**: 100 projects render in <200ms, sort in <100ms
**Constraints**: Single-page, no build step for backend, Vite HMR for frontend
**Scale/Scope**: 50-100 git repositories in a single scan

## Constitution Check

- [x] Single project structure (no new packages or services)
- [x] No new dependencies required (all already in package.json)
- [x] No database schema changes
- [x] No API contract changes (sync endpoint already exists)
- [x] Frontend-only changes + one backend bug fix

## Project Structure

### Documentation (this feature)

```text
specs/002-compact-table-ui/
├── spec.md              # Feature specification (done)
├── plan.md              # This file
├── checklists/
│   └── requirements.md  # Spec quality checklist (done)
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code Changes

**MODIFY:**
```
src/server/index.ts                          # Remove duplicate sync handler (lines 749-842)
src/frontend/src/lib/stores/settings.ts      # Default path: /home/cheta/code
src/frontend/src/app.css                     # Dark mode table styles (already done)
src/frontend/src/routes/App.svelte           # Table layout with sortable columns (already done)
src/frontend/src/lib/components/PathBar.svelte # Compact path input (already done)
src/frontend/src/lib/components/ProjectRow.svelte # Table row with actions (already done)
src/frontend/src/lib/api.ts                  # syncProject() export (already done)
```

**DELETE (dead code cleanup per FR-008):**
```
src/frontend/src/lib/components/ProjectCard.svelte      # Unused card view
src/frontend/src/lib/components/BranchSelector.svelte   # Unused, Svelte 4 syntax
src/frontend/src/lib/components/StatusBadge.svelte      # Unused, icon-based
src/frontend/src/lib/components/BulkActionBar.svelte    # Unused, bulk push removed
src/frontend/src/lib/components/SkeletonCard.svelte     # Replaced by inline skeleton
src/server/routes/git.ts                                # Never imported
src/server/routes/scan.ts                               # Never imported
```

**NO CHANGES NEEDED:**
```
src/lib/types.ts           # Existing types cover all needs
src/lib/git.ts             # Git operations unchanged
src/lib/fs.ts              # Filesystem utilities unchanged
src/server/middleware/validation.ts  # Already fixed (c.req.json)
src/server/middleware/errorHandler.ts # Unchanged
```

## Implementation Tasks (ordered by dependency)

### Task 1: Fix Backend Sync Duplication Bug
**File**: `src/server/index.ts`
**Action**: Remove the duplicate `POST /api/git/sync` handler registered at lines 749-842. The first registration (lines 653-746) is the active one. The duplicate is dead code that wastes 94 lines.
**Risk**: Low -- Hono uses first-match routing, so the duplicate was never reached.
**Test**: `POST /api/git/sync` still works after removal.

### Task 2: Verify Frontend Components
**Files**: `App.svelte`, `ProjectRow.svelte`, `PathBar.svelte`, `app.css`, `api.ts`, `settings.ts`
**Status**: Already implemented in prior conversation. Verify:
- `App.svelte` renders table with sortable columns
- `ProjectRow.svelte` has inline commit/push and sync buttons
- `PathBar.svelte` defaults to `/home/cheta/code`
- `app.css` has dark mode table styles
- `settings.ts` default is `/home/cheta/code`
- `api.ts` exports `syncProject()`

### Task 3: Delete Dead Code
**Files**: 7 files listed above under DELETE
**Action**: Remove unused components and orphaned server route modules.
**Risk**: Low -- grep confirms none are imported anywhere.
**Verify**: `bun run dev` still works, no import errors.

### Task 4: Add Sync Endpoint Test
**File**: `tests/integration/api.test.ts`
**Action**: Add test for `POST /api/git/sync` endpoint covering:
- Success path (stash/pull/pop/push)
- No local changes path (skip stash/pop)
- Error path (no remote, network failure)

### Task 5: Run Full Test Suite
**Command**: `bun test`
**Expected**: All existing tests pass + new sync test passes.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | N/A | N/A |

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Sync endpoint duplication causes confusion | Low | Low | Remove duplicate, document single handler |
| Dead code deletion breaks something unexpected | Very Low | Medium | Test after each deletion batch |
| Table performance degrades at 100+ projects | Low | Medium | Existing implementation uses keyed `#each` which is efficient in Svelte 5 |
| Dark mode contrast fails accessibility | Medium | Low | Manual visual verification |

## Verification Plan

1. `bun run dev` -- server starts, no errors
2. Open http://localhost:5173 -- table renders with dark theme
3. Enter `/home/cheta/code` and scan -- projects appear as rows
4. Click column headers -- sorting works ascending/descending
5. Click sync button on a dirty project -- stash/pull/pop/push completes
6. Click commit button -- inline input appears, commit+push works
7. Verify no "Push All" button exists anywhere
8. Verify deleted component files are gone
9. `bun test` -- all tests pass
