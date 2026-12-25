import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool, query } from '../config/database.js';
import { publicUser, verifyCredentials } from '../services/auth.service.js';
import { signAccessToken, sessionCookieOptions } from '../middleware/authenticate.js';
import { env } from '../config/env.js';

function validateAccount({ username, displayName, password }) {
  const cleanUsername = String(username || '').trim().toLowerCase();
  const cleanDisplayName = String(displayName || '').trim();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return { error: 'El usuario debe tener entre 3 y 32 caracteres: letras, números, punto, guion o guion bajo.' };
  }
  if (!cleanDisplayName || cleanDisplayName.length > 60) {
    return { error: 'El nombre debe tener entre 1 y 60 caracteres.' };
  }
  if (typeof password !== 'string' || password.length < env.passwordMinLength || password.length > 200) {
    return { error: `La contraseña debe tener entre ${env.passwordMinLength} y 200 caracteres.` };
  }
  return { username: cleanUsername, displayName: cleanDisplayName };
}

export async function setupStatus(_req, res, next) {
  try {
    const { rows } = await query('SELECT EXISTS(SELECT 1 FROM users) AS has_users');
    return res.json({ canCreateFamily: !rows[0].has_users });
  } catch (error) { return next(error); }
}

export async function bootstrap(req, res, next) {
  const client = await pool.connect();
  try {
    const valid = validateAccount(req.body || {});
    if (valid.error) return res.status(400).json({ error: valid.error });

    await client.query('BEGIN');
    // Serializa el primer alta: solo una petición puede comprobar y crear el Fundador.
    await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
    const count = await client.query('SELECT COUNT(*)::int AS count FROM users');
    if (count.rows[0].count > 0) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'La cuenta Fundador ya existe.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const { rows } = await client.query(
      `INSERT INTO users(username, display_name, password_hash, role)
       VALUES($1,$2,$3,'fundador') RETURNING *`,
      [valid.username, valid.displayName, passwordHash]
    );
    await client.query('COMMIT');
    const token = signAccessToken(rows[0]);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json({ error: 'Ese nombre de usuario ya existe.' });
    return next(error);
  } finally {
    client.release();
  }
}

