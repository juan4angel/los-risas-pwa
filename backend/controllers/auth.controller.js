import bcrypt from 'bcryptjs';
import { pool, query } from '../config/database.js';
import { publicUser, verifyCredentials } from '../services/auth.service.js';
import { signAccessToken, sessionCookieOptions } from '../middleware/authenticate.js';
import { env } from '../config/env.js';

function validateAccount({ username, displayName, password }) {
  const cleanUsername = String(username || '').trim().toLowerCase();
  const cleanDisplayName = String(displayName || '').trim();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) return { error: 'Revisa el nombre de usuario: debe tener entre 3 y 32 caracteres.' };
  if (cleanDisplayName.length < 2 || cleanDisplayName.length > 30) return { error: 'El nombre para mostrar debe tener entre 2 y 30 caracteres.' };
  if (typeof password !== 'string' || password.length < env.passwordMinLength || password.length > 200) return { error: 'La contraseña debe tener al menos 8 caracteres.' };
  return { username: cleanUsername, displayName: cleanDisplayName };
}

export async function setupStatus(_req, res, next) {
  try {
    const { rows } = await query(`SELECT
      (SELECT setting_value FROM family_settings WHERE setting_key='registration_open') AS registration_open,
      (SELECT display_name FROM users WHERE role='fundador' LIMIT 1) AS founder_display_name`);
    return res.json({ registrationOpen: rows[0]?.registration_open === true, founderDisplayName: rows[0]?.founder_display_name || 'el fundador' });
  } catch (error) { return next(error); }
}

export async function register(req, res, next) {
  const client = await pool.connect();
  try {
    const valid = validateAccount(req.body || {});
    if (valid.error) return res.status(400).json({ error: valid.error });
    await client.query('BEGIN');
    const registration = await client.query("SELECT setting_value FROM family_settings WHERE setting_key='registration_open' FOR UPDATE");
    if (registration.rows[0]?.setting_value !== true) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'El registro está cerrado. Pide al fundador que lo abra para poder crear tu cuenta.', code: 'REGISTRATION_CLOSED' });
    }
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const { rows } = await client.query(
      `INSERT INTO users(username,display_name,password_hash,role,is_active,is_approved,account_status)
       VALUES($1,$2,$3,'familiar',TRUE,FALSE,'pending') RETURNING *`,
      [valid.username, valid.displayName, passwordHash]
    );
    await client.query('COMMIT');
    const token = signAccessToken(rows[0]);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.status(201).json({ user: publicUser(rows[0]), message: 'Tu cuenta está pendiente de aprobación.' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json({ error: 'No se pudo completar el registro. Revisa los datos o elige otro usuario.' });
    return next(error);
  } finally { client.release(); }
}
export async function login(req, res, next) {
  try {
    const user = await verifyCredentials(req.body?.username || '', req.body?.password || '');
    if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    const status = user.account_status || (user.is_approved ? 'active' : 'pending');
    if (status === 'rejected' || status === 'blocked' || user.is_active === false) {
      return res.status(403).json({ error: 'Tu cuenta no tiene acceso. Habla con el administrador.', code: 'ACCOUNT_NO_ACCESS' });
    }
    const token = signAccessToken(user);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.json({ user: publicUser(user) });
  } catch (error) { return next(error); }
}

export function logout(_req, res) {
  res.clearCookie('lr_access', { ...sessionCookieOptions, maxAge: undefined });
  return res.json({ ok: true });
}

export async function me(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (rows[0].account_status === 'rejected' || rows[0].account_status === 'blocked' || rows[0].is_active === false) {
      return res.status(403).json({ error: 'Tu cuenta no tiene acceso. Habla con el administrador.', code: 'ACCOUNT_NO_ACCESS' });
    }
    return res.json({ user: publicUser(rows[0]) });
  } catch (error) { return next(error); }
}

export async function changePassword(req, res, next) {
  try {
    const current = String(req.body?.currentPassword || '');
    const nextPassword = String(req.body?.newPassword || '');
    if (nextPassword.length < env.passwordMinLength || nextPassword.length > 200) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    const { rows } = await query('SELECT password_hash FROM users WHERE id=$1 AND account_status=\'active\' AND is_active=TRUE', [req.user.id]);
    if (!rows[0] || !(await bcrypt.compare(current, rows[0].password_hash))) return res.status(400).json({ error: 'La contraseña actual no es correcta.' });
    const hash = await bcrypt.hash(nextPassword, 12);
    await query('UPDATE users SET password_hash=$1,force_password_change=FALSE WHERE id=$2', [hash, req.user.id]);
    return res.json({ ok: true });
  } catch (error) { return next(error); }
}
