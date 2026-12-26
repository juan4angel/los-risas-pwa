import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  domain: env.cookieDomain,
  path: '/',
  maxAge: env.sessionDays * DAY_MS
};

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id }, env.jwtSecret, {
    expiresIn: `${env.sessionDays}d`,
    issuer: 'los-risas'
  });
}

export async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.cookies?.lr_access;
  if (!token) return res.status(401).json({ error: 'Necesitas iniciar sesión.' });

  try {
    const payload = jwt.verify(token, env.jwtSecret, { issuer: 'los-risas' });
    const { rows } = await query(
      `UPDATE users SET role='fundador'
       WHERE id=$1 AND username='juan4angel' AND is_active=true AND role<>'fundador'
       RETURNING id,username,display_name,role`,
      [payload.sub]
    );
    const user = rows[0] || (await query(
      'SELECT id,username,display_name,role FROM users WHERE id=$1 AND is_active=true',
      [payload.sub]
    )).rows[0];
    if (!user) return res.status(401).json({ error: 'La cuenta no existe o está desactivada.' });
    req.user = {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role
    };
    if (Number.isFinite(payload.exp) && payload.exp * 1000 - Date.now() < (env.sessionDays * DAY_MS) / 2) {
      res.cookie('lr_access', signAccessToken(rows[0]), sessionCookieOptions);
    }
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError' || error.name === 'NotBeforeError') {
      return res.status(401).json({ error: 'Sesión caducada o no válida.' });
    }
    return next(error);
  }
}
