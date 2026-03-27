import { logWithReq } from '../logger/index.js';
import { incServerError } from '../services/metrics.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const stack = err.stack?.split('\n').slice(0, 5).join(' | ');
  logWithReq('error', err.message || '500', req, { stack, name: err.name });
  incServerError();

  res.status(500).json({
    error: 'Une erreur serveur est survenue. Réessayez plus tard.',
  });
}
