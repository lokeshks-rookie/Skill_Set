import type { Request, Response, NextFunction } from 'express';
import type { ApiError } from '@skillset/shared';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[Error]', err.message, err.stack);

  const statusCode = res.statusCode !== 200 ? res.statusCode : 500;

  const response: ApiError = {
    success: false,
    error: err.message || 'Internal Server Error',
  };

  if (process.env.NODE_ENV === 'development') {
    response.details = err.stack;
  }

  res.status(statusCode).json(response);
}
