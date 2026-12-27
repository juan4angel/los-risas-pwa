import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { query, pool } from '../config/database.js';

export async function dashboard(req,res,next) {
  try {
    const [users,chats,messages,memories]=await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM users WHERE is_active=true'),
      query('SELECT COUNT(*)::int AS count FROM chats'),
      query('SELECT COUNT(*)::int AS count FROM messages'),
      query('SELECT COUNT(*)::int AS count FROM memories')
    ]);
    res.json({users:users.rows[0].count,chats:chats.rows[0].count,messages:messages.rows[0].count,memories:memories.rows[0].count});
  }catch(e){next(e);}
}

export async function listPinRequests(_req,res,next) {
  try {
    await query("UPDATE pin_access_requests SET status='expired' WHERE status IN ('pending','approved') AND expires_at<NOW()");
    const {rows}=await query(
      `SELECT r.id,r.status,r.created_at,r.expires_at,u.display_name,u.username,u.id AS user_id
       FROM pin_access_requests r JOIN users u ON u.id=r.user_id
       WHERE r.status='pending' AND r.expires_at>NOW()
       ORDER BY r.created_at ASC`
    );
    res.json({requests:rows});
  }catch(e){next(e);}
}

export async function approvePinRequest(req,res,next) {
  try {
    const {rows}=await query(
      `UPDATE pin_access_requests SET status='approved',handled_by=$1,handled_at=NOW()
       WHERE id=$2 AND status='pending' AND expires_at>NOW()
       RETURNING id,user_id`,
      [req.user.id,req.params.id]
    );
    if(!rows[0])return res.status(404).json({error:'La solicitud ya no está pendiente o ha caducado.'});
    req.app.get('io')?.to(`user:${rows[0].user_id}`).emit('pin:access-approved',{requestId:rows[0].id});
    res.json({ok:true});
  }catch(e){next(e);}
}

export async function rejectPinRequest(req,res,next) {
  try {
    const {rows}=await query(
      `UPDATE pin_access_requests SET status='rejected',handled_by=$1,handled_at=NOW()
       WHERE id=$2 AND status='pending' RETURNING id`,
      [req.user.id,req.params.id]
    );
    if(!rows[0])return res.status(404).json({error:'La solicitud ya no está pendiente.'});
    res.json({ok:true});
  }catch(e){next(e);}
}

export async function setUserPin(req,res,next) {
  try {
    const raw=req.body?.pin;
    if(raw!==null&&raw!==''&&(typeof raw!=='string'||!/^\d{4}$/.test(raw)))
      return res.status(400).json({error:'El PIN debe tener exactamente 4 cifras o dejarse vacío para borrarlo.'});
    const pinHash=raw===null||raw===''?null:await bcrypt.hash(raw,12);
    const {rows}=await query(
      `UPDATE users SET pin_hash=$1 WHERE id=$2 AND is_active=true AND (role<>'fundador' OR id=$3)
       RETURNING id,display_name`,
      [pinHash,req.params.id,req.user.id]
    );
    if(!rows[0])return res.status(404).json({error:'Familiar no encontrado o cuenta protegida.'});
    res.json({ok:true,hasPin:Boolean(pinHash),displayName:rows[0].display_name});
  }catch(e){next(e);}
}


const pinValid = value => typeof value === 'string' && /^\d{4}$/.test(value);
function usernameFor(name) {
  const base = name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'').slice(0,20) || 'familiar';
  return (base + '.' + crypto.randomBytes(4).toString('hex')).slice(0,32);
}

export async function listManagedUsers(_req,res,next) {
  try {
    const {rows}=await query(`SELECT id,username,display_name,role,is_active,created_at,last_seen_at,
      (pin_hash IS NOT NULL) AS has_pin FROM users ORDER BY role='fundador' DESC, display_name`);
    res.json({users:rows});
  } catch(error){next(error);}
}

