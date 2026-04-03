import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { app } from '../../src/server/index';

const TMP_ROOT = '/tmp/project-dashboard-tests';

function run(cmd: string, args: string[], cwd?: string) {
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

async function createFixtureDir(name: string): Promise<string> {
  const dir = join(TMP_ROOT, `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  await mkdir(dir, { recursive: true });
  return dir;
}

describe('API integration', () => {
  beforeEach(async () => {
    await mkdir(TMP_ROOT, { recursive: true });
    process.env.TMPDIR = TMP_ROOT;
  });

  afterEach(async () => {
    await rm(TMP_ROOT, { recursive: true, force: true });
  });

  it('scans projects via POST /api/scan', async () => {
    const workspace = await createFixtureDir('scan');
    const projectsRoot = join(workspace, 'projects');
    const projectA = join(projectsRoot, 'alpha');
    const projectB = join(projectsRoot, 'beta');

    await mkdir(projectA, { recursive: true });
    await mkdir(projectB, { recursive: true });
    await writeFile(join(projectA, 'index.ts'), 'console.log("alpha");\n');
    await writeFile(join(projectB, 'README.md'), '# beta\n');

    const res = await app.request('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: projectsRoot })
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as any[];
    expect(data.length).toBe(2);
    expect(data.map((p) => p.name).sort()).toEqual(['alpha', 'beta']);
  });

  it('streams projects via POST /api/scan-stream', async () => {
    const workspace = await createFixtureDir('stream');
    const projectsRoot = join(workspace, 'projects');
    await mkdir(join(projectsRoot, 'a'), { recursive: true });
    await mkdir(join(projectsRoot, 'b'), { recursive: true });
    await writeFile(join(projectsRoot, 'a', 'file.txt'), 'a\n');
    await writeFile(join(projectsRoot, 'b', 'file.txt'), 'b\n');

    const res = await app.request('/api/scan-stream', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: projectsRoot })
    });

    expect(res.status).toBe(200);
    const body = await res.text();
    const events = body
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));

    expect(events[0].type).toBe('start');
    expect(events.some((e) => e.type === 'project')).toBe(true);
    expect(events[events.length - 1].type).toBe('done');
  });

  it('supports scan -> commit -> push-attempt workflow', async () => {
    const workspace = await createFixtureDir('workflow');
    const projectsRoot = join(workspace, 'projects');
    const project = join(projectsRoot, 'app1');

    await mkdir(project, { recursive: true });

    run('git', ['init', '-b', 'main'], project);
    run('git', ['config', 'user.name', 'Test User'], project);
    run('git', ['config', 'user.email', 'test@example.com'], project);

    await writeFile(join(project, 'README.md'), '# app1\n');
    run('git', ['add', '.'], project);
    run('git', ['commit', '-m', 'init'], project);

    await writeFile(join(project, 'README.md'), '# app1\n\nchanged\n');

    const scanRes = await app.request('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: projectsRoot })
    });
    expect(scanRes.status).toBe(200);

    const commitPushRes = await app.request('/api/git/commit-push', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        path: project,
        message: 'chore: integration change',
        branch: 'main'
      })
    });

    expect(commitPushRes.status).toBe(200);
    const result = await commitPushRes.json() as any;
    expect(result.success).toBe(false);
    expect(result.action).toBe('no_remote');
    expect(result.commitHash).toBeTruthy();
  });

  it('rejects inaccessible scan paths with a clear validation error', async () => {
    const res = await app.request('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: '/tmp/project-dashboard-tests/does-not-exist' })
    });

    expect(res.status).toBe(400);
    const body = await res.json() as any;
    expect(body.error).toBe('PathNotFound');
  });

  it('scans 100 projects within 5 seconds', async () => {
    const workspace = await createFixtureDir('perf');
    const projectsRoot = join(workspace, 'projects');
    await mkdir(projectsRoot, { recursive: true });

    for (let i = 0; i < 100; i += 1) {
      const p = join(projectsRoot, `project-${String(i).padStart(3, '0')}`);
      await mkdir(p, { recursive: true });
      await writeFile(join(p, 'index.js'), `console.log(${i});\n`);
    }

    const start = performance.now();
    const res = await app.request('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: projectsRoot })
    });
    const elapsed = performance.now() - start;

    expect(res.status).toBe(200);
    const data = await res.json() as any[];
    expect(data.length).toBe(100);
    expect(elapsed).toBeLessThanOrEqual(5000);
  });
});
