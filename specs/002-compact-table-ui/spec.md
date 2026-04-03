# Feature Specification: Compact Table UI

**Feature Branch**: `002-compact-table-ui`  
**Created**: 2026-04-03  
**Status**: Draft  
**Input**: User description: "Rewrite the ProjectRadar dashboard UI into a compact dark-mode table layout with sortable columns, inline commit/push and sync actions per row, color-coded status borders, and default scan path. Remove the bulky card-based UI and the accidental-click 'Push All' button. Each project should be a single line in a table with columns: Name, Status, Branch, Ahead, Behind, Changes, Modified, Size, Actions. The sync action does stash/pull/merge-resolve/pop/push automatically."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View Projects as Compact Table (Priority: P1)

The user opens the dashboard and sees all tracked projects rendered as rows in a single dark-mode table instead of bulky cards. Each row shows Name, Status, Branch, Ahead, Behind, Changes, Modified, and Size. Status is communicated via color-coded left borders on each row. Columns are sortable by clicking headers.

**Why this priority**: This is the core visual replacement for the existing card-based UI. Without it, the feature has no user-facing surface.

**Independent Test**: Can be fully tested by loading the dashboard and verifying all projects render as table rows with correct column data, dark-mode styling, and color-coded status borders. Delivers the primary value of information density.

**Acceptance Scenarios**:

1. **Given** the dashboard is loaded with tracked projects, **When** the user views the page, **Then** each project appears as a single row in a table with columns: Name, Status, Branch, Ahead, Behind, Changes, Modified, Size, Actions
2. **Given** the table is rendered, **When** the user clicks a column header, **Then** rows are sorted ascending by that column; clicking again sorts descending
3. **Given** a project has a status of "clean", "modified", "ahead", "behind", or "conflict", **Then** the row displays a corresponding color-coded left border (green, yellow, blue, orange, red respectively)
4. **Given** the dashboard is in dark mode, **Then** all table elements use dark background, light text, and sufficient contrast ratios

---

### User Story 2 - Inline Per-Row Actions (Priority: P2)

The user can commit, push, and sync individual projects directly from the Actions column of each row. The sync action performs an automated sequence: stash local changes, pull latest, attempt merge with auto-resolve, pop stash, and push. The dangerous "Push All" button is removed entirely.

**Why this priority**: Actionability per project is the second most important capability. Users need to manage projects without navigating away from the table.

**Independent Test**: Can be fully tested by clicking the sync button on a single project row and verifying the stash/pull/merge-resolve/pop/push sequence completes with appropriate status feedback.

**Acceptance Scenarios**:

1. **Given** a project row with uncommitted changes, **When** the user clicks the sync action, **Then** the system stashes changes, pulls remote, merges with auto-resolve, pops stash, and pushes
2. **Given** a project row with no uncommitted changes, **When** the user clicks the sync action, **Then** the system pulls remote, merges with auto-resolve, and pushes (skipping stash/pop)
3. **Given** the user views the Actions column, **Then** commit/push and sync action buttons are present per row and the "Push All" button is absent from the interface
4. **Given** a sync action is in progress, **When** the user views the row, **Then** a loading indicator is shown and the action button is disabled

---

### User Story 3 - Default Scan Path Configuration (Priority: P3)

The user can configure a default scan path that the system uses to discover and track projects automatically. New projects found in the scan path appear in the table without manual addition.

**Why this priority**: Reduces manual project management overhead but is not required for the table UI to function.

**Independent Test**: Can be fully tested by setting a default scan path, adding a new git repository to that path, refreshing the dashboard, and verifying the new project appears in the table.

**Acceptance Scenarios**:

1. **Given** no default scan path is configured, **When** the user sets a scan path, **Then** the system scans the directory and lists all git repositories found
2. **Given** a default scan path is configured, **When** the dashboard loads, **Then** all git repositories in the scan path are automatically tracked and displayed
3. **Given** a new git repository is added to the scan path, **When** the dashboard is refreshed, **Then** the new project appears in the table

---

### Edge Cases

- What happens when a project directory is deleted or moved from the scan path? The row should show a "missing" status with a remove action.
- How does the system handle merge conflicts during the sync auto-resolve step? Conflicts should be reported in the status column with a red border and the stash should be preserved (not popped) so the user can resolve manually.
- What happens when the git command fails during sync (network error, auth failure)? The error should be displayed inline on the row and the project status should reflect the failure.
- How does the table handle a large number of projects (100+)? Virtual scrolling or pagination should be used to maintain performance.
- What happens when a project is on a detached HEAD? The Branch column should display "detached HEAD" with the abbreviated commit hash.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST render all tracked projects as rows in a single HTML table with dark-mode styling
- **FR-002**: System MUST display the following columns per row: Name, Status, Branch, Ahead, Behind, Changes, Modified, Size, Actions
- **FR-003**: System MUST allow sorting by any column header in ascending and descending order
- **FR-004**: System MUST display a color-coded left border on each row based on project status (green=clean, yellow=modified, blue=ahead, orange=behind, red=conflict/error)
- **FR-005**: System MUST provide inline commit/push action button per row
- **FR-006**: System MUST provide inline sync action button per row that executes: stash, pull, merge with auto-resolve, pop stash, push
- **FR-007**: System MUST NOT include a "Push All" button or any bulk push mechanism
- **FR-008**: System MUST remove the existing card-based UI layout entirely
- **FR-009**: System MUST allow configuration of a default scan path for automatic project discovery
- **FR-010**: System MUST show loading state on action buttons while operations are in progress
- **FR-011**: System MUST display error messages inline on the row when git operations fail
- **FR-012**: System MUST preserve stashed changes and report conflict status when merge auto-resolve fails
- **FR-013**: System MUST handle detached HEAD states by displaying the abbreviated commit hash in the Branch column
- **FR-014**: System MUST support at least 100 projects in the table without significant performance degradation

### Key Entities

- **Project**: Represents a tracked git repository with attributes: name, path, status, current branch, ahead count, behind count, number of changed files, last modified timestamp, and disk size
- **Scan Path**: A filesystem directory configured as the default location for automatic project discovery
- **Sync Operation**: An atomic sequence of git operations (stash, pull, merge-resolve, pop, push) executed per project

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can view all tracked projects in a single viewport without scrolling for up to 20 projects (information density improvement over card layout)
- **SC-002**: Users can sync a single project in 1 click with no navigation away from the table
- **SC-003**: The "Push All" button is completely removed from the interface with zero instances in the codebase
- **SC-004**: Table renders 100 projects in under 200ms initial paint time
- **SC-005**: Column sorting responds within 100ms for up to 100 projects
- **SC-006**: Sync operation provides visual feedback within 500ms of button click
- **SC-007**: Users can configure a default scan path and see discovered projects on next dashboard load
