<script lang="ts">
  import type { Project } from '../../../../lib/types';

  interface Props {
    projects: Project[];
    onBulkFetch: () => Promise<void>;
    onBulkPush: () => Promise<void>;
  }

  let { projects, onBulkFetch, onBulkPush }: Props = $props();

  let isFetching = $state(false);
  let isPushing = $state(false);
  let progress = $state(0);

  let eligibleForPush = $derived(projects.filter(p => p.isGitRepo && p.gitStatus?.hasRemote && (p.gitStatus?.aheadCount ?? 0) > 0));

  async function handleBulkFetch() {
    isFetching = true;
    progress = 0;
    try {
      await onBulkFetch();
    } finally {
      isFetching = false;
      progress = 100;
    }
  }

  async function handleBulkPush() {
    isPushing = true;
    progress = 0;
    try {
      await onBulkPush();
    } finally {
      isPushing = false;
      progress = 100;
    }
  }
</script>

{#if projects.length > 0}
  <div class="bulk-action-bar" class:visible>
    <div class="bar-content">
      <div class="bar-left">
        <span class="bar-count">{projects.length} projects</span>
        {#if eligibleForPush.length > 0}
          <span class="bar-separator">·</span>
          <span class="bar-pushable">{eligibleForPush.length} ready to push</span>
        {/if}
      </div>

      <div class="bar-actions">
        <button class="btn btn-secondary btn-sm" onclick={handleBulkFetch} disabled={isFetching || isPushing}>
          {#if isFetching}<span class="spinner-sm"></span>{:else}
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 9V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3" /><path d="m16 16 4-4-4-4" /><path d="M20 12H9" /><path d="M3 15v3a2 2 0 0 0 2 2h10" />
          </svg>{/if}
          Fetch All
        </button>

        <button class="btn btn-primary btn-sm" onclick={handleBulkPush} disabled={isPushing || isFetching || eligibleForPush.length === 0}>
          {#if isPushing}<span class="spinner-sm"></span>{:else}
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 12v8" /><path d="m19 8-7-7-7 7" /><path d="M3 17v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
          </svg>{/if}
          Push All
        </button>
      </div>
    </div>

    {#if isFetching || isPushing}
      <div class="progress-bar">
        <div class="progress-fill" style="width: {progress}%"></div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .bulk-action-bar {
    position: fixed; bottom: 20px; left: 50%;
    transform: translateX(-50%) translateY(100px);
    background: rgba(18, 18, 26, 0.85); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
    border: 1px solid var(--color-border); border-radius: 14px; padding: 12px 16px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
    transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    z-index: 100; min-width: 320px; max-width: 90vw;
  }
  .bulk-action-bar.visible { transform: translateX(-50%) translateY(0); }
  .bar-content { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .bar-left { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .bar-count { font-weight: 600; color: var(--color-text); }
  .bar-separator { color: var(--color-text-dim); }
  .bar-pushable { color: var(--color-success); font-weight: 500; }
  .bar-actions { display: flex; align-items: center; gap: 8px; }

  .btn-sm {
    display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px;
    border-radius: 8px; font-weight: 600; font-size: 12px; cursor: pointer;
    transition: all 0.15s ease; border: none; white-space: nowrap;
  }
  .btn-sm:disabled { opacity: 0.35; cursor: not-allowed; }
  .btn-primary.btn-sm { background: var(--color-primary); color: #fff; box-shadow: 0 2px 8px rgba(99, 102, 241, 0.2); }
  .btn-primary.btn-sm:hover:not(:disabled) { background: var(--color-primary-hover); transform: translateY(-1px); box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3); }
  .btn-primary.btn-sm:active:not(:disabled) { transform: translateY(0) scale(0.98); transition-duration: 0.05s; }
  .btn-secondary.btn-sm { background: var(--color-surface-hover); color: var(--color-text); border: 1px solid var(--color-border); }
  .btn-secondary.btn-sm:hover:not(:disabled) { border-color: var(--color-border-hover); background: var(--color-primary-soft); }

  .progress-bar { margin-top: 10px; height: 3px; background: var(--color-border); border-radius: 9999px; overflow: hidden; }
  .progress-fill {
    height: 100%; background: linear-gradient(90deg, var(--color-primary), #a78bfa);
    border-radius: 9999px; transition: width 0.3s ease; position: relative; overflow: hidden;
  }
  .progress-fill::after {
    content: ''; position: absolute; inset: 0;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
    animation: shimmer 1.5s ease-in-out infinite;
  }
  @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }

  .spinner-sm {
    display: inline-block; width: 12px; height: 12px; border: 2px solid currentColor;
    border-top-color: transparent; border-radius: 50%; animation: spin 0.6s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  @media (prefers-reduced-motion: reduce) {
    .bulk-action-bar { transition-duration: 0.01ms; }
    .progress-fill::after, .spinner-sm { animation-duration: 0.01ms; }
  }
</style>
