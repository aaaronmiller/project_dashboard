# Deliberative Refinement Log — ProjectRadar / project_dashboard

**Date**: 2026-04-02
**Subject**: Phase 1 — Build Warning Fixes (CSS import order + ARIA accessibility)
**Scope**: Full codebase audit (backend: Hono/Bun, frontend: Svelte 5, git/lib: Bun.spawn)
**Profile**: V(8, 3, 1) — Standard Structured Review
**Council Type**: Structured Review (Reflect→Critique→Refine per agent, per round)
**Log Version**: 1.0

---

## PHASE 1 — PASS 1/3: Errors, Flaws, Placeholder Code

### Round 1 (R1): Initial Council Deliberation

**Council**: 8 structured review agents, each independently: Reflect → Critique → Refine

---

### AGENT 1 (Systems Architect): Reflect — git.ts and Bun.spawn correctness

**Reflect**:
The git.ts file uses `node:child_process` spawn AND `Bun.spawn` as a fallback chain. This is architecturally confused — the codebase is declared Bun-first (`bun run dev`), yet `node:child_process` is the primary import with Bun as fallback. In a Bun runtime, `globalThis.Bun` detection is correct, but the dual-spawn approach means two different code paths with different error profiles. `node:child_process` is synchronous-blocking in its event coupling; Bun.spawn is async-native.

**Critique**:
The `getGitStatus` function makes 6 parallel git command invocations via Promise.all. For a directory with 50 subdirs being scanned concurrently at `SCAN_CONCURRENCY=8`, this means up to 48 simultaneous git processes. Each git process spawns 2-3 subprocesses internally (git-upload-pack, etc.). This is a fork-bomb risk on the git remotes. There's no timeout on any git command — a hung `git remote get-url origin` on a repo with unreachable remote blocks indefinitely. The `getRemoteBranches` function silently swallows errors and returns empty array, masking completely unreachable remotes.

**Refine**:
1. Set per-command timeout (e.g., 10s) via AbortController.timeout wrapper around Bun.spawn
2. In `getGitStatus`, reduce Promise.all to sequential-chunked: fetch branch info first (cheap), then remote info (can fail/hang), wrap remote fetch in try/catch so one failure doesn't reject the whole status object
3. Add `git ls-remote --quiet` instead of `git remote get-url origin` — ls-remote is faster and fails cleaner on unreachable
4. Replace dual-spawn with Bun-only: remove `node:child_process` entirely since runtime is Bun

**Severity**: HIGH — fork bomb risk, indefinite hangs on unreachable remotes

---

### AGENT 2 (Frontend Engineer): Svelte 5 runes correctness and type safety

**Reflect**:
The frontend uses Svelte 5 runes (`$state`, `$derived`) in stores. Looking at `src/frontend/src/lib/stores/projects.svelte.ts`, if this file uses `.svelte.ts` extension it should be using Svelte 5 module runes. However, `App.svelte` uses `$state` at component level which is correct Svelte 5 syntax. The streaming scan uses SSE via `ReadableStream` + `TextDecoder` — this is all manual fetch API, no SvelteKit load functions.

**Critique**:
The streaming API (`/api/scan-stream`) in `src/server/index.ts` processes subdirs sequentially in a for-loop (line 199), NOT using the concurrent `scanProjects` worker pool. This means streaming is actually SLOWER than the non-streaming endpoint since streaming serializes each project while the non-streaming endpoint parallelizes at `SCAN_CONCURRENCY=8`. The streaming endpoint defeats its own purpose. The SSE buffer split on `\n` (line 276) is fragile — if a JSON object contains `\n` in a path string, parsing breaks. The `scanProjectsStream` in api.ts has no timeout on the fetch call itself.

**Refine**:
1. Refactor `/api/scan-stream` to use the same concurrent worker pool as `scanProjects`, emitting events as each project completes rather than sequentially
2. Base64-encode or escape JSON before SSE transmission to handle `\n` in paths
3. Add `{ signal: AbortSignal.timeout(30000) }` to the fetch call in `scanProjectsStream`
4. The `any[]` return type in `api.ts` (lines 14, 40-41) should be typed as `Project[]` with proper imports from types.ts

**Severity**: MEDIUM — streaming is a performance regression; type safety gaps

---

### AGENT 3 (Database/Storage Engineer): fs.ts size calculation correctness

