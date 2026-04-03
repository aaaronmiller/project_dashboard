import { readdir, stat, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { R_OK, W_OK } from 'node:constants';

const MAX_CONCURRENT_SCANS = 10;

/**
 * Walk a directory and return all immediate subdirectories.
 */
export async function getSubdirectories(dirPath: string): Promise<string[]> {
  try {
    const items = await readdir(dirPath, { withFileTypes: true });
    const dirs: string[] = [];

    for (const item of items) {
      if (item.isDirectory()) {
        dirs.push(join(dirPath, item.name));
      }
    }

    return dirs;
  } catch (error) {
    console.error(`Failed to read directory ${dirPath}:`, error);
    return [];
  }
}

/**
 * Count files recursively in a directory, excluding .git and node_modules.
 */
export async function countFiles(dirPath: string): Promise<number> {
  let count = 0;
  const stack = [dirPath];

  while (stack.length > 0) {
    const current = stack.pop()!;
    try {
      const entries = await readdir(current, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name === '.git' || entry.name === 'node_modules') {
          continue;
        }

        const fullPath = join(current, entry.name);

        if (entry.isDirectory()) {
          stack.push(fullPath);
        } else if (entry.isFile()) {
          count++;
        }
      }
    } catch {
      // Permission denied or other error - skip
      continue;
    }
  }

  return count;
}

/**
 * Calculate total folder size in bytes recursively.
 */
export async function getFolderSize(dirPath: string): Promise<number> {
  let size = 0;
  const stack = [dirPath];

  while (stack.length > 0) {
    const current = stack.pop()!;
    try {
      const entries = await readdir(current, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(current, entry.name);

        if (entry.isDirectory()) {
          stack.push(fullPath);
        } else if (entry.isFile()) {
          try {
            const stats = await stat(fullPath);
            size += stats.size;
          } catch {
            continue;
          }
        }
      }
    } catch {
      continue;
    }
  }

  return size;
}

/**
 * Get the most recently modified file timestamp in a directory tree.
 */
export async function getLastModifiedTime(dirPath: string): Promise<Date> {
  let latest = new Date(0);
  const stack = [dirPath];

  while (stack.length > 0) {
    const current = stack.pop()!;
    try {
      const entries = await readdir(current, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name === '.git') continue;

        const fullPath = join(current, entry.name);

        if (entry.isDirectory()) {
          stack.push(fullPath);
        } else if (entry.isFile()) {
          try {
            const stats = await stat(fullPath);
            if (stats.mtime > latest) {
              latest = stats.mtime;
            }
          } catch {
            continue;
          }
        }
      }
    } catch {
      continue;
    }
  }

  return latest;
}

/**
 * Check if a directory exists and is accessible.
 */
export async function directoryExists(dirPath: string): Promise<boolean> {
  try {
    await access(dirPath, R_OK | W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Normalize and resolve a user-provided path.
 */
export function normalizePath(path: string): string {
  return resolve(path);
}

/**
 * Check if a path is within an allowed root (prevent directory traversal).
 */
export function isPathWithinRoot(targetPath: string, allowedRoot: string): boolean {
  const resolvedTarget = resolve(targetPath);
  const resolvedRoot = resolve(allowedRoot);
  if (resolvedRoot === '/') {
    return true;
  }
  return resolvedTarget.startsWith(resolvedRoot + '/') || resolvedTarget === resolvedRoot;
}
