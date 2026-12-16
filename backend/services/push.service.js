import webpush from 'web-push';
import { query } from '../config/database.js';
import { env } from '../config/env.js';

const configured = Boolean(env.vapidPublicKey && env.vapidPrivateKey && env.vapidSubject);
if (configured) webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);

export function isPushConfigured() { return configured; }

export async function sendChatPush({ chatId, senderId, senderName, message }) {
  if (!configured) return { sent: 0, skipped: true };
  const { rows } = await query(
    `SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth,
            c.type, c.title
       FROM push_subscriptions ps
       JOIN chat_members cm ON cm.user_id = ps.user_id
       JOIN chats c ON c.id = cm.chat_id
      WHERE cm.chat_id = $1 AND ps.user_id <> $2`,
    [chatId, senderId]
  );
  const title = rows[0]?.type === 'group'
    ? (rows[0].title || 'Grupo familiar')
    : (senderName || 'Un familiar');
  const body = String(message?.body || 'Te ha enviado un archivo').slice(0, 180);
  const payload = JSON.stringify({
    title: `😄 ${title}`,
    body: `${senderName || 'Un familiar'}: ${body}`,
    url: `/chats.html?chatId=${encodeURIComponent(chatId)}`,
    chatId
  });
  const results = await Promise.allSettled(rows.map(async row => {
    try {
      await webpush.sendNotification({
        endpoint: row.endpoint,
        keys: { p256dh: row.p256dh, auth: row.auth }
      }, payload, { TTL: 60 * 60, urgency: 'high' });
      return true;
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await query('DELETE FROM push_subscriptions WHERE id=$1', [row.id]);
      }
      throw error;
    }
  }));
  return {
    sent: results.filter(item => item.status === 'fulfilled').length,
    failed: results.filter(item => item.status === 'rejected').length
  };
}
