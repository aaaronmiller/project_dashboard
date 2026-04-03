import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { cors } from 'hono/cors';
import { readFile } from 'node:fs/promises';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { errorHandler } from './middleware/errorHandler';
import { validatePathMiddleware, getValidatedPath } from './middleware/validation';
import { getSubdirectories, countFiles, getFolderSize, getLastModifiedTime, directoryExists } from '../lib/fs';
import {
  getGitStatus,
  getLocalBranches,
  getRemoteBranches,
  safeGitCommand,
  runGitCommand,
  pushToRemote,
  createCommit,
  stageAllChanges,
  stageTrackedChanges,
  checkoutBranch
} from '../lib/git';
import { Project, ProjectStatus, BranchListResponse } from '../lib/types';
import {
  getSessionSummaries,
  getSessionTimeline,
  getSessionStats,
  searchSessions
} from './sessions';

const __dirname = fileURLToPath(import.meta.url).replace(/\/[^/]+$/, '');
const isDev = process.env.NODE_ENV !== 'production';

const app = new Hono();

// Enable CORS for dev mode (Vite on 5173, backend on 3000)
if (isDev) {
  app.use('/api/*', cors({
    origin: 'http://localhost:5173',
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type']
  }));
}

app.use('*', errorHandler);

function logAudit(action: string, projectPath: string, outcome: 'started' | 'success' | 'error', details?: Record<string, unknown>) {
  // Structured JSON log for machine parsing
  console.info(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      action,
      projectPath,
      outcome,
      ...details
    })
  );
}

// API routes - register FIRST so they take precedence over static handlers
const SCAN_CONCURRENCY = Number(process.env.SCAN_CONCURRENCY || 8);

app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

async function detectProjectStatus(dirPath: string): Promise<Project> {
  const name = dirPath.split('/').pop() || dirPath;
  const exists = await directoryExists(dirPath);

  if (!exists) {
    return {
      name,
      fullPath: dirPath,
      fileCount: 0,
      folderSize: 0,
      hasNodeModules: false,
      nodeModulesSize: 0,
      lastModified: new Date().toISOString(),
      isGitRepo: false,
      gitStatus: null,
      statusLabel: 'NOT_A_REPO'
    };
  }

  const [fileCount, folderSize, lastModified] = await Promise.all([
    countFiles(dirPath),
    getFolderSize(dirPath),
    getLastModifiedTime(dirPath)
  ]);

  let hasNodeModules = false;
  let nodeModulesSize = 0;

  try {
    const nmStats = await stat(`${dirPath}/node_modules`);
    if (nmStats.isDirectory()) {
      hasNodeModules = true;
      // Use du -sb for actual recursive byte size (stat returns dir entry size ~4096, not content)
      const { stdout } = await runGitCommand(dirPath, ['du', '-sb', 'node_modules'], 30000).catch(() => ({ stdout: '' }));
      const match = stdout.match(/^(\d+)/);
      if (match) {
        nodeModulesSize = parseInt(match[1], 10);
      }
    }
  } catch {
    // no node_modules
  }

  let isGitRepo = false;
  let gitStatus: Project['gitStatus'] = null;
  let statusLabel: ProjectStatus = 'NOT_A_REPO';

  try {
    const gitStats = await stat(`${dirPath}/.git`);
    isGitRepo = gitStats.isDirectory();

    if (isGitRepo) {
      try {
        const status = await getGitStatus(dirPath);
        gitStatus = status;

        if (status.hasConflicts) statusLabel = 'CONFLICT';
        else if (!status.hasRemote) statusLabel = 'NO_REMOTE';
        else if (status.trackedChanges > 0 || status.untrackedCount > 0) statusLabel = 'DIRTY';
        else if (status.aheadCount === 0 && status.behindCount === 0) statusLabel = 'CLEAN';
        else statusLabel = 'DIRTY';
      } catch (error) {
        console.warn(`Git status failed for ${dirPath}:`, error);
      }
    }
  } catch {
    // no .git
  }

  return {
    name,
    fullPath: dirPath,
    fileCount,
    folderSize,
    hasNodeModules,
    nodeModulesSize,
    lastModified: lastModified.toISOString(),
    isGitRepo,
    gitStatus,
    statusLabel
  };
}

