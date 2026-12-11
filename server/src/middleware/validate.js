import { AppError } from '../utils/AppError.js';

/**
 * Validates request parts against zod schemas and stores the parsed values on req.valid.
 * Express 5 makes req.query read-only, so parsed values live in their own object.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = req.valid ?? {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join('.') || part,
          message: issue.message,
        }));
        return next(AppError.badRequest(details[0].message, details));
      }
      req.valid[part] = result.data;
    }
    next();
  };
}
