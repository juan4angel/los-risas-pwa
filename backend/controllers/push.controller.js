import { query } from '../config/database.js';
import { env } from '../config/env.js';
import { isPushConfigured } from '../services/push.service.js';

export function vapidPublicKey(_req, res) {
  if (!isPushConfigured()) return res.status(503).json({ error: 'Las notificaciones todavía no están configuradas en el servidor.' });
  return res.json({ publicKey: env.vapidPublicKey });
}

export async function subscribe(req, res, next) {
  try {
    const subscription = req.body?.subscription;
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') ||
        typeof p256dh !== 'string' || typeof auth !== 'string' ||
        endpoint.length > 2048 || p256dh.length > 256 || auth.length > 256) {
      return res.status(400).json({ error: 'La suscripción Push no es válida.' });
    }
    await query(
      `INSERT INTO push_subscriptions(user_id, endpoint, p256dh, auth)
       VALUES($1,$2,$3,$4)
       ON CONFLICT(endpoint) DO UPDATE SET
         user_id=EXCLUDED.user_id, p256dh=EXCLUDED.p256dh,
         auth=EXCLUDED.auth, updated_at=NOW()`,
      [req.user.id, endpoint, p256dh, auth]
    );
    return res.status(201).json({ ok: true });
  } catch (error) { return next(error); }
}

export async function unsubscribe(req, res, next) {
  try {
    const endpoint = req.body?.endpoint;
    if (typeof endpoint !== 'string' || endpoint.length > 2048) {
      return res.status(400).json({ error: 'El endpoint de la suscripción no es válido.' });
    }
    await query('DELETE FROM push_subscriptions WHERE user_id=$1 AND endpoint=$2', [req.user.id, endpoint]);
    return res.json({ ok: true });
  } catch (error) { return next(error); }
}