async function scanProjects(path: string): Promise<Project[]> {
  const subdirs = await getSubdirectories(path);
  if (subdirs.length === 0) {
    return [];
  }

  const results: Project[] = new Array(subdirs.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(SCAN_CONCURRENCY, subdirs.length) }, async () => {
    while (cursor < subdirs.length) {
      const idx = cursor;
      const dirPath = subdirs[idx];
      cursor += 1;
      try {
        results[idx] = await detectProjectStatus(dirPath);
      } catch (error) {
        console.error(`Failed to scan project at ${dirPath}:`, error);
        results[idx] = {
          name: dirPath.split('/').pop() || dirPath,
          fullPath: dirPath,
          fileCount: 0,
          folderSize: 0,
          hasNodeModules: false,
          nodeModulesSize: 0,
          lastModified: new Date().toISOString(),
          isGitRepo: false,
          gitStatus: null,
          statusLabel: 'NOT_A_REPO'
        };
      }
    }
  });

  await Promise.all(workers);
  return results;
}

// POST /api/scan
app.post('/api/scan', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  logAudit('scan', path, 'started');

  try {
    const projects = await scanProjects(path);
    logAudit('scan', path, 'success', { projectCount: projects.length });
    return c.json(projects);
  } catch (error) {
    console.error('Scan failed:', error);
    logAudit('scan', path, 'error', { error: String(error) });
    c.status(500);
    return c.json({
      error: 'ScanFailed',
      message: 'Failed to scan directory',
      details: String(error)
    });
  }
});

// POST /api/scan-stream
app.post('/api/scan-stream', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  logAudit('scan-stream', path, 'started');

  try {
    const subdirs = await getSubdirectories(path);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'start', total: subdirs.length })}\n`));

        let completed = 0;
        for (const dirPath of subdirs) {
          try {
            const project = await detectProjectStatus(dirPath);
            completed += 1;
            controller.enqueue(
              encoder.encode(
                `${JSON.stringify({ type: 'project', completed, total: subdirs.length, project })}\n`
              )
            );
          } catch (error) {
            completed += 1;
            controller.enqueue(
              encoder.encode(
                `${JSON.stringify({ type: 'error', completed, total: subdirs.length, path: dirPath, error: String(error) })}\n`
              )
            );
          }
        }

        controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'done', total: subdirs.length })}\n`));
        logAudit('scan-stream', path, 'success', { projectCount: subdirs.length });
        controller.close();
      }
    });

    c.header('Content-Type', 'application/x-ndjson; charset=utf-8');
    c.header('Cache-Control', 'no-cache');
    return c.body(stream);
  } catch (error) {
    console.error('Scan stream failed:', error);
    logAudit('scan-stream', path, 'error', { error: String(error) });
    c.status(500);
    return c.json({
      error: 'ScanStreamFailed',
      message: 'Failed to stream scan results',
      details: String(error)
    });
  }
});

// GET /api/git/branches
app.get('/api/git/branches', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);

  try {
    const [localBranches, remoteBranches] = await Promise.all([
      getLocalBranches(path),
      getRemoteBranches(path)
    ]);

    const currentBranch = localBranches.find((b) => b.startsWith('*'))?.replace(/^\*\s*/, '') || '';

    const response: BranchListResponse = {
      branches: localBranches,
      current: currentBranch,
      remoteBranches
    };

    return c.json(response);
  } catch (error) {
    console.error('Failed to get branches:', error);
    c.status(500);
    return c.json({
      error: 'BranchListFailed',
      message: 'Failed to retrieve branch list',
      details: String(error)
    });
  }
});

// POST /api/git/fetch
app.post('/api/git/fetch', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  logAudit('git.fetch', path, 'started');

  const result = await safeGitCommand(path, ['fetch', 'origin']);

  if (!result.success) {
    logAudit('git.fetch', path, 'error', { error: result.error, stderr: result.stderr });
    return c.json({
      success: false,
      message: result.error || 'Fetch failed',
      action: 'error',
      errorDetails: result.stderr
    });
  }

  logAudit('git.fetch', path, 'success');
  return c.json({
    success: true,
    message: 'Remote branches fetched successfully'
  });
});

