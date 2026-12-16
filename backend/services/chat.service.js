import { query } from '../config/database.js';

export async function isMember(chatId, userId) {
  const result = await query('SELECT 1 FROM chat_members WHERE chat_id=$1 AND user_id=$2', [chatId, userId]);
  return result.rowCount > 0;
}

export async function listChats(userId) {
  const { rows } = await query(
    `SELECT c.id,c.title,c.type,c.created_at,
      latest.body AS last_message,
      latest.created_at AS last_message_at,
      latest.sender_id AS last_sender_id,
      COALESCE(unread.unread_count,0)::int AS unread_count,
      cm.last_read_at,
      COALESCE((
        SELECT json_agg(json_build_object('id',u.id,'display_name',u.display_name,'username',u.username,'avatar_url',u.avatar_url)
                        ORDER BY u.display_name)
        FROM chat_members other_cm
        JOIN users u ON u.id=other_cm.user_id
        WHERE other_cm.chat_id=c.id AND u.id<>$1
      ), '[]'::json) AS participants
     FROM chats c
     JOIN chat_members cm ON cm.chat_id=c.id
     LEFT JOIN LATERAL (
       SELECT m.body,m.created_at,m.sender_id
       FROM messages m
       WHERE m.chat_id=c.id AND m.deleted_at IS NULL
       ORDER BY m.created_at DESC
       LIMIT 1
      ) latest ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*) AS unread_count FROM messages unread_message
       WHERE unread_message.chat_id=c.id AND unread_message.deleted_at IS NULL
         AND unread_message.sender_id<>$1 AND unread_message.created_at>cm.last_read_at
     ) unread ON TRUE
     WHERE cm.user_id=$1
     ORDER BY COALESCE(latest.created_at,c.created_at) DESC`,
    [userId]
  );
  return rows;
}
