import { spawn as nodeSpawn } from 'node:child_process';

export interface GitCommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

async function runWithNode(repoPath: string, args: string[]): Promise<GitCommandResult> {
  return new Promise((resolve, reject) => {
    const proc = nodeSpawn('git', args, { cwd: repoPath });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });

    proc.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });

    proc.on('error', reject);
    proc.on('close', (code) => {
      resolve({
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: code ?? 0
      });
    });
  });
}

const DEFAULT_GIT_TIMEOUT_MS = 10_000;

export async function runGitCommand(
  repoPath: string,
  args: string[],
  timeoutMs: number = DEFAULT_GIT_TIMEOUT_MS
): Promise<GitCommandResult> {
  const bun = (globalThis as any).Bun;

  const timeoutPromise = new Promise<GitCommandResult>((_, reject) =>
    setTimeout(() => reject(new Error(`Git command timed out after ${timeoutMs}ms: git ${args.join(' ')}`)), timeoutMs)
  );

  const gitPromise = (async () => {
    if (bun?.spawn) {
      const proc = bun.spawn({
        cmd: ['git', ...args],
        cwd: repoPath,
        stdout: 'pipe',
        stderr: 'pipe'
      });

      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;

      return {
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode
      };
    }

    return runWithNode(repoPath, args);
  })();

  return Promise.race([gitPromise, timeoutPromise]) as Promise<GitCommandResult>;
}

