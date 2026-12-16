import bcrypt from 'bcryptjs';
import { pool } from '../config/database.js';
import { env } from '../config/env.js';

async function seedFounder() {
  const { founderUsername, founderDisplayName, founderPassword } = env;
  if (!founderUsername || !founderDisplayName || !founderPassword) {
    console.warn('Fundador no inicializado: configura FOUNDER_USERNAME, FOUNDER_DISPLAY_NAME y FOUNDER_PASSWORD en Render.');
    return;
  }
  const username = founderUsername.trim().toLowerCase();
  const displayName = founderDisplayName.trim();
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error('FOUNDER_USERNAME no cumple el formato permitido.');
  if (displayName.length < 2 || displayName.length > 30) throw new Error('FOUNDER_DISPLAY_NAME debe tener entre 2 y 30 caracteres.');
  if (founderPassword.length < 8 || founderPassword.length > 200) throw new Error('FOUNDER_PASSWORD debe tener al menos 8 caracteres.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
    const existing = await client.query("SELECT id FROM users WHERE role='fundador' LIMIT 1");
    if (existing.rowCount) {
      await client.query('COMMIT');
      console.log('La cuenta Fundador ya existe; no se ha modificado.');
      return;
    }
    const passwordHash = await bcrypt.hash(founderPassword, 12);
    await client.query(
      `INSERT INTO users(username,display_name,password_hash,role,is_active,is_approved,account_status)
       VALUES($1,$2,$3,'fundador',TRUE,TRUE,'active')
       ON CONFLICT(username) DO NOTHING`,
      [username, displayName, passwordHash]
    );
    const verify = await client.query("SELECT id,role FROM users WHERE username=$1", [username]);
    if (verify.rows[0]?.role !== 'fundador') throw new Error('No se pudo crear el Fundador: el usuario configurado ya existe con otro rol.');
    await client.query('COMMIT');
    console.log('Cuenta Fundador inicializada de forma segura.');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

try {
  const schema = await (await import('node:fs/promises')).readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  await seedFounder();
  console.log('Esquema de Los Risas creado correctamente.');
} catch (error) {
  console.error('No se pudo inicializar la base de datos:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
