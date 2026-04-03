<script lang="ts">
  import { fade, fly, slide } from 'svelte/transition';

  // ─── Types ───────────────────────────────────────────────────────────────

  interface Session {
    session_id: string;
    tool: string;
    prompt_count: number;
    first_seen: string;
    last_seen: string;
    project_path: string | null;
    frustration_count: number;
    avg_tokens: number;
  }

  interface Prompt {
    id: number;
    tool: string;
    prompt: string;
    timestamp: string;
    session_id: string;
    project_path: string | null;
    token_estimate: number;
    file_path: string | null;
    frustration_patterns: string[] | null;
  }

  interface SessionDetail extends Session {
    prompts: Prompt[];
  }

  interface StatsResponse {
    total_sessions: number;
    total_prompts: number;
    total_frustrations: number;
    tool_stats: { tool: string; count: number; frustration_rate: number }[];
    projects: string[];
  }

  interface SessionsResponse {
    sessions: Session[];
    total: number;
  }

  interface SearchResponse {
    results: Session[];
    total: number;
  }

  // ─── State ───────────────────────────────────────────────────────────────

  let view = $state<'overview' | 'detail'>('overview');
  let sessions = $state<Session[]>([]);
  let selectedSession = $state<SessionDetail | null>(null);
  let stats = $state<StatsResponse | null>(null);
  let searchQuery = $state('');
  let searchResults = $state<(Session & { id?: number; prompt?: string; file_path?: string | null })[]>([]);
  let isSearching = $state(false);
  let isLoading = $state(true);
  let isDetailLoading = $state(false);
  let currentPage = $state(1);
  let pageSize = $state(15);
  let totalSessions = $state(0);
  let error = $state<string | null>(null);

  // ─── Derived ─────────────────────────────────────────────────────────────

  let totalPages = $derived(Math.max(1, Math.ceil(totalSessions / pageSize)));

  let paginatedSessions = $derived(
    isSearching
      ? searchResults.slice((currentPage - 1) * pageSize, currentPage * pageSize)
      : sessions.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  );

  let displayedTotal = $derived(isSearching ? searchResults.length : totalSessions);

  let frustrationRate = $derived(
    stats
      ? ((stats.total_frustrations / Math.max(1, stats.total_prompts)) * 100).toFixed(1)
      : '0.0'
  );

  let avgTokensPerPrompt = $derived(
    stats
      ? Math.round(stats.total_prompts > 0 ? (sessions.reduce((sum, s) => sum + s.avg_tokens * s.prompt_count, 0) / Math.max(1, stats.total_prompts)) : 0)
      : 0
  );

  // ─── Helpers ─────────────────────────────────────────────────────────────

  function relativeTime(dateString: string): string {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffSec < 60) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function formatNumber(n: number): string {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  }

  function truncatePrompt(text: string, maxLen = 120): string {
    if (text.length <= maxLen) return text;
    return text.slice(0, maxLen) + '...';
  }

  function shortenPath(path: string): string {
    const parts = path.split('/');
    if (parts.length <= 3) return path;
    return '.../' + parts.slice(-3).join('/');
  }

  function getToolColor(tool: string): string {
    const map: Record<string, string> = {
      claude: 'var(--color-primary)',
      hermes: 'var(--color-warning)',
      qwen: 'var(--color-success)',
      codex: 'var(--color-info)',
      gemini: 'var(--color-danger)',
    };
    return map[tool.toLowerCase()] || 'var(--color-gray)';
  }

  function getToolBg(tool: string): string {
    const map: Record<string, string> = {
      claude: 'var(--color-primary-soft)',
      hermes: 'var(--color-warning-soft)',
      qwen: 'var(--color-success-soft)',
      codex: 'var(--color-info-soft)',
      gemini: 'var(--color-danger-soft)',
    };
    return map[tool.toLowerCase()] || 'var(--color-gray-soft)';
  }

  // ─── Effects ─────────────────────────────────────────────────────────────

  async function loadSessions() {
    isLoading = true;
    error = null;
    try {
      const res = await fetch('/api/sessions');
      if (!res.ok) throw new Error(`Failed to load sessions: ${res.status}`);
      const data: SessionsResponse = await res.json();
      sessions = data.sessions;
      totalSessions = data.total;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unknown error loading sessions';
    } finally {
      isLoading = false;
    }
  }

  async function loadStats() {
    try {
      const res = await fetch('/api/sessions/stats');
      if (!res.ok) throw new Error(`Failed to load stats: ${res.status}`);
      stats = await res.json();
    } catch (err) {
      // Non-fatal — stats are supplementary
      console.warn('Stats load failed:', err);
    }
  }

  async function loadSessionDetail(sessionId: string) {
    isDetailLoading = true;
    error = null;
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok) throw new Error(`Failed to load session: ${res.status}`);
      selectedSession = await res.json();
      view = 'detail';
    } catch (err) {
      error = err instanceof Error ? err.message : 'Unknown error loading session';
      selectedSession = null;
    } finally {
      isDetailLoading = false;
    }
  }

  async function handleSearch() {
    if (!searchQuery.trim()) {
      isSearching = false;
      searchResults = [];
      currentPage = 1;
      return;
    }

    isSearching = true;
    isLoading = true;
    currentPage = 1;
    try {
      const res = await fetch(`/api/sessions/search?q=${encodeURIComponent(searchQuery)}`);
      if (!res.ok) throw new Error(`Search failed: ${res.status}`);
      const data: SearchResponse = await res.json();
      searchResults = data.results;
      totalSessions = data.total;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Search error';
    } finally {
      isLoading = false;
    }
  }

  function goBack() {
    view = 'overview';
    selectedSession = null;
  }

  function goToPage(page: number) {
    if (page < 1 || page > totalPages) return;
    currentPage = page;
  }

  function nextPage() {
    goToPage(currentPage + 1);
  }

  function prevPage() {
    goToPage(currentPage - 1);
  }

  // ─── Mount ───────────────────────────────────────────────────────────────

  loadSessions();
  loadStats();