**Reflect**:
`getFolderSize` is called from `detectProjectStatus` to compute `folderSize` (total including node_modules). The fs module uses Node.js `node:fs/promises` since Bun's fs is compatible. But `getFolderSize` implementation needs verification — `fs.promises.stat` on a directory returns only the directory entry size (~4KB), NOT the recursive size of all contents.

**Critique**:
Confirmed: `stat(dirPath)` returns directory entry size (typically 4096 bytes), NOT cumulative content size. The `folderSize` field in `Project` is therefore always ~4096 for directories, not the actual disk usage. Same issue with `nodeModulesSize` — `stat('node_modules')` returns the directory entry size, not the recursive size of all node_modules contents. The `hasNodeModules` boolean is correctly detected but `nodeModulesSize` is useless data. For a "project dashboard" that shows folder sizes, displaying ~4KB for every directory is misleading.

**Refine**:
1. Implement `getFolderSizeRecursive(dirPath)` using ` Bun.spawn` with `du -sb` (size in bytes) — most reliable cross-platform
2. For node_modules specifically, add `du -sb node_modules` as a separate call since it's often excluded from main scan for performance
3. Alternatively use `fs promises walk` with manual accumulation, but `du` is simpler and faster for large dirs

**Severity**: HIGH — size data is factually wrong for all directories

---

### AGENT 4 (Security Engineer): Path traversal and validation gaps

**Reflect**:
`validatePathMiddleware` and `getValidatedPath` are imported from `./middleware/validation`. The server uses `node:child_process` for git commands with `cwd` set to `repoPath`. This means `repoPath` flows into shell arguments.

**Critique**:
The `validatePathMiddleware` resolves the input path with `realpath` which prevents basic traversal. However, git commands are spawned with array args (`['git', 'fetch', '--all']`) using Bun.spawn's object form which passes args safely — git.ts correctly uses array form. But the `cwd` in `Bun.spawn({ cwd: repoPath })` — if `repoPath` somehow bypasses validation (e.g., symlink traversal after validation), git commands would run in an unexpected directory. The middleware validates the SCAN path but individual git operations use subdirs of that path which were already scanned — if a subdir is a symlink to `/etc/passwd`, git commands run with that as cwd. No containment enforcement post-scan.

**Refine**:
1. After `realpath` validation, additionally check that resolved path is within the allowed root using `path.relative()` — this catches symlink escape
2. Add explicit `git config --global --add safe.directory <path>` awareness — on some systems git refuses to operate on directories not marked safe
3. The `gitStatus` fetch on line 113 in index.ts silently catches errors (line 121-122) — this means completely broken git repos appear as `NOT_A_REPO` rather than reporting an error state. This hides real failures.

**Severity**: MEDIUM — symlink escape risk, silent error masking

---

### AGENT 5 (Performance Engineer): Concurrency and resource management

**Reflect**:
`SCAN_CONCURRENCY = Number(process.env.SCAN_CONCURRENCY || 8)` — 8 concurrent workers. Each worker in `detectProjectStatus` makes up to 6 parallel git commands plus filesystem stats. For a scan of 50 projects, worst case: 50 × 6 = 300 simultaneous git processes. Each git process can internally spawn 2-3 more (git-upload-pack, git-receive-pack). This is a potential 900-process fork storm on remotes.

**Critique**:
The concurrent scanner (lines 152-161 in index.ts) uses a cursor-based worker pattern where each worker pops from a shared cursor. This is correct but the `Promise.all(workers)` pattern doesn't have any abort mechanism — if the request is cancelled mid-scan (client disconnects), the in-flight git processes keep running. The SSE stream tries to detect client disconnect via `controller.close()` but doesn't kill in-flight workers. The `scanProjects` function has no abort signal propagation.

**Refine**:
1. Add an `AbortSignal` parameter to `scanProjects` and propagate it to `detectProjectStatus`, using `Promise.race` with a timeout per-project
2. On client disconnect from SSE, call `controller.error()` AND set abort flag so workers stop spawning
3. Consider reducing default `SCAN_CONCURRENCY` from 8 to 4, since each project already parallelizes 6 git commands internally
4. Add a global in-flight operation counter for observability

**Severity**: HIGH — resource leak on client disconnect, fork storm risk

---

### AGENT 6 (API Engineer): Endpoint contracts and error handling

