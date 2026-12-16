import { query } from '../config/database.js';
export async function dashboard(req,res,next) {
  try {
    const [users,chats,messages,memories]=await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM users WHERE is_active=true AND is_approved=true'),
      query('SELECT COUNT(*)::int AS count FROM chats'),
      query('SELECT COUNT(*)::int AS count FROM messages'),
      query('SELECT COUNT(*)::int AS count FROM memories')
    ]);
    res.json({users:users.rows[0].count,chats:chats.rows[0].count,messages:messages.rows[0].count,memories:memories.rows[0].count});
  }catch(e){next(e);}
}


export async function pendingUsers(_req, res, next) {
  try {
    const { rows } = await query(
      `SELECT id,username,display_name,created_at
       FROM users
       WHERE is_active=true AND is_approved=false
       ORDER BY created_at ASC`
    );
    return res.json({ users: rows });
  } catch (error) { return next(error); }
}

export async function approveUser(req, res, next) {
  try {
    const { rows } = await query(
      `UPDATE users
       SET is_approved=true
       WHERE id=$1 AND is_active=true AND is_approved=false
       RETURNING id,username,display_name,is_approved`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Solicitud no encontrada o ya aprobada.' });
    return res.json({ user: rows[0], message: 'Cuenta aprobada. Ya puede entrar en Los Risas.' });
  } catch (error) { return next(error); }
}