// POST /api/git/push-new-branch
app.post('/api/git/push-new-branch', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  const { branchName } = await c.req.json();

  if (!branchName || typeof branchName !== 'string') {
    c.status(400);
    return c.json({
      success: false,
      message: 'Branch name is required',
      action: 'error'
    });
  }

  try {
    logAudit('git.push-new-branch', path, 'started', { branchName });
    const createResult = await safeGitCommand(path, ['checkout', '-b', branchName]);
    if (!createResult.success) {
      logAudit('git.push-new-branch', path, 'error', { branchName, error: createResult.error });
      return c.json({
        success: false,
        message: `Failed to create branch: ${createResult.error}`,
        action: 'error',
        errorDetails: createResult.stderr
      });
    }

    const pushResult = await pushToRemote(path, branchName, false);
    if (!pushResult.success) {
      logAudit('git.push-new-branch', path, 'error', { branchName, error: pushResult.error });
      return c.json({
        success: false,
        message: `Branch created but push failed: ${pushResult.error}`,
        action: 'error',
        errorDetails: pushResult.error,
        branchName
      });
    }

    logAudit('git.push-new-branch', path, 'success', { branchName });
    return c.json({
      success: true,
      message: `Created and pushed branch '${branchName}'`,
      action: 'pushed_to_new_branch',
      branchName,
      newBranchCreated: true
    });
  } catch (error) {
    logAudit('git.push-new-branch', path, 'error', { branchName, error: String(error) });
    return c.json({
      success: false,
      message: 'Unexpected error during push-new-branch',
      action: 'error',
      details: String(error),
      branchName
    });
  }
});

app.post('/api/git/commit', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  const { message, includeUntracked = false } = await c.req.json();

  if (!message || typeof message !== 'string' || message.trim() === '') {
    c.status(400);
    return c.json({
      success: false,
      message: 'Commit message is required and cannot be empty',
      action: 'error'
    });
  }

  logAudit('git.commit', path, 'started', { includeUntracked });

  const staged = includeUntracked ? await stageAllChanges(path) : await stageTrackedChanges(path);
  if (!staged) {
    logAudit('git.commit', path, 'error', { includeUntracked, error: 'stage_failed' });
    return c.json({
      success: false,
      message: 'Failed to stage changes',
      action: 'error'
    });
  }

  const status = await getGitStatus(path);
  if (status.trackedChanges === 0 && (includeUntracked ? status.untrackedCount === 0 : true)) {
    return c.json({
      success: false,
      message: includeUntracked ? 'No changes to commit' : 'No tracked changes to commit',
      action: 'error'
    });
  }

  const commitResult = await createCommit(path, message.trim());
  if (!commitResult.success) {
    logAudit('git.commit', path, 'error', { includeUntracked, error: commitResult.error });
    return c.json({
      success: false,
      message: `Failed to create commit: ${commitResult.error}`,
      action: 'error',
      errorDetails: commitResult.error
    });
  }

  logAudit('git.commit', path, 'success', { includeUntracked, commitHash: commitResult.commitHash });
  return c.json({
    success: true,
    message: 'Commit created successfully',
    action: 'pushed_to_main',
    commitHash: commitResult.commitHash
  });
});

app.post('/api/git/push', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  const { branch } = await c.req.json();

  if (!branch || typeof branch !== 'string' || branch.trim() === '') {
    c.status(400);
    return c.json({
      success: false,
      message: 'Target branch is required',
      action: 'error'
    });
  }

  const targetBranch = branch.trim();
  logAudit('git.push', path, 'started', { branch: targetBranch });

  const status = await getGitStatus(path);
  if (!status.hasRemote) {
    return c.json({
      success: false,
      message: 'No remote repository is configured for this project',
      action: 'no_remote'
    });
  }

  if (status.hasConflicts) {
    return c.json({
      success: false,
      message: 'Repository has merge conflicts. Resolve them or push to a new branch.',
      action: 'conflict_detected',
      branchName: targetBranch
    });
  }

  if (status.trackedChanges > 0 || status.untrackedCount > 0) {
    return c.json({
      success: false,
      message: 'Commit local changes before pushing',
      action: 'error'
    });
  }

  const branchExists = status.branches.includes(targetBranch);
  if (!branchExists) {
    const checkoutCreated = await safeGitCommand(path, ['checkout', '-b', targetBranch]);
    if (!checkoutCreated.success) {
      logAudit('git.push', path, 'error', { branch: targetBranch, error: checkoutCreated.error });
      return c.json({
        success: false,
        message: `Failed to create branch: ${checkoutCreated.error}`,
        action: 'error',
        errorDetails: checkoutCreated.stderr
      });
    }
  } else if (status.currentBranch !== targetBranch) {
    const switched = await checkoutBranch(path, targetBranch);
    if (!switched) {
      logAudit('git.push', path, 'error', { branch: targetBranch, error: 'checkout_failed' });
      return c.json({
        success: false,
        message: `Failed to switch to branch '${targetBranch}'`,
        action: 'error'
      });
    }
  }

  const pushResult = await pushToRemote(path, targetBranch, true);
  if (!pushResult.success) {
    const action = pushResult.needsPull ? 'conflict_detected' : 'error';
    const message = pushResult.needsPull
      ? 'Push rejected: remote has changes. Pull first or push to a new branch.'
      : `Push failed: ${pushResult.error}`;
    logAudit('git.push', path, 'error', { branch: targetBranch, error: pushResult.error, action });
    return c.json({
      success: false,
      message,
      action,
      branchName: targetBranch,
      errorDetails: pushResult.error
    });
  }

  logAudit('git.push', path, 'success', { branch: targetBranch });
  return c.json({
    success: true,
    message: `Pushed '${targetBranch}' successfully`,
    action: 'pushed_to_main',
    branchName: targetBranch
  });
});

