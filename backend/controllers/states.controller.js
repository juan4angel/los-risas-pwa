import { pool, query } from '../config/database.js';
export async function listStates(req,res,next) {
  try {
    const { rows } = await query(
      `SELECT s.*,u.display_name,u.avatar_url FROM states s JOIN users u ON u.id=s.user_id
       WHERE s.expires_at>NOW() AND (s.visibility='family' OR s.user_id=$1)
       ORDER BY s.created_at DESC`,[req.user.id]);
    res.json({ states: rows });
  } catch(e){next(e);}
}
export async function createState(req,res,next) {
  const client = await pool.connect();
  try {
    const body=String(req.body.body||'').trim().slice(0,1000);
    const fileId=req.body.fileId||null;
    const kind=['text','photo','video','music','poll'].includes(req.body.kind)?req.body.kind:'text';
    if(!body && !fileId) return res.status(400).json({error:'Añade texto o adjunta un archivo.'});
    await client.query('BEGIN');
    let fileUrl=null;
    if(fileId){
      const file=await client.query(`SELECT id FROM files WHERE id=$1 AND owner_id=$2 AND chat_id IS NULL AND memory_id IS NULL AND state_id IS NULL FOR UPDATE`,[fileId,req.user.id]);
      if(!file.rowCount){await client.query('ROLLBACK');return res.status(400).json({error:'El archivo no existe, no es tuyo o ya está asociado.'});}
      fileUrl=`/api/files/${fileId}`;
    }
    const {rows}=await client.query(
      `INSERT INTO states(user_id,kind,body,file_url,expires_at)
       VALUES($1,$2,$3,$4,NOW()+INTERVAL '24 hours') RETURNING *`,
      [req.user.id,kind,body,fileUrl]);
    if(fileId) await client.query('UPDATE files SET state_id=$1 WHERE id=$2',[rows[0].id,fileId]);
    await client.query('COMMIT');
    res.status(201).json({state:rows[0]});
  }catch(e){await client.query('ROLLBACK').catch(()=>{});next(e);}
  finally{client.release();}
}
