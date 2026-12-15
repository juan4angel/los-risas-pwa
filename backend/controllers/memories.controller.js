import { pool, query } from '../config/database.js';
import { classifyMemory } from '../services/memory.service.js';

export async function listMemories(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT m.*,u.display_name AS owner_name FROM memories m
       JOIN users u ON u.id=m.user_id
       WHERE m.visibility='family' OR m.user_id=$1
       ORDER BY m.taken_at DESC NULLS LAST,m.created_at DESC LIMIT 100`, [req.user.id]);
    res.json({ memories: rows });
  } catch (e) { next(e); }
}
export async function createMemory(req, res, next) {
  const client = await pool.connect();
  try {
    const title = String(req.body.title || '').trim().slice(0,120);
    const description = String(req.body.description || '').trim().slice(0,2000);
    const fileId = req.body.fileId || null;
    if (!title && !description && !fileId) return res.status(400).json({ error: 'Añade un texto o archivo.' });
    const category = ['vacaciones','cumpleaños','navidad','colegio','familia'].includes(req.body.category)
      ? req.body.category : classifyMemory(`${title} ${description}`);
    await client.query('BEGIN');
    let fileUrl = null;
    if (fileId) {
      const file = await client.query(
        `SELECT id FROM files WHERE id=$1 AND owner_id=$2 AND chat_id IS NULL AND memory_id IS NULL AND state_id IS NULL FOR UPDATE`,
        [fileId, req.user.id]
      );
      if (!file.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'El archivo no existe, no es tuyo o ya está asociado.' }); }
      fileUrl = `/api/files/${fileId}`;
    }
    const { rows } = await client.query(
      `INSERT INTO memories(user_id,title,description,category,file_url,taken_at)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.user.id,title || 'Un recuerdo',description,category,fileUrl,req.body.takenAt || null]);
    if (fileId) await client.query('UPDATE files SET memory_id=$1 WHERE id=$2', [rows[0].id,fileId]);
    await client.query('COMMIT');
    res.status(201).json({ memory: rows[0] });
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); next(e); }
  finally { client.release(); }
}
export async function anniversaryMemories(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT m.*,u.display_name AS owner_name,
       EXTRACT(YEAR FROM AGE(NOW(),COALESCE(m.taken_at,m.created_at)))::int AS years_ago
       FROM memories m JOIN users u ON u.id=m.user_id
       WHERE (m.visibility='family' OR m.user_id=$1)
       AND EXTRACT(MONTH FROM COALESCE(m.taken_at,m.created_at))=EXTRACT(MONTH FROM NOW())
       AND EXTRACT(DAY FROM COALESCE(m.taken_at,m.created_at))=EXTRACT(DAY FROM NOW())
       AND COALESCE(m.taken_at,m.created_at)<NOW()-INTERVAL '1 year'
       ORDER BY years_ago DESC LIMIT 20`, [req.user.id]);
    res.json({ memories: rows });
  } catch (e) { next(e); }
}
