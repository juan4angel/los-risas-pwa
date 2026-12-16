import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool, query } from '../config/database.js';
import { publicUser, verifyCredentials } from '../services/auth.service.js';
import { signAccessToken, sessionCookieOptions } from '../middleware/authenticate.js';
import { env } from '../config/env.js';

function validateAccount({ username, displayName, password }) {
  const cleanUsername = String(username || '').trim().toLowerCase();
  const cleanDisplayName = String(displayName || '').trim();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return { error: 'El usuario debe tener entre 3 y 32 caracteres: letras, números, punto, guion o guion bajo.' };
  }
  if (!cleanDisplayName || cleanDisplayName.length > 60) {
    return { error: 'El nombre debe tener entre 1 y 60 caracteres.' };
  }
  if (typeof password !== 'string' || password.length < env.passwordMinLength || password.length > 200) {
    return { error: `La contraseña debe tener entre ${env.passwordMinLength} y 200 caracteres.` };
  }
  return { username: cleanUsername, displayName: cleanDisplayName };
}

export async function setupStatus(_req, res, next) {
  try {
    const { rows } = await query('SELECT EXISTS(SELECT 1 FROM users) AS has_users');
    return res.json({ canCreateFamily: !rows[0].has_users });
  } catch (error) { return next(error); }
}

export async function bootstrap(req, res, next) {
  const client = await pool.connect();
  try {
    const valid = validateAccount(req.body || {});
    if (valid.error) return res.status(400).json({ error: valid.error });

    await client.query('BEGIN');
    // Serializa el primer alta: solo una petición puede comprobar y crear el Fundador.
    await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
    const count = await client.query('SELECT COUNT(*)::int AS count FROM users');
    if (count.rows[0].count > 0) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'La cuenta Fundador ya existe.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const { rows } = await client.query(
      `INSERT INTO users(username, display_name, password_hash, role)
       VALUES($1,$2,$3,'fundador') RETURNING *`,
      [valid.username, valid.displayName, passwordHash]
    );
    await client.query('COMMIT');
    const token = signAccessToken(rows[0]);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json({ error: 'Ese nombre de usuario ya existe.' });
    return next(error);
  } finally {
    client.release();
  }
}

export async function register(req, res, next) {
  const client = await pool.connect();
  try {
    const valid = validateAccount(req.body || {});
    if (valid.error || !req.body?.code) {
      return res.status(400).json({ error: valid.error || 'Introduce el código de invitación.' });
    }
    const codeHash = crypto.createHash('sha256').update(String(req.body.code).trim().toUpperCase()).digest('hex');

    await client.query('BEGIN');
    // FOR UPDATE impide que dos registros canjeen la misma invitación a la vez.
    const { rows: invitations } = await client.query(
      `SELECT * FROM invitations
       WHERE code_hash=$1 AND used_at IS NULL AND expires_at>NOW()
       FOR UPDATE`, [codeHash]
    );
    const invitation = invitations[0];
    if (!invitation) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Código de invitación no válido, usado o caducado.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const { rows } = await client.query(
      `INSERT INTO users(username,display_name,password_hash,role,invitation_id,phone,is_approved)
       VALUES($1,$2,$3,$4,$5,$6,FALSE) RETURNING *`,
      [valid.username, valid.displayName, passwordHash, invitation.role, invitation.id, invitation.phone]
    );
    const consumed = await client.query(
      `UPDATE invitations SET used_at=NOW(),used_by=$1 WHERE id=$2 AND used_at IS NULL`,
      [rows[0].id, invitation.id]
    );
    if (consumed.rowCount !== 1) throw new Error('No se pudo consumir la invitación.');
    await client.query('COMMIT');

    const token = signAccessToken(rows[0]);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json({ error: 'Ese nombre de usuario ya existe.' });
    return next(error);
  } finally {
    client.release();
  }
}

export async function login(req, res, next) {
  try {
    const user = await verifyCredentials(req.body?.username || '', req.body?.password || '');
    if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    const token = signAccessToken(user);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

export function logout(req, res) {
  res.clearCookie('lr_access', { ...sessionCookieOptions, maxAge: undefined });
  return res.json({ ok: true });
}

export async function me(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id=$1 AND is_active=true', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
    return res.json({ user: publicUser(rows[0]) });
  } catch (error) {
    return next(error);
  }
}
