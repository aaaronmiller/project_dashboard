import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, rm, writeFile, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import {
  countFiles,
  directoryExists,
  getFolderSize,
  getLastModifiedTime,
  getSubdirectories,
  isPathWithinRoot,
  normalizePath
} from '../../src/lib/fs';

const TMP_ROOT = '/tmp/project-dashboard-tests-fs';

describe('fs utilities', () => {
  beforeEach(async () => {
    await mkdir(TMP_ROOT, { recursive: true });
  });

  afterEach(async () => {
    await rm(TMP_ROOT, { recursive: true, force: true });
  });

  it('returns only immediate subdirectories', async () => {
    await mkdir(join(TMP_ROOT, 'alpha'), { recursive: true });
    await mkdir(join(TMP_ROOT, 'beta', 'nested'), { recursive: true });
    await writeFile(join(TMP_ROOT, 'README.md'), '# root\n');

    const subdirs = await getSubdirectories(TMP_ROOT);

    expect(subdirs.map((dir) => dir.split('/').pop()).sort()).toEqual(['alpha', 'beta']);
  });

  it('counts files while excluding .git and node_modules trees', async () => {
    await mkdir(join(TMP_ROOT, 'src'), { recursive: true });
    await mkdir(join(TMP_ROOT, '.git'), { recursive: true });
    await mkdir(join(TMP_ROOT, 'node_modules', 'pkg'), { recursive: true });
    await writeFile(join(TMP_ROOT, 'src', 'index.ts'), 'console.log("aye");\n');
    await writeFile(join(TMP_ROOT, '.git', 'config'), '[core]\n');
    await writeFile(join(TMP_ROOT, 'node_modules', 'pkg', 'index.js'), 'module.exports = {};\n');

    const count = await countFiles(TMP_ROOT);

    expect(count).toBe(1);
  });

  it('calculates folder size and latest modified timestamp', async () => {
    const olderFile = join(TMP_ROOT, 'older.txt');
    const newerFile = join(TMP_ROOT, 'newer.txt');
    await writeFile(olderFile, '12345');
    await writeFile(newerFile, '123456789');

    const older = new Date('2026-03-24T10:00:00.000Z');
    const newer = new Date('2026-03-25T10:00:00.000Z');
    await utimes(olderFile, older, older);
    await utimes(newerFile, newer, newer);

    const size = await getFolderSize(TMP_ROOT);
    const lastModified = await getLastModifiedTime(TMP_ROOT);

    expect(size).toBe(14);
    expect(lastModified.toISOString()).toBe(newer.toISOString());
  });

  it('normalizes paths and enforces allowed roots', async () => {
    const nested = normalizePath(join(TMP_ROOT, 'alpha', '..', 'beta'));

    expect(nested.endsWith('/beta')).toBe(true);
    expect(isPathWithinRoot(join(TMP_ROOT, 'beta'), TMP_ROOT)).toBe(true);
    expect(isPathWithinRoot('/etc', TMP_ROOT)).toBe(false);
  });

  it('reports whether a directory exists and is accessible', async () => {
    expect(await directoryExists(TMP_ROOT)).toBe(true);
    expect(await directoryExists(join(TMP_ROOT, 'missing'))).toBe(false);
  });
});
