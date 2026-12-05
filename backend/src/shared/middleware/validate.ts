import type { NextFunction, Request, Response } from 'express';
import type { AnyZodObject, ZodSchema } from 'zod';

interface ValidateTargets {
  body?: ZodSchema;
  query?: AnyZodObject | ZodSchema;
  params?: AnyZodObject | ZodSchema;
}

export function validate(targets: ValidateTargets) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (targets.body) {
        req.body = targets.body.parse(req.body);
      }
      if (targets.query) {
        const parsedQuery = targets.query.parse(req.query);
        req.validatedQuery = parsedQuery as Record<string, unknown>;
      }
      if (targets.params) {
        const parsedParams = targets.params.parse(req.params);
        req.validatedParams = parsedParams as Record<string, string>;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