</script>

<!-- ─── Styles ──────────────────────────────────────────────────────────── -->

<svelte:head>
  <style>
    :global(body) {
      background: var(--color-bg);
      color: var(--color-text);
      font-family: 'JetBrains Mono', monospace;
    }
  </style>
</svelte:head>

<style>
  .container {
    max-width: 1400px;
    margin: 0 auto;
    padding: 1.5rem;
    min-height: 100vh;
  }

  /* Header */
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
    gap: 1rem;
  }

  .title-group {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .title {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--color-text);
    letter-spacing: -0.02em;
  }

  .back-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text);
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.8rem;
    font-weight: 500;
    padding: 0.375rem 0.75rem;
    border-radius: 0.375rem;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .back-btn:hover {
    background: var(--color-surface-hover);
    border-color: var(--color-primary);
  }

  /* Search */
  .search-bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    padding: 0.5rem 0.75rem;
    min-width: 280px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  .search-bar:focus-within {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 2px var(--color-primary-soft);
  }

  .search-icon {
    color: var(--color-text-muted);
    flex-shrink: 0;
  }

  .search-input {
    background: transparent;
    border: none;
    outline: none;
    color: var(--color-text);
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.875rem;
    width: 100%;
  }

  .search-input::placeholder {
    color: var(--color-text-dim);
  }

  .search-clear {
    background: none;
    border: none;
    color: var(--color-text-muted);
    cursor: pointer;
    padding: 0.25rem;
    border-radius: 0.25rem;
    line-height: 1;
    transition: color 0.15s ease;
  }

  .search-clear:hover {
    color: var(--color-text);
  }

  /* Stats Cards */
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin-bottom: 1.5rem;
  }

  .stat-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0.75rem;
    padding: 1.25rem;
    transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
  }

  .stat-card:hover {
    border-color: var(--color-primary);
    box-shadow: 0 0 12px var(--color-primary-soft);
    transform: translateY(-1px);
  }

  .stat-label {
    font-size: 0.75rem;
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-bottom: 0.5rem;
  }

  .stat-value {
    font-size: 2rem;
    font-weight: 800;
    color: var(--color-text);
    line-height: 1;
  }

  .stat-value.primary {
    color: var(--color-primary);
    text-shadow: 0 0 20px var(--color-primary-soft);
  }

  .stat-value.success {
    color: var(--color-success);
  }

  .stat-value.warning {
    color: var(--color-warning);
  }

  .stat-value.info {
    color: var(--color-info);
  }

  .stat-sub {
    font-size: 0.75rem;
    color: var(--color-text-dim);
    margin-top: 0.5rem;
  }

  /* Tool Stats Row */
  .tool-stats-row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-bottom: 1.5rem;
  }

  .tool-stat-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    padding: 0.5rem 0.75rem;
    font-size: 0.8rem;
  }

  .tool-stat-chip .tool-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .tool-stat-chip .tool-name {
    font-weight: 600;
    color: var(--color-text);
  }

  .tool-stat-chip .tool-count {
    color: var(--color-text-muted);
  }

  /* Table */
  .table-wrapper {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0.75rem;
    overflow: hidden;
  }

  .table-scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  thead th {
    background: var(--color-surface-hover);
    color: var(--color-text-muted);
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding: 0.75rem 1rem;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid var(--color-border);
  }

  tbody tr {
    border-bottom: 1px solid var(--color-border);
    transition: background 0.15s ease;
    cursor: pointer;
  }

  tbody tr:last-child {
    border-bottom: none;
  }

  tbody tr:hover {
    background: var(--color-surface-hover);
  }

  tbody td {
    padding: 0.75rem 1rem;
    font-size: 0.85rem;
    color: var(--color-text);
    vertical-align: middle;
  }

  /* Badges */
  .tool-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: capitalize;
  }

  .tool-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }

  .frustration-flag {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--color-warning);
    font-size: 0.75rem;
    font-weight: 600;
  }

  .frustration-none {
    color: var(--color-success);
  }

  .project-path {
    color: var(--color-text-muted);
    font-size: 0.8rem;
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mono {
    font-family: 'JetBrains Mono', monospace;
  }

  /* Pagination */
  .pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    border-top: 1px solid var(--color-border);
    background: var(--color-surface);
    font-size: 0.8rem;
  }

  .pagination-info {
    color: var(--color-text-muted);
  }

  .pagination-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .page-btn {
    min-width: 2rem;
    height: 2rem;
    padding: 0 0.5rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text);
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.8rem;
    border-radius: 0.375rem;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .page-btn:hover:not(:disabled) {
    background: var(--color-surface-hover);
    border-color: var(--color-primary);
  }

  .page-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .page-btn.active {
    background: var(--color-primary);
    border-color: var(--color-primary);
    color: var(--color-bg);
    font-weight: 600;
  }

  .page-ellipsis {
    color: var(--color-text-dim);
    padding: 0 0.25rem;
  }

  /* Loading */
  .loading-state {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 3rem;
    color: var(--color-text-muted);
  }

  .spinner {
    width: 24px;
    height: 24px;
    border: 2px solid var(--color-border);
    border-top-color: var(--color-primary);
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
    margin-right: 0.75rem;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  /* Error */
  .error-state {
    background: var(--color-danger-soft);
    border: 1px solid var(--color-danger-border, var(--color-danger));
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    color: var(--color-danger);
    font-size: 0.85rem;
    margin-bottom: 1rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .error-icon {
    font-size: 1rem;
  }

  /* Detail View */
  .detail-header {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0.75rem;
    padding: 1.25rem;
    margin-bottom: 1.5rem;
  }

  .detail-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 1.5rem;
    margin-top: 1rem;
  }

  .detail-meta-item {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .detail-meta-label {
    font-size: 0.7rem;
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .detail-meta-value {
    font-size: 0.9rem;
    color: var(--color-text);
    font-weight: 600;
  }

  /* Timeline */
  .timeline {
    position: relative;
    padding-left: 2rem;
  }

  .timeline::before {
    content: '';
    position: absolute;
    left: 0.5rem;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--color-border);
  }

  .timeline-entry {
    position: relative;
    margin-bottom: 1rem;
  }

  .timeline-dot {
    position: absolute;
    left: -1.75rem;
    top: 0.35rem;
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 50%;
    background: var(--color-primary);
    border: 2px solid var(--color-surface);
    box-shadow: 0 0 6px var(--color-primary-soft);
  }

  .timeline-dot.frustrated {
    background: var(--color-warning);
    box-shadow: 0 0 6px var(--color-warning-soft);
    animation: pulse-warn 2s ease-in-out infinite;
  }

  @keyframes pulse-warn {
    0%, 100% { box-shadow: 0 0 6px var(--color-warning-soft); }
    50% { box-shadow: 0 0 14px var(--color-warning-soft); }
  }

  .timeline-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }

  .timeline-card:hover {
    border-color: var(--color-primary);
    box-shadow: 0 0 8px var(--color-primary-soft);
  }

  .timeline-card.has-frustration {
    border-left: 3px solid var(--color-warning);
  }

  .timeline-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .timeline-timestamp {
    font-size: 0.7rem;
    color: var(--color-text-dim);
  }

  .timeline-tokens {
    font-size: 0.7rem;
    color: var(--color-text-muted);
  }

  .timeline-prompt-text {
    font-size: 0.85rem;
    color: var(--color-text);
    line-height: 1.5;
    background: var(--color-bg);
    border-radius: 0.375rem;
    padding: 0.5rem 0.75rem;
    font-family: 'JetBrains Mono', monospace;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .timeline-file {
    font-size: 0.7rem;
    color: var(--color-info);
    margin-top: 0.375rem;
  }

  .frustration-patterns {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin-top: 0.5rem;
  }

  .frustration-tag {
    background: var(--color-warning-soft);
    border: 1px solid var(--color-warning-border, var(--color-warning));
    color: var(--color-warning);
    font-size: 0.65rem;
    font-weight: 600;
    padding: 0.15rem 0.4rem;
    border-radius: 0.25rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  /* Empty State */
  .empty-state {
    text-align: center;
    padding: 3rem 1rem;
    color: var(--color-text-muted);
  }

  .empty-icon {
    font-size: 2.5rem;
    margin-bottom: 0.75rem;
    opacity: 0.4;
  }

  .empty-text {
    font-size: 0.9rem;
  }

  .empty-sub {
    font-size: 0.8rem;
    color: var(--color-text-dim);
    margin-top: 0.25rem;
  }

  /* Responsive */
  @media (max-width: 768px) {
    .container {
      padding: 1rem;
    }

    .stats-grid {
      grid-template-columns: repeat(2, 1fr);
    }

    .search-bar {
      min-width: 100%;
    }

    .header {
      flex-direction: column;
      align-items: flex-start;
    }

    .pagination {
      flex-direction: column;
      gap: 0.75rem;
    }

    .detail-meta {
      gap: 1rem;
    }
  }
</style>

<!-- ─── Template ──────────────────────────────────────────────────────── -->

<div class="container">
  {#if error}
    <div class="error-state" transition:slide>
      <span class="error-icon">⚠</span>
      <span>{error}</span>
      <button class="search-clear" onclick={() => (error = null)}>✕</button>
    </div>
  {/if}

  <!-- ═══════════════════════════════════════════════════════════════ -->
  <!-- OVERVIEW VIEW                                                   -->
  <!-- ═══════════════════════════════════════════════════════════════ -->
  {#if view === 'overview'}
    <div transition:fade>
      <!-- Header -->
      <div class="header">
        <div class="title-group">
          <span class="title">⏱ Session History</span>
        </div>

        <div class="search-bar">
          <span class="search-icon">⌕</span>
          <input
            class="search-input"
            type="text"
            placeholder="Search prompts..."
            bind:value={searchQuery}
            onkeydown={(e) => e.key === 'Enter' && handleSearch()}
          />
          {#if searchQuery}
            <button class="search-clear" onclick={() => { searchQuery = ''; handleSearch(); }}>✕</button>
          {/if}
        </div>
      </div>

      <!-- Stats Cards -->
      {#if stats}
        <div class="stats-grid" transition:fade>
          <div class="stat-card">
            <div class="stat-label">Total Sessions</div>
            <div class="stat-value primary">{formatNumber(stats.total_sessions)}</div>
            <div class="stat-sub">across {stats.projects?.length || 0} projects</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Prompts</div>
            <div class="stat-value info">{formatNumber(stats.total_prompts)}</div>
            <div class="stat-sub">{avgTokensPerPrompt} avg tokens/prompt</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Frustration Rate</div>
            <div class="stat-value {Number(frustrationRate) > 10 ? 'warning' : 'success'}">{frustrationRate}%</div>
            <div class="stat-sub">{formatNumber(stats.total_frustrations)} frustrated prompts</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Active Sessions</div>
            <div class="stat-value success">{formatNumber(displayedTotal)}</div>
            <div class="stat-sub">
              {#if isSearching}
                search results
              {:else}
                page {currentPage} of {totalPages}
              {/if}
            </div>
          </div>
        </div>

        <!-- Tool breakdown -->
        {#if stats.tool_stats && stats.tool_stats.length > 0}
          <div class="tool-stats-row" transition:fade>
            {#each stats.tool_stats as toolStat}
              <div class="tool-stat-chip">
                <span
                  class="tool-dot"
                  style="background: {getToolColor(toolStat.tool)};"
                ></span>
                <span class="tool-name">{toolStat.tool}</span>
                <span class="tool-count">{toolStat.count} sessions</span>
                {#if toolStat.frustration_rate > 5}
                  <span class="frustration-flag">⚠ {toolStat.frustration_rate.toFixed(1)}%</span>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      {/if}

      <!-- Loading State -->
      {#if isLoading}
        <div class="loading-state">
          <div class="spinner"></div>
          <span>Loading sessions...</span>
        </div>
      {:else if paginatedSessions.length === 0}
        <div class="empty-state">
          <div class="empty-icon">⏱</div>
          <div class="empty-text">No sessions found</div>
          {#if isSearching}
            <div class="empty-sub">Try a different search query</div>
          {:else}
            <div class="empty-sub">Start a CLI session to see history</div>
          {/if}
        </div>
      {:else}
        <!-- Sessions Table -->
        <div class="table-wrapper">
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tool</th>
                  <th>Project</th>
                  <th>Prompts</th>
                  <th>Frustrations</th>
                  <th>Avg Tokens</th>
                  <th>First Seen</th>
                  <th>Last Active</th>
                </tr>
              </thead>
              <tbody>
                {#each paginatedSessions as session (session.session_id)}
                  <tr onclick={() => loadSessionDetail(session.session_id)}>
                    <td>
                      <span
                        class="tool-badge"
                        style="background: {getToolBg(session.tool)}; color: {getToolColor(session.tool)};"
                      >
                        <span
                          class="tool-dot"
                          style="background: {getToolColor(session.tool)};"
                        ></span>
                        {session.tool}
                      </span>
                    </td>
                    <td>
                      <span class="project-path" title={session.project_path ?? "Unknown project"}>
                        {shortenPath(session.project_path)}
                      </span>
                    </td>
                    <td class="mono">{session.prompt_count}</td>
                    <td>
                      {#if session.frustration_count > 0}
                        <span class="frustration-flag">
                          ⚠ {session.frustration_count}
                        </span>
                      {:else}
                        <span class="frustration-none">✓</span>
                      {/if}
                    </td>
                    <td class="mono">{Math.round(session.avg_tokens)}</td>
                    <td title={session.first_seen}>{relativeTime(session.first_seen)}</td>
                    <td title={session.last_seen}>{relativeTime(session.last_seen)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          {#if totalPages > 1}
            <div class="pagination">
              <div class="pagination-info">
                Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, displayedTotal)} of {displayedTotal}
              </div>
              <div class="pagination-controls">
                <button
                  class="page-btn"
                  disabled={currentPage === 1}
                  onclick={prevPage}
                >
                  ‹
                </button>

                <!-- Smart page numbers -->
                {#each Array.from({ length: totalPages }, (_, i) => i + 1) as page}
                  {#if page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)}
                    <button
                      class="page-btn {page === currentPage ? 'active' : ''}"
                      onclick={() => goToPage(page)}
                    >
                      {page}
                    </button>
                  {:else if page === currentPage - 2 || page === currentPage + 2}
                    <span class="page-ellipsis">…</span>
                  {/if}
                {/each}

                <button
                  class="page-btn"
                  disabled={currentPage === totalPages}
                  onclick={nextPage}
                >
                  ›
                </button>
              </div>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  <!-- ═══════════════════════════════════════════════════════════════ -->
  <!-- DETAIL VIEW                                                     -->
  <!-- ═══════════════════════════════════════════════════════════════ -->
  {#if view === 'detail'}
    <div transition:fade>
      <!-- Header -->
      <div class="header">
        <div class="title-group">
          <button class="back-btn" onclick={goBack}>
            ← Back
          </button>
          <span class="title">Session Details</span>
        </div>
      </div>

      {#if isDetailLoading}
        <div class="loading-state">
          <div class="spinner"></div>
          <span>Loading session details...</span>
        </div>
      {:else if selectedSession}
        <!-- Session Header -->
        <div class="detail-header" transition:fly={{ y: -10, duration: 200 }}>
          <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
            <span
              class="tool-badge"
              style="background: {getToolBg(selectedSession.tool)}; color: {getToolColor(selectedSession.tool)}; font-size: 0.85rem; padding: 0.3rem 0.6rem;"
            >
              <span
                class="tool-dot"
                style="background: {getToolColor(selectedSession.tool)};"
              ></span>
              {selectedSession.tool}
            </span>
            <span class="mono" style="color: var(--color-text-muted); font-size: 0.8rem;">
              {selectedSession.session_id.slice(0, 12)}...
            </span>
            {#if selectedSession.frustration_count > 0}
              <span class="frustration-flag">
                ⚠ {selectedSession.frustration_count} frustrated
              </span>
            {/if}
          </div>

          <div class="detail-meta">
            <div class="detail-meta-item">
              <span class="detail-meta-label">Project</span>
              <span class="detail-meta-value" style="font-size: 0.8rem;" title={selectedSession.project_path ?? "Unknown project"}>
                {shortenPath(selectedSession.project_path)}
              </span>
            </div>
            <div class="detail-meta-item">
              <span class="detail-meta-label">Prompts</span>
              <span class="detail-meta-value">{selectedSession.prompt_count}</span>
            </div>
            <div class="detail-meta-item">
              <span class="detail-meta-label">First Seen</span>
              <span class="detail-meta-value" style="font-size: 0.8rem;">{relativeTime(selectedSession.first_seen)}</span>
            </div>
            <div class="detail-meta-item">
              <span class="detail-meta-label">Last Active</span>
              <span class="detail-meta-value" style="font-size: 0.8rem;">{relativeTime(selectedSession.last_seen)}</span>
            </div>
            <div class="detail-meta-item">
              <span class="detail-meta-label">Avg Tokens</span>
              <span class="detail-meta-value">{Math.round(selectedSession.avg_tokens)}</span>
            </div>
          </div>
        </div>

        <!-- Timeline -->
        {#if selectedSession.prompts && selectedSession.prompts.length > 0}
          <div class="timeline" transition:slide>
            {#each selectedSession.prompts as prompt (prompt.id)}
              <div class="timeline-entry" transition:fly={{ y: 10, duration: 150, delay: 30 }}>
                <span
                  class="timeline-dot {prompt.frustration_patterns && prompt.frustration_patterns.length > 0 ? 'frustrated' : ''}"
                ></span>
                <div class="timeline-card {prompt.frustration_patterns && prompt.frustration_patterns.length > 0 ? 'has-frustration' : ''}">
                  <div class="timeline-card-header">
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                      <span
                        class="tool-badge"
                        style="background: {getToolBg(prompt.tool)}; color: {getToolColor(prompt.tool)};"
                      >
                        {prompt.tool}
                      </span>
                      <span class="timeline-timestamp">
                        {new Date(prompt.timestamp).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit'
                        })}
                      </span>
                    </div>
                    {#if prompt.token_estimate}
                      <span class="timeline-tokens">{prompt.token_estimate} tokens</span>
                    {/if}
                  </div>

                  <div class="timeline-prompt-text">
                    {truncatePrompt(prompt.prompt)}
                  </div>

                  {#if prompt.file_path}
                    <div class="timeline-file">
                      📄 {prompt.file_path}
                    </div>
                  {/if}

                  {#if prompt.frustration_patterns && prompt.frustration_patterns.length > 0}
                    <div class="frustration-patterns">
                      {#each prompt.frustration_patterns as pattern}
                        <span class="frustration-tag">{pattern}</span>
                      {/each}
                    </div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <div class="empty-state">
            <div class="empty-icon">📭</div>
            <div class="empty-text">No prompts recorded</div>
            <div class="empty-sub">This session has no prompt history</div>
          </div>
        {/if}
      {/if}
    </div>
  {/if}
</div>
