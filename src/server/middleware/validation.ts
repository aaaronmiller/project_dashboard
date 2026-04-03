import { Context, Next } from 'hono';
import { normalizePath, isPathWithinRoot } from '../../lib/fs';
import { access } from 'node:fs/promises';
import { R_OK } from 'node:constants';

const DEFAULT_ALLOWED_ROOT = process.env.ALLOWED_ROOT || '/';

async function extractPath(c: Context): Promise<string | undefined> {
  if (c.req.method === 'GET') {
    return c.req.query('path')?.trim();
  }

  const contentType = c.req.header('content-type') || '';
  if (!contentType.includes('application/json')) {
    return undefined;
  }

  try {
    const body = await c.req.json();
    return typeof body?.path === 'string' ? body.path.trim() : undefined;
  } catch {
    return undefined;
  }
}

export async function validatePathMiddleware(c: Context, next: Next) {
  const userPath = await extractPath(c);

  if (!userPath) {
    c.status(400);
    return c.json({
      error: 'InvalidPath',
      message: 'Path is required and must be a string'
    });
  }

  try {
    const resolvedPath = normalizePath(userPath);

    try {
      await access(resolvedPath, R_OK);
    } catch {
      c.status(400);
      return c.json({
        error: 'PathNotFound',
        message: 'The specified directory does not exist or is not accessible'
      });
    }

    if (!isPathWithinRoot(resolvedPath, DEFAULT_ALLOWED_ROOT)) {
      c.status(403);
      return c.json({
        error: 'ForbiddenPath',
        message: 'Access to the specified directory is not allowed'
      });
    }

    c.set('validatedPath', resolvedPath);
    await next();
  } catch (error) {
    c.status(500);
    return c.json({
      error: 'ValidationError',
      message: 'Failed to validate path',
      details: String(error)
    });
  }
}

export function getValidatedPath(c: Context): string {
  const path = c.get('validatedPath');
  if (!path) {
    throw new Error('Path not validated - middleware not applied?');
  }
  return path;
}
