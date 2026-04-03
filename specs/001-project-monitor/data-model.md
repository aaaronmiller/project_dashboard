# Data Model: Project Monitor Dashboard

**Feature**: ProjectRadar - Project Monitoring & Git Management
**Date**: 2026-03-05

## Core Entities

### Project

Represents a scanned directory that may or may not be a Git repository.

**Fields**:
- `name: string` - Folder name (last segment of path)
- `fullPath: string` - Absolute path to project root
- `fileCount: number` - Total number of files recursively (excluding .git and node_modules)
- `folderSize: number` - Total size in bytes (including node_modules)
- `hasNodeModules: boolean` - Whether node_modules directory exists
- `nodeModulesSize: number` - Size of node_modules in bytes (0 if absent)
- `lastModified: string` - ISO 8601 timestamp of most recently modified file in the folder
- `isGitRepo: boolean` - True if .git directory exists at root
- `gitStatus: GitStatus | null` - Populated only if `isGitRepo` is true
- `statusLabel: ProjectStatus` - One of: `CLEAN`, `DIRTY`, `CONFLICT`, `NO_REMOTE`, `NOT_A_REPO`

**Derived fields** (computed on frontend):
- `displaySize: string` - Human-readable size (e.g., "12.3 MB")
- `displayLastModified: string` - Relative time (e.g., "2 days ago")
- `isExpanded: boolean` - UI state for expanded/collapsed card

---

### GitStatus

Detailed Git metadata for a repository.

**Fields**:
- `currentBranch: string` - Name of the currently checked-out branch
- `branches: string[]` - All local branch names
- `remoteBranches: string[]` - All remote-tracking branches (optional, may be empty)
- `aheadCount: number` - Number of commits local branch is ahead of its upstream
- `behindCount: number` - Number of commits local branch is behind its upstream
- `trackedChanges: number` - Count of modified, added, or deleted tracked files (from `git status --porcelain`)
- `untrackedCount: number` - Count of untracked files
- `hasConflicts: boolean` - True if merge conflicts exist (unmerged paths)
- `commitCount: number` - Total number of commits on current branch (via `git rev-list --count HEAD`)
- `lastCommitMessage: string` - Subject line of most recent commit
- `hasRemote: boolean` - True if a remote named 'origin' exists and is configured
- `remoteUrl: string | null` - URL of origin remote (may be empty if no remote)
- `changedFiles: ChangedFile[]` - Detailed list of file changes with status codes

**Derived/computed**:
- `statusLabel: GitStatusLabel` - Computed from fields:
  - `CLEAN`: `trackedChanges === 0 && untrackedCount === 0 && !hasConflicts && aheadCount === 0 && behindCount === 0`
  - `DIRTY`: `trackedChanges > 0 || untrackedCount > 0 || (aheadCount > 0 && behindCount === 0)`
  - `CONFLICT`: `hasConflicts === true`
  - `NO_REMOTE`: `hasRemote === false && (trackedChanges > 0 || untrackedCount > 0)`
  - Default: `DIRTY` or `CONFLICT` based on state

---

### ChangedFile

A file with modifications in the working tree or staging area.

**Fields**:
- `path: string` - Path relative to repository root
- `status: string` - One-letter status code from `git status --porcelain=v2`:
  - `1` - Modified (tracked)
  - `2` - Added (tracked)
  - `3` - Deleted (tracked)
  - `4` - Renamed/copied
  - `5` - Type changed
  - `?` - Untracked
  - `u` - Unmerged/conflict
- `statusText: string` - Human-readable label (e.g., "Modified", "Added", "Deleted", "Untracked", "Conflict")

**Display formatting**: Show icon + status code + path (e.g., "M src/main.ts")

---

### CommitResult

Result of a commit operation.

**Fields**:
- `success: boolean`
- `message: string` - User-provided commit message (may be truncated)
- `commitHash: string | null` - Full 40-char SHA if successful
- `shortHash: string | null` - 7-character abbreviated hash
- `errorDetails: string | null` - Error message if failed
- `timestamp: string` - ISO 8601 commit time (from Git)

