<script lang="ts">
  import { onMount } from 'svelte';
  import { projectStore } from '../lib/stores/projects.svelte';
  import { getSettings, saveSettings } from '../lib/stores/settings';
  import PathBar from '../lib/components/PathBar.svelte';
  import ProjectRow from '../lib/components/ProjectRow.svelte';
  import BulkActionBar from '../lib/components/BulkActionBar.svelte';
  import { scanProjects, scanProjectsStream, bulkFetch, bulkPush } from '../lib/api';
  import type { Project } from '../../../../lib/types';

  let isLoading = false;
  let error: string | null = null;
  let currentPath = '';

  type SortKey = 'name' | 'status' | 'branch' | 'ahead' | 'behind' | 'modified' | 'size' | 'changes';
  let sortKey: SortKey = 'name';
  let sortAsc = true;

  function statusOrder(label: string): number {
    const order: Record<string, number> = { CONFLICT: 0, DIRTY: 1, NO_REMOTE: 2, NOT_A_REPO: 3, CLEAN: 4 };
    return order[label] ?? 5;
  }

  function sortedProjects(): Project[] {
    const items = [...$projectStore];
    items.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'status':
          cmp = statusOrder(a.statusLabel) - statusOrder(b.statusLabel);
          break;
        case 'branch':
          cmp = (a.gitStatus?.currentBranch || '').localeCompare(b.gitStatus?.currentBranch || '');
          break;
        case 'ahead':
          cmp = (a.gitStatus?.aheadCount || 0) - (b.gitStatus?.aheadCount || 0);
          break;
        case 'behind':
          cmp = (a.gitStatus?.behindCount || 0) - (b.gitStatus?.behindCount || 0);
          break;
        case 'modified':
          cmp = new Date(a.lastModified).getTime() - new Date(b.lastModified).getTime();
          break;
        case 'size':
          cmp = a.folderSize - b.folderSize;
          break;
        case 'changes':
          cmp = ((a.gitStatus?.trackedChanges || 0) + (a.gitStatus?.untrackedCount || 0)) -
                ((b.gitStatus?.trackedChanges || 0) + (b.gitStatus?.untrackedCount || 0));
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return items;
  }

  function setSort(key: SortKey) {
    if (sortKey === key) {
      sortAsc = !sortAsc;
    } else {
      sortKey = key;
      sortAsc = true;
    }
  }

  function sortArrow(key: SortKey): string {
    if (sortKey !== key) return '↕';
    return sortAsc ? '↑' : '↓';
  }

  onMount(() => {
    const settings = getSettings();
    if (settings.lastPath) {
      handleScan(settings.lastPath);
    }
  });

  async function handleScan(path: string) {
    isLoading = true;
    error = null;
    currentPath = path;
    projectStore.set([]);

    try {
      await scanProjectsStream(path, {
        onProject(project) {
          projectStore.update((items) => [...items, project]);
        },
        onError() {
          // Individual project errors are silent
        },
        onDone() {
          saveSettings({ lastPath: path });
        }
      });

      saveSettings({ lastPath: path });
    } catch {
      try {
        const projects = await scanProjects(path);
        projectStore.set(projects);
        saveSettings({ lastPath: path });
      } catch (fallbackError) {
        error = fallbackError instanceof Error ? fallbackError.message : 'Scan failed';
      }
    } finally {
      isLoading = false;
    }
  }

  async function refreshProject(projectPath: string) {
    if (!currentPath) return;
    try {
      const projects = await scanProjects(currentPath);
      const updated = projects.find((p) => p.fullPath === projectPath);
      if (updated) {
        projectStore.update((list) => list.map((p) => (p.fullPath === projectPath ? updated : p)));
      }
    } catch (err) {
      console.error('Failed to refresh project:', err);
    }
  }

  async function handleBulkFetch() {
    const paths = $projectStore.filter(p => p.isGitRepo).map(p => p.fullPath);
    if (paths.length === 0) return;
    await bulkFetch(paths);
    // Refresh all projects
    const projects = await scanProjects(currentPath);
    projectStore.set(projects);
  }

  async function handleBulkPush() {
    const paths = $projectStore
      .filter(p => p.isGitRepo && p.gitStatus?.hasRemote && (p.gitStatus?.aheadCount ?? 0) > 0)
      .map(p => p.fullPath);
    if (paths.length === 0) return;
    await bulkPush(paths);
    // Refresh all projects
    const projects = await scanProjects(currentPath);
    projectStore.set(projects);
  }