// POST /api/git/commit-push
app.post('/api/git/commit-push', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  const { message, branch, createBranch = true, includeUntracked = true } = await c.req.json();

  if (!message || typeof message !== 'string' || message.trim() === '') {
    c.status(400);
    return c.json({
      success: false,
      message: 'Commit message is required and cannot be empty',
      action: 'error'
    });
  }

  if (!branch || typeof branch !== 'string') {
    c.status(400);
    return c.json({
      success: false,
      message: 'Target branch is required',
      action: 'error'
    });
  }

  try {
    logAudit('git.commit-push', path, 'started', { branch, createBranch, includeUntracked });
    const staged = includeUntracked ? await stageAllChanges(path) : await stageTrackedChanges(path);
    if (!staged) {
      logAudit('git.commit-push', path, 'error', { branch, includeUntracked, error: 'stage_failed' });
      return c.json({
        success: false,
        message: 'Failed to stage changes',
        action: 'error'
      });
    }

    const status = await getGitStatus(path);
    if (status.trackedChanges === 0 && status.untrackedCount === 0) {
      return c.json({
        success: true,
        message: 'No changes to commit',
        action: 'error'
      });
    }

    const commitResult = await createCommit(path, message.trim());
    if (!commitResult.success) {
      logAudit('git.commit-push', path, 'error', { branch, error: commitResult.error });
      return c.json({
        success: false,
        message: `Failed to create commit: ${commitResult.error}`,
        action: 'error',
        errorDetails: commitResult.error
      });
    }

    if (!status.hasRemote) {
      logAudit('git.commit-push', path, 'success', { branch, action: 'no_remote', commitHash: commitResult.commitHash });
      return c.json({
        success: false,
        message: 'Commit created locally but no remote is configured',
        action: 'no_remote',
        commitHash: commitResult.commitHash
      });
    }

    const currentBranches = await getLocalBranches(path);
    const currentBranchName = status.currentBranch;
    const branchExists = currentBranches.includes(branch);

    if (!branchExists && createBranch) {
      const checkoutResult = await safeGitCommand(path, ['checkout', '-b', branch]);
      if (!checkoutResult.success) {
        logAudit('git.commit-push', path, 'error', { branch, error: checkoutResult.error });
        return c.json({
          success: false,
          message: `Commit created but failed to create branch: ${checkoutResult.error}`,
          action: 'error',
          errorDetails: checkoutResult.stderr,
          commitHash: commitResult.commitHash
        });
      }
    } else if (currentBranchName !== branch) {
      const checkoutResult = await safeGitCommand(path, ['checkout', branch]);
      if (!checkoutResult.success) {
        logAudit('git.commit-push', path, 'error', { branch, error: checkoutResult.error });
        return c.json({
          success: false,
          message: `Commit created but failed to switch to branch: ${checkoutResult.error}`,
          action: 'error',
          errorDetails: checkoutResult.stderr,
          commitHash: commitResult.commitHash
        });
      }
    }

    const pushResult = await pushToRemote(path, branch, true);
    if (!pushResult.success) {
      if (pushResult.needsPull) {
        logAudit('git.commit-push', path, 'error', { branch, error: pushResult.error, action: 'conflict_detected' });
        return c.json({
          success: false,
          message: 'Push rejected: remote has changes. Pull first or push to a new branch.',
          action: 'conflict_detected',
          branchName: branch,
          errorDetails: pushResult.error
        });
      }

      logAudit('git.commit-push', path, 'error', { branch, error: pushResult.error });
      return c.json({
        success: false,
        message: `Push failed: ${pushResult.error}`,
        action: 'error',
        errorDetails: pushResult.error,
        branchName: branch
      });
    }

    logAudit('git.commit-push', path, 'success', { branch, commitHash: commitResult.commitHash });
    return c.json({
      success: true,
      message: `Committed and pushed to '${branch}'`,
      action: 'pushed_to_main',
      branchName: branch,
      commitHash: commitResult.commitHash
    });
  } catch (error) {
    console.error('Commit-push failed:', error);
    logAudit('git.commit-push', path, 'error', { branch, error: String(error) });
    return c.json({
      success: false,
      message: 'Unexpected error during commit-push',
      action: 'error',
      details: String(error)
    });
  }
});

