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
  if (isDev) {
    console.log(`ProjectRadar starting in DEV mode on http://localhost:${port}`);
  } else {
    console.log(`ProjectRadar starting in PROD mode on http://localhost:${port}`);
  }

  serve({
    fetch: app.fetch,
    port
  });
}

export { app, detectProjectStatus, scanProjects };
