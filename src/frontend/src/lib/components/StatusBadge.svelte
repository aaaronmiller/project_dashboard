<script lang="ts">
  import type { ProjectStatus } from '../../../../lib/types';

  interface Props {
    status: ProjectStatus;
  }

  let { status }: Props = $props();

  type StatusConfig = {
    icon: string;
    label: string;
  };

  // SVG path data for each status — 16x16 viewBox, consistent 1.5px stroke
  const statusMap: Record<ProjectStatus, StatusConfig> = {
    CLEAN: {
      label: 'Clean',
      icon: '<path d="M5 8.5l2.5 2.5 5-5.5" />'
    },
    DIRTY: {
      label: 'Changes',
      icon: '<path d="M12 3l1 1-8.5 8.5a1 1 0 0 1-.7.3H3v-.8a1 1 0 0 1 .3-.7L12 3z" /><path d="M10 5l3 3" />'
    },
    CONFLICT: {
      label: 'Conflict',
      icon: '<path d="M8 2l6.5 12h-13L8 2z" /><line x1="8" y1="8" x2="8" y2="10" /><circle cx="8" cy="12.5" r="0.5" fill="currentColor" />'
    },
    NO_REMOTE: {
      label: 'No Remote',
      icon: '<circle cx="8" cy="8" r="5.5" /><circle cx="8" cy="8" r="2" /><line x1="8" y1="2.5" x2="8" y2="4.5" /><line x1="8" y1="11.5" x2="8" y2="13.5" /><line x1="2.5" y1="8" x2="4.5" y2="8" /><line x1="11.5" y1="8" x2="13.5" y2="8" />'
    },
    NOT_A_REPO: {
      label: 'Not a Repo',
      icon: '<circle cx="8" cy="8" r="5.5" stroke-dasharray="3 2" />'
    }
  };

  let config = $derived(statusMap[status]);
</script>

<span class="status-badge" class:status-conflict={status === 'CONFLICT'}>
  <span class="status-icon" aria-hidden="true">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      {@html config.icon}
    </svg>
  </span>
  <span class="status-label">{config.label}</span>
</span>

<style>
  .status-badge {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 3px 8px; border-radius: 9999px; font-size: 11px; font-weight: 500;
    background: var(--color-gray-bg); color: var(--color-gray);
    border: 1px solid var(--color-gray-border); transition: all 0.15s ease;
  }
  .status-icon { display: flex; align-items: center; justify-content: center; }
  .status-icon svg { width: 14px; height: 14px; }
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