export async function safeGitCommand(
  repoPath: string,
  args: string[]
): Promise<{ success: boolean; stdout?: string; stderr?: string; error?: string }> {
  try {
    const result = await runGitCommand(repoPath, args);
    if (result.exitCode !== 0) {
      return {
        success: false,
        stderr: result.stderr,
        error: `Git command failed with exit code ${result.exitCode}`
      };
    }
    return {
      success: true,
      stdout: result.stdout
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function getLocalBranches(repoPath: string): Promise<string[]> {
  const result = await runGitCommand(repoPath, ['branch', '--list']);
  if (result.exitCode !== 0) {
    return [];
  }
  return result.stdout
    .split('\n')
    .map((line) => line.trim().replace(/^\*\s*/, ''))
    .filter(Boolean);
}

export async function getRemoteBranches(repoPath: string): Promise<string[]> {
  const result = await runGitCommand(repoPath, ['branch', '-r']);
  if (result.exitCode !== 0) {
    return [];
  }
  return result.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function getCurrentBranch(repoPath: string): Promise<string> {
  const result = await runGitCommand(repoPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
  if (result.exitCode !== 0) {
    return '';
  }
  return result.stdout.trim();
}

export async function getGitStatus(repoPath: string): Promise<{
  currentBranch: string;
  branches: string[];
  remoteBranches: string[];
  aheadCount: number;
  behindCount: number;
  trackedChanges: number;
  untrackedCount: number;
  hasConflicts: boolean;
  commitCount: number;
  lastCommitMessage: string;
  hasRemote: boolean;
  remoteUrl: string | null;
  changedFiles: Array<{ path: string; status: string; statusText: string }>;
}> {
  const [branchResult, statusResult, remoteResult, commitCountResult, lastCommitResult, remoteUrlResult] =
    await Promise.all([
      runGitCommand(repoPath, ['branch', '--list']),
      runGitCommand(repoPath, ['status', '--porcelain=v2', '--branch']),
      runGitCommand(repoPath, ['branch', '-r']),
      runGitCommand(repoPath, ['rev-list', '--count', 'HEAD']),
      runGitCommand(repoPath, ['log', '--oneline', '-1']),
      runGitCommand(repoPath, ['remote', 'get-url', 'origin'])
    ]);

  const branches = branchResult.stdout
    .split('\n')
    .map((line) => line.trim().replace(/^\*\s*/, ''))
    .filter(Boolean);

  const remoteBranches = remoteResult.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const commitCount = parseInt(commitCountResult.stdout.trim(), 10) || 0;
  const lastCommitMessage = lastCommitResult.stdout.split('\n')[0]?.trim() || '';

  const hasRemote = remoteUrlResult.exitCode === 0;
  const remoteUrl = hasRemote ? remoteUrlResult.stdout.trim() : null;

  const lines = statusResult.stdout.split('\n').filter(Boolean);
  const currentBranch =
    lines
      .find((line) => line.startsWith('# branch.head '))
      ?.replace('# branch.head ', '')
      ?.trim() || branches[0] || '';
  let aheadCount = 0;
  let behindCount = 0;
  let trackedChanges = 0;
  let untrackedCount = 0;
  let hasConflicts = false;
  const changedFiles: Array<{ path: string; status: string; statusText: string }> = [];

  for (const line of lines) {
    if (line.startsWith('# branch.')) {
      const aheadMatch = line.match(/branch\.ab \+(\d+)/);
      const behindMatch = line.match(/branch\.ab -(\d+)/);
      aheadCount = aheadMatch ? parseInt(aheadMatch[1], 10) : 0;
      behindCount = behindMatch ? parseInt(behindMatch[1], 10) : 0;
      continue;
    }

    const segments = line.split(' ');
    const statusCode = segments[0];

    // Unmerged detection for porcelain v2:
    // 1. Entries where index stage (m1) or worktree stage (m2) is non-zero
    // Format: <XY> <sub> <m1> <m2> <m0> <PATH>
    // m1/m2 > 0 indicates an unmerged entry (both modified, one side deleted, etc.)
    if (statusCode === '1' || statusCode === '2') {
      const m1 = parseInt(segments[3], 10);
      const m2 = parseInt(segments[4], 10);
      if (m1 > 0 || m2 > 0) {
        hasConflicts = true;
        trackedChanges++;
        const path = segments.slice(8).join(' ').trim();
        changedFiles.push({ path, status: 'u', statusText: 'Conflict' });
        continue;
      }
    }

    if (statusCode === '?') {
      untrackedCount++;
      const path = line.slice(2).trim();
      changedFiles.push({ path, status: '?', statusText: 'Untracked' });
    } else if (statusCode !== '#') {
      trackedChanges++;
      const statusMap: Record<string, string> = {
        '1': 'Modified',
        '2': 'Added',
        '3': 'Deleted',
        '4': 'Renamed',
        '5': 'Type Changed',
        '6': 'Copied'
      };
      const statusText = statusMap[statusCode] || 'Changed';
      const path = segments.slice(8).join(' ').trim();
      changedFiles.push({ path, status: statusCode, statusText });
    }
  }

  return {
    currentBranch,
    branches,
    remoteBranches,
    aheadCount,
    behindCount,
    trackedChanges,
    untrackedCount,
    hasConflicts,
    commitCount,
    lastCommitMessage,
    hasRemote,
    remoteUrl,
    changedFiles
  };
}

export async function stageAllChanges(repoPath: string): Promise<boolean> {
  const result = await runGitCommand(repoPath, ['add', '-A']);
  return result.exitCode === 0;
}

export async function stageTrackedChanges(repoPath: string): Promise<boolean> {
  const result = await runGitCommand(repoPath, ['add', '-u']);
  return result.exitCode === 0;
}

export async function createCommit(
  repoPath: string,
  message: string
): Promise<{ success: boolean; commitHash?: string; error?: string }> {
  const result = await runGitCommand(repoPath, ['commit', '-m', message]);
  if (result.exitCode !== 0) {
    return { success: false, error: result.stderr };
  }

  const hashResult = await runGitCommand(repoPath, ['rev-parse', 'HEAD']);
  return {
    success: true,
    commitHash: hashResult.stdout.trim()
  };
}

export async function createBranch(repoPath: string, branchName: string): Promise<boolean> {
  const result = await runGitCommand(repoPath, ['checkout', '-b', branchName]);
  return result.exitCode === 0;
}

export async function checkoutBranch(repoPath: string, branchName: string): Promise<boolean> {
  const result = await runGitCommand(repoPath, ['checkout', branchName]);
  return result.exitCode === 0;
}

export async function pushToRemote(
  repoPath: string,
  branchName: string,
  setUpstream: boolean = true
): Promise<{ success: boolean; error?: string; needsPull?: boolean }> {
  const args = ['push', 'origin', branchName];
  if (setUpstream) {
    args.push('--set-upstream');
  }

  const result = await runGitCommand(repoPath, args);

  if (result.exitCode !== 0) {
    const stderr = result.stderr.toLowerCase();
    if (stderr.includes('rejected') || stderr.includes('non-fast-forward') || stderr.includes('upstream')) {
      return {
        success: false,
        error: result.stderr,
        needsPull: true
      };
    }

    return {
      success: false,
      error: result.stderr
    };
  }

  return { success: true };
}

export async function fetchRemote(repoPath: string): Promise<boolean> {
  const result = await runGitCommand(repoPath, ['fetch', 'origin']);
  return result.exitCode === 0;
}

export async function hasConflicts(repoPath: string): Promise<boolean> {
  const result = await runGitCommand(repoPath, ['status', '--porcelain=v2']);
  if (result.exitCode !== 0) {
    return false;
  }
  return result.stdout.split('\n').some((line) => line[0] === 'u' || (line[0] === '1' && line[1] === 'U'));
}

export async function getUpstreamRemote(repoPath: string): Promise<string | null> {
  const result = await runGitCommand(repoPath, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  if (result.exitCode !== 0) {
    return null;
  }
  const upstream = result.stdout.trim();
  const parts = upstream.split('/');
  return parts[0] || null;
}
