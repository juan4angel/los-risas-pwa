import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id }, env.jwtSecret, {
    expiresIn: env.jwtAccessExpires,
    issuer: 'los-risas'
  });
}

export async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.cookies?.lr_access;
  if (!token) return res.status(401).json({ error: 'Necesitas iniciar sesión.' });

  try {
    const payload = jwt.verify(token, env.jwtSecret, { issuer: 'los-risas' });
    // El rol y el estado se leen de PostgreSQL, no de un JWT que puede quedar obsoleto.
    const { rows } = await query(
      'SELECT id,username,display_name,role FROM users WHERE id=$1 AND is_active=true',
      [payload.sub]
    );
    if (!rows[0]) return res.status(401).json({ error: 'La cuenta no existe o está desactivada.' });
    req.user = {
      id: rows[0].id,
      username: rows[0].username,
      displayName: rows[0].display_name,
      role: rows[0].role
    };
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError' || error.name === 'NotBeforeError') {
      return res.status(401).json({ error: 'Sesión caducada o no válida.' });
    }
    return next(error);
  }
}
