import fs from 'fs/promises';
import { APP_LOG_PATH } from '../logger/index.js';

const CAP = 500;

export async function getLogs(req, res, next) {
  try {
    const n = parseInt(String(req.query.limit ?? '150'), 10);
    const limit = Number.isFinite(n) ? Math.min(CAP, Math.max(1, n)) : 150;

    let raw = '';
    try {
      raw = await fs.readFile(APP_LOG_PATH, 'utf8');
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }

    const all = raw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const slice = all.slice(-limit);
    const entries = slice.map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return { level: 'info', message: line, timestamp: null };
      }
    });

    res.json({ file: 'app.log', limit, totalLinesInFile: all.length, entries });
  } catch (err) {
    next(err);
  }
}
