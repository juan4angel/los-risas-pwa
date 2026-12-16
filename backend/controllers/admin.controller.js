import bcrypt from 'bcryptjs';
import { query } from '../config/database.js';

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
