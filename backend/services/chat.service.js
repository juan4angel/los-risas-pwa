import { query } from '../config/database.js';

export async function isMember(chatId, userId) {
  const result = await query('SELECT 1 FROM chat_members WHERE chat_id=$1 AND user_id=$2', [chatId, userId]);
  return result.rowCount > 0;
}
export async function listChats(userId) {
  const { rows } = await query(
    `SELECT c.id,c.title,c.type,c.created_at,
      (SELECT body FROM messages m WHERE m.chat_id=c.id AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 1) AS last_message,
      (SELECT created_at FROM messages m WHERE m.chat_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
     FROM chats c JOIN chat_members cm ON cm.chat_id=c.id
     WHERE cm.user_id=$1 ORDER BY COALESCE(last_message_at,c.created_at) DESC`, [userId]);
  return rows;
}