// POST /api/git/sync
app.post('/api/git/sync', validatePathMiddleware, async (c) => {
  const path = getValidatedPath(c);
  logAudit('git.sync', path, 'started');

  try {
    const status = await getGitStatus(path);
    const hasLocalChanges = status.trackedChanges > 0 || status.untrackedCount > 0;

    if (hasLocalChanges) {
      const stashResult = await safeGitCommand(path, ['stash', 'push', '-m', 'auto-stash-before-sync']);
      if (!stashResult.success) {
        logAudit('git.sync', path, 'error', { error: 'stash_failed', stderr: stashResult.stderr });
        return c.json({
          success: false,
          message: `Failed to stash local changes: ${stashResult.stderr}`,
          action: 'error'
        });
      }
    }

    const pullResult = await safeGitCommand(path, ['pull', '--rebase', 'origin', status.currentBranch]);
    if (!pullResult.success) {
      const stderr = (pullResult.stderr || '').toLowerCase();
      if (stderr.includes('conflict') || stderr.includes('merge conflict')) {
        const autoResolveResult = await safeGitCommand(path, ['checkout', '--theirs', '.']);
        if (!autoResolveResult.success) {
          logAudit('git.sync', path, 'error', { error: 'auto_resolve_failed' });
          return c.json({
            success: false,
            message: `Auto-resolve failed: ${autoResolveResult.stderr}`,
            action: 'error'
          });
        }
        const addResult = await safeGitCommand(path, ['add', '-A']);
        const rebaseContinue = await safeGitCommand(path, ['rebase', '--continue']);
        if (!rebaseContinue.success) {
          logAudit('git.sync', path, 'error', { error: 'rebase_continue_failed' });
          return c.json({
            success: false,
            message: `Rebase continue failed: ${rebaseContinue.stderr}`,
            action: 'error'
          });
        }
      } else {
        logAudit('git.sync', path, 'error', { error: 'pull_failed' });
        return c.json({
          success: false,
          message: `Pull failed: ${pullResult.stderr}`,
          action: 'error'
        });
      }
    }

    if (hasLocalChanges) {
      const popResult = await safeGitCommand(path, ['stash', 'pop']);
      if (!popResult.success) {
        const dropResult = await safeGitCommand(path, ['stash', 'drop']);
        logAudit('git.sync', path, 'success', { action: 'stash_dropped' });
        return c.json({
          success: true,
          message: 'Synced with remote. Stashed changes could not be auto-applied and were dropped.',
          action: 'synced_stash_dropped'
        });
      }
    }

    const updatedStatus = await getGitStatus(path);
    const pushResult = await safeGitCommand(path, ['push', 'origin', updatedStatus.currentBranch]);
    if (!pushResult.success) {
      logAudit('git.sync', path, 'success', { action: 'synced_push_failed' });
      return c.json({
        success: true,
        message: 'Synced with remote but push failed (you may have new local changes).',
        action: 'synced_push_failed'
      });
    }

    logAudit('git.sync', path, 'success', { action: 'synced_and_pushed' });
    return c.json({
      success: true,
      message: 'Successfully synced with remote and pushed.',
      action: 'synced_and_pushed'
    });
  } catch (error) {
    console.error('Sync failed:', error);
    logAudit('git.sync', path, 'error', { error: String(error) });
    return c.json({
      success: false,
      message: 'Unexpected error during sync',
      action: 'error',
      details: String(error)
    });
  }
});

