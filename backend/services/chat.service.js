import { query } from '../config/database.js';

export async function isMember(chatId, userId) {
  const result = await query('SELECT 1 FROM chat_members WHERE chat_id=$1 AND user_id=$2', [chatId, userId]);
  return result.rowCount > 0;
}

export async function listChats(userId) {
  const { rows } = await query(
    `SELECT c.id,c.title,c.type,c.created_at,
      latest.body AS last_message,
      latest.created_at AS last_message_at
     FROM chats c
     JOIN chat_members cm ON cm.chat_id=c.id
     LEFT JOIN LATERAL (
       SELECT m.body,m.created_at
       FROM messages m
       WHERE m.chat_id=c.id AND m.deleted_at IS NULL
       ORDER BY m.created_at DESC
       LIMIT 1
     ) latest ON TRUE
     WHERE cm.user_id=$1
     ORDER BY COALESCE(latest.created_at,c.created_at) DESC`,
    [userId]
  );
  return rows;
}