export async function register(req, res, next) {
  const client = await pool.connect();
  try {
    const valid = validateAccount(req.body || {});
    if (valid.error || !req.body?.code) {
      return res.status(400).json({ error: valid.error || 'Introduce el código de invitación.' });
    }
    const codeHash = crypto.createHash('sha256').update(String(req.body.code).trim().toUpperCase()).digest('hex');

    await client.query('BEGIN');
    // FOR UPDATE impide que dos registros canjeen la misma invitación a la vez.
    const { rows: invitations } = await client.query(
      `SELECT * FROM invitations
       WHERE code_hash=$1 AND used_at IS NULL AND expires_at>NOW()
       FOR UPDATE`, [codeHash]
    );
    const invitation = invitations[0];
    if (!invitation) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Código de invitación no válido, usado o caducado.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const { rows } = await client.query(
      `INSERT INTO users(username,display_name,password_hash,role,invitation_id,phone)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
      [valid.username, valid.displayName, passwordHash, invitation.role, invitation.id, invitation.phone]
    );
    const consumed = await client.query(
      `UPDATE invitations SET used_at=NOW(),used_by=$1 WHERE id=$2 AND used_at IS NULL`,
      [rows[0].id, invitation.id]
    );
    if (consumed.rowCount !== 1) throw new Error('No se pudo consumir la invitación.');
    await client.query('COMMIT');

    const token = signAccessToken(rows[0]);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') return res.status(409).json({ error: 'Ese nombre de usuario ya existe.' });
    return next(error);
  } finally {
    client.release();
  }
}


function cleanFamilyName(value) {
  return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ');
}
function validPin(value) { return typeof value === 'string' && /^\d{4}$/.test(value); }
function sha256(value) { return crypto.createHash('sha256').update(String(value)).digest('hex'); }
function safeEqualHex(a, b) {
  const left=Buffer.from(String(a||''),'hex'),right=Buffer.from(String(b||''),'hex');
  return left.length===right.length && left.length>0 && crypto.timingSafeEqual(left,right);
}
function makeFamilyUsername(displayName) {
  const base=displayName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'.').replace(/^\.|\.$/g,'').slice(0,20)||'familiar';
  return (base+'.'+crypto.randomBytes(4).toString('hex')).slice(0,32);
}

export async function quickNameLogin(req,res,next) {
  const displayName=cleanFamilyName(req.body?.name);
  const pin=String(req.body?.pin||'');
  const inviteCode=String(req.body?.inviteCode||'').trim();
  if(!displayName||displayName.length>60||/[<>]/.test(displayName))
    return res.status(400).json({error:'Escribe un nombre válido (máximo 60 caracteres).'});
  if(!validPin(pin))return res.status(400).json({error:'El PIN personal debe tener exactamente 4 cifras.'});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('los-risas-individual-pin'))");
    const existing=await client.query(
      'SELECT * FROM users WHERE lower(trim(display_name))=lower($1) ORDER BY created_at ASC FOR UPDATE',
      [displayName]
    );
    if(existing.rows.length>1){await client.query('ROLLBACK');return res.status(409).json({error:'Hay varios familiares con ese nombre. Pide al Fundador que los diferencie antes de iniciar sesión.'});}
    let user=existing.rows[0];
    if(user) {
      if(!user.is_active){await client.query('ROLLBACK');return res.status(403).json({error:'Esta cuenta familiar está desactivada.'});}
      if(!user.pin_hash){await client.query('ROLLBACK');return res.status(409).json({error:'Esta cuenta todavía no tiene un PIN personal. Pulsa «He olvidado mi PIN · Pedir acceso al administrador» para que el Fundador habilite tu acceso.'});}
      const matches=await bcrypt.compare(pin,user.pin_hash);
      if(!matches){await client.query('ROLLBACK');return res.status(401).json({error:'El PIN personal no es correcto. Puedes solicitar acceso al administrador.'});}
    } else {
      // Vale el código familiar general o una invitación personal sin usar.
      const code=inviteCode.toUpperCase();
      const {rows:invitations}=await client.query(
        'SELECT * FROM invitations WHERE code_hash=$1 AND used_at IS NULL AND expires_at>NOW() FOR UPDATE',
        [sha256(code)]
      );
      const invitation=invitations[0];
      const isFamilyCode=Boolean(env.familyInviteCode&&code)&&safeEqualHex(sha256(code),sha256(env.familyInviteCode.toUpperCase()));
      if(!invitation&&!isFamilyCode){
        await client.query('ROLLBACK');return res.status(403).json({error:'Nombre nuevo: introduce un código de invitación válido.'});
      }
      // La primera cuenta de una familia es la del Fundador.
      const {rows:[{total}]}=await client.query('SELECT COUNT(*)::int AS total FROM users');
      const role=total===0?'fundador':invitation?.role||'familiar';
      const passwordHash=await bcrypt.hash(crypto.randomBytes(32).toString('hex'),12);
      const pinHash=await bcrypt.hash(pin,12);
      const created=await client.query(
        'INSERT INTO users(username,display_name,password_hash,pin_hash,role,invitation_id,phone) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',
        [makeFamilyUsername(displayName),displayName,passwordHash,pinHash,role,invitation?.id||null,invitation?.phone||null]
      );
      if(invitation)await client.query('UPDATE invitations SET used_at=NOW(),used_by=$1 WHERE id=$2',[created.rows[0].id,invitation.id]);
      user=created.rows[0];
    }
    await client.query('UPDATE users SET last_seen_at=NOW() WHERE id=$1',[user.id]);
    await client.query('COMMIT');
    res.cookie('lr_access',signAccessToken(user),sessionCookieOptions);
    return res.status(existing.rows.length?200:201).json({user:publicUser(user)});
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>{});
    if(error.code==='23505')return res.status(409).json({error:'Ya existe una cuenta con ese nombre. Comprueba cómo está escrito.'});
    return next(error);
  } finally {client.release();}
}

export async function requestPinAccess(req,res,next) {
  const displayName=cleanFamilyName(req.body?.name);
  if(!displayName||displayName.length>60||/[<>]/.test(displayName))
    return res.status(400).json({error:'Escribe el nombre exacto de tu cuenta familiar.'});
  try {
    const {rows}=await query(
      'SELECT id,display_name FROM users WHERE lower(trim(display_name))=lower($1) AND is_active=true ORDER BY created_at ASC LIMIT 2',
      [displayName]
    );
    if(rows.length>1)return res.status(409).json({error:'Hay varios familiares con ese nombre. Pide al Fundador que los diferencie antes de recuperar el PIN.'});
    const user=rows[0];
    if(!user)return res.status(404).json({error:'No encontramos ese familiar. Comprueba el nombre o pide al Fundador que te invite.'});
    const token=crypto.randomBytes(32).toString('base64url');
    const created=await query(
      "INSERT INTO pin_access_requests(user_id,token_hash,status,expires_at) VALUES($1,$2,'pending',NOW()+INTERVAL '15 minutes') RETURNING id,expires_at",
      [user.id,sha256(token)]
    );
    const payload={id:created.rows[0].id,userId:user.id,displayName:user.display_name,createdAt:new Date().toISOString()};
    req.app.get('io')?.to('admins').emit('pin:access-request',payload);
    return res.status(201).json({requestId:created.rows[0].id,token,expiresAt:created.rows[0].expires_at,message:'Solicitud enviada al Fundador. Mantén esta pantalla abierta.'});
  } catch(error){return next(error);}
}

export async function pinAccessStatus(req,res,next) {
  try {
    const token=String(req.query.token||'');
    if(!/^[A-Za-z0-9_-]{40,60}$/.test(token))return res.status(400).json({error:'Solicitud no válida.'});
    const {rows}=await query('SELECT status,expires_at FROM pin_access_requests WHERE id=$1 AND token_hash=$2',[req.params.id,sha256(token)]);
    if(!rows[0])return res.status(404).json({error:'Solicitud no encontrada o caducada.'});
    if(new Date(rows[0].expires_at)<new Date()&&['pending','approved'].includes(rows[0].status)){
      await query("UPDATE pin_access_requests SET status='expired' WHERE id=$1 AND status IN ('pending','approved')",[req.params.id]);
      return res.json({status:'expired'});
    }
    return res.json({status:rows[0].status});
  } catch(error){return next(error);}
}

export async function setPinAfterApproval(req,res,next) {
  const token=String(req.body?.token||''),pin=String(req.body?.pin||'');
  if(!/^[A-Za-z0-9_-]{40,60}$/.test(token))return res.status(400).json({error:'Solicitud no válida.'});
  if(!validPin(pin))return res.status(400).json({error:'El nuevo PIN debe tener exactamente 4 cifras.'});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const {rows}=await client.query(
      "SELECT r.*,u.* FROM pin_access_requests r JOIN users u ON u.id=r.user_id WHERE r.id=$1 AND r.token_hash=$2 FOR UPDATE OF r,u",
      [req.params.id,sha256(token)]
    );
    const row=rows[0];
    if(!row||row.status!=='approved'||new Date(row.expires_at)<new Date()){
      await client.query('ROLLBACK');return res.status(403).json({error:'El Fundador todavía no ha autorizado esta solicitud o ha caducado.'});
    }
    const pinHash=await bcrypt.hash(pin,12);
    await client.query("UPDATE users SET pin_hash=$1,last_seen_at=NOW() WHERE id=$2",[pinHash,row.user_id]);
    await client.query("UPDATE pin_access_requests SET status='completed' WHERE id=$1",[req.params.id]);
    await client.query('COMMIT');
    res.cookie('lr_access',signAccessToken(row),sessionCookieOptions);
    return res.json({ok:true,user:publicUser({...row,pin_hash:pinHash})});
  } catch(error){await client.query('ROLLBACK').catch(()=>{});return next(error);}
  finally{client.release();}
}

export async function login(req, res, next) {
  try {
    const user = await verifyCredentials(req.body?.username || '', req.body?.password || '');
    if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    const token = signAccessToken(user);
    res.cookie('lr_access', token, sessionCookieOptions);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

export function logout(req, res) {
  res.clearCookie('lr_access', { ...sessionCookieOptions, maxAge: undefined });
  return res.json({ ok: true });
}

export async function me(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id=$1 AND is_active=true', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
    return res.json({ user: publicUser(rows[0]) });
  } catch (error) {
    return next(error);
  }
}
