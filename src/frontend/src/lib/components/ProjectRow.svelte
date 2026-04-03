<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import StatusBadge from './StatusBadge.svelte';
  import type { Project } from '../../../../lib/types';

  interface Props {
    project: Project;
    onRefresh: () => void;
  }

  let { project, onRefresh }: Props = $props();

  // --- Expanded state ---
  let isExpanded = $state(false);

  // --- Popover state ---
  let activePopover = $state<'fetch' | 'commit' | 'push' | null>(null);
  let commitMessage = $state('');
  let pushTarget = $state<'main' | 'new' | 'force'>('main');
  let popoverPosition = $state<{ x: number; y: number } | null>(null);

  // --- Action state ---
  let isFetching = $state(false);
  let isCommitting = $state(false);
  let isPushing = $state(false);
  let actionMessage = $state<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // --- Relative time ---
  let relativeTime = $derived(formatRelativeTime(project.lastModified));

  // --- Formatted size ---
  let formattedSize = $derived(formatBytes(project.folderSize));

  // --- Derived project stats ---
  let totalChanges = $derived(
    (project.gitStatus?.changedFiles.length ?? 0) + (project.gitStatus?.untrackedCount ?? 0)
  );
  let aheadBehind = $derived(
    project.gitStatus
      ? { ahead: project.gitStatus.aheadCount, behind: project.gitStatus.behindCount }
      : { ahead: 0, behind: 0 }
  );

  // --- Outside click handler ---
  function handleClickOutside(e: MouseEvent) {
    if (!activePopover) return;
    const target = e.target as HTMLElement;
    if (!target.closest('.popover')) {
      activePopover = null;
      popoverPosition = null;
    }
  }

  // --- Toggle row expansion ---
  function toggleExpanded(e: MouseEvent) {
    e.stopPropagation();
    isExpanded = !isExpanded;
    if (!isExpanded) {
      activePopover = null;
      popoverPosition = null;
    }
  }

  // --- Open popover ---
  function openPopover(type: 'fetch' | 'commit' | 'push', e: MouseEvent) {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    popoverPosition = { x: rect.left, y: rect.bottom + 8 };
    activePopover = type;
    if (type === 'commit') commitMessage = '';
    if (type === 'push') pushTarget = 'main';
  }

  // --- Close popover ---
  function closePopover() {
    activePopover = null;
    popoverPosition = null;
  }

  // --- Git actions ---
  async function handleFetch() {
    isFetching = true;
    actionMessage = null;
    try {
      const res = await fetch('/api/git/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: project.fullPath })
      });
      const data = await res.json();
      if (data.success) {
        actionMessage = { text: 'Fetch completed', type: 'success' };
      } else {
        actionMessage = { text: `Fetch failed: ${data.message}`, type: 'error' };
      }
    } catch (err) {
      actionMessage = { text: `Fetch error: ${err}`, type: 'error' };
    } finally {
      isFetching = false;
      onRefresh();
    }
  }

  async function handleCommit() {
    if (!commitMessage.trim()) return;
    isCommitting = true;
    actionMessage = null;
    try {
      const res = await fetch('/api/git/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: project.fullPath, message: commitMessage })
      });
      const data = await res.json();
      if (data.success) {
        actionMessage = { text: `Committed: ${data.commitHash?.slice(0, 7) ?? 'done'}`, type: 'success' };
        commitMessage = '';
      } else {
        actionMessage = { text: `Commit failed: ${data.message}`, type: 'error' };
      }
    } catch (err) {
      actionMessage = { text: `Commit error: ${err}`, type: 'error' };
    } finally {
      isCommitting = false;
      onRefresh();
    }
  }

  async function handlePush() {
    isPushing = true;
    actionMessage = null;
    try {
      const res = await fetch('/api/git/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: project.fullPath, target: pushTarget })
      });
      const data = await res.json();
      if (data.success) {
        actionMessage = { text: `Pushed to ${data.branchName ?? pushTarget}`, type: 'success' };
      } else {
        actionMessage = { text: `Push failed: ${data.message}`, type: 'error' };
      }
    } catch (err) {
      actionMessage = { text: `Push error: ${err}`, type: 'error' };
    } finally {
      isPushing = false;
      onRefresh();
      closePopover();
    }
  }

  // --- Clear action message after delay ---
  let msgTimeout: ReturnType<typeof setTimeout> | null = null;

  function showActionMessage(text: string, type: 'success' | 'error' | 'info') {
    actionMessage = { text, type };
    if (msgTimeout) clearTimeout(msgTimeout);
    msgTimeout = setTimeout(() => { actionMessage = null; }, 5000);
  }

  // --- Keyboard handler for commit input ---
  function handleCommitKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleCommit();
    }
    if (e.key === 'Escape') {
      closePopover();
    }
  }

  // --- Relative time formatter ---
  function formatRelativeTime(isoString: string): string {
    const now = Date.now();
    const then = new Date(isoString).getTime();
    const diffMs = now - then;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffSec < 60) return diffSec <= 5 ? 'just now' : `${diffSec}s ago`;
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;
    if (diffDay < 30) return `${Math.floor(diffDay / 7)}w ago`;
    if (diffDay < 365) return `${Math.floor(diffDay / 30)}mo ago`;
    return `${Math.floor(diffDay / 365)}y ago`;
  }

  // --- Byte size formatter ---
  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 KB';
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(2)} MB`;
  }

  // --- Truncate path for display ---
  let displayPath = $derived(
    project.fullPath.length > 50
      ? '…' + project.fullPath.slice(-48)
      : project.fullPath
  );

  // --- Cleanup ---
  onDestroy(() => {
    if (msgTimeout) clearTimeout(msgTimeout);
  });
</script>

<!-- Main row -->
<tr
  class="project-row"
  class:expanded={isExpanded}
  class:has-action={actionMessage !== null}
  onclick={toggleExpanded}
  tabindex="0"
  onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleExpanded(e); } }}
  role="button"
  aria-expanded={isExpanded}
>
  <td class="cell-expand">
    <span class="chevron" class:open={isExpanded} aria-hidden="true">&#9654;</span>
  </td>

  <td class="cell-name">
    <span class="project-name">{project.name}</span>
  </td>

  <td class="cell-status">
    <StatusBadge status={project.statusLabel} />
  </td>

  <td class="cell-branch">
    <span class="branch-name">
      {project.gitStatus?.currentBranch ?? '—'}
    </span>
  </td>

  <td class="cell-changes">
    {#if totalChanges > 0}
      <span class="change-count" class:has-ahead={aheadBehind.ahead > 0} class:has-behind={aheadBehind.behind > 0}>
        {totalChanges} change{totalChanges !== 1 ? 's' : ''}
        {#if aheadBehind.ahead > 0}
          <span class="ahead-badge">↑{aheadBehind.ahead}</span>
        {/if}
        {#if aheadBehind.behind > 0}
          <span class="behind-badge">↓{aheadBehind.behind}</span>
        {/if}
      </span>
    {:else}
      <span class="no-changes">—</span>
    {/if}
  </td>

  <td class="cell-modified">
    <span class="relative-time">{relativeTime}</span>
  </td>

  <td class="cell-size">
    <span class="size">{formattedSize}</span>
  </td>

  <td class="cell-actions">
    <div class="action-buttons" onclick={(e) => e.stopPropagation()}>
      <button
        class="btn btn-fetch"
        disabled={isFetching}
        onclick={(e) => openPopover('fetch', e)}
        title="Fetch from remote"
      >
        {#if isFetching}
          <span class="spinner" aria-hidden="true"></span>
        {:else}
          ↓
        {/if}
        <span class="btn-label">Fetch</span>
      </button>

      <button
        class="btn btn-commit"
        disabled={isCommitting || totalChanges === 0}
        onclick={(e) => openPopover('commit', e)}
        title="Commit changes"
      >
        {#if isCommitting}
          <span class="spinner" aria-hidden="true"></span>
        {:else}
          ●
        {/if}
        <span class="btn-label">Commit</span>
      </button>

      <button
        class="btn btn-push"
        disabled={isPushing || !project.gitStatus?.hasRemote}
        onclick={(e) => openPopover('push', e)}
        title="Push to remote"
      >
        {#if isPushing}
          <span class="spinner" aria-hidden="true"></span>
        {:else}
          ↑
        {/if}
        <span class="btn-label">Push</span>
      </button>
    </div>
  </td>
</tr>

<!-- Expanded detail row -->
{#if isExpanded}
  <tr class="detail-row">
    <td class="detail-cell" colspan="8">
      <div class="detail-content">
        <!-- Path -->
        <div class="detail-section">
          <span class="detail-label">Path:</span>
          <span class="detail-value path-value">{displayPath}</span>
        </div>

        <!-- Last commit -->
        {#if project.gitStatus?.lastCommitMessage}
          <div class="detail-section">
            <span class="detail-label">Last commit:</span>
            <span class="detail-value">{project.gitStatus.lastCommitMessage}</span>
          </div>
        {/if}

        <!-- Remote -->
        {#if project.gitStatus?.remoteUrl}
          <div class="detail-section">
            <span class="detail-label">Remote:</span>
            <span class="detail-value remote-url">{project.gitStatus.remoteUrl}</span>
          </div>
        {:else}
          <div class="detail-section">
            <span class="detail-label">Remote:</span>
            <span class="detail-value no-remote">No remote configured</span>
          </div>
        {/if}

        <!-- Node modules -->
        {#if project.hasNodeModules}
          <div class="detail-section">
            <span class="detail-label">node_modules:</span>
            <span class="detail-value">{formatBytes(project.nodeModulesSize)}</span>
          </div>
        {/if}

        <!-- Changed files -->
        {#if project.gitStatus && project.gitStatus.changedFiles.length > 0}
          <div class="detail-section files-section">
            <span class="detail-label">Changed files ({project.gitStatus.changedFiles.length}):</span>
            <ul class="changed-files-list">
              {#each project.gitStatus.changedFiles as file}
                <li class="changed-file-item">
                  <span class="file-status" class:status-added={file.status === '2'} class:status-modified={file.status === '1'} class:status-deleted={file.status === '3'}>
                    {file.statusText}
                  </span>
                  <span class="file-path">{file.path}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        <!-- Untracked files -->
        {#if project.gitStatus && project.gitStatus.untrackedCount > 0}
          <div class="detail-section">
            <span class="detail-label">Untracked:</span>
            <span class="detail-value">{project.gitStatus.untrackedCount} untracked file{project.gitStatus.untrackedCount !== 1 ? 's' : ''}</span>
          </div>
        {/if}

        <!-- Action message -->
        {#if actionMessage}
          <div class="action-message" class:type-success={actionMessage.type === 'success'} class:type-error={actionMessage.type === 'error'} class:type-info={actionMessage.type === 'info'}>
            {actionMessage.text}
          </div>
        {/if}
      </div>
    </td>
  </tr>
{/if}

<!-- Popover overlay -->
{#if activePopover && popoverPosition}
  <div class="popover-backdrop" onclick={closePopover}></div>
  <div
    class="popover"
    style="left: {popoverPosition.x}px; top: {popoverPosition.y}px;"
    onclick={(e) => e.stopPropagation()}
    role="dialog"
    aria-label="{activePopover} dialog"
  >
    <!-- Fetch popover -->
    {#if activePopover === 'fetch'}
      <div class="popover-header">
        <span class="popover-title">Fetch from Remote</span>
        <button class="popover-close" onclick={closePopover} aria-label="Close">&times;</button>
      </div>
      <div class="popover-body">
        <p class="popover-description">
          Fetch latest changes from <code class="popover-code">{project.gitStatus?.remoteUrl ?? 'origin'}</code>
        </p>
        <button
          class="btn btn-primary btn-block"
          disabled={isFetching}
          onclick={handleFetch}
        >
          {#if isFetching}
            <span class="spinner" aria-hidden="true"></span> Fetching...
          {:else}
            Fetch Now
          {/if}
        </button>
      </div>
    {/if}

    <!-- Commit popover -->
    {#if activePopover === 'commit'}
      <div class="popover-header">
        <span class="popover-title">Commit Changes</span>
        <button class="popover-close" onclick={closePopover} aria-label="Close">&times;</button>
      </div>
      <div class="popover-body">
        <label class="commit-label" for="commit-input">Commit message</label>
        <textarea
          id="commit-input"
          class="commit-textarea"
          bind:value={commitMessage}
          placeholder="Enter commit message..."
          rows="3"
          onkeydown={handleCommitKeydown}
          autofocus
        ></textarea>
        <p class="commit-hint">Press <kbd>Ctrl+Enter</kbd> to commit</p>
        <button
          class="btn btn-primary btn-block"
          disabled={isCommitting || !commitMessage.trim()}
          onclick={handleCommit}
        >
          {#if isCommitting}
            <span class="spinner" aria-hidden="true"></span> Committing...
          {:else}
            Commit {totalChanges} change{totalChanges !== 1 ? 's' : ''}
          {/if}
        </button>
      </div>
    {/if}

    <!-- Push popover -->
    {#if activePopover === 'push'}
      <div class="popover-header">
        <span class="popover-title">Push to Remote</span>
        <button class="popover-close" onclick={closePopover} aria-label="Close">&times;</button>
      </div>
      <div class="popover-body">
        <p class="popover-description">Choose push target:</p>
        <div class="push-options">
          <label class="push-option" class:active={pushTarget === 'main'}>
            <input type="radio" bind:group={pushTarget} value="main" />
            <span class="push-option-label">
              Push to current branch
              {#if project.gitStatus?.currentBranch}
                (<code class="popover-code">{project.gitStatus.currentBranch}</code>)
              {/if}
            </span>
          </label>
          <label class="push-option" class:active={pushTarget === 'new'}>
            <input type="radio" bind:group={pushTarget} value="new" />
            <span class="push-option-label">Create &amp; push new branch</span>
          </label>
          <label class="push-option" class:active={pushTarget === 'force'}>
            <input type="radio" bind:group={pushTarget} value="force" />
            <span class="push-option-label">Force push <span class="warning-text">(dangerous)</span></span>
          </label>
        </div>
        <button
          class="btn btn-primary btn-block"
          disabled={isPushing}
          onclick={handlePush}
        >
          {#if isPushing}
            <span class="spinner" aria-hidden="true"></span> Pushing...
          {:else}
            Push
          {/if}
        </button>
      </div>
    {/if}
  </div>
{/if}

<style>
  /* === Row === */
  .project-row {
    cursor: pointer;
    transition: background-color 0.15s ease;
  }
  .project-row:hover {
    background-color: var(--color-surface-hover);
  }
  .project-row.expanded {
    background-color: var(--color-surface-hover);
  }
  .project-row:global(.has-action) {
    border-bottom-color: var(--color-primary);
  }

  /* === Cells === */
  td {
    padding: 10px 12px;
    vertical-align: middle;
    border-bottom: 1px solid var(--color-border);
    color: var(--color-text);
    font-size: 13px;
  }

  .cell-expand {
    width: 32px;
    text-align: center;
  }

  .chevron {
    display: inline-block;
    font-size: 10px;
    color: var(--color-text-muted);
    transition: transform 0.2s ease;
  }
  .chevron.open {
    transform: rotate(90deg);
    color: var(--color-primary);
  }

  .cell-name .project-name {
    font-weight: 600;
    color: var(--color-text);
  }

  .cell-branch .branch-name {
    color: var(--color-text-muted);
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    font-size: 12px;
  }

  .cell-changes .change-count {
    color: var(--color-warning);
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .cell-changes .no-changes {
    color: var(--color-text-dim);
  }

  .ahead-badge {
    background: var(--color-info-bg);
    color: var(--color-info);
    padding: 1px 5px;
    border-radius: 9999px;
    font-size: 10px;
    font-weight: 600;
  }
  .behind-badge {
    background: var(--color-warning-bg);
    color: var(--color-warning);
    padding: 1px 5px;
    border-radius: 9999px;
    font-size: 10px;
    font-weight: 600;
  }

  .cell-modified .relative-time {
    color: var(--color-text-muted);
    font-size: 12px;
  }

  .cell-size .size {
    color: var(--color-text-dim);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  /* === Action buttons === */
  .cell-actions {
    text-align: right;
  }

  .action-buttons {
    display: flex;
    gap: 4px;
    justify-content: flex-end;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface);
    color: var(--color-text);
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s ease;
    line-height: 1;
  }
  .btn:hover:not(:disabled) {
    background: var(--color-surface-hover);
    border-color: var(--color-primary);
  }
  .btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .btn:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }
  .btn-fetch:hover:not(:disabled) {
    border-color: var(--color-info);
    color: var(--color-info);
  }
  .btn-commit:hover:not(:disabled) {
    border-color: var(--color-success);
    color: var(--color-success);
  }
  .btn-push:hover:not(:disabled) {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  .spinner {
    display: inline-block;
    width: 12px;
    height: 12px;
    border: 2px solid var(--color-border);
    border-top-color: var(--color-primary);
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner { animation-duration: 0.01ms; }
    .chevron { transition: none; }
    .project-row { transition: none; }
    .btn { transition: none; }
  }

  /* === Detail row === */
  .detail-row {
    background: var(--color-surface);
  }
  .detail-cell {
    padding: 0 !important;
    border-bottom: 1px solid var(--color-border);
  }
  .detail-content {
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .detail-section {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }
  .files-section {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .detail-label {
    font-size: 11px;
    font-weight: 600;
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    min-width: 110px;
  }
  .detail-value {
    font-size: 13px;
    color: var(--color-text);
  }
  .path-value {
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    font-size: 12px;
    color: var(--color-text-muted);
  }
  .remote-url {
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    font-size: 11px;
    color: var(--color-info);
  }
  .no-remote {
    color: var(--color-text-dim);
    font-style: italic;
  }

  /* === Changed files list === */
  .changed-files-list {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 240px;
    overflow-y: auto;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface);
  }
  .changed-file-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    font-size: 12px;
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    border-bottom: 1px solid var(--color-border);
  }
  .changed-file-item:last-child {
    border-bottom: none;
  }
  .file-status {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 3px;
    min-width: 20px;
    text-align: center;
    background: var(--color-gray-bg);
    color: var(--color-gray);
  }
  .file-status:global(.status-added) {
    background: var(--color-success-bg);
    color: var(--color-success);
  }
  .file-status:global(.status-modified) {
    background: var(--color-warning-bg);
    color: var(--color-warning);
  }
  .file-status:global(.status-deleted) {
    background: var(--color-danger-bg);
    color: var(--color-danger);
  }
  .file-path {
    color: var(--color-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* === Action message === */
  .action-message {
    padding: 8px 12px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    background: var(--color-gray-bg);
    color: var(--color-gray);
    border: 1px solid var(--color-gray-border);
  }
  .action-message:global(.type-success) {
    background: var(--color-success-bg);
    color: var(--color-success);
    border-color: var(--color-success-border);
  }
  .action-message:global(.type-error) {
    background: var(--color-danger-bg);
    color: var(--color-danger);
    border-color: var(--color-danger-border);
  }
  .action-message:global(.type-info) {
    background: var(--color-info-bg);
    color: var(--color-info);
    border-color: var(--color-info-border);
  }

  /* === Popover backdrop === */
  .popover-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 999;
  }

  /* === Popover === */
  .popover {
    position: fixed;
    z-index: 1000;
    min-width: 320px;
    max-width: 420px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 10px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    overflow: hidden;
  }

  .popover-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-border);
    background: var(--color-surface-hover);
  }
  .popover-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text);
  }
  .popover-close {
    background: none;
    border: none;
    color: var(--color-text-muted);
    font-size: 20px;
    cursor: pointer;
    padding: 0;
    line-height: 1;
  }
  .popover-close:hover {
    color: var(--color-text);
  }

  .popover-body {
    padding: 16px;
  }
  .popover-description {
    font-size: 12px;
    color: var(--color-text-muted);
    margin: 0 0 12px 0;
  }
  .popover-code {
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    font-size: 11px;
    background: var(--color-gray-bg);
    padding: 1px 4px;
    border-radius: 3px;
    color: var(--color-info);
  }

  /* === Commit textarea === */
  .commit-label {
    display: block;
    font-size: 12px;
    font-weight: 500;
    color: var(--color-text);
    margin-bottom: 6px;
  }
  .commit-textarea {
    width: 100%;
    padding: 8px 10px;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    background: var(--color-surface-hover);
    color: var(--color-text);
    font-size: 13px;
    font-family: inherit;
    resize: vertical;
    transition: border-color 0.15s ease;
    box-sizing: border-box;
  }
  .commit-textarea:focus {
    outline: none;
    border-color: var(--color-primary);
  }
  .commit-hint {
    font-size: 11px;
    color: var(--color-text-dim);
    margin: 6px 0 12px 0;
  }
  .commit-hint kbd {
    background: var(--color-gray-bg);
    border: 1px solid var(--color-gray-border);
    border-radius: 3px;
    padding: 1px 4px;
    font-size: 10px;
    font-family: inherit;
  }

  /* === Push options === */
  .push-options {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 14px;
  }
  .push-option {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .push-option:hover {
    background: var(--color-surface-hover);
  }
  .push-option.active {
    border-color: var(--color-primary);
    background: var(--color-primary-bg);
  }
  .push-option input[type="radio"] {
    accent-color: var(--color-primary);
  }
  .push-option-label {
    font-size: 12px;
    color: var(--color-text);
  }
  .warning-text {
    color: var(--color-danger);
    font-weight: 600;
  }

  /* === Primary button === */
  .btn-primary {
    background: var(--color-primary);
    color: #fff;
    border-color: var(--color-primary);
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 600;
  }
  .btn-primary:hover:not(:disabled) {
    filter: brightness(1.1);
    background: var(--color-primary);
    color: #fff;
  }
  .btn-primary:disabled {
    background: var(--color-gray-bg);
    border-color: var(--color-gray-border);
    color: var(--color-text-dim);
  }
  .btn-block {
    width: 100%;
    justify-content: center;
  }
</style>