// ============================================================================
// LIVE MONITORING ENDPOINTS
// ============================================================================

import { MonitorService } from './monitor/MonitorService';
import { WebSocketServer, WebSocket } from 'ws';


const monitor = MonitorService.getInstance();

// WebSocket server for live status updates
const wss = new WebSocketServer({ noServer: true });

wss.on('connection', (ws) => {
  monitor.addWsClient(ws);
  ws.on('error', (err) => {
    console.error('[WS] Client error:', err.message);
  });
});

// Watch projects when they're scanned
const originalScanProjects = async (...args: any[]) => {
  const result = await (globalThis as any).__originalScanProjects?.(...args);
  return result;
};

// SSE endpoint for live updates
app.get('/api/live/updates', async (c) => {
  const clientId = Date.now().toString();

  // For Hono with node-server, we use a simpler approach
  // Return a streaming response using Hono's built-in streaming
  return c.json({
    message: 'SSE endpoint — connect via WebSocket at /ws instead',
    clientId,
    wsUrl: `ws://${c.req.header('host') || 'localhost:3000'}/ws`
  });
});

// Start watching a project for live updates
app.post('/api/monitor/watch', async (c) => {
  try {
    const body = await c.req.json();
    const { path, name } = body;
    if (!path || !name) {
      return c.json({ error: 'path and name required' }, 400);
    }
    await monitor.watchProject(path, name);
    return c.json({ success: true, watching: monitor.getWatchedCount() });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Failed to watch' }, 500);
  }
});

// Stop watching a project
app.post('/api/monitor/unwatch', async (c) => {
  try {
    const body = await c.req.json();
    const { path } = body;
    if (!path) {
      return c.json({ error: 'path required' }, 400);
    }
    monitor.unwatchProject(path);
    return c.json({ success: true, watching: monitor.getWatchedCount() });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Failed to unwatch' }, 500);
  }
});

