import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;
if (!env.databaseUrl) console.warn('DATABASE_URL no está configurada.');

export const pool = new Pool({
  connectionString: env.databaseUrl || 'postgresql://postgres:postgres@localhost:5432/losrisas',
  ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  max: env.dbPoolMax,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on('error', error => console.error('Error inesperado en PostgreSQL:', error.message));

export async function query(text, params = []) {
  return pool.query(text, params);
}
