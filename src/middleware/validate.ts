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

/**
 * Express 5 exposes req.query as a read-only getter, so validated query values are
 * stored separately and controllers read req.validatedQuery.
 */
export function validateQuery<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    req.validatedQuery = schema.parse(req.query);
    next();
  };
}

export function validateParams<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    req.params = schema.parse(req.params) as typeof req.params;
    next();
  };
}
