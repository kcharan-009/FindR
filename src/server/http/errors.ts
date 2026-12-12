import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiError } from '@/shared/api';
import { logError } from '../log';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'NOT_FOUND', 'Resource not found'));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const known = error instanceof HttpError;
  if (!known) logError('Request failed', error);
  const body: ApiError = {
    error: {
      code: known ? error.code : 'INTERNAL',
      message: known ? error.message : 'Something went wrong',
    },
  };
  res.status(known ? error.status : 500).json(body);
};
