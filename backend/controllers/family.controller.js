import { query } from '../config/database.js';
export async function getFamily(req,res,next) {
  try {
    const {rows}=await query(
      `SELECT id,username,display_name,role,avatar_url,phone,last_seen_at,created_at
       FROM users WHERE is_active=true AND is_approved=true ORDER BY display_name`);
    res.json({members:rows});
  }catch(e){next(e);}
}
export async function getSettings(req,res,next) {
  try {
    const {rows}=await query('SELECT settings FROM users WHERE id=$1',[req.user.id]);
    res.json({settings:rows[0]?.settings||{}});
  }catch(e){next(e);}
}
export async function saveSettings(req,res,next) {
  try {
    const allowed={darkMode:Boolean(req.body.darkMode),reduceMotion:Boolean(req.body.reduceMotion),grandmaMode:Boolean(req.body.grandmaMode)};
    await query('UPDATE users SET settings=$1 WHERE id=$2',[JSON.stringify(allowed),req.user.id]);
    res.json({settings:allowed});
  }catch(e){next(e);}
}
