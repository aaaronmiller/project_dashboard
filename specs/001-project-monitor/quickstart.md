# Quickstart: ProjectRadar Dashboard

**Purpose**: Get the Project Monitor dashboard running on your machine in under 5 minutes.

**Prerequisites**:
- [Bun](https://bun.sh) v1.0+ installed
- Git installed and available in PATH
- A folder containing project subdirectories (some with Git repos)

---

## Step 1: Install Dependencies

From the project root:

```bash
bun install
```

This installs:
- Hono (backend)
- SvelteKit 5 + Svelte 5 runes
- Tailwind CSS v4
- shadcn-svelte components
- Lucide icons

---

## Step 2: Run Development Server

```bash
bun run dev
```

The server starts at `http://localhost:3000`.

---

## Step 3: Open the Dashboard

1. Navigate to `http://localhost:3000` in your browser
2. You'll see a dark-themed dashboard with a path input at the top
3. Enter the path to your projects folder (e.g., `/home/you/projects`)
4. Click **Scan**

---

## Step 4: View Project Status

After scanning completes, you'll see a vertical list of project cards:

**For non-Git projects**:
- Card displays: folder name, size, file count
- Status badge: "NOT_A_REPO" (gray)
- No Git actions available

**For Git repositories**:
- Card displays: branch name, ahead/behind counts, untracked/modified file counts
- Status badges:
  - `CLEAN` (green) - synced with remote, no changes
  - `DIRTY` (amber) - has local changes or commits to push
  - `CONFLICT` (red, pulsing) - merge conflicts detected
  - `NO_REMOTE` (muted) - Git repo but no remote configured
- Expand the card to see all branches and changed files

---

## Step 5: Commit & Push

To synchronize a project with its remote:

1. Expand the project card (if not already)
2. Enter a commit message in the inline input (or accept the auto-generated backup message)
3. Optionally select a different target branch from the dropdown
4. Click **Commit & Push**

**Outcomes**:
- **Success**: green confirmation, project status updates to CLEAN
- **Conflict detected**: amber warning appears with "Push to New Branch" option
  - Click it to create a backup branch (e.g., `backup/2026-03-05-1432`)
  - Original remote branch remains untouched
- **Error**: red error message with details (fix and retry)

---

## Step 6: Bulk Sync (Optional)

Use the global action bar at the top right:

1. Click **Scan All & Push All**
2. Watch the progress indicator as each project is processed
3. Results table shows which branch each project was pushed to
4. Projects with conflicts are skipped (handle individually)

---

## Features at a Glance

| Feature | Description |
|---------|-------------|
| **Configurable path** | Change monitored folder anytime; persists in localStorage |
| **Rich metadata** | File count, folder size (including node_modules badge), last modified |
| **Git status** | Branch info, ahead/behind, untracked/modified counts, conflict detection |
| **Branch selector** | View status of any local branch without switching |
| **Commit + Push** | One-click workflow with conflict fallback to new branch |
| **Push to new branch** | Auto-named backup branch preserves remote integrity |
| **Changed files list** | Expandable view of all tracked/untracked file paths with status icons |
| **Progressive scanning** | See projects appear as they're analyzed (no waiting for slow folders) |
| **Animations** | Subtle microinteractions, status badge entrances, count-up numbers |

---

## Troubleshooting

**"Path not found" error**:
- Verify the path exists and is accessible
- Use absolute path (relative paths are resolved to absolute automatically)
- Check permissions (the server runs with your user's permissions)

**Git operations fail**:
- Ensure Git is installed and in PATH
- Verify SSH keys or credentials are configured for remote access
- Check that the repository is not in a detached HEAD state
- For authentication errors, set up SSH agent or credential helper

**Scan is slow**:
- Large node_modules folders increase scan time (size is measured separately but still traversed)
- Consider excluding certain directories (future enhancement)
- Scanning 100 projects should complete within 5 seconds per SC-001

**Port already in use**:
- Change port in `src/server/index.ts` or set `PORT` environment variable

---

## Next Steps

After scanning and syncing:
1. Copy the entire project to a new machine
2. Clone the `main` branch (or the created backup branches) to reproduce the exact state
3. No need to copy `node_modules` - they'll be restored by `bun install`

---

## Development

If you want to modify the code:

```bash
# Run with hot reload
bun run dev

# Build for production
bun run build

# Start production server
bun run start
```

See `plan.md` for detailed architecture and task breakdown.
