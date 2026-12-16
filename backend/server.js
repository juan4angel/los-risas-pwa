import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import pinoHttp from 'pino-http';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { pool } from './config/database.js';
import apiRoutes from './routes/index.js';
import { configureSocket } from './socket/index.js';
import { ensureStorageBucket } from './config/storage.js';
import { notFound, errorHandler } from './middleware/error-handler.js';

const app = express();
const server = http.createServer(app);
const io = configureSocket(server);
app.set('io', io);
app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      mediaSrc: ["'self'", 'blob:', 'https:'],
      connectSrc: ["'self'", 'https:', 'wss:'],
      upgradeInsecureRequests: env.nodeEnv === 'production' ? [] : null
    }
  }
}));
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
});
app.use(compression());
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origen no permitido por CORS.'));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());
app.use(pinoHttp({ level: process.env.LOG_LEVEL || 'info' }));
app.use('/api', rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false
}));
app.use('/api', apiRoutes);

app.get('/healthz', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', app: 'Los Risas' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

const frontend = path.resolve('frontend');
const staticOptions = {
  setHeaders(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (['.html', '.js', '.mjs', '.css'].includes(ext)) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (['.png', '.svg', '.ico'].includes(ext)) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
    }
  }
};
if (fs.existsSync(frontend)) {
  app.use(express.static(frontend, staticOptions));
  const publicDir = path.resolve('public');
  if (fs.existsSync(publicDir)) app.use('/public', express.static(publicDir, staticOptions));
  app.get('/', (_req, res) => res.sendFile(path.join(frontend, 'index.html')));
}
app.use(notFound);
app.use(errorHandler);

async function start() {
  await pool.query('SELECT 1');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions(user_id);
    ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
  `);
  if (env.nodeEnv === 'production') await ensureStorageBucket();
  server.listen(env.port, () => console.log(`Los Risas disponible en ${env.appUrl}`));
}
start().catch(error => {
  console.error('No se pudo iniciar Los Risas:', error.message);
  process.exit(1);
});

async function shutdown() {
  console.log('Cerrando Los Risas...');
  server.close(async () => { await pool.end(); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
