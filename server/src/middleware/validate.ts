import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { badRequest } from '../lib/errors.js';

/**
 * Validates req.body against a zod schema and replaces it with the parsed value.
 * On failure, returns 400 with one friendly message per field.
 */
export function validateBody<S extends z.ZodType>(schema: S): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || 'form';
        fields[key] ??= issue.message;
      }
      return next(badRequest('Please check the highlighted fields.', fields));
    }
    req.body = result.data;
    next();
  };
}
