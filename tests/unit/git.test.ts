import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { getGitStatus, runGitCommand } from '../../src/lib/git';

const TMP_ROOT = '/tmp/project-dashboard-tests-git';

function run(cmd: string, args: string[], cwd: string) {
  const result = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf-8',
    env: { ...process.env, TMPDIR: process.env.TMPDIR || TMP_ROOT }
  });

  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed: ${result.stderr || result.stdout}`);
  }

  return result.stdout.trim();
}

async function createRepo(name: string): Promise<string> {
  const dir = join(TMP_ROOT, name);
  await mkdir(dir, { recursive: true });
  run('git', ['init', '-b', 'main'], dir);
  run('git', ['config', 'user.name', 'Test User'], dir);
  run('git', ['config', 'user.email', 'test@example.com'], dir);
  return dir;
}

describe('git utilities', () => {
  beforeEach(async () => {
    await mkdir(TMP_ROOT, { recursive: true });
  });

  afterEach(async () => {
    await rm(TMP_ROOT, { recursive: true, force: true });
  });

  it('runs git commands successfully', async () => {
    const repo = await createRepo('run-command');

    const result = await runGitCommand(repo, ['status', '--short']);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe('');
  });

  it('reads branch and changed file status from a repository', async () => {
    const repo = await createRepo('status');
    await writeFile(join(repo, 'README.md'), '# status\n');
    run('git', ['add', 'README.md'], repo);
    run('git', ['commit', '-m', 'init'], repo);

    await writeFile(join(repo, 'README.md'), '# status\n\nchanged\n');
    await writeFile(join(repo, 'new-file.txt'), 'fresh\n');

    const status = await getGitStatus(repo);

    expect(status.currentBranch).toBe('main');
    expect(status.hasRemote).toBe(false);
    expect(status.trackedChanges).toBeGreaterThanOrEqual(1);
    expect(status.untrackedCount).toBe(1);
    expect(status.changedFiles.some((file) => file.path.endsWith('README.md'))).toBe(true);
    expect(status.changedFiles.some((file) => file.path.endsWith('new-file.txt'))).toBe(true);
  });
});
