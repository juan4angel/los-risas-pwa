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
      'SELECT id FROM users WHERE id = ANY($1) AND is_active = true AND is_approved = true AND account_status = 'active'',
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
         HAVING COUNT(*) = 2 AND COUNT(*) FILTER (WHERE cm.user_id = ANY($1)) = 2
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


export async function markChatRead(req, res, next) {
  try {
    const { rows } = await query(
      'UPDATE chat_members SET last_read_at=NOW() WHERE chat_id=$1 AND user_id=$2 RETURNING chat_id',
      [req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(403).json({ error: 'No perteneces a este chat.' });
    return res.json({ ok: true, readAt: new Date().toISOString() });
  } catch (error) { return next(error); }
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
    const params = [req.params.id, req.user.id];
    let beforeClause = '';
    if (before) {
      params.push(before);
      beforeClause = ' AND m.created_at < $3';
    }
    params.push(rawLimit);
    const { rows } = await query(
      `SELECT m.id,m.chat_id,m.sender_id,m.body,m.kind,m.attachment_url,m.reply_to,m.edited_at,m.created_at,
       u.display_name AS sender_name,
       NOT EXISTS (
         SELECT 1 FROM chat_members cm_read
         WHERE cm_read.chat_id=m.chat_id AND cm_read.user_id<>m.sender_id
           AND cm_read.last_read_at<m.created_at
       ) AS is_read
       FROM messages m JOIN users u ON u.id=m.sender_id
       WHERE m.chat_id=$1 AND m.deleted_at IS NULL${beforeClause}
       ORDER BY m.created_at DESC LIMIT ${params.length}`,
      params
    );
    return res.json({ messages: rows.reverse(), hasMore: rows.length === rawLimit });
  } catch (error) {
    return next(error);
  }
}

export async function sendMessage(req, res, next) {
  const client = await pool.connect();
  try {
    const body = String(req.body.body || '').trim();
    const fileId = req.body.fileId || null;
    if ((!body && !fileId) || body.length > 5000) return res.status(400).json({ error: 'Escribe un mensaje o adjunta un archivo.' });
    await client.query('BEGIN');
    const membership = await client.query('SELECT 1 FROM chat_members WHERE chat_id=$1 AND user_id=$2', [req.params.id, req.user.id]);
    if (!membership.rowCount) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'No perteneces a este chat.' });
    }
    const replyTo = req.body.replyTo || null;
    if (replyTo) {
      const parent = await client.query('SELECT id FROM messages WHERE id=$1 AND chat_id=$2 AND deleted_at IS NULL', [replyTo, req.params.id]);
      if (!parent.rowCount) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'El mensaje respondido no existe.' });
      }
    }
    let attachmentUrl = null;
    if (fileId) {
      const attached = await client.query(
        `UPDATE files SET chat_id=$1 WHERE id=$2 AND owner_id=$3 AND chat_id IS NULL AND memory_id IS NULL AND state_id IS NULL RETURNING id`,
        [req.params.id, fileId, req.user.id]
      );
      if (!attached.rowCount) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'El archivo no existe, no es tuyo o ya está asociado.' });
      }
      attachmentUrl = `/api/files/${fileId}`;
    }
    const { rows } = await client.query(
      `INSERT INTO messages(chat_id,sender_id,body,reply_to,attachment_url,kind)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.params.id, req.user.id, body || 'Archivo adjunto', replyTo, attachmentUrl, fileId ? 'file' : 'text']
    );
    const result = await client.query('SELECT m.*,u.display_name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.id=$1', [rows[0].id]);
    await client.query('COMMIT');
    req.app.get('io').to(`chat:${req.params.id}`).emit('message:new', result.rows[0]);
    return res.status(201).json({ message: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
}

export async function editMessage(req, res, next) {
  try {
    const body = String(req.body.body || '').trim();
    if (!body || body.length > 5000) return res.status(400).json({ error: 'Texto no válido.' });
    const { rows } = await query(
      `UPDATE messages SET body=$1,edited_at=NOW()
       WHERE id=$2 AND sender_id=$3 AND deleted_at IS NULL RETURNING *`,
      [body, req.params.messageId, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Mensaje no encontrado o no es tuyo.' });
    req.app.get('io').to(`chat:${rows[0].chat_id}`).emit('message:updated', rows[0]);
    return res.json({ message: rows[0] });
  } catch (error) {
    return next(error);
  }
}

export async function deleteMessage(req, res, next) {
  try {
    const { rows } = await query(
      `UPDATE messages SET deleted_at=NOW(),body='Mensaje eliminado'
       WHERE id=$1 AND sender_id=$2 AND deleted_at IS NULL RETURNING *`,
      [req.params.messageId, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Mensaje no encontrado o no es tuyo.' });
    req.app.get('io').to(`chat:${rows[0].chat_id}`).emit('message:deleted', { id: rows[0].id, chatId: rows[0].chat_id });
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}
