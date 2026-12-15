import crypto from 'node:crypto';
import { query } from '../config/database.js';
import { makeInvitationCode } from '../services/auth.service.js';

export async function createInvitation(req, res, next) {
  try {
    const phone = String(req.body.phone || '').trim().replace(/[\s().-]/g, '');
    if (phone && !/^\+?[1-9]\d{7,14}$/.test(phone)) return res.status(400).json({ error: 'El teléfono debe incluir un prefijo válido, por ejemplo +34 600 000 000.' });
    const requestedRole = ['familiar', 'infantil', 'administrador'].includes(req.body.role) ? req.body.role : 'familiar';
    if (requestedRole === 'administrador' && req.user.role !== 'fundador')
      return res.status(403).json({ error: 'Solo el Fundador puede invitar Administradores.' });
    const role = requestedRole;
    const code = makeInvitationCode();
    const hash = crypto.createHash('sha256').update(code).digest('hex');
    const days = Math.min(Math.max(Number(req.body.days) || 7, 1), 30);
    await query(
      `INSERT INTO invitations(code_hash, role, created_by, phone, expires_at)
       VALUES($1,$2,$3,$4,NOW()+($5 || ' days')::interval)`,
      [hash, role, req.user.id, phone, String(days)]
    );
    res.status(201).json({ code, role, phone: phone || null, expiresInDays: days });
  } catch (e) { next(e); }
}
export async function listInvitations(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT id,role,created_at,expires_at,used_at FROM invitations
       WHERE created_by=$1 ORDER BY created_at DESC LIMIT 50`, [req.user.id]);
    res.json({ invitations: rows });
  } catch (e) { next(e); }
}
