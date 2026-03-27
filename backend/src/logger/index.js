import winston from 'winston';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.join(__dirname, '..', '..', 'logs');

export const APP_LOG_PATH = path.join(logsDir, 'app.log');

if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

const asJsonLine = winston.format.printf((info) => {
  const row = {
    level: info.level,
    message: info.message,
    timestamp: info.timestamp,
    ip: info.ip ?? null,
    route: info.route ?? null,
    userAgent: info.userAgent ?? null,
  };
  if (info.meta && typeof info.meta === 'object' && Object.keys(info.meta).length) {
    row.meta = info.meta;
  }
  return JSON.stringify(row);
});

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    asJsonLine
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.printf((info) => {
          const blob = {
            level: info.level,
            message: info.message,
            timestamp: info.timestamp,
            ip: info.ip,
            route: info.route,
            userAgent: info.userAgent,
            meta: info.meta,
          };
          return `${info.level}: ${JSON.stringify(blob)}`;
        })
      ),
    }),
    new winston.transports.File({
      filename: APP_LOG_PATH,
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});

export function getRequestMeta(req) {
  const xff = req.headers['x-forwarded-for'];
  const ip =
    typeof xff === 'string'
      ? xff.split(',')[0].trim()
      : req.socket?.remoteAddress || req.ip || 'unknown';
  return {
    ip,
    userAgent: req.headers['user-agent'] || 'unknown',
    route: req.originalUrl || req.url || '',
  };
}

export function logWithReq(level, message, req, meta = {}) {
  const { ip, userAgent, route } = getRequestMeta(req);
  logger.log({ level, message, ip, route, userAgent, meta });
}
