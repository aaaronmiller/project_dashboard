# Feature Specification: Project Monitor Dashboard

**Feature Branch**: `001-project-monitor`
**Created**: 2026-03-05
**Status**: Draft
**Input**: User description: "you did it correctly- I want you to make me a project wher i use a web based interface to monitor the status of all of my projects that are in a specified folder (which can be changed by the user) - when they visit the main page; the folder path should belisted at the top in a text window they can change. THe folder contents should be listed in a vertical list, and tehre should be a scan button next to the path at the top. when pressed, a script will analyze all of the project folders in the given path; and determine if the projects have a git repo or not. if they do, it should show how many branches are present (selectable) as well as the current git status of the project (which branch is currently in use, how many commits, how many tracked an untracked files, etc) Use can then use buttons to commit and push to either the main or another (selectable) branch I have a ubnch of projects; and i think some are  not currently updated and current witht eh web (github) versions. i want to bring all the projects so the web is current. If there are merge conflicts that rpevent the local files from merging with the remote branch, i want the option to create a new branch so i can push the local files there (and not distrube the remote branch - i can deal with the merge conflicts later. NOw we just want to push all the projects to either the main branch (if no merge conflicts exist) or a new branch (if they do) - that way i can clone the projects to a new computer and have the exact same state as currently exists (i tried to just copy the projects directly but i have like a millino files due to all node ede files etc, so i want to just push everything to git and that way i can clone either the main or another branch and brng the new laptop up to current state that way). Also show how many files are in each oflder, the fodler sizes,  - as much metadata as possible"

## User Scenarios & Testing

### User Story 1 - View and Scan Projects (Priority: P1)

The user opens the web application and sees a text input at the top showing a folder path (defaulting to their projects directory). They can edit this path to point to any directory containing project folders. They click the "Scan" button next to the path. The system analyzes each subdirectory, identifies which contain Git repositories, and displays a vertical list showing: project folder name, file count, folder size, and Git status (including current branch, ahead/behind counts, and number of untracked files). The user can expand any project to see more details like available branches.

**Why this priority**: This is the core discovery and visibility feature - without it, no other functionality is possible. It delivers immediate value by showing the user the state of all their projects at a glance.

**Independent Test**: Can be fully tested by entering a path to a directory with multiple project subfolders (some with Git repos, some without) and clicking Scan. The user sees a complete list with metadata and Git status for each project.

**Acceptance Scenarios**:

1. **Given** the user has opened the web application, **When** they enter a valid folder path and click Scan, **Then** the page displays a list of all subdirectories with their file counts, sizes, and for Git repos: current branch, commit counts, and untracked file counts.
2. **Given** the user has scanned a folder containing both Git and non-Git projects, **When** they view the results, **Then** Git repositories show detailed status while non-Git folders are clearly marked as "Not a Git repository".
3. **Given** the user clicks to expand a Git project, **When** the expansion completes, **Then** they see a list of all available branches and can select a different branch to view its status.

---

### User Story 2 - Synchronize Projects with Remote (Priority: P2)

After reviewing the project statuses, the user sees that some projects have local commits not yet pushed to the remote repository. They can select a target branch (defaulting to the current branch) and click "Push" for that project. The system attempts to push the local commits to the selected branch on the remote. If the push would be rejected due to remote changes (non-fast-forward), the system detects this and offers an alternative: create a new branch with a timestamp or user-specified name, and push there instead, preserving the remote branch untouched. The user receives clear feedback about the outcome (success, conflict, error).

**Why this priority**: This addresses the user's primary goal: bringing all projects up to date on the remote, either to main or to a new branch when conflicts exist. It delivers the synchronization capability that motivated the tool.

**Independent Test**: Can be tested by having a project with local commits pending push, and another with both local commits and remote changes creating a conflict. The user should be able to push the first successfully, and for the second, choose to push to a new branch after conflict detection.

**Acceptance Scenarios**:

1. **Given** a project has local commits not yet pushed, **When** the user clicks "Push" and selects the current remote branch (e.g., main), **Then** the push succeeds and the user sees a confirmation that the remote is now up to date.
2. **Given** a project has local commits and the remote has diverged (rejected push), **When** the user clicks "Push", **Then** the system detects the rejection and offers to create a new branch; **When** the user accepts and enters a new branch name, **Then** the local commits are pushed to that new branch, and the original remote branch remains unchanged.
3. **Given** a project has no remote configured, **When** the user clicks "Push", **Then** the system shows an error indicating no remote repository exists.

---

### User Story 3 - Commit Local Changes (Priority: P3)

Before pushing, the user may have uncommitted changes. They can create a commit from the web interface: they enter a commit message and click "Commit" for a project. The system stages all tracked file changes and optionally includes untracked files (with user confirmation). The commit is created locally on the current branch. After committing, the project's status updates to reflect the new commit and reduced/changed untracked file count.

**Why this priority**: Committing is a prerequisite for pushing in many workflows. While the user could commit via Git directly, having this in the web interface streamlines the synchronization flow.

**Independent Test**: Create a project with modified tracked files and/or new untracked files. Through the web interface, select the project, enter a commit message, and commit. Verify that the changes are committed locally and the status updates accordingly.

**Acceptance Scenarios**:

