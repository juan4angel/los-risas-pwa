import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { query } from '../config/database.js';

export const publicUser = row => ({
  id: row.id,
  username: row.username,
  displayName: row.display_name,
  role: row.role,
  avatarUrl: row.avatar_url,
  createdAt: row.created_at,
  accountStatus: row.account_status || (row.is_approved ? 'active' : 'pending'),
  isApproved: (row.account_status || (row.is_approved ? 'active' : 'pending')) === 'active',
  forcePasswordChange: row.force_password_change === true
});

export async function createUser({ username, displayName, password, role = 'familiar', invitationId = null }) {
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await query(
    `INSERT INTO users(username, display_name, password_hash, role, invitation_id, account_status, is_approved)
     VALUES($1,$2,$3,$4,$5,'pending',FALSE) RETURNING *`,
    [username.toLowerCase(), displayName, hash, role, invitationId]
  );
  return rows[0];
}

export async function verifyCredentials(username, password) {
  const { rows } = await query('SELECT * FROM users WHERE username=$1', [String(username).trim().toLowerCase()]);
  if (!rows[0] || !(await bcrypt.compare(String(password), rows[0].password_hash))) return null;
  if (rows[0].account_status === 'active' && rows[0].is_active) {
    await query('UPDATE users SET last_seen_at=NOW() WHERE id=$1', [rows[0].id]);
  }
  return rows[0];
}

export function makeInvitationCode() {
  return crypto.randomBytes(6).toString('base64url').toUpperCase();
}
