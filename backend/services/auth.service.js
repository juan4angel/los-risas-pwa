import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { query } from '../config/database.js';

export const publicUser = row => ({
  id: row.id, username: row.username, displayName: row.display_name,
  role: row.role, avatarUrl: row.avatar_url, createdAt: row.created_at,
  isApproved: row.is_approved !== false
});

export async function createUser({ username, displayName, password, role = 'familiar', invitationId = null }) {
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    `INSERT INTO users(username, display_name, password_hash, role, invitation_id)
     VALUES($1,$2,$3,$4,$5) RETURNING *`,
    [username.toLowerCase(), displayName, hash, role, invitationId]
  );
  return rows[0];
}

export async function verifyCredentials(username, password) {
  const { rows } = await query('SELECT * FROM users WHERE username=$1 AND is_active=true', [String(username).trim().toLowerCase()]);
  if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) return null;
  await query('UPDATE users SET last_seen_at=NOW() WHERE id=$1', [rows[0].id]);
  return rows[0];
}

export function makeInvitationCode() {
  return crypto.randomBytes(6).toString('base64url').toUpperCase();
}
