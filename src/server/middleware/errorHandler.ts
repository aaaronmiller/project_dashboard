import { Context, Next } from 'hono';

/**
 * Global error handling middleware.
 * Sanitizes errors and returns JSON with errorDetails.
 */
export async function errorHandler(c: Context, next: Next) {
  try {
    await next();
  } catch (error) {
    console.error('Unhandled error:', error);

    const status = c.res.status || 500;
    const message = error instanceof Error ? error.message : 'Internal server error';
    const details = error instanceof Error ? error.stack : undefined;

    c.status(status as any);
    return c.json({
      error: 'InternalError',
      message,
      details: process.env.NODE_ENV === 'development' ? details : undefined
    });
  }
}
