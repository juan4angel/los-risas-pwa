import { pool, query } from '../config/database.js';
import { isMember, listChats } from '../services/chat.service.js';

export async function getChats(req, res, next) {
  try { res.json({ chats: await listChats(req.user.id) }); } catch (e) { next(e); }
}

export async function createChat(req, res, next) {
  const client = await pool.connect();
  try {
    const title = String(req.body?.title || '').trim().slice(0, 100);
    const type = req.body?.type === 'group' ? 'group' : 'direct';
    const rawMembers = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];
    if (rawMembers.some(id => typeof id !== 'string' || id.length > 64)) {
      return res.status(400).json({ error: 'La lista de participantes no es válida.' });
    }
    const members = [...new Set([req.user.id, ...rawMembers])];
    if (members.length > 50) return res.status(400).json({ error: 'Un chat admite como máximo 50 participantes.' });
    if (members.length < (type === 'direct' ? 2 : 1)) return res.status(400).json({ error: 'Selecciona al menos otra persona.' });
    if (type === 'direct' && members.length !== 2) return res.status(400).json({ error: 'Un chat individual admite dos personas.' });

    await client.query('BEGIN');
    const active = await client.query(
      'SELECT id FROM users WHERE id = ANY($1::text[]) AND is_active = true',
      [members]
    );
    if (active.rowCount !== members.length) {
      await client.query('ROLLBACK').catch(() => {});
      return res.status(400).json({ error: 'Uno o varios participantes no existen o tienen la cuenta desactivada.' });
    }

    if (type === 'direct') {
      const existing = await client.query(
        `SELECT c.* FROM chats c
         JOIN chat_members cm ON cm.chat_id = c.id
         WHERE c.type = 'direct'
         GROUP BY c.id
         HAVING COUNT(*) = 2 AND COUNT(*) FILTER (WHERE cm.user_id = ANY($1::text[])) = 2
         LIMIT 1`,
        [members]
      );
      if (existing.rows[0]) {
        await client.query('ROLLBACK').catch(() => {});
        return res.status(200).json({ chat: existing.rows[0], existing: true });
      }
    }

    const created = await client.query(
      'INSERT INTO chats(title,type,created_by) VALUES($1,$2,$3) RETURNING *',
      [title || null, type, req.user.id]
    );
    for (const id of members) {
      await client.query('INSERT INTO chat_members(chat_id,user_id) VALUES($1,$2)', [created.rows[0].id, id]);
    }
    await client.query('COMMIT');
    return res.status(201).json({ chat: created.rows[0], existing: false });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
}

export async function getMessages(req, res, next) {
  try {
    if (!(await isMember(req.params.id, req.user.id))) return res.status(403).json({ error: 'No perteneces a este chat.' });
    const rawLimit = req.query.limit === undefined ? 100 : Number(req.query.limit);
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 100) {
      return res.status(400).json({ error: 'El límite debe estar entre 1 y 100.' });
    }
    let before = null;
    if (req.query.before !== undefined) {
      const parsed = new Date(req.query.before);
      if (!Number.isFinite(parsed.getTime())) return res.status(400).json({ error: 'Fecha no válida.' });
      before = parsed.toISOString();
    }
    const params = [req.params.id];
    let beforeClause = '';
    if (before) {
      params.push(before);
      beforeClause = ' AND m.created_at < $2';
    }
    params.push(rawLimit);
    const { rows } = await query(
      `SELECT m.id,m.chat_id,m.sender_id,m.body,m.kind,m.attachment_url,m.reply_to,m.edited_at,m.created_at,
       u.display_name AS sender_name
       FROM messages m JOIN users u ON u.id=m.sender_id
       WHERE m.chat_id=$1 AND m.deleted_at IS NULL${beforeClause}
       ORDER BY m.created_at DESC LIMIT $${params.length}`,
      params
    );
    return res.json({ messages: rows.reverse(), hasMore: rows.length === rawLimit });
  } catch (error) {
    return next(error);
  }
}
