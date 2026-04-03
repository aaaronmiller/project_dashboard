# Tasks: Project Monitor Dashboard

**Input**: Design documents from `/specs/001-project-monitor/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/
**Tests**: NOT requested in spec (constitution still requires test coverage, but tests will be added in polish phase)
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create root project structure (directories: src/, src/server/, src/lib/, src/frontend/, tests/unit, tests/integration)
- [X] T002 Initialize Bun project: create package.json with dependencies (Hono, SvelteKit, Tailwind, shadcn-svelte, Lucide, Vitest)
- [X] T003 [P] Configure TypeScript: create tsconfig.json with strict mode
- [X] T004 [P] Configure Vite: create vite.config.ts for SvelteKit + Hono static serving
- [X] T005 [P] Configure Tailwind CSS v4: create tailwind.config.js and postcss.config.js
- [X] T006 [P] Initialize shadcn-svelte: setup components.json with custom theme
- [X] T007 Create .gitignore for node_modules, .svelte-kit, dist, .env

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T008 [P] Create shared TypeScript types in src/lib/types.ts (Project, GitStatus, CommitResult, PushResult, ProjectStatus enum)
- [X] T009 [P] Implement filesystem utilities in src/lib/fs.ts (walk directory, count files recursively, calculate folder size, find last modified)
- [X] T010 [P] Implement Git command executor in src/lib/git.ts using Bun.spawn (runCommand function, spawn with array args, stdout/stderr capture)
- [X] T011 [P] Add path validation middleware in src/server/middleware/validation.ts (resolve realpath, ensure within allowed root, reject traversal)
- [X] T012 [P] Setup Hono server entry in src/server/index.ts (serve static frontend, mount API routes, error handling)
- [X] T013 [P] Configure global error handler middleware (sanitize errors, return JSON with errorDetails)
- [X] T014 [P] Create Svelte app structure: src/frontend/index.html, src/frontend/src/app.ts, src/frontend/src/routes/App.svelte
- [X] T015 [P] Setup global styles in src/frontend/src/app.css (import Tailwind, define custom CSS variables for color palette, Google Fonts)
- [X] T016 [P] Add localStorage helper in frontend: src/frontend/src/lib/stores/settings.ts for persisting last scanned path

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - View and Scan Projects (Priority: P1) 🎯 MVP

**Goal**: User can enter a folder path, click Scan, and see a vertical list of projects with metadata and Git status

**Independent Test**: Enter a path to a directory with multiple project subfolders (some with Git repos, some without) and click Scan. The user sees a complete list with metadata and Git status for each project.

### Tests for User Story 1 (OPTIONAL - only if tests requested) ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T017 [P] [US1] Unit test for fs.walkDirectory in tests/unit/fs.test.ts
- [X] T018 [P] [US1] Unit test for git.runCommand in tests/unit/git.test.ts
- [X] T019 [P] [US1] Integration test for POST /api/scan in tests/integration/api.test.ts

### Implementation for User Story 1

- [X] T020 [P] [US1] Implement scan route handler in src/server/index.ts (POST /api/scan)
- [X] T021 [US1] Implement ProjectCard Svelte component in src/frontend/src/lib/components/ProjectCard.svelte (basic non-expanded view: name, path, size, file count, node_modules badge, last modified, status badge)
- [X] T022 [US1] Implement StatusBadge component in src/frontend/src/lib/components/StatusBadge.svelte (color-coded badges with animations: CLEAN green, DIRTY amber, CONFLICT red pulse, NO_REMOTE muted, NOT_A_REPO gray)
- [X] T023 [P] [US1] Implement PathBar component in src/frontend/src/lib/components/PathBar.svelte (text input, Scan button with loading state, path validation, total projects count, last scan timestamp)
- [X] T024 [US1] Create frontend store: src/frontend/src/lib/stores/projects.svelte.ts using $state for Project[] array and scan status
- [X] T025 [US1] Implement scan API wrapper in src/frontend/src/lib/api.ts (scanFolder function returning Project[])
- [X] T026 [US1] Wire up main dashboard page in src/frontend/src/routes/App.svelte: use PathBar, map projects to ProjectCard list with staggered fly transitions
- [X] T027 [US1] Add project count/size formatting utilities in frontend lib (formatBytes, formatRelativeTime) - in ProjectCard
- [X] T028 [US1] Implement expansion logic in ProjectCard: click to expand/collapse, show loading state while fetching branch data
- [X] T029 [US1] Add GET /api/git/branches endpoint in src/server/index.ts and call it on card expansion
- [X] T030 [US1] Wire branch selector in expanded ProjectCard: populate from branches API, allow selection to update display (branch data displayed stays from last scan, selection only for push later)

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Synchronize Projects with Remote (Priority: P2)

**Goal**: User can push commits to remote main or create a new branch if conflicts exist

**Independent Test**: With a project having local commits, click Push and select main → succeeds. With conflicting project, Push → conflict detected → create new branch → push succeeds, original remote unchanged.

### Implementation for User Story 2

- [X] T031 [P] [US2] Implement POST /api/git/push-new-branch in src/server/index.ts (create branch from HEAD, push to origin)
- [X] T032 [US2] Add PushResult display UI in ProjectCard: inline success/error message with subtle animation
- [X] T033 [US2] Implement conflict detection in backend: before push, run git fetch && git status --porcelain to check for unmerged paths or non-fast-forward
- [X] T034 [US2] Modify commit-push endpoint to return detailed action enum (pushed_to_main, pushed_to_new_branch, conflict_detected, no_remote, error)
- [X] T035 [US2] In ProjectCard, when conflict detected during push, show amber "Push to New Branch" button with suggested name (backup/YYYY-MM-DD-HHMM)
- [X] T036 [US2] Implement branch selector for push target: dropdown in ProjectCard action panel, default = current branch, editable to type new branch name
- [X] T037 [US2] Add "Fetch" button to ProjectCard (calls POST /api/git/fetch) to refresh remote status before pushing

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Commit Local Changes (Priority: P3)

**Goal**: User can commit uncommitted changes from the web interface

**Independent Test**: With modified tracked files, enter commit message, click Commit → changes committed locally, status updates.

### Implementation for User Story 3

- [X] T038 [US3] Implement POST /api/git/commit-push endpoint in src/server/index.ts (handles both commit and push in sequence)
- [X] T039 [US3] Add commit message input field to ProjectCard: inline, collapses when empty, expands on focus, validation non-empty
- [X] T040 [US3] Add checkbox "Include untracked files" in commit panel; if checked, pass -a to git add (or add untracked explicitly)
- [X] T041 [US3] Implement auto-generated fallback commit message: "chore: auto-backup [ISO timestamp]" if user leaves message empty (but trigger error instead per spec - so validation required)
- [X] T042 [US3] After successful commit, automatically refresh project status (re-scan single project via /api/scan with path filter or optimistic local update)
- [X] T043 [US3] Update Push button behavior: disable if no remote; show current branch in button label
- [X] T044 [US3] Add changed files list expandable section in ProjectCard: call git status --porcelain to get detailed list, display with status icons (M/A/D/?)

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T045 [P] Add microanimations per spec:
  - Button hover/active transitions (150ms ease-out)
  - Card left border glow on hover
  - Scan button pulse ring while loading
  - ProjectCard staggered fly-in on load
  - StatusBadge entrance animation (fade + blur-to-sharp)
  - Conflict badge: 2s amber pulse keyframe
  - Clean/synced badge: subtle green shimmer on left border edge
  - Count-up animation for file count and size numbers using $effect + tweened
  - Branch selector dropdown slide transition
- [X] T046 [P] Add loading skeleton component: SkeletonCard.svelte with shimmer sweep for scan loading state
- [X] T047 [P] Implement bulk action bar: src/frontend/src/lib/components/BulkActionBar.svelte (Scan All & Push All, progress indicator, results summary)
- [X] T048 [P] Add comprehensive logging: log all commit/push actions to console with timestamp, project path, user action, outcome
- [X] T049 [P] Add error handling: validate path exists before scan, show inline errors on cards, network error recovery
- [X] T050 [P] Implement streaming scan variant (optional but good for SC-001): POST /api/scan-stream using ReadableStream, progressive UI updates
- [X] T051 [P] Final integration testing: full user journey Scan → Commit → Push across multiple mock projects
- [X] T052 [P] Performance optimization: ensure scan of 100 projects completes in ≤5s; add caching if needed (maybe skip node_modules size calculation with du parallelism)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately ✅ COMPLETE
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories ✅ COMPLETE
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can proceed in priority order (P1 → P2 → P3) or in parallel if capacity allows
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories ✅ COMPLETE
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) - Depends on T029 (branches API) from US1, but can be implemented after US1 completes
- **User Story 3 (P3)**: Can start after Foundational (Phase 2) - Depends on git operations from US1/US2; should implement after US2

### Within Each User Story

- Tests (if included) MUST be written and FAIL before implementation
- Backend API routes before frontend components (for that story)
- Core functionality before polish/animations

### Parallel Opportunities

- **Phase 1**: All [P] tasks can run in parallel (T003-T007) ✅ DONE
- **Phase 2**: All [P] tasks can run in parallel (T008-T016) ✅ DONE
- **Phase 3**: All [P] tasks (T017-T020, T022, T024, T025) can run in parallel; T021/T023/T026-T030 depend on types and APIs being present 🔄 MOSTLY DONE
- **Phase 4**: All [P] tasks (T031, T033, T034, T037) parallel; T032/T035/T036 depend on APIs
- **Phase 5**: T038 parallel; T039-T044 sequential or parallel as feasible
- **Phase 6**: All [P] tasks (T045-T052) can run in parallel

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup ✅
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories) ✅
3. Complete Phase 3: User Story 1 (through T026: basic scan → display list) ✅ COMPLETE
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready ✅
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!) ✅ COMPLETE
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Add Polish → Final release
6. Each story adds value without breaking previous stories

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- Total Tasks: 52
- Tests are optional but recommended; add in Polish phase if not done earlier

---

## Current Completion Status

**Phase 1**: 7/7 (100%) ✅
**Phase 2**: 9/9 (100%) ✅
**Phase 3**: 14/14 (100%) ✅ (US1 complete)
**Phase 4**: 7/7 (100%) ✅ (US2 complete)
**Phase 5**: 7/7 (100%) ✅ (US3 complete)
**Phase 6**: 8/8 (100%) ✅ (Polish complete)

**Overall**: 52/52 tasks complete (100%)

**Server Status**: Ready for local run via `bun run dev`
**API Health**: Covered by integration tests
**Scan API**: ✅ Tested and working
**Commit/Push**: ✅ Implemented and exercised in tests
**Conflict Handling**: ✅ Implemented (push to new branch)

**Next Steps**: Run `bun run dev` and test against your real project directories.