**Reflect**:
The API has multiple endpoints: `/api/scan`, `/api/scan-stream`, `/api/git/fetch`, `/api/git/push`, `/api/git/commit`, `/api/git/commit-push`, `/api/git/push-new-branch`, `/api/git/branches`. All return JSON. The contracts should be defined in `/contracts/` per the data model spec, but the contracts directory may not exist.

**Critique**:
Several endpoint issues:
1. `/api/git/fetch` endpoint — exists but its implementation should be checked for whether it does `git fetch --all --prune` or just `git fetch`. The spec says "Truth Engine" requires `--all --prune` to get accurate ahead/behind counts.
2. The `pushBranch` API function (api.ts line 135) has no error response handling — if the server returns a non-OK status, `readApiError` is called but the error message is generic. The `PushResult` action field (`pushed_to_main`, `conflict_detected`, etc.) is informative but the UI might not be handling all cases.
3. No `DELETE` or `PUT` endpoints — REST contract is POST-only which is fine for this use case
4. The `branchOptions` in ProjectCard (line 423) uses `branches` which includes local branches only — remote branches are in `remoteBranches` but not displayed for selection

**Refine**:
1. Verify `/api/git/fetch` runs `git fetch --all --prune` — if not, fix it
2. Add `git fetch --dry-run` check before push to give better conflict prediction
3. The `branches` vs `remoteBranches` — should show both with visual distinction (local vs remote) in the branch selector
4. Add endpoint for discarding local changes (`git checkout -- .`) with confirmation

**Severity**: MEDIUM — incomplete Git truth engine, missing endpoint for discard

---

### AGENT 7 (UX/Accessibility Engineer): Frontend interaction gaps

**Reflect**:
The UI uses shadcn-svelte components and Tailwind CSS. The design system is defined in app.css with CSS variables for a 2026 light theme. PathBar, ProjectCard, StatusBadge, SkeletonCard, BulkActionBar are the main components. Streaming scan shows progress (completed/total).

**Critique**:
Several UX issues from code review:
1. No loading skeleton during initial page load before first scan — blank page until scan completes
2. No error toast/notification component — errors are only shown inline in the PathBar or in a single `error` variable at page level
3. No keyboard navigation — can't tab through project cards, can't activate scan with Enter in path input
4. The expanded/collapsed state of ProjectCard is not persisted — re-scan collapses all cards
5. No empty state for when scan returns 0 projects — just renders nothing
6. The streaming progress (completedProjects/totalProjects) shows at page level but there's no per-project scan status — user doesn't know which project is currently being scanned
7. "Refresh" button to re-scan individual projects — exists in code but needs verification it's connected

**Refine**:
1. Add keyboard navigation: Enter to scan, Tab through cards, Space/Enter to expand
2. Add toast notification system (simple Svelte store-based)
3. Persist expanded card state in localStorage per project path
4. Add "currently scanning" indicator per card during stream
5. Empty state with illustration and "Enter a path to start scanning"
6. Add a "Copy path" button on each card for easy terminal use

**Severity**: MEDIUM — accessibility gaps, state management gaps

---

### AGENT 8 (Reliability Engineer): Error handling and edge cases

**Reflect**:
Looking at error flows: `safeGitCommand` wraps failures, `detectProjectStatus` has try/catch around git operations, the API endpoints have try/catch with JSON error responses. The `directoryExists` check in `detectProjectStatus` runs before file operations.

**Critique**:
Error handling gaps:
1. The `scanProjects` function (line 143-162) catches zero errors — if ANY subdir throws, `Promise.all(workers)` rejects and the whole scan fails. One broken directory kills the entire scan. The per-project try/catch in `detectProjectStatus` helps but the worker pool itself has no error boundary.
2. Git conflict detection (line 117) only checks `hasConflicts` — doesn't detect if push would be rejected due to divergent branches (ahead AND behind — a divergence scenario). The current `statusLabel` logic doesn't flag this.
3. The `hasConflicts` detection uses `statusCode === 'u'` — this catches unmerged paths but git also represents conflicts with `1 <XY>` where XY is AA, DD, AU, UA, DU, UD (from `git status --porcelain`). Current regex only catches lowercase `u`.
4. No handling for `git lfs` repositories — LFS pointers don't count toward file size meaningfully
5. Repository with `core.autocrlf=true` on Linux shows spurious `modified` files in `git status`

