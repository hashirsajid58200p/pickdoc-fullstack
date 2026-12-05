import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../errors.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  if (err instanceof MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 2 MB limit'
        : `Upload error: ${err.message}`;
    res.status(400).json({
      success: false,
      code: 'UPLOAD_ERROR',
      message,
    });
    return;
  }

  const mongoErr = err as { code?: number; name?: string; keyValue?: Record<string, unknown> };
  if (mongoErr?.code === 11000) {
    res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'A conflicting record already exists for this resource or time slot',
      ...(env.NODE_ENV !== 'production' && mongoErr.keyValue
        ? { details: mongoErr.keyValue }
        : {}),
    });
    return;
  }

  if (mongoErr?.name === 'CastError') {
    res.status(400).json({
      success: false,
      code: 'INVALID_ID',
      message: 'Invalid identifier format',
    });
    return;
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[Unhandled Error]', err);
  }

  res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message:
      env.NODE_ENV === 'production'
        ? 'An unexpected error occurred'
        : err instanceof Error
          ? err.message
          : 'An unexpected error occurred',
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}
