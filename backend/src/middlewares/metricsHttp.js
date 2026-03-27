import { observeHttp, pathGroup } from '../services/metrics.js';

export function metricsHttpMiddleware(req, res, next) {
  const t0 = process.hrtime.bigint();
  res.on('finish', () => {
    const dt = Number(process.hrtime.bigint() - t0) / 1e9;
    const grp = pathGroup(req.path || req.url || '/');
    observeHttp(req.method, grp, res.statusCode, dt);
  });
  next();
}
