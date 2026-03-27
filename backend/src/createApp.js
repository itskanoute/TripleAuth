import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import metricsRoute from './routes/metricsRoute.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { metricsHttpMiddleware } from './middlewares/metricsHttp.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: process.env.WEBAUTHN_ORIGIN || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(metricsHttpMiddleware);

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'TripleAuth API' });
  });

  app.use(metricsRoute);
  app.use(routes);

  app.use(errorHandler);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route introuvable.' });
  });

  return app;
}