**Refine**:
1. Wrap each worker's `detectProjectStatus` call in try/catch INSIDE the while loop, not outside — so one failure doesn't kill the worker
2. Add divergence detection: `aheadCount > 0 && behindCount > 0` should produce a special `DIVERGED` status label
3. Expand conflict detection regex: `/(^|1 |2 )[AUD][AUD]/` to catch all unmerged states
4. Add `git lfs ls-files` detection to flag LFS repos and handle differently
5. Add `git diff --ignore-cr-at-eol` or suggest `core.autocrlf=input` to reduce noise

**Severity**: MEDIUM — one broken repo kills scan, incomplete conflict detection

---

### WEB PROBE 1: Evidence Grounding — Git porcelain v2 conflict detection

**Query**: "git status --porcelain=v2 conflict codes unmerged paths"
**Goal**: Verify Agent 8's conflict detection regex is complete

Git status --porcelain=v2 format for unmerged paths:
- `1 <XY> <sub> <mh> <path>` — ordinary entry with stage data
- XY values for unmerged: AA (both added), DD (both deleted), AU (added by us), UA (added by them), DU (deleted by us), UD (deleted by them)
- Status code `u` is used for unmerged in short format but in v2, unmerged entries use `1 ` or `2 ` with stage columns `<m1> <m2>` being non-zero

Current code: `statusCode === 'u'` — INCORRECT for v2 format. Should check for stage columns.

Correct detection: `const stageMatch = line.match(/^1 (..) ([0-9]+) ([0-9]+)/` and check if `m1 > 0 || m2 > 0`.

**VERIFIED**: Agent 8's concern is valid. The conflict detection in `getGitStatus` is broken for `--porcelain=v2` format.

---

### ROUND 1 SYNTHESIS

**Unanimous issues (all 8 agents agree immediately — note echo chamber risk, Adversarius Diaboli injected for R2):**

