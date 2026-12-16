import { query } from '../config/database.js';

export async function listUsers(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT id,username,display_name,role,avatar_url,phone,last_seen_at,created_at
       FROM users WHERE is_active=true AND is_approved=true ORDER BY display_name`);
    res.json({ users: rows });
  } catch (e) { next(e); }
}

export async function updateProfile(req, res, next) {
  try {
    const displayName = String(req.body.displayName || '').trim().slice(0, 60);
    const avatarFileId = req.body.avatarFileId ? String(req.body.avatarFileId) : null;
    if (displayName.length < 2 || displayName.length > 30) return res.status(400).json({ error: 'El nombre para mostrar debe tener entre 2 y 30 caracteres.' });
    if (avatarFileId) {
      const file = await query(
        `SELECT id FROM files
         WHERE id=$1 AND owner_id=$2 AND mime_type IN ('image/jpeg','image/png','image/webp','image/gif')`,
        [avatarFileId, req.user.id]
      );
      if (!file.rows[0]) return res.status(400).json({ error: 'La foto no es válida o no pertenece a tu cuenta.' });
    }
    const avatarUrl = avatarFileId ? `/api/files/${avatarFileId}` : undefined;
    const { rows } = avatarUrl
      ? await query(
          'UPDATE users SET display_name=$1,avatar_url=$2 WHERE id=$3 RETURNING id,username,display_name,role,avatar_url',
          [displayName, avatarUrl, req.user.id])
      : await query(
          'UPDATE users SET display_name=$1 WHERE id=$2 RETURNING id,username,display_name,role,avatar_url',
          [displayName, req.user.id]);
    res.json({ user: rows[0] });
  } catch (e) { next(e); }
}
export async function updateRole(req, res, next) {
  try {
    const role = req.body.role;
    if (!['familiar','infantil','administrador'].includes(role))
      return res.status(400).json({ error: 'Rol no permitido.' });
    if (req.params.id === req.user.id) return res.status(400).json({ error: 'No puedes cambiar tu propio rol.' });
    const current = await query("SELECT id,role FROM users WHERE id=$1 AND is_active=true AND is_approved=true AND account_status='active'", [req.params.id]);
    if (!current.rows[0] || current.rows[0].role === 'fundador')
      return res.status(404).json({ error: 'Usuario no encontrado o protegido.' });
    if (req.user.role !== 'fundador' &&
        (role === 'administrador' || current.rows[0].role === 'administrador')) {
      return res.status(403).json({ error: 'Solo el Fundador puede asignar o modificar Administradores.' });
    }
    const { rows } = await query(
      `UPDATE users SET role=$1 WHERE id=$2 AND role<>'fundador'
       RETURNING id,username,display_name,role`, [role, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado o protegido.' });
    return res.json({ user: rows[0] });
  } catch (e) { next(e); }
}
