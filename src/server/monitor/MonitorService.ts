import type { Project, GitStatus } from '../../lib/types';
import { runGitCommand } from '../../lib/git';
import { RepoWatcher } from './RepoWatcher';

export interface QuickStatus {
  projectPath: string;
  projectName: string;
  currentBranch: string;
  currentCommit: string;
  aheadCount: number;
  behindCount: number;
  hasChanges: boolean;
  timestamp: number;
}

interface WatchedRepo {
  path: string;
  name: string;
  watcher: RepoWatcher | null;
  pollTimer: ReturnType<typeof setInterval> | null;
  lastFullStatus: Project | null;
  lastQuickStatus: QuickStatus | null;
  addedAt: number;
}

export class MonitorService {
  private static instance: MonitorService | null = null;
  private watchedPaths = new Map<string, WatchedRepo>();
  private wsClients = new Set<any>();
  private sseClients = new Set<any>();
  private fastPollMs = 2000;
  private fullScanMs = 30000;

  static getInstance(): MonitorService {
    if (!MonitorService.instance) {
      MonitorService.instance = new MonitorService();
    }
    return MonitorService.instance;
  }

  async watchProject(projectPath: string, projectName: string) {
    if (this.watchedPaths.has(projectPath)) {
      // Already watching, refresh full status
      const repo = this.watchedPaths.get(projectPath)!;
      repo.lastFullStatus = null;
      return;
    }

    const repo: WatchedRepo = {
      path: projectPath,
      name: projectName,
      watcher: null,
      pollTimer: null,
      lastFullStatus: null,
      lastQuickStatus: null,
      addedAt: Date.now()
    };

    this.watchedPaths.set(projectPath, repo);

    // Try file-based watcher first
    try {
      repo.watcher = new RepoWatcher(projectPath);
      repo.watcher.on('change', async (type) => {
        await this.onRepoChange(projectPath, type);
      });
    } catch {
      // File watcher not available, fall back to polling
      repo.watcher = null;
    }

    // Always start fast poll as backup
    repo.pollTimer = setInterval(() => this.fastPollCheck(projectPath), this.fastPollMs);

    // Initial full status
    await this.refreshFullStatus(projectPath);
  }

  unwatchProject(projectPath: string) {
    const repo = this.watchedPaths.get(projectPath);
    if (!repo) return;

    repo.watcher?.close();
    if (repo.pollTimer) clearInterval(repo.pollTimer);
    this.watchedPaths.delete(projectPath);
  }

  async refreshFullStatus(projectPath: string) {
    const repo = this.watchedPaths.get(projectPath);
    if (!repo) return;

    try {
      const status = await this.getFullStatus(projectPath, repo.name);
      repo.lastFullStatus = status;
      this.broadcastUpdate(projectPath, status);
    } catch (err) {
      console.error(`[Monitor] Full status failed for ${projectPath}:`, err);
    }
  }

  private async onRepoChange(projectPath: string, type: 'ref' | 'file' | 'config') {
    const repo = this.watchedPaths.get(projectPath);
    if (!repo) return;

    if (type === 'ref') {
      // Ref changed — do quick status
      await this.fastPollCheck(projectPath);
    } else {
      // File or config changed — do full refresh
      await this.refreshFullStatus(projectPath);
    }
  }

  private async fastPollCheck(projectPath: string) {
    const repo = this.watchedPaths.get(projectPath);
    if (!repo) return;

    try {
      const quick = await this.getQuickStatus(projectPath, repo.name);
      const prev = repo.lastQuickStatus;

      // Only broadcast if something changed
      if (prev && quick.currentCommit === prev.currentCommit &&
          quick.aheadCount === prev.aheadCount &&
          quick.behindCount === prev.behindCount &&
          quick.hasChanges === prev.hasChanges) {
        return;
      }

      repo.lastQuickStatus = quick;

      // If we have full status, merge quick status into it
      if (repo.lastFullStatus) {
        const merged: Project = {
          ...repo.lastFullStatus,
          gitStatus: repo.lastFullStatus.gitStatus ? {
            ...repo.lastFullStatus.gitStatus,
            currentBranch: quick.currentBranch,
            aheadCount: quick.aheadCount,
            behindCount: quick.behindCount
          } : null
        };
        repo.lastFullStatus = merged;
        this.broadcastUpdate(projectPath, merged);
      }
    } catch (err) {
      // Poll check is non-critical, suppress errors
    }
  }

