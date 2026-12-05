import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/**
 * Parses the request body and replaces it with the validated output.
 * A ZodError thrown here is handled centrally as a 400 response.
 */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
}
