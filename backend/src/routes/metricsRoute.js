import { Router } from 'express';
import { renderMetrics } from '../services/metrics.js';

const r = Router();

r.get('/metrics', async (_req, res, next) => {
  try {
    await renderMetrics(res);
  } catch (e) {
    next(e);
  }
});

export default r;