</script>

<div class="min-h-screen p-4">
  <div class="max-w-[98vw] mx-auto">
    <header class="page-header">
      <h1>ProjectRadar</h1>
      <p>{$projectStore.length} projects {currentPath ? `in ${currentPath}` : ''}</p>
    </header>

    <PathBar onScan={handleScan} {isLoading} />

    {#if error}
      <div class="error-banner">
        {error}
      </div>
    {/if}

    {#if isLoading && $projectStore.length === 0}
      <div class="mt-4 space-y-1">
        <div class="skeleton"></div>
        <div class="skeleton"></div>
        <div class="skeleton"></div>
      </div>
    {:else if $projectStore.length === 0}
      <div class="empty-state">
        No projects found. Enter a folder path and click Scan.
      </div>
    {:else}
      <div class="mt-4 overflow-x-auto">
        <table class="project-table">
          <thead>
            <tr>
              <th class="w-[200px]" onclick={() => setSort('name')} class:sorted={sortKey === 'name'}>
                Project <span class="sort-arrow">{sortArrow('name')}</span>
              </th>
              <th class="w-[100px]" onclick={() => setSort('status')} class:sorted={sortKey === 'status'}>
                Status <span class="sort-arrow">{sortArrow('status')}</span>
              </th>
              <th class="w-[100px]" onclick={() => setSort('branch')} class:sorted={sortKey === 'branch'}>
                Branch <span class="sort-arrow">{sortArrow('branch')}</span>
              </th>
              <th class="w-[60px] text-center" onclick={() => setSort('ahead')} class:sorted={sortKey === 'ahead'}>
                Ahead <span class="sort-arrow">{sortArrow('ahead')}</span>
              </th>
              <th class="w-[60px] text-center" onclick={() => setSort('behind')} class:sorted={sortKey === 'behind'}>
                Behind <span class="sort-arrow">{sortArrow('behind')}</span>
              </th>
              <th class="w-[70px] text-center" onclick={() => setSort('changes')} class:sorted={sortKey === 'changes'}>
                Changes <span class="sort-arrow">{sortArrow('changes')}</span>
              </th>
              <th class="w-[90px]" onclick={() => setSort('modified')} class:sorted={sortKey === 'modified'}>
                Modified <span class="sort-arrow">{sortArrow('modified')}</span>
              </th>
              <th class="w-[80px]" onclick={() => setSort('size')} class:sorted={sortKey === 'size'}>
                Size <span class="sort-arrow">{sortArrow('size')}</span>
              </th>
              <th class="w-[180px]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each sortedProjects() as project (project.fullPath)}
              <ProjectRow {project} onRefresh={() => refreshProject(project.fullPath)} />
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>

  <BulkActionBar
    projects={$projectStore}
    onBulkFetch={handleBulkFetch}
    onBulkPush={handleBulkPush}
  />
</div>

<style>
  .error-banner {
    padding: 10px 14px;
    margin-top: 12px;
    border-radius: 8px;
    border: 1px solid var(--color-danger-border);
    background: var(--color-danger-bg);
    color: var(--color-danger);
    font-size: 13px;
  }

  .empty-state {
    text-align: center;
    padding: 64px 16px;
    color: var(--color-text-muted);
    font-size: 14px;
  }

  .space-y-1 > :global(* + *) {
    margin-top: 4px;
  }
</style>