  private async getQuickStatus(repoPath: string, name: string): Promise<QuickStatus> {
    const [branchResult, commitResult, statusResult, aheadBehindResult] = await Promise.allSettled([
      runGitCommand(repoPath, ['rev-parse', '--abbrev-ref', 'HEAD']),
      runGitCommand(repoPath, ['rev-parse', 'HEAD']),
      runGitCommand(repoPath, ['status', '--porcelain=v1', '--short']),
      runGitCommand(repoPath, ['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'])
    ]);

    const currentBranch = branchResult.status === 'fulfilled' ? branchResult.value.stdout.trim() : '';
    const currentCommit = commitResult.status === 'fulfilled' ? commitResult.value.stdout.trim() : '';
    const hasChanges = statusResult.status === 'fulfilled' && statusResult.value.stdout.trim().length > 0;

    let aheadCount = 0;
    let behindCount = 0;
    if (aheadBehindResult.status === 'fulfilled' && aheadBehindResult.value.exitCode === 0) {
      const parts = aheadBehindResult.value.stdout.trim().split(/\s+/);
      aheadCount = parseInt(parts[0], 10) || 0;
      behindCount = parseInt(parts[1], 10) || 0;
    }

    return {
      projectPath: repoPath,
      projectName: name,
      currentBranch,
      currentCommit,
      aheadCount,
      behindCount,
      hasChanges,
      timestamp: Date.now()
    };
  }

  private async getFullStatus(repoPath: string, name: string): Promise<Project> {
    const { getGitStatus } = await import('../../lib/git');
    const { stat } = await import('node:fs/promises');
    const { countFiles, getFolderSize, getLastModifiedTime, getSubdirectories } = await import('../../lib/fs');

    const gitStatus = await getGitStatus(repoPath);
    const folderStat = await stat(repoPath);

    let nodeModulesSize = 0;
    let hasNodeModules = false;
    try {
      const nmStat = await stat(`${repoPath}/node_modules`);
      hasNodeModules = nmStat.isDirectory();
      nodeModulesSize = await getFolderSize(`${repoPath}/node_modules`);
    } catch { /* no node_modules */ }

    const folderSize = await getFolderSize(repoPath);
    const fileCount = await countFiles(repoPath);
    const lastModified = await getLastModifiedTime(repoPath);

    let statusLabel: Project['statusLabel'] = 'CLEAN';
    if (!gitStatus.hasRemote) {
      statusLabel = 'NO_REMOTE';
    } else if (gitStatus.hasConflicts) {
      statusLabel = 'CONFLICT';
    } else if (gitStatus.trackedChanges > 0 || gitStatus.untrackedCount > 0) {
      statusLabel = 'DIRTY';
    }

    return {
      name,
      fullPath: repoPath,
      fileCount,
      folderSize,
      hasNodeModules,
      nodeModulesSize,
      lastModified: new Date(lastModified).toISOString(),
      isGitRepo: true,
      gitStatus,
      statusLabel
    };
  }

  // WebSocket client management
  addWsClient(ws: any) {
    this.wsClients.add(ws);
    ws.on('close', () => this.wsClients.delete(ws));
    ws.on('error', () => this.wsClients.delete(ws));
  }

  addSseClient(res: any) {
    this.sseClients.add(res);
    res.onAbort(() => this.sseClients.delete(res));
  }

  private broadcastUpdate(projectPath: string, project: Project) {
    const message = JSON.stringify({
      type: 'status_update',
      projectPath,
      project,
      timestamp: Date.now()
    });

    // WebSocket broadcast
    for (const ws of this.wsClients) {
      if (ws.readyState === 1 /* OPEN */) {
        ws.send(message);
      }
    }

    // SSE broadcast
    for (const res of this.sseClients) {
      if (!res.aborted) {
        res.write(`data: ${message}\n\n`);
      }
    }
  }

  // Get status for a single repo without watching
  async getStatusOnce(projectPath: string, name: string): Promise<Project | null> {
    try {
      return await this.getFullStatus(projectPath, name);
    } catch {
      return null;
    }
  }

  // Get all currently watched repos' status
  getAllWatchedStatus(): { path: string; status: Project | null }[] {
    const results: { path: string; status: Project | null }[] = [];
    for (const [path, repo] of this.watchedPaths) {
      results.push({ path, status: repo.lastFullStatus });
    }
    return results;
  }

  // Cleanup
  stopAll() {
    for (const [path] of this.watchedPaths) {
      this.unwatchProject(path);
    }
    this.wsClients.clear();
    this.sseClients.clear();
  }

  getWatchedCount(): number {
    return this.watchedPaths.size;
  }
}