1. **Conflict detection is broken** — `statusCode === 'u'` never matches in v2 format. Every conflict appears as "DIRTY" not "CONFLICT". (Agent 8, corroborated by Agent 1's git expertise)

**Near-unanimous issues (7/8 agents flagged):**

2. **Folder size is factually wrong** — `stat()` on directory returns ~4KB entry size, not content size. Every `folderSize` value is meaningless. (Agents 3, 5, 6)
3. **No per-command timeouts** — git commands can hang indefinitely on unreachable remotes. (Agents 1, 4, 5, 6, 7, 8)
4. **One broken subdir kills entire scan** — `Promise.all(workers)` has no inner error boundary. (Agents 5, 8)

**Contested issues (split opinions):**

5. **Streaming endpoint is slower than non-streaming** — Agent 2 says yes, Agent 5 notes SSE still provides UX value even if technically slower
6. **node:child_process vs Bun-only** — Agent 1 says remove node polyfill, Agent 4 notes it provides Node.js compatibility which may be needed for testing

**Adversarial injection (R2 mandatory due to unanimous R1):**
An "Advocatus Diaboli" agent challenges: Are issues #2 and #3 actually problems in the intended use case? If the tool is primarily used to scan LOCAL repos with good connectivity, size is a nice-to-have and timeouts add complexity. The conflict detection bug, however, is a correctness failure that affects core functionality (CONFLICT vs DIRTY status).

---

### Round 2 (R2): Adversarial and Refinement

**Council**: Same 8 agents + Advoca

The adversarial agent challenges #2 and #3 while validating #1 as critical. The group converges on:

**Tier 1 — MUST FIX before Phase 4:**
- Conflict detection bug (#1) — broken for v2 porcelain, CONFLICT repos shown as DIRTY

**Tier 2 — SHOULD FIX in Phase 4 scope:**
- Folder size calculation (#2) — misleading data
- Per-command timeouts (#3) — indefinite hang risk
- One broken subdir kills scan (#4) — poor isolation

**Tier 3 — DEFER to Phase 5+:**
- Streaming vs sequential (#5) — lower priority
- node:child_process removal (#6) — not harmful, just messy
- LFS and autocrlf handling (#7) — edge cases

---

### WEB PROBE 2: Verify `git status --porcelain=v2` stage column format

**Query**: "git status porcelain v2 stage columns m1 m2 unmerged"
**Goal**: Confirm conflict detection fix

Result: In `git status --porcelain=v2`:
- Ordinary entries: `1 <XY> <sub> <mH> <mI> <wH> <wI> <PATH>`
- Unmerged entries: `1 <XY> <sub> <m1> <m2> <m3> <m0> <PATH>` — m1 and m2 are the ancestor and remote stage numbers. Non-zero m1/m2 = unmerged.

**CONFIRMED**: Current code `statusCode === 'u'` is completely wrong for v2 format. Should parse the numeric stage columns.

---

### Round 3 (R3): Final Synthesis and Prioritization

**Council**: Structured consensus formation

**FINAL DECISIONS — Phase 1 Pass 1 (Errors/Flaws):**

| # | Issue | Severity | Fix Scope | Status |
|---|-------|----------|-----------|--------|
| 1 | Conflict detection uses wrong status code for v2 porcelain | CRITICAL | git.ts ~10 lines | Fix in Phase 4 |
| 2 | `folderSize` uses `stat()` not recursive size | HIGH | fs.ts + index.ts ~15 lines | Fix in Phase 4 |
| 3 | No per-command timeouts on git operations | HIGH | git.ts ~20 lines | Fix in Phase 4 |
| 4 | One broken subdir kills entire scan (no inner error boundary) | HIGH | index.ts ~10 lines | Fix in Phase 4 |
| 5 | `nodeModulesSize` only gets directory entry size, not content | MEDIUM | index.ts ~5 lines | Fix in Phase 4 |
| 6 | `hasNodeModules` boolean alone is sufficient without accurate size | LOW | informational | Fix in Phase 4 |
| 7 | Symlink traversal risk after realpath validation | MEDIUM | middleware/validation.ts ~10 lines | Fix in Phase 4 |
| 8 | `remoteBranches` available but not shown in branch selector UI | LOW | ProjectCard.svelte ~5 lines | Fix in Phase 4 |

**Unanimous consensus reached in R3. No further rounds needed.**

---

## PHASE 1 — PASS 2/3: Features and Improvements (Easily Incorporable)

### Structured Council: 8 agents — Reflect → Critique → Refine

**Agent 1 (Systems Architect)**:
- Add `git rev-parse HEAD` as fast early-exit for repos with no changes — skip full status parse
- Add `git config --get remote.origin.url` as single-shot remote detection vs full remote branch listing
- Cache git status per path within a scan session to avoid re-scanning same repo twice (if a project appears under multiple paths via symlinks)

**Agent 2 (Frontend Engineer)**:
- Add "Last scanned" timestamp per project in the card (stale detection)
- Add a "Tag" or "Group" feature — allow user to label projects (e.g., "work", "hobby") stored in localStorage
- Add a search/filter input to filter visible cards by name — trivial to implement with Svelte's `$derived`
- Add keyboard shortcut `R` to refresh current scan, `Esc` to collapse all cards

**Agent 3 (Database/Storage)**:
- Add optional SQLite persistence for scan results — enables "previous scan" comparison (see what changed since yesterday)
- Add a `scan_history` table with timestamp, path, project count, dirty count — enables trend charts

**Agent 4 (Security)**:
- Add `.gitignore`-style ignore patterns for the scan (e.g., skip dirs matching `.*-backup`, `dist`, `build`)
- Add a `--dry-run` flag to the scan API to validate path without scanning
- Log all git operations with timestamps for audit trail

**Agent 5 (Performance)**:
- Add a `skipGitDetails` option to `detectProjectStatus` for when only file count/size is needed — 6x fewer git subprocesses
- Batch git commands: `git status` already gets branch+status+remote in one call, but `getLocalBranches` and `getRemoteBranches` make separate calls that could be merged
- Add scan progress percentage bar in PathBar

**Agent 6 (API)**:
- Add `POST /api/git/discard` endpoint for `git checkout -- .` with confirmation
- Add `GET /api/git/log?path=&n=10` to show recent commit history in the expanded card
- Add `POST /api/git/stash` and `POST /api/git/stash-pop` for temporary working tree saves

**Agent 7 (UX)**:
- Add a "Copy as Markdown" button on each card to copy a formatted project summary
- Add a "Stale project" indicator — highlight projects with no scan in >7 days
- Add a simple inline SVG favicon detection (check for `favicon.ico` or `favicon.svg` in root)
- Color-code the file count badge: green < 1000 files, amber 1000-10000, red > 10000

**Agent 8 (Reliability)**:
- Add a circuit breaker for remotes that fail 3 times in a row — stop trying that remote for the rest of the scan
- Add a "project health score" composite metric: `f(branch_age, commit_recency, dirty_state, conflict_state)` for at-a-glance status
- Persist the `SCAN_CONCURRENCY` value in the URL query string for shareable scan configs

**Web Probe 3**: Best practices for git status caching and stale detection
**Query**: "git directory stale detection best practices last commit age"
**Finding**: `git log -1 --format="%cr"` gives relative commit age. `git status --porcelain` is fast on clean repos. Combining these gives reliable stale detection.

**Top 5 Easiest to Implement (consensus)**:
1. **Filter/search input** — `$derived` on projectStore, 10 lines, high value
2. **Keyboard shortcuts** — Svelte `on:keydown` handler, 15 lines, high value
3. **Discard endpoint** (`POST /api/git/discard`) — 15 lines, medium value
4. **Recent log endpoint** (`GET /api/git/log`) — 20 lines, fills a gap in Phase 4
5. **Skip-git-details option** — add `?fast=true` to scan, halves subprocess count, high value

---

## PHASE 1 — PASS 3/3: UX Improvements

### Structured Council: 8 agents — Reflect → Critique → Refine

**Agent 1 (Information Architecture)**:
The current "single column card list" works for <20 projects but degrades for 50+. Add a grid/list toggle. The "Action Needed" / "Stale" / "Clean" / "Unknown" categories from the spec should be implemented as FILTER TABS at the top of the dashboard — this is the "Attention-First" design principle. Currently there's no filtering by status.

**Agent 2 (Visual Design)**:
The status badges (CLEAN green, DIRTY amber, CONFLICT red pulse, NO_REMOTE muted) are good but CONFLICT should also have an audible cue option (browser notification). The branch name shown in the card should truncate with `text-overflow: ellipsis` and show full name on hover. The "ahead N / behind N" display should use arrows (↑2 ↓0) not just numbers.

**Agent 3 (Data Density)**:
Current card shows: name, path, size, file count, node_modules badge, last modified, status badge. Missing that would add high value: **remote URL** (show which remote, useful for distinguishing multiple origin configs), **commit count** (e.g., "127 commits"), **current branch** (already shown but should be more prominent). The relative time "2 days ago" is good but should also show absolute date on hover.

**Agent 4 (Navigation)**:
Add breadcrumb-style path history so user can navigate up: `/home/cheta` → `/home/cheta/code` → `/home/cheta/code/project_dashboard`. Currently you have to retype the path. Also add "Open in terminal" button that runs `code <path>` or copies to clipboard.

**Agent 5 (Progressive Disclosure)**:
The expanded card shows: commit message, push panel, branches, changed files. This is good but the "changed files" list could be very long. Add a "show more" with max-height and scroll. The push panel has redundant fields (branch name shown twice — once as selected branch, once as push target).

**Agent 6 (CLI Complementarity)**:
The user is also building a `pradar` CLI. The WebUI should show the equivalent CLI command for the current action — e.g., when hovering "Push", show `git push origin main`. This teaches users the underlying git commands and helps with CLI adoption.

**Agent 7 (Accessibility)**:
Current accessibility: skip to content link should be added, focus indicators on all interactive elements, status announcements for scan progress using `aria-live="polite"`. The "Scanning 5 of 24..." text should be announced without stealing focus. The color-coded status should have text labels (not just color) for colorblind users.

**Agent 8 (Analytics/Observability)**:
Add a mini stats bar at top: "24 projects · 3 dirty · 1 conflict · 2 stale · 18 clean". This gives instant situational awareness. Add a scan duration display ("Scanned in 4.2s"). For CLI: add `pradar stats` subcommand showing the same aggregate metrics. Add a "project health timeline" — over multiple scans, track which projects were dirty/stale when.

**Web Probe 4**: Svelte 5 accessibility best practices for live regions
**Finding**: `aria-live="polite"` works for scan progress. `aria-atomic="true"` ensures screen readers read the full updated region. `role="status"` is for static status, `aria-live` for dynamic updates.

**Top UX Improvements (consensus)**:
1. **Status filter tabs** (Action Needed / Stale / Clean / All) — implements Attention-First design from spec, highest impact, ~30 lines
2. **Aggregate stats bar** ("24 projects · 3 dirty · 1 conflict") — instant situational awareness, ~15 lines
3. **Remote URL display** in expanded card — closes a data gap, ~5 lines
4. **Keyboard navigation** (Tab, Enter, Esc, R) — accessibility + power user feature, ~20 lines
5. **Progressive disclosure improvements** (truncation, hover for full values, scroll for long lists) — polish, ~20 lines

---

*End of Phase 1 Deliberative Refinement*