1. **Given** a project has modified tracked files, **When** the user enters a commit message and clicks "Commit", **Then** those changes are committed to the current branch, and the status shows zero untracked modifications (if all were committed).
2. **Given** a project has both tracked modifications and untracked files, **When** the user commits and checks a box to include untracked files, **Then** all changes (tracked and selected untracked files) are committed.
3. **Given** a user attempts to commit with an empty commit message, **When** they click Commit, **Then** the system shows an error requiring a non-empty message.

---

### Edge Cases

- What happens when the specified folder path does not exist or is not accessible? (Show error: "Path not found or inaccessible")
- What happens when a project folder is too large to scan quickly? (Show progress indicator; allow cancellation)
- What happens if the Git command fails due to permission issues or corrupted repository? (Show specific error and continue scanning other projects)
- What happens when multiple users try to scan the same folder or push simultaneously? (This is a single-user local web app; assume single user at a time - document limitation)
- What happens if the remote branch is deleted after the user views status but before they push? (Push will fail; show clear error and suggest checking remote status)
- What if the user enters a relative path? (Convert to absolute path; normalize; store preference)
- What if the folder contains subdirectories that are not Git projects? (Show them in the list with a "Not a Git repository" status)
- What if the Git repository has no remote configured? (Show "No remote" in status and disable push button)
- What if the user's Git credentials are not configured? (Push will fail; show error instructing to configure credentials)

## Requirements

### Functional Requirements

- **FR-001**: The system MUST provide a web-based user interface accessible via browser on the local machine.
- **FR-002**: The main page MUST display a text input field pre-filled with a default folder path (configurable on first run).
- **FR-003**: The user MUST be able to edit the folder path and click a "Scan" button to analyze that directory.
- **FR-004**: The system MUST scan the specified folder and list all immediate subdirectories as potential projects in a vertical list.
- **FR-005**: For each project folder, the system MUST display: folder name, total file count, total folder size (in human-readable format).
- **FR-006**: For folders that contain a Git repository, the system MUST additionally display: current branch name, number of commits ahead/behind the remote branch, number of untracked files, and number of modified tracked files.
- **FR-007**: The user MUST be able to expand a Git project entry to view all available branches in that repository.
- **FR-008**: For each Git project, the interface MUST provide a "Commit" button that opens a commit dialog allowing entry of a commit message and optional inclusion of untracked files.
- **FR-009**: For each Git project, the interface MUST provide a "Push" button that, when clicked, attempts to push the local branch to the selected remote branch.
- **FR-010**: When a push is rejected due to remote changes, the system MUST detect this and offer to create a new branch with a user-specified or auto-generated name, then push to that new branch instead.
- **FR-011**: The system MUST remember the last scanned folder path across sessions (persist in local storage or config file).
- **FR-012**: All Git operations (status, branch listing, commit, push) MUST be executed on the backend server, not in the browser, for security and correctness.
- **FR-013**: The backend MUST validate that the requested path is accessible and within allowed boundaries before scanning (prevent directory traversal attacks).
- **FR-014**: The system MUST handle errors gracefully and display user-friendly messages for any operation failure (e.g., permission denied, repository corrupted, network errors).
- **FR-015**: The interface MUST refresh the project status after successful commit or push operations to reflect the current state.
- **FR-016**: The user MUST be able to select a different target branch from a dropdown when pushing, with the current branch as the default selection.
- **FR-017**: The system MUST display the push outcome clearly: success confirmation, conflict resolution result, or error details.
- **FR-018**: The backend API MUST respond with structured data (JSON) including all project metadata and Git status information.
- **FR-019**: The web interface MUST be responsive and usable on standard desktop screen sizes; no mobile support required.
- **FR-020**: The system MUST log all commit and push actions for audit purposes (log to file or console).

### Key Entities

- **Project**: A directory that may or may not contain a Git repository. Properties: name, path, file count, total size, isGitRepo (boolean), gitStatus (object if true).
- **GitStatus**: Metadata about a Git repository: currentBranch, remoteBranches (list), aheadCount, behindCount, untrackedCount, modifiedCount, hasRemote (boolean), remoteUrl.
- **PushResult**: Outcome of a push operation: success (boolean), action (enum: pushed_to_main, pushed_to_new_branch, conflict_detected, error), message, newBranchName (if created), errorDetails (if failed).
- **CommitResult**: Outcome of a commit: success (boolean), message, commitHash (if successful), errorDetails (if failed).

## Success Criteria

### Measurable Outcomes

- **SC-001**: Users can view the complete status of all projects in a folder (up to 100 projects) within 5 seconds of clicking Scan.
- **SC-002**: The project list accurately reflects Git status: at least 99% of fields (branch names, commit counts, file counts) match actual repository state as verified by direct Git commands.
- **SC-003**: Users can successfully push local commits to the remote main branch for at least 95% of projects that are clean (no conflicts) after one Scan → Commit (if needed) → Push sequence.
- **SC-004**: When conflicts are detected, the system offers a working alternative (new branch push) that succeeds 100% of the time, preserving the remote branch.
- **SC-005**: The interface displays at least 90% of relevant metadata (file count, size, branch names, ahead/behind counts) without requiring the user to run any Git commands manually.
- **SC-006**: Users can differentiate Git and non-Git projects at a glance with 100% accuracy based on visual indicators.
