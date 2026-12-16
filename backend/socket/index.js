import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';
import { createRateLimiter } from './rate-limit.js';

export function configureSocket(server) {
  const io = new Server(server, {
    cors: { origin: env.corsOrigins, credentials: true },
    pingTimeout: Number(process.env.SOCKET_PING_TIMEOUT) || 20000,
    pingInterval: Number(process.env.SOCKET_PING_INTERVAL) || 25000
  });

  io.use(async (socket, next) => {
    try {
      const cookie = socket.handshake.headers.cookie || '';
      const cookieToken = cookie.split(/;\s*/).find(x => x.startsWith('lr_access='))?.slice(10);
      const token = socket.handshake.auth?.token || (cookieToken ? decodeURIComponent(cookieToken) : undefined);
      if (!token) return next(new Error('No autenticado'));
      const payload = jwt.verify(token, env.jwtSecret, { issuer: 'los-risas' });
      const { rows } = await query(
        'SELECT id,role,is_approved,account_status,is_active FROM users WHERE id=$1', [payload.sub]
      );
      if (!rows[0] || rows[0].is_active !== true || rows[0].account_status === 'blocked' || rows[0].account_status === 'rejected') return next(new Error('Cuenta sin acceso'));
      if (rows[0].account_status !== 'active' || rows[0].is_approved !== true) return next(new Error('Cuenta pendiente de aprobación'));
      socket.user = { id: rows[0].id, role: rows[0].role };
      return next();
    } catch {
      return next(new Error('Sesión no válida'));
    }
  });

  const chatJoinLimiter = createRateLimiter({ max: 60, windowMs: 10000 });
  const callJoinLimiter = createRateLimiter({ max: 60, windowMs: 10000 });
  const callSignalLimiter = createRateLimiter({ max: 150, windowMs: 10000 });

  io.on('connection', socket => {
    // Revalida el estado en cada evento: un bloqueo revoca también sockets ya conectados.
    socket.use(async (_packet, next) => {
      try {
        const { rows } = await query('SELECT is_active,account_status FROM users WHERE id=$1', [socket.user.id]);
        if (!rows[0] || rows[0].is_active !== true || rows[0].account_status !== 'active') {
          socket.disconnect(true);
          return next(new Error('Cuenta sin acceso'));
        }
        return next();
      } catch { socket.disconnect(true); return next(new Error('No se pudo validar la cuenta')); }
    });
    socket.join(`user:${socket.user.id}`);

    socket.on('chat:join', async chatId => {
      if (!chatJoinLimiter.allow(socket.user.id)) return;
      if (typeof chatId !== 'string' || chatId.length > 64) return;
      try {
        const { rowCount } = await query(
          'SELECT 1 FROM chat_members WHERE chat_id=$1 AND user_id=$2', [chatId, socket.user.id]
        );
        if (rowCount) socket.join(`chat:${chatId}`);
      } catch {}
    });

    socket.on('chat:leave', chatId => {
      if (typeof chatId === 'string' && chatId.length <= 64) socket.leave(`chat:${chatId}`);
    });

    socket.on('call:signal', async payload => {
      if (!callSignalLimiter.allow(socket.user.id)) return;
      try {
        const { callId, targetUserId, signal } = payload || {};
        if (typeof callId !== 'string' || typeof targetUserId !== 'string' || !signal || typeof signal !== 'object') return;
        if (JSON.stringify(signal).length > 16000) return;
        const caller = await query(
          `SELECT 1 FROM call_participants cp JOIN calls c ON c.id=cp.call_id
           WHERE cp.call_id=$1 AND cp.user_id=$2 AND c.status IN ('active','ringing')`,
          [callId, socket.user.id]
        );
        const target = await query(
          'SELECT 1 FROM call_participants WHERE call_id=$1 AND user_id=$2', [callId, targetUserId]
        );
        if (caller.rowCount && target.rowCount) {
          io.to(`user:${targetUserId}`).emit('call:signal', {
            callId, fromUserId: socket.user.id, signal
          });
        }
      } catch {}
    });

    socket.on('call:join', async callId => {
      if (!callJoinLimiter.allow(socket.user.id)) return;
      if (typeof callId !== 'string' || callId.length > 64) return;
      try {
        const { rowCount } = await query(
          'SELECT 1 FROM call_participants WHERE call_id=$1 AND user_id=$2', [callId, socket.user.id]
        );
        if (rowCount) socket.join(`call:${callId}`);
      } catch {}
    });
  });
  return io;
}
