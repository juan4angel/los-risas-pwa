import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query } from '../config/database.js';

export async function dashboard(_req,res,next) {
  try {
    const [users,chats,messages,memories,pending]=await Promise.all([
      query("SELECT COUNT(*)::int AS count FROM users WHERE account_status='active'"),
      query('SELECT COUNT(*)::int AS count FROM chats'),
      query('SELECT COUNT(*)::int AS count FROM messages'),
      query('SELECT COUNT(*)::int AS count FROM memories'),
      query("SELECT COUNT(*)::int AS count FROM users WHERE account_status='pending'")
    ]);
    res.json({users:users.rows[0].count,chats:chats.rows[0].count,messages:messages.rows[0].count,memories:memories.rows[0].count,pending:pending.rows[0].count});
  }catch(e){next(e);}
}

export async function pendingUsers(_req,res,next) {
  try {
    const { rows } = await query("SELECT id,username,display_name,created_at FROM users WHERE account_status='pending' AND is_active=TRUE ORDER BY created_at ASC");
    return res.json({ users: rows });
  } catch (error) { return next(error); }
}

export async function approveUser(req,res,next) {
  try {
    const { rows } = await query(
      `UPDATE users SET account_status='active',is_active=TRUE,is_approved=TRUE
       WHERE id=$1 AND account_status='pending' RETURNING id,username,display_name,account_status`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({error:'Solicitud no encontrada.'});
    return res.json({user:rows[0],message:'Cuenta aprobada.'});
  } catch(error){return next(error);}
}

export async function rejectUser(req,res,next) {
  try {
    const { rows } = await query(
      `UPDATE users SET account_status='rejected',is_active=FALSE,is_approved=FALSE
       WHERE id=$1 AND account_status='pending' RETURNING id`,
      [req.params.id]
    );
    if(!rows[0]) return res.status(404).json({error:'Solicitud no encontrada.'});
    req.app.get('io')?.in('user:'+req.params.id).disconnectSockets(true);
    return res.json({ok:true});
  } catch(error){return next(error);}
}

export async function listMembers(_req,res,next) {
  try {
    const {rows}=await query("SELECT id,username,display_name,role,account_status,created_at,force_password_change FROM users WHERE role<>'fundador' AND account_status<>'pending' ORDER BY created_at DESC");
    return res.json({users:rows});
  } catch(error){return next(error);}
}

export async function setMemberStatus(req,res,next) {
  try {
    const status=req.body?.status;
    if(!['active','blocked','rejected'].includes(status)) return res.status(400).json({error:'Estado no válido.'});
    const {rows}=await query(
      `UPDATE users SET account_status=$1,is_active=($1='active'),is_approved=($1='active')
       WHERE id=$2 AND role<>'fundador' RETURNING id,username,display_name,account_status`,
      [status,req.params.id]
    );
    if(!rows[0]) return res.status(404).json({error:'Miembro no encontrado.'});
    if(status!=='active') req.app.get('io')?.in('user:'+req.params.id).disconnectSockets(true);
    return res.json({user:rows[0]});
  } catch(error){return next(error);}
}

export async function removeMember(req,res,next) {
  try {
    const {rows}=await query(
      `UPDATE users SET account_status='rejected',is_active=FALSE,is_approved=FALSE
       WHERE id=$1 AND role<>'fundador' RETURNING id`,
      [req.params.id]
    );
    if(!rows[0]) return res.status(404).json({error:'Miembro no encontrado.'});
    req.app.get('io')?.in('user:'+req.params.id).disconnectSockets(true);
    return res.json({ok:true});
  } catch(error){return next(error);}
}

export async function resetPassword(req,res,next) {
  try {
    const temporaryPassword=crypto.randomBytes(9).toString('base64url');
    const hash=await bcrypt.hash(temporaryPassword,12);
    const {rows}=await query(
      `UPDATE users SET password_hash=$1,force_password_change=TRUE
       WHERE id=$2 AND role<>'fundador' AND account_status='active'
       RETURNING id,username,display_name`,
      [hash,req.params.id]
    );
    if(!rows[0]) return res.status(404).json({error:'Miembro activo no encontrado.'});
    return res.json({user:rows[0],temporaryPassword});
  } catch(error){return next(error);}
}

export async function getRegistrationSetting(_req,res,next) {
  try {
    const {rows}=await query("SELECT setting_value FROM family_settings WHERE setting_key='registration_open'");
    return res.json({registrationOpen:rows[0]?.setting_value===true});
  } catch(error){return next(error);}
}

export async function setRegistrationSetting(req,res,next) {
  try {
    const open=req.body?.registrationOpen===true;
    await query(
      `INSERT INTO family_settings(setting_key,setting_value,updated_by)
       VALUES('registration_open',$1::jsonb,$2)
       ON CONFLICT(setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,
      [JSON.stringify(open),req.user.id]
    );
    return res.json({registrationOpen:open});
  } catch(error){return next(error);}
}