export async function createManagedUser(req,res,next) {
  try {
    const name=String(req.body?.name||'').normalize('NFC').trim().replace(/\s+/g,' ');
    const pin=String(req.body?.pin||'');
    const role=['familiar','infantil','administrador'].includes(req.body?.role)?req.body.role:'familiar';
    if(!name||name.length>60||/[<>]/.test(name))return res.status(400).json({error:'Escribe un nombre válido (máximo 60 caracteres).'});
    if(!pinValid(pin))return res.status(400).json({error:'El PIN debe tener exactamente 4 cifras.'});
    const duplicate=await query('SELECT id FROM users WHERE lower(trim(display_name))=lower($1)',[name]);
    if(duplicate.rows.length)return res.status(409).json({error:'Ya existe una cuenta con ese nombre. Usa un nombre distinto.'});
    const pinHash=await bcrypt.hash(pin,12);
    const passwordHash=await bcrypt.hash(crypto.randomBytes(32).toString('hex'),12);
    const {rows}=await query(`INSERT INTO users(username,display_name,password_hash,pin_hash,role,is_active)
      VALUES($1,$2,$3,$4,$5,true) RETURNING id,username,display_name,role,is_active,created_at`,
      [usernameFor(name),name,passwordHash,pinHash,role]);
    res.status(201).json({user:rows[0]});
  }catch(error){if(error.code==='23505')return res.status(409).json({error:'No se pudo crear la cuenta porque el usuario ya existe.'});next(error);}
}

export async function setAccountActive(req,res,next) {
  try {
    const active=req.body?.active;
    if(typeof active!=='boolean')return res.status(400).json({error:'Indica si la cuenta debe estar activa o bloqueada.'});
    if(String(req.params.id)===String(req.user.id))return res.status(403).json({error:'No puedes bloquear tu propia cuenta de Fundador.'});
    const {rows}=await query(`UPDATE users SET is_active=$1 WHERE id=$2 AND role<>'fundador'
      RETURNING id,display_name,is_active`,[active,req.params.id]);
    if(!rows[0])return res.status(404).json({error:'Cuenta no encontrada o protegida.'});
    if(!active)req.app.get('io')?.to(`user:${req.params.id}`).disconnectSockets(true);
    res.json({user:rows[0]});
  }catch(error){next(error);}
}


export async function deleteManagedUser(req,res,next) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const found=await client.query('SELECT id,display_name,role FROM users WHERE id=$1 FOR UPDATE',[req.params.id]);
    const target=found.rows[0];
    if(!target){await client.query('ROLLBACK');return res.status(404).json({error:'Cuenta no encontrada.'});}
    if(target.role==='fundador'){await client.query('ROLLBACK');return res.status(403).json({error:'Las cuentas de Fundador están protegidas y no se pueden eliminar desde aquí.'});}
    if(String(target.id)===String(req.user.id)){await client.query('ROLLBACK');return res.status(403).json({error:'No puedes eliminar tu propia cuenta.'});}
    const f=await client.query("SELECT id FROM users WHERE role='fundador' AND is_active=true ORDER BY created_at ASC LIMIT 1");
    if(!f.rows[0]){await client.query('ROLLBACK');return res.status(409).json({error:'No hay una cuenta Fundador activa para conservar el historial.'});}
    const fid=f.rows[0].id;
    await client.query('UPDATE messages SET sender_id=$1 WHERE sender_id=$2',[fid,target.id]);
    await client.query('UPDATE chats SET created_by=$1 WHERE created_by=$2',[fid,target.id]);
    await client.query('UPDATE calls SET created_by=$1 WHERE created_by=$2',[fid,target.id]);
    await client.query('UPDATE invitations SET created_by=$1 WHERE created_by=$2',[fid,target.id]);
    await client.query('UPDATE invitations SET used_by=NULL WHERE used_by=$1',[target.id]);
    await client.query('UPDATE pin_access_requests SET handled_by=$1 WHERE handled_by=$2',[fid,target.id]);
    await client.query('UPDATE files SET owner_id=$1 WHERE owner_id=$2',[fid,target.id]);
    await client.query('DELETE FROM call_participants WHERE user_id=$1',[target.id]);
    await client.query('DELETE FROM memories WHERE user_id=$1',[target.id]);
    await client.query('DELETE FROM states WHERE user_id=$1',[target.id]);
    await client.query('DELETE FROM users WHERE id=$1',[target.id]);
    await client.query('COMMIT');
    req.app.get('io')?.to('user:'+target.id).disconnectSockets(true);
    res.json({ok:true,displayName:target.display_name,historyPreserved:true});
  } catch(error) { await client.query('ROLLBACK').catch(()=>{}); next(error); }
  finally { client.release(); }
}
