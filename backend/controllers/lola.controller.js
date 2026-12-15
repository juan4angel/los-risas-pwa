import { query } from '../config/database.js';

export async function searchLola(req,res,next) {
  try {
    const term=String(req.query.q||'').trim().slice(0,100);
    if(!term) return res.json({results:[]});
    const {rows}=await query(
      `SELECT id,title,description,category,file_url,taken_at
       FROM memories WHERE (user_id=$1 OR visibility='family')
       AND (title ILIKE $2 OR description ILIKE $2 OR category ILIKE $2)
       ORDER BY taken_at DESC NULLS LAST LIMIT 20`,[req.user.id,`%${term}%`]);
    res.json({results:rows,answer:`He encontrado ${rows.length} recuerdo(s) relacionados con «${term}».`});
  }catch(e){next(e);}
}
export async function summarizeChat(req,res,next) {
  try {
    const chatId=req.params.chatId;
    const membership=await query('SELECT 1 FROM chat_members WHERE chat_id=$1 AND user_id=$2',[chatId,req.user.id]);
    if(!membership.rowCount) return res.status(403).json({error:'No perteneces a este chat.'});
    const {rows}=await query(
      `SELECT body,sender_id,created_at FROM messages
       WHERE chat_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 30`,[chatId]);
    const messages=rows.reverse();
    const summary=messages.length
      ? `Hay ${messages.length} mensajes recientes. Temas y mensajes: ${messages.map(m=>m.body).join(' · ').slice(0,1800)}`
      : 'Todavía no hay mensajes que resumir.';
    res.json({summary,notice:'Resumen local automático; no se ha enviado el chat a un servicio externo de IA.'});
  }catch(e){next(e);}
}