---

### PushResult

Result of a push operation.

**Fields**:
- `success: boolean`
- `action: PushAction` - One of:
  - `pushed_to_main` - Successfully pushed to the default/main branch
  - `pushed_to_new_branch` - Created new branch and pushed there (conflict fallback)
  - `conflict_detected` - Push rejected, conflict exists (user must resolve)
  - `no_remote` - No remote configured
  - `error` - Other failure (network, auth, etc.)
- `branchName: string` - Branch that was pushed (existing or newly created)
- `newBranchCreated: boolean` - True if branch was created during this operation
- `message: string` - Human-readable outcome message
- `errorDetails: string | null` - Stack trace or error output if failed

---

### ProjectStatus (Union Type)

The overall status label for a Project (computed, not stored):

- `CLEAN` - Repo synced with remote, no local changes
- `DIRTY` - Has uncommitted changes or is ahead of remote (but no conflicts)
- `CONFLICT` - Merge conflicts present, push blocked
- `NO_REMOTE` - Git repo exists but no remote origin configured
- `NOT_A_REPO` - Not a Git repository at all

**Determination logic** (frontend derived from `gitStatus`):
```javascript
if (!project.isGitRepo) return 'NOT_A_REPO';
if (project.gitStatus.hasConflicts) return 'CONFLICT';
if (project.gitStatus.trackedChanges > 0 || project.gitStatus.untrackedCount > 0) return 'DIRTY';
if (project.gitStatus.aheadCount > 0 && project.gitStatus.behindCount === 0) return 'DIRTY';
if (!project.gitStatus.hasRemote) return 'NO_REMOTE';
if (project.gitStatus.aheadCount === 0 && project.gitStatus.behindCount === 0 &&
    project.gitStatus.trackedChanges === 0 && project.gitStatus.untrackedCount === 0) {
  return 'CLEAN';
}
return 'DIRTY';
```

---

## Data Flow

1. **Scan Request**:
   - Frontend sends `{ path: string }` to `POST /api/scan`
   - Backend walks directory, for each subdirectory:
     - Compute file count (skipping .git, node_modules)
     - Compute total size
     - Detect .git → run `git status --porcelain=v2 --branch`, `git branch -a`, etc.
     - Build `Project` object with populated `gitStatus` if applicable
   - Backend returns `Project[]` as JSON array

2. **Commit & Push Request**:
   - Frontend sends `{ path, message, branch, createBranch? }` to `POST /api/git/commit-push`
   - Backend executes:
     - `git add -A`
     - `git commit -m "message"`
     - If branch doesn't exist locally: `git checkout -b branch`
     - `git push origin branch --set-upstream`
     - Capture stdout/stderr
   - Backend returns `CommitResult` and `PushResult` (may be combined into single GitActionResult)
   - Frontend updates project card with new status (triggers re-scan or local update)

3. **Status Refresh**:
   - After commit/push success, either:
     - Call `/api/scan` again for that single project (reliable)
     - Or locally update state based on expected outcome (optimistic, cheaper)
   - Recommended: re-scan single project to ensure accuracy

---

## Validation Rules

- `fullPath` must be absolute and resolve to existing directory (backend validates)
- `fileCount` >= 0, `folderSize` >= 0
- `gitStatus` fields: all counts >= 0, branch names non-empty strings
- `statusLabel` always computed, never stored
- `node_modulesSize` can be 0 even if `hasNodeModules` is true (empty directory)

---

## Storage & Persistence

- No database: all state is in-memory on frontend (Svelte $state store)
- `localStorage` key: `project-monitor-last-path` - stores last scanned folder path
- No persistence of project results between refresh (re-scan on load)

---

## Relationships

- One `Project` may have zero or one `GitStatus` (1:0..1)
- `Project` does NOT belong to any user (single-user local app)
- No cross-project dependencies

---

## API Contracts

See `/contracts/` directory for OpenAPI specification and type definitions.
