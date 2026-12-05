import type { ErrorRequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';

import { logger } from '../config/logger.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/app-error.js';

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

interface HttpError {
  status: number;
  type?: string;
}

function isHttpError(error: unknown): error is HttpError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  );
}

function prismaErrorDetails(error: Prisma.PrismaClientKnownRequestError): {
  statusCode: number;
  code: string;
  message: string;
} {
  switch (error.code) {
    case 'P2002':
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'A record with this value already exists',
      };
    case 'P2003':
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'The operation conflicts with a related record',
      };
    case 'P2004':
      return {
        statusCode: 400,
        code: 'CONSTRAINT_VIOLATION',
        message: 'The request violates a database constraint',
      };
    case 'P2025':
      return { statusCode: 404, code: 'NOT_FOUND', message: 'Resource not found' };
    default:
      return {
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      };
  }
}

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'Internal server error';
  let details: unknown;

  if (error instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof jwt.TokenExpiredError) {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Token has expired';
  } else if (error instanceof jwt.JsonWebTokenError) {
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Invalid token';
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    ({ statusCode, code, message } = prismaErrorDetails(error));
  } else if (isHttpError(error) && (error.status === 400 || error.status === 413)) {
    statusCode = error.status;
    code = error.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST';
    message = error.status === 413 ? 'Request body is too large' : 'Invalid request body';
  }

  if (statusCode >= 500) {
    logger.error({ err: error, requestId: req.id }, 'Request failed');
  } else {
    logger.warn(
      { requestId: req.id, method: req.method, url: req.originalUrl, statusCode, code },
      'Request rejected',
    );
  }

  const body: ErrorResponseBody = {
    error: {
      code,
      message,
      requestId: String(req.id ?? ''),
      ...(details === undefined ? {} : { details }),
    },
  };

  res.status(statusCode).json(body);
};
