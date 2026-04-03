<script lang="ts">
  import type { ProjectStatus } from '../../../../lib/types';

  interface Props {
    status: ProjectStatus;
  }

  let { status }: Props = $props();

  type StatusConfig = {
    emoji: string;
    label: string;
  };

  const statusMap: Record<ProjectStatus, StatusConfig> = {
    CLEAN: { emoji: '✓', label: 'Clean' },
    DIRTY: { emoji: '✎', label: 'Changes' },
    CONFLICT: { emoji: '⚡', label: 'Conflict' },
    NO_REMOTE: { emoji: '◎', label: 'No Remote' },
    NOT_A_REPO: { emoji: '◌', label: 'Not a Repo' }
  };

  let config = $derived(statusMap[status]);
</script>

<span class="status-badge" class:status-conflict={status === 'CONFLICT'}>
  <span class="status-emoji" aria-hidden="true">{config.emoji}</span>
  <span class="status-label">{config.label}</span>
</span>

<style>
  .status-badge {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 3px 8px; border-radius: 9999px; font-size: 11px; font-weight: 500;
    background: var(--color-gray-bg); color: var(--color-gray);
    border: 1px solid var(--color-gray-border); transition: all 0.15s ease;
  }
  .status-emoji { font-size: 10px; line-height: 1; }
  .status-label { white-space: nowrap; }

  .status-badge:global(.status-clean) {
    background: var(--color-success-bg); color: var(--color-success); border-color: var(--color-success-border);
  }
  .status-badge:global(.status-dirty) {
    background: var(--color-warning-bg); color: var(--color-warning); border-color: var(--color-warning-border);
  }
  .status-conflict {
    background: var(--color-danger-bg); color: var(--color-danger); border-color: var(--color-danger-border);
    animation: pulse-border 2s ease-in-out infinite;
  }
  .status-badge:global(.status-no_remote) {
    background: var(--color-info-bg); color: var(--color-info); border-color: var(--color-info-border);
  }

  @keyframes pulse-border {
    0%, 100% { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0.3); }
    50% { box-shadow: 0 0 0 4px rgba(248, 113, 113, 0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .status-conflict { animation-duration: 0.01ms; }
  }
</style>
