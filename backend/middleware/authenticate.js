import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const sessionCookieOptions = {
  httpOnly: true, secure: env.cookieSecure, sameSite: env.cookieSameSite,
  domain: env.cookieDomain, path: '/', maxAge: env.sessionDays * DAY_MS
};
export function signAccessToken(user) {
  return jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: `${env.sessionDays}d`, issuer: 'los-risas' });
}
export async function authenticate(req,res,next) {
  const header=req.headers.authorization||'';
  const token=header.startsWith('Bearer ')?header.slice(7):req.cookies?.lr_access;
  if(!token)return res.status(401).json({error:'Necesitas iniciar sesión.'});
  try {
    const payload=jwt.verify(token,env.jwtSecret,{issuer:'los-risas'});
    const {rows}=await query('SELECT id,username,display_name,role,is_active,is_approved,account_status,force_password_change FROM users WHERE id=$1',[payload.sub]);
    if(!rows[0])return res.status(401).json({error:'Sesión no válida.'});
    const user=rows[0];
    if(user.account_status==='rejected'||user.account_status==='blocked'||user.is_active===false)
      return res.status(403).json({error:'Tu cuenta no tiene acceso. Habla con el administrador.',code:'ACCOUNT_NO_ACCESS'});
    req.user={
      id:user.id,username:user.username,displayName:user.display_name,role:user.role,
      isActive:user.is_active===true,accountStatus:user.account_status|| (user.is_approved?'active':'pending'),
      isApproved:user.account_status==='active'||(!user.account_status&&user.is_approved===true),
      forcePasswordChange:user.force_password_change===true
    };
    if(Number.isFinite(payload.exp)&&payload.exp*1000-Date.now()<(env.sessionDays*DAY_MS)/2)
      res.cookie('lr_access',signAccessToken(user),sessionCookieOptions);
    return next();
  } catch(error) {
    if(['JsonWebTokenError','TokenExpiredError','NotBeforeError'].includes(error.name))
      return res.status(401).json({error:'Sesión caducada o no válida.'});
    return next(error);
  }
}
