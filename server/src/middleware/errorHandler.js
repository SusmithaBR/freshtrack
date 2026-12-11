import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function normalize(err) {
  if (err instanceof AppError) return err;

  // Body parser could not read the JSON.
  if (err.type === 'entity.parse.failed') return AppError.badRequest('Request body is not valid JSON');

  if (err instanceof mongoose.Error.CastError) return AppError.badRequest(`Invalid value for ${err.path}`);

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return AppError.badRequest(details[0]?.message ?? 'Validation failed', details);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'value';
    return AppError.conflict(`That ${field} is already in use`);
  }

  return null;
}

// Express recognises error handlers by their four arguments, so `next` has to stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const known = normalize(err);
  if (!known) {
    if (!env.isTest) console.error(err);
    return res.status(500).json({ error: { message: 'Something went wrong on our side' } });
  }

  const body = { message: known.message };
  if (known.details) body.details = known.details;
  res.status(known.status).json({ error: body });
}
