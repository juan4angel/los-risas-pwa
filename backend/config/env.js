import 'dotenv/config';

const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: number(process.env.PORT, 3000),
  appName: process.env.APP_NAME || 'Los Risas',
  appUrl: process.env.APP_URL || `http://localhost:${number(process.env.PORT, 3000)}`,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  corsOrigins: [...new Set([
    ...(process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map(x => x.trim()),
    process.env.RENDER_EXTERNAL_URL
  ].filter(Boolean))],
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: process.env.DB_SSL === 'true',
  dbPoolMax: number(process.env.DB_POOL_MAX, 10),
  jwtSecret: process.env.JWT_SECRET || '',
  sessionDays: number(process.env.SESSION_DAYS, 365),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  passwordMinLength: number(process.env.PASSWORD_MIN_LENGTH, 8),
  founderUsername: process.env.FOUNDER_USERNAME || '',
  founderDisplayName: process.env.FOUNDER_DISPLAY_NAME || '',
  founderPassword: process.env.FOUNDER_PASSWORD || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  storageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'losrisas',
  maxFileSize: number(process.env.MAX_FILE_SIZE_MB, 50) * 1024 * 1024,
  rateLimitWindowMs: number(process.env.RATE_LIMIT_WINDOW_MS, 900000),
  rateLimitMax: number(process.env.RATE_LIMIT_MAX_REQUESTS, 600),
  loginRateLimitMax: number(process.env.LOGIN_RATE_LIMIT_MAX, 10),
  stunServer: process.env.STUN_SERVER || 'stun:stun.l.google.com:19302',
  turnServerUrl: process.env.TURN_SERVER_URL || '',
  turnServerUsername: process.env.TURN_SERVER_USERNAME || '',
  turnServerPassword: process.env.TURN_SERVER_PASSWORD || '',
  meteredAppName: process.env.METERED_APP_NAME || '',
  meteredCredentialApiKey: process.env.METERED_CREDENTIAL_API_KEY || '',
  lolaEnabled: process.env.LOLA_ENABLED === 'true'
};

if (env.nodeEnv === 'production' && env.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres en producción.');
}
if (!env.jwtSecret) {
  console.warn('AVISO: configura JWT_SECRET en .env antes de publicar.');
  env.jwtSecret = 'solo-desarrollo-no-usar-en-produccion-cambiar-esta-clave';
}