// Quick status endpoint (fast poll fallback)
app.post('/api/monitor/quick-status', async (c) => {
  try {
    const body = await c.req.json();
    const { path } = body;
    if (!path) {
      return c.json({ error: 'path required' }, 400);
    }
    const { runGitCommand } = await import('../lib/git');
    const [branchResult, commitResult, statusResult, aheadBehindResult] = await Promise.allSettled([
      runGitCommand(path, ['rev-parse', '--abbrev-ref', 'HEAD']),
      runGitCommand(path, ['rev-parse', 'HEAD']),
      runGitCommand(path, ['status', '--porcelain=v1', '--short']),
      runGitCommand(path, ['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'])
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

    return c.json({
      projectPath: path,
      currentBranch,
      currentCommit,
      aheadCount,
      behindCount,
      hasChanges,
      timestamp: Date.now()
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Quick status failed' }, 500);
  }
});

// Live scan with monitoring (scans + starts watching all found projects)
app.post('/api/scan-live', async (c) => {
  let scanPath = '';
  try {
    const body = await c.req.json();
    const { path } = body;
    if (!path) {
      return c.json({ error: 'path required' }, 400);
    }
    scanPath = path;

    logAudit('scan_live', path, 'started');

    const dirs = await getSubdirectories(path);
    const results: Project[] = [];
    let completed = 0;

    // Process in batches
    const batchSize = SCAN_CONCURRENCY;
    for (let i = 0; i < dirs.length; i += batchSize) {
      const batch = dirs.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (dir) => {
          const dirPath = join(path, dir);
          try {
            const project = await detectProjectStatus(dirPath);
            // Start watching this project
            await monitor.watchProject(dirPath, dir);
            return project;
          } catch {
            return {
              name: dir,
              fullPath: dirPath,
              fileCount: 0,
              folderSize: 0,
              hasNodeModules: false,
              nodeModulesSize: 0,
              lastModified: new Date().toISOString(),
              isGitRepo: false,
              gitStatus: null,
              statusLabel: 'NOT_A_REPO' as ProjectStatus
            };
          }
        })
      );
      results.push(...batchResults);
      completed += batch.length;
    }

    logAudit('scan_live', path, 'success', { projectCount: results.length, watching: monitor.getWatchedCount() });
    return c.json(results);
  } catch (err) {
    logAudit('scan_live', scanPath, 'error');
    return c.json({ error: err instanceof Error ? err.message : 'Live scan failed' }, 500);
  }
});

// ============================================================================
// SESSION HISTORY ENDPOINTS
// ============================================================================

// Get session summaries (list of sessions)
app.get('/api/sessions', async (c) => {
  try {
    const limit = parseInt(c.req.query('limit') || '50');
    const offset = parseInt(c.req.query('offset') || '0');
    const tool = c.req.query('tool');

    const sessions = getSessionSummaries(limit, offset, tool);
    return c.json({ sessions, total: sessions.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to get sessions';
    if (message.includes('not found')) {
      return c.json({ sessions: [], total: 0, warning: message });
    }
    return c.json({ error: message }, 500);
  }
});

// Get detailed timeline for a specific session
app.get('/api/sessions/:sessionId', async (c) => {
  try {
    const sessionId = c.req.param('sessionId');
    const timeline = getSessionTimeline(sessionId);
    if (!timeline) {
      return c.json({ error: 'Session not found' }, 404);
    }
    return c.json(timeline);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Failed to get session' }, 500);
  }
});

// Get overall session statistics
app.get('/api/sessions/stats', async (c) => {
  try {
    const stats = getSessionStats();
    return c.json(stats);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Failed to get stats' }, 500);
  }
});

// Search sessions by prompt content
app.get('/api/sessions/search', async (c) => {
  try {
    const query = c.req.query('q') || '';
    const limit = parseInt(c.req.query('limit') || '20');
    if (!query.trim()) {
      return c.json({ results: [], total: 0 });
    }
    const results = searchSessions(query, limit);
    return c.json({ results, total: results.length });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Search failed' }, 500);
  }
});

// ============================================================================
// STATIC FILE SERVING & SPA FALLBACK
// ============================================================================

// In production, serve static files from dist/assets BEFORE the SPA catch-all
// (API routes are registered first so they take precedence)
if (!isDev) {
  app.use('/assets/*', serveStatic({ root: 'dist/assets' }));
}

// Serve frontend in both dev and prod modes
app.get('/*', async (c) => {
  try {
    const distPath = join(__dirname, '..', '..', 'dist', 'index.html');
    const srcPath = join(__dirname, '..', 'frontend', 'index.html');
    
    // Try dist first (production), then src/frontend (development fallback)
    const filePath = isDev ? srcPath : distPath;
    const html = await readFile(filePath, 'utf-8');
    return c.html(html);
  } catch (error) {
    console.error('Failed to serve frontend:', error);
    c.status(404);
    return c.text('Not Found');
  }
});

const port = Number(process.env.PORT) || 3000;

if (import.meta.main) {
  // Import CLI styling
  import('cli-color').then((clc) => {
    // Banner
    const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
    const banner = [
      clc.bold(clc.cyan('  󰊢  ProjectRadar')),
      dim('  Git project monitoring & session history'),
      '',
      `  ${clc.bold(clc.green('✓'))}  ${dim('Mode:')}       ${isDev ? clc.yellow('Development') : clc.green('Production')}`,
      `  ${clc.bold(clc.green('✓'))}  ${dim('HTTP:')}       ${clc.cyan(`http://localhost:${port}`)}`,
      `  ${clc.bold(clc.green('✓'))}  ${dim('WebSocket:')}  ${clc.cyan(`ws://localhost:${port}/ws`)}`,
      `  ${clc.bold(clc.green('✓'))}  ${dim('PID:')}        ${process.pid}`,
      '',
      dim('  Press Ctrl+C to stop'),
    ].join('\n');
    console.log(banner);
  }).catch(() => {
    // Fallback if cli-color not available
    console.log(`ProjectRadar starting${isDev ? ' (DEV)' : ''} on http://localhost:${port}`);
  });

  const server = serve({
    fetch: app.fetch,
    port
  });

  // Upgrade handler for WebSocket
  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '/', `http://localhost:${port}`);
    if (url.pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  // Graceful shutdown — close all watchers and WebSocket server
  process.on('SIGINT', () => {
    console.log('\n  ⏳ Shutting down repo watchers...');
    monitor.stopAll();
    wss.close(() => {
      console.log('  ✓ WebSocket server closed');
      process.exit(0);
    });
  });

  process.on('SIGTERM', () => {
    console.log('\n  ⏳ Shutting down repo watchers...');
    monitor.stopAll();
    wss.close(() => {
      console.log('  ✓ WebSocket server closed');
      process.exit(0);
    });
  });
}

export { app, detectProjectStatus, scanProjects };
