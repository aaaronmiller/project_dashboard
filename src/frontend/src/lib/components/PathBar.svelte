<script lang="ts">
  interface Props {
    onScan: (path: string) => void;
    isLoading: boolean;
  }

  let { onScan, isLoading }: Props = $props();

  let pathValue = $state('');
  let isFocused = $state(false);

  function handleSubmit() {
    const trimmed = pathValue.trim();
    if (!trimmed) return;
    onScan(trimmed);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  }
</script>

<div class="path-bar" class:is-focused>
  <div class="path-bar-inner">
    <div class="path-icon" aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
      </svg>
    </div>
    <label for="path-input" class="sr-only">Projects folder path</label>
    <input
      type="text"
      id="path-input"
      class="path-input"
      placeholder="Enter projects folder path (e.g., /home/cheta/code)"
      bind:value={pathValue}
      onkeydown={handleKeydown}
      onfocus={() => isFocused = true}
      onblur={() => isFocused = false}
      disabled={isLoading}
    />
    <button
      class="btn-scan"
      class:loading={isLoading}
      onclick={handleSubmit}
      disabled={isLoading || !pathValue.trim()}
    >
      {#if isLoading}
        <span class="spinner"></span>
        <span>Scanning...</span>
      {:else}
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span>Scan</span>
      {/if}
    </button>
  </div>
</div>

<style>
  .path-bar {
    background: rgba(18, 18, 26, 0.8);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid var(--color-border);
    border-radius: 12px;
    padding: 4px;
    transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .path-bar.is-focused {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 2px var(--color-primary-soft);
  }

  .path-bar-inner {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .path-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    padding: 0 8px;
    flex-shrink: 0;
  }

  .path-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: var(--color-text);
    font-size: 14px;
    font-family: 'JetBrains Mono', monospace;
    padding: 10px 0;
    min-width: 0;
  }

  .path-input::placeholder {
    color: var(--color-text-dim);
  }

  .path-input:disabled {
    opacity: 0.5;
  }

  .btn-scan {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 20px;
    background: var(--color-primary);
    color: #fff;
    border: none;
    border-radius: 8px;
    font-weight: 600;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
    box-shadow: 0 2px 8px rgba(99, 102, 241, 0.25);
    flex-shrink: 0;
  }

  .btn-scan:hover:not(:disabled) {
    background: var(--color-primary-hover);
    transform: translateY(-1px);
    box-shadow: 0 4px 16px rgba(99, 102, 241, 0.35);
  }

  .btn-scan:active:not(:disabled) {
    transform: translateY(0) scale(0.98);
    box-shadow: 0 1px 4px rgba(99, 102, 241, 0.2);
    transition-duration: 0.05s;
  }

  .btn-scan:disabled:not(.loading) {
    opacity: 0.35;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }

  .btn-scan.loading {
    cursor: wait;
    opacity: 0.8;
  }

  .spinner {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation-duration: 0.01ms;
    }
    .btn-scan {
      transition-duration: 0.01ms;
    }
  }
</style>
