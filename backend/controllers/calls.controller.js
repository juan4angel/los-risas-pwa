import { createHmac } from 'node:crypto';
import { query } from '../config/database.js';
import { env } from '../config/env.js';


export async function createCall(req,res,next) {
  try {
    const targetUserId=String(req.body.targetUserId||'');
    const type=req.body.type==='video'?'video':'voice';
    if(!targetUserId || targetUserId===req.user.id) return res.status(400).json({error:'Selecciona otro familiar.'});
    const target=await query('SELECT id FROM users WHERE id=$1 AND is_active=true',[targetUserId]);
    if(!target.rowCount) return res.status(404).json({error:'Familiar no encontrado.'});
    const client=await (await import('../config/database.js')).pool.connect();
    try {
      await client.query('BEGIN');
      const call=await client.query(
        `INSERT INTO calls(created_by,type,status) VALUES($1,$2,'ringing') RETURNING *`,
        [req.user.id,type]);
      await client.query('INSERT INTO call_participants(call_id,user_id) VALUES($1,$2),($1,$3)',
        [call.rows[0].id,req.user.id,targetUserId]);
      await client.query('COMMIT');
      const payload={callId:call.rows[0].id,fromUserId:req.user.id,fromName:req.user.displayName||req.user.username,type};
      req.app.get('io').to(`user:${targetUserId}`).emit('call:incoming',payload);
      res.status(201).json({call:call.rows[0],targetUserId});
    } catch(error){await client.query('ROLLBACK');throw error;}
    finally{client.release();}
  }catch(e){next(e);}
}
export async function acceptCall(req,res,next) {
  try {
    const {rows}=await query(
      `UPDATE calls c SET status='active'
       WHERE c.id=$1 AND c.status='ringing' AND c.created_by<>$2
       AND EXISTS(SELECT 1 FROM call_participants cp WHERE cp.call_id=c.id AND cp.user_id=$2)
       RETURNING c.*`,[req.params.id,req.user.id]);
    if(!rows[0])return res.status(404).json({error:'La llamada ya no está disponible.'});
    req.app.get('io').to(`user:${rows[0].created_by}`).emit('call:accepted',{callId:rows[0].id,userId:req.user.id});
    res.json({call:rows[0]});
  }catch(e){next(e);}
}
export async function endCall(req,res,next) {
  try {
    const {rows}=await query(
      `UPDATE calls SET status='ended',ended_at=NOW()
       WHERE id=$1 AND status IN ('ringing','active')
       AND EXISTS(SELECT 1 FROM call_participants cp WHERE cp.call_id=calls.id AND cp.user_id=$2)
       RETURNING id`,[req.params.id,req.user.id]);
    if(!rows[0])return res.status(404).json({error:'Llamada no encontrada.'});
    const {rows:participants}=await query('SELECT user_id FROM call_participants WHERE call_id=$1',[req.params.id]);
    for(const p of participants)req.app.get('io').to(`user:${p.user_id}`).emit('call:ended',{callId:req.params.id});
    res.json({ok:true});
  }catch(e){next(e);}
}
export async function history(req,res,next) {
  try {
    const {rows}=await query(
      `SELECT c.id,c.type,c.status,c.started_at,c.ended_at,c.created_by,
       (SELECT u.display_name FROM call_participants cp JOIN users u ON u.id=cp.user_id
        WHERE cp.call_id=c.id AND cp.user_id<>$1 LIMIT 1) AS other_name
       FROM calls c JOIN call_participants mine ON mine.call_id=c.id
       WHERE mine.user_id=$1 ORDER BY c.started_at DESC LIMIT 50`,[req.user.id]);
    res.json({calls:rows});
  }catch(e){next(e);}
}

// Devuelve servidores ICE de STUN/TURN. La clave de Metered permanece en el servidor.
// Sin claves de Metered se usa el TURN gratuito Open Relay (Metered) con
// credencial temporal generada aquí, en el servidor: sin esto, entre redes
// móviles (CGNAT) la llamada suena y se descuelga pero no pasa ni voz ni vídeo.
function openRelayIceServers() {
  const expiry = Math.floor(Date.now() / 1000) + 6 * 60 * 60; // 6 horas
  const username = `${expiry}:losrisas`;
  const credential = createHmac('sha1', 'openrelayprojectsecret').update(username).digest('base64');
  return [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'turn:staticauth.openrelay.metered.ca:80', username, credential },
    { urls: 'turn:staticauth.openrelay.metered.ca:443', username, credential },
    { urls: 'turn:staticauth.openrelay.metered.ca:80?transport=tcp', username, credential },
    { urls: 'turn:staticauth.openrelay.metered.ca:443?transport=tcp', username, credential },
    { urls: 'turns:staticauth.openrelay.metered.ca:443?transport=tcp', username, credential },
    // Segundo TURN gratuito de reserva (credenciales públicas de Open Relay):
    // si el de credencial temporal no asigna relay en una red, este puede pasar.
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:80?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  ];
}

export async function iceServers(_req,res) {
  const base=[{urls:env.stunServer},...openRelayIceServers()];
  if(env.turnServerUrl) base.push({urls:env.turnServerUrl,username:env.turnServerUsername,credential:env.turnServerPassword});
  if(!env.meteredAppName || !env.meteredCredentialApiKey) {
    return res.json({iceServers:base,relayAvailable:true});
  }
  try {
    const appName=env.meteredAppName.trim();
    if(!/^[a-z0-9-]+$/i.test(appName)) throw new Error('Configuración TURN no válida.');
    const url=new URL(`https://${appName}.metered.live/api/v1/turn/credentials`);
    url.searchParams.set('apiKey',env.meteredCredentialApiKey);
    url.searchParams.set('region','spain');
    const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error(`Metered respondió ${response.status}.`);
    const servers=await response.json();
    if(!Array.isArray(servers) || !servers.some(server=>String(server.urls||'').startsWith('turn'))) throw new Error('Metered no devolvió servidores TURN.');
    return res.json({iceServers:[...base,...servers],relayAvailable:true});
  } catch(error) {
    console.error('No se pudieron obtener credenciales TURN de Metered, se usa Open Relay:',error.message);
    return res.json({iceServers:base,relayAvailable:true});
  }
}
