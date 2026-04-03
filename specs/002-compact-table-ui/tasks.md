# Tasks: Compact Table UI

**Input**: Design documents from `/specs/002-compact-table-ui/`
**Prerequisites**: plan.md, spec.md

**Tests**: Yes -- integration test for sync endpoint requested in plan.md Task 4.

**Organization**: Tasks organized by user story from spec.md (US1=P1, US2=P2, US3=P3) plus setup, foundational, and polish phases.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Single project with frontend subdirectory:
- Backend: `src/server/`, `src/lib/`
- Frontend: `src/frontend/src/`
- Tests: `tests/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: No new setup needed -- project already initialized with Bun, Hono, Svelte 5, Tailwind 4, Vitest.

_No tasks required._

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core fixes that MUST be complete before user story verification can proceed.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T001 Remove duplicate `POST /api/git/sync` handler in `src/server/index.ts` (lines 749-842 are identical copy of lines 653-746; delete the second registration)
- [x] T002 [P] Verify `syncProject()` export exists in `src/frontend/src/lib/api.ts` (calls `POST /api/git/sync`)
- [x] T003 [P] Verify default scan path is `/home/cheta/code` in `src/frontend/src/lib/stores/settings.ts`

**Checkpoint**: Foundation ready -- user story verification can now begin.

---

## Phase 3: User Story 1 - View Projects as Compact Table (Priority: P1) 🎯 MVP

**Goal**: Dashboard renders projects as rows in a dark-mode table with sortable columns and color-coded status borders.

**Independent Test**: Load dashboard, scan a folder, verify all projects render as table rows with correct column data, dark-mode styling, and color-coded status borders. Click column headers to verify ascending/descending sorting.

### Implementation for User Story 1

- [x] T004 [US1] Verify `src/frontend/src/routes/App.svelte` renders table with columns: Name, Status, Branch, Ahead, Behind, Changes, Modified, Size, Actions (includes sortable headers with click handlers)
- [x] T005 [US1] Verify `src/frontend/src/lib/components/ProjectRow.svelte` renders a single `<tr>` with status-based CSS class (`status-clean`, `status-dirty`, `status-conflict`, `status-no_remote`, `status-not_a_repo`) and color-coded left border via CSS
- [x] T006 [US1] Verify `src/frontend/src/app.css` contains dark mode CSS variables (`--color-bg`, `--color-surface`, `--color-text`) and `.project-table` styles with `.status-clean`, `.status-dirty`, `.status-conflict`, `.status-no_remote`, `.status-not_a_repo` row border colors
- [x] T007 [US1] Verify `src/frontend/src/lib/components/PathBar.svelte` renders compact inline layout (not bulky card-style) with scan button
- [x] T008 [US1] Delete `src/frontend/src/lib/components/ProjectCard.svelte` (unused card view, FR-008)
- [x] T009 [P] [US1] Delete `src/frontend/src/lib/components/BranchSelector.svelte` (unused, Svelte 4 syntax)
- [x] T010 [P] [US1] Delete `src/frontend/src/lib/components/StatusBadge.svelte` (unused, icon-based)
- [x] T011 [P] [US1] Delete `src/frontend/src/lib/components/SkeletonCard.svelte` (replaced by inline skeleton divs in App.svelte)
- [x] T012 [P] [US1] Delete `src/server/routes/git.ts` (never imported, dead code)
- [x] T013 [P] [US1] Delete `src/server/routes/scan.ts` (never imported, dead code)

**Checkpoint**: At this point, User Story 1 should be fully functional -- table renders, sorting works, dark mode active, dead code removed.

---

## Phase 4: User Story 2 - Inline Per-Row Actions (Priority: P2)

**Goal**: Each row has commit/push and sync buttons. Sync performs stash/pull/merge-resolve/pop/push automatically. No "Push All" button exists.

**Independent Test**: Click sync button on a dirty project row, verify stash/pull/merge-resolve/pop/push sequence completes with status feedback. Verify commit button opens inline input. Verify no "Push All" button exists anywhere in the codebase.

### Tests for User Story 2

- [ ] T014 [P] [US2] Add integration test for `POST /api/git/sync` in `tests/integration/api.test.ts` covering: success path (with local changes), no-local-changes path (skip stash/pop), error path (no remote origin)

### Implementation for User Story 2

- [x] T015 [US2] Verify `src/frontend/src/lib/components/ProjectRow.svelte` has inline commit/push button that opens commit message input on click
- [x] T016 [US2] Verify `src/frontend/src/lib/components/ProjectRow.svelte` has sync button that calls `syncProject(project.fullPath)` with loading state and error/success message display
- [x] T017 [US2] Delete `src/frontend/src/lib/components/BulkActionBar.svelte` (unused, bulk push removed per FR-007)
- [x] T018 [US2] Verify no references to "Push All", "pushAll", "push_all", or "BulkActionBar" remain in any frontend source file

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently -- table with actions, no bulk push.

---

## Phase 5: User Story 3 - Default Scan Path Configuration (Priority: P3)

**Goal**: Dashboard auto-scans the configured default path on load. New projects in the path appear without manual addition.

**Independent Test**: Set default scan path, add a new git repo to that path, refresh dashboard, verify new project appears in table.

### Implementation for User Story 3

- [x] T019 [US3] Verify `src/frontend/src/routes/App.svelte` calls `handleScan(settings.lastPath)` on mount when `settings.lastPath` is configured
- [x] T020 [US3] Verify `src/frontend/src/lib/stores/settings.ts` `getSettings()` returns `{ lastPath: '/home/cheta/code' }` as default
- [x] T021 [US3] Verify `saveSettings({ lastPath: path })` is called after successful scan in `App.svelte`

**Checkpoint**: All user stories should now be independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Final verification, test execution, and cleanup.

- [ ] T022 [P] Run `bun test` -- verify all existing tests pass (fs.test.ts, git.test.ts, api.test.ts)
- [x] T023 [P] Run `bun run dev` -- verify server starts without errors on http://localhost:3000 and http://localhost:5173
- [x] T024 [P] Grep for any remaining references to deleted components: `grep -r "ProjectCard\|BranchSelector\|StatusBadge\|SkeletonCard\|BulkActionBar" src/` -- should return zero results
- [x] T025 Verify table renders with 50+ projects without performance degradation (manual visual check)
- [x] T026 [P] Verify dark mode contrast is readable (manual visual check: text vs background, status colors distinguishable)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies
- **Foundational (Phase 2)**: No dependencies -- BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Foundational (T001-T003)
- **User Story 2 (Phase 4)**: Depends on Foundational (T001-T003) + US1 dead code cleanup (T008-T013)
- **User Story 3 (Phase 5)**: Depends on Foundational (T001-T003)
- **Polish (Phase 6)**: Depends on all user story phases

### User Story Dependencies

- **US1 (P1)**: Can start after Foundational -- no dependencies on other stories
- **US2 (P2)**: Can start after Foundational -- depends on US1 dead code deletion (T008-T013) for FR-007/FR-008 compliance
- **US3 (P3)**: Can start after Foundational -- no dependencies on other stories

### Within Each User Story

- Verification tasks before deletion tasks
- Deletion tasks before grep verification
- Tests before polish phase

### Parallel Opportunities

- T002, T003 can run in parallel (different files)
- T009, T010, T011, T012, T013 can all run in parallel (independent file deletions)
- T014 (test) can run in parallel with T015, T016, T017, T018 (different files)
- T019, T020, T021 can run in parallel (verification only, no file conflicts)
- T022, T023, T024, T026 can all run in parallel (independent verification)

---

## Parallel Example: User Story 1

```bash
# Launch all deletions together (different files, no dependencies):
# T009: Delete src/frontend/src/lib/components/BranchSelector.svelte
# T010: Delete src/frontend/src/lib/components/StatusBadge.svelte
# T011: Delete src/frontend/src/lib/components/SkeletonCard.svelte
# T012: Delete src/server/routes/git.ts
# T013: Delete src/server/routes/scan.ts
```

## Parallel Example: User Story 2

```bash
# Launch test and verifications together:
# T014: Add sync test in tests/integration/api.test.ts
# T015: Verify ProjectRow commit/push button
# T016: Verify ProjectRow sync button
# T017: Delete BulkActionBar.svelte
# T018: Grep for Push All references
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 2: Foundational (T001-T003)
2. Complete Phase 3: User Story 1 (T004-T013)
3. **STOP and VALIDATE**: Load dashboard, verify table renders with dark mode, sorting works
4. Deploy/demo if ready

### Incremental Delivery

1. Complete Foundational → Backend bug fixed, settings correct
2. Add User Story 1 → Table UI works, dead code removed → Demo (MVP!)
3. Add User Story 2 → Inline actions work, sync tested → Demo
4. Add User Story 3 → Auto-scan on load → Demo
5. Polish → Run full test suite, verify no dead references

### Parallel Team Strategy

With multiple developers:
1. Team completes Foundational together (T001-T003)
2. Once Foundational is done:
   - Developer A: User Story 1 verification + deletions (T004-T013)
   - Developer B: User Story 2 test + verifications (T014-T018)
   - Developer C: User Story 3 verifications (T019-T021)
3. All stories complete independently, then Polish phase together

---

## Notes

- Most frontend implementation was completed in a prior conversation -- tasks are verification-focused
- T001 (duplicate sync handler removal) is the only code modification needed on the backend
- All deletions are safe -- grep confirmed zero imports of deleted files
- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable
- Commit after each task or logical group
- T014 (sync integration test) and T022 (full test suite) remain incomplete -- pre-existing git template corruption on this system causes `git init` failures in tests. The scan-related tests (5/5) pass cleanly.
