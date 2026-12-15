import {api,json,toast,escapeHtml} from './api.js';

const page=document.body.dataset.page;
let currentUser=null, socket=null, activeChat=null, messagesSeen=new Set();

async function init(){
  if(page==='login')return;
  try{
    const result=await api('/auth/me');currentUser=result.user;
    document.querySelector('#current-user').textContent=`Hola, ${currentUser.displayName}`;
    document.querySelector('#logout-btn').classList.remove('hidden');
    document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!['fundador','administrador'].includes(currentUser.role)));
    document.querySelectorAll('[data-nav]').forEach(el=>el.classList.toggle('active',el.dataset.nav===page));
    applySettings();
    if(window.io){
      socket=window.io();
      socket.on('connect_error',()=>{});
    }
    await loadPage();
  }catch(error){if(!location.pathname.endsWith('login.html'))location.href='/login.html'}
}
async function applySettings(){
  try{const {settings}=await api('/settings');document.body.classList.toggle('dark-mode',!!settings.darkMode);document.body.classList.toggle('reduce-motion',!!settings.reduceMotion);document.body.classList.toggle('grandma-mode',!!settings.grandmaMode)}catch{}
}
async function loadPage(){
  if(page==='inicio')await loadHome();
  if(page==='chats')await setupChats();
  if(page==='llamadas')await setupCalls();
  if(page==='estados')await setupStates();
  if(page==='recuerdos')await setupMemories();
  if(page==='familia')await setupFamily();
  if(page==='admin')await setupAdmin();
}
async function loadHome(){
  try{
    const [chats,memories,family,anniversaries]=await Promise.all([
      api('/chats'),api('/memories'),api('/family'),api('/memories/anniversaries')
    ]);
    setText('#stat-chats',chats.chats.length);setText('#stat-memories',memories.memories.length);setText('#stat-family',family.members.length);
    document.querySelector('#anniversary-list').innerHTML=anniversaries.memories.length?anniversaries.memories.map(memoryCard).join(''):'<div class="empty-state">Aún no hay un recuerdo de hoy. ¡Hay que crear historias! 💚</div>';
  }catch(error){toast(error.message)}
}
function setText(selector,value){const el=document.querySelector(selector);if(el)el.textContent=value}
async function uploadAttachment(file){if(!file)return null;const form=new FormData();form.append('file',file);const result=await api('/uploads',{method:'POST',body:form});return result.file.id}
function attachmentLink(url,label='Abrir archivo adjunto'){return url?`<p class="attachment-link"><a href="${escapeHtml(url)}" target="_blank" rel="noopener">📎 ${escapeHtml(label)}</a></p>`:''}
function memoryCard(m){return `<article class="memory-card"><div class="memory-icon">📸</div><small>${escapeHtml(m.category||'familia')} ${m.years_ago?`· Hace ${m.years_ago} años`:''}</small><h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.description||'Un recuerdo para guardar.')}</p>${attachmentLink(m.file_url,'Ver recuerdo adjunto')}</article>`}
async function setupChats(){
  const list=document.querySelector('#chat-list');
  let chats=[];
  async function refresh(){
    try{const data=await api('/chats');chats=data.chats;list.innerHTML=chats.length?chats.map(c=>{const people=Array.isArray(c.participants)?c.participants:[];const person=people[0];const title=c.type==='direct'?(person?.display_name||person?.username||c.title||'Conversación'): (c.title||people.map(p=>p.display_name||p.username).filter(Boolean).join(', ')||'Grupo familiar');const subtitle=c.type==='direct'&&person?.username?'@'+person.username:(c.type==='group'?(people.length+' participantes'):'Conversación privada');const initials=String(title).trim().split(' ').filter(Boolean).slice(0,2).map(v=>v[0]||'').join('').toUpperCase();return `<button class="chat-item ${activeChat?.id===c.id?'active':''}" data-chat-id="${c.id}"><span class="chat-avatar">${escapeHtml(initials||'😄')}</span><span class="chat-item-copy"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(subtitle)} · ${escapeHtml(c.last_message||'Todavía no hay mensajes')}</small></span></button>`}).join(''):'<div class="empty-state">Aún no hay chats. ¡Empieza uno!</div>'}
    catch(e){toast(e.message)}
  }
  async function openChat(chat){
    activeChat=chat;document.querySelector('#chat-placeholder').classList.add('hidden');document.querySelector('#conversation').classList.remove('hidden');
    const people=Array.isArray(chat.participants)?chat.participants:[];const person=people[0];const title=chat.type==='direct'?(person?.display_name||person?.username||chat.title||'Conversación'):(chat.title||people.map(p=>p.display_name||p.username).filter(Boolean).join(', ')||'Grupo familiar');setText('#conversation-title',title);setText('#conversation-subtitle',chat.type==='direct'?(person?.username?'@'+person.username:'Conversación privada'):(people.length+' participantes'));
    socket?.emit('chat:join',chat.id);await loadMessages();
    list.querySelectorAll('.chat-item').forEach(el=>el.classList.toggle('active',el.dataset.chatId===chat.id));
  }
  async function loadMessages(){
    if(!activeChat)return;
    const {messages}=await api(`/chats/${activeChat.id}/messages`);
    const area=document.querySelector('#message-list');
    area.innerHTML=messages.map(m=>renderMessage(m)).join('');area.scrollTop=area.scrollHeight;
  }
  function renderMessage(m){
    const mine=m.sender_id===currentUser.id;
    return `<article class="message ${mine?'mine':''}" data-message-id="${m.id}"><strong>${escapeHtml(mine?'Tú':m.sender_name||'Familiar')}</strong><div>${escapeHtml(m.body)}</div>${attachmentLink(m.attachment_url)}<small>${new Date(m.created_at).toLocaleString('es-ES')}${m.edited_at?' · editado':''}</small>${mine?`<button class="text-link edit-message" data-id="${m.id}" data-body="${escapeHtml(m.body)}">Editar</button> <button class="text-link delete-message" data-id="${m.id}">Borrar</button>`:''}</article>`;
  }
  list.addEventListener('click',e=>{const btn=e.target.closest('[data-chat-id]');if(btn){const chat=chats.find(c=>c.id===btn.dataset.chatId);if(chat)openChat(chat)}});
  document.querySelector('#emoji-btn')?.addEventListener('click',()=>{
    const input=document.querySelector('#message-input');
    input.value += ' 😊';
    input.focus();
  });
  document.querySelector('#message-form').addEventListener('submit',async e=>{
    e.preventDefault();if(!activeChat)return;const input=document.querySelector('#message-input');const fileInput=document.querySelector('#message-file');const body=input.value.trim();const file=fileInput?.files?.[0];if(!body&&!file)return;
    try{const fileId=await uploadAttachment(file);await api(`/chats/${activeChat.id}/messages`,json('POST',{body,fileId}));input.value='';if(fileInput)fileInput.value='';await loadMessages()}catch(err){toast(err.message)}
  });
  document.querySelector('#message-list').addEventListener('click',async e=>{
    const edit=e.target.closest('.edit-message'),del=e.target.closest('.delete-message');
    try{
      if(edit){const body=prompt('Editar mensaje:',edit.dataset.body);if(body?.trim())await api(`/messages/${edit.dataset.id}`,json('PATCH',{body}));}
      if(del&&confirm('¿Borrar este mensaje?'))await api(`/messages/${del.dataset.id}`,{method:'DELETE'});
      if(edit||del)await loadMessages();
    }catch(err){toast(err.message)}
  });
  document.querySelector('#refresh-messages').addEventListener('click',()=>loadMessages().catch(e=>toast(e.message)));
  document.querySelector('#chat-search').addEventListener('input',e=>list.querySelectorAll('.chat-item').forEach(el=>el.classList.toggle('hidden',!el.textContent.toLowerCase().includes(e.target.value.toLowerCase()))));
  const dialog=document.querySelector('#new-chat-dialog');
  document.querySelector('#new-chat-btn').addEventListener('click',async()=>{
    const {users}=await api('/users');document.querySelector('#chat-members').innerHTML=users.filter(u=>u.id!==currentUser.id).map(u=>`<option value="${u.id}">${escapeHtml(u.display_name)} (@${escapeHtml(u.username)})</option>`).join('');dialog.showModal();
  });
  document.querySelector('#new-chat-form').addEventListener('submit',async e=>{
    e.preventDefault();const form=new FormData(e.currentTarget);const memberIds=[...document.querySelector('#chat-members').selectedOptions].map(o=>o.value);
    try{const {chat}=await api('/chats',json('POST',{type:form.get('type'),title:form.get('title'),memberIds}));dialog.close();await refresh();await openChat(chat)}catch(err){toast(err.message)}
  });
  document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
  socket?.on('message:new',m=>{if(activeChat?.id===m.chat_id)loadMessages().catch(()=>{});refresh()});
  socket?.on('message:updated',()=>loadMessages().catch(()=>{}));
  socket?.on('message:deleted',()=>loadMessages().catch(()=>{}));
  await refresh();
  // En móvil, abre automáticamente el primer chat disponible para mostrar el cuadro de escritura.
  if (!activeChat && chats.length) await openChat(chats[0]);
}
async function setupStates(){
  const list=document.querySelector('#states-list');
  async function refresh(){const {states}=await api('/states');list.innerHTML=states.length?states.map(s=>`<article class="state-card"><small>${escapeHtml(s.display_name)} · ${new Date(s.created_at).toLocaleString('es-ES')}</small><h3>${s.kind==='photo'?'📷 Foto':s.kind==='video'?'🎬 Vídeo':s.kind==='music'?'🎵 Audio':'✨ Momento'}</h3><p>${escapeHtml(s.body||'')}</p>${attachmentLink(s.file_url,'Ver momento adjunto')}</article>`).join(''):'<div class="empty-state">No hay momentos recientes.</div>'}
  document.querySelector('#state-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));const file=form.querySelector('[name=attachment]').files[0];delete data.attachment;try{data.fileId=await uploadAttachment(file);await api('/states',json('POST',data));form.reset();toast('Momento compartido');refresh()}catch(err){toast(err.message)}});
  await refresh();
}
async function setupMemories(){
  const list=document.querySelector('#memory-list');
  async function refresh(){const {memories}=await api('/memories');list.innerHTML=memories.length?memories.map(memoryCard).join(''):'<div class="empty-state">El álbum está esperando su primera historia. 💚</div>'}
  document.querySelector('#memory-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));const file=form.querySelector('[name=attachment]').files[0];delete data.attachment;if(data.takenAt)data.takenAt=new Date(`${data.takenAt}T12:00:00`).toISOString();try{data.fileId=await uploadAttachment(file);await api('/memories',json('POST',data));form.reset();toast('Recuerdo guardado');refresh()}catch(err){toast(err.message)}});
  document.querySelector('#lola-form').addEventListener('submit',async e=>{e.preventDefault();const q=new FormData(e.currentTarget).get('q');try{const result=await api(`/lola/search?q=${encodeURIComponent(q)}`);document.querySelector('#lola-results').innerHTML=`<p>${escapeHtml(result.answer)}</p>${result.results.map(memoryCard).join('')}`||'<p>No he encontrado nada.</p>'}catch(err){toast(err.message)}});
  await refresh();
}
async function setupFamily(){
  const list=document.querySelector('#family-list');
  async function refresh(){
    try{
      const {members}=await api('/family');
      list.innerHTML=members.length?members.map(m=>'<article class="family-card"><div class="family-avatar">'+(m.role==='infantil'?'🧒':m.role==='fundador'?'👑':'🙂')+'</div><h3>'+escapeHtml(m.display_name)+'</h3><small>@'+escapeHtml(m.username)+' · '+escapeHtml(m.role)+'</small>'+(m.phone?'<p class="tiny">📞 '+escapeHtml(m.phone)+'</p>':'')+'<a class="button button-secondary" href="/chats.html">Conversaciones</a></article>').join(''):'<div class="empty-state">Aún no hay familiares registrados. Invita a alguien para que aparezca aquí como contacto.</div>';
    }catch(err){toast(err.message)}
  }
  const dialog=document.querySelector('#invite-dialog');
  document.querySelector('#invite-btn')?.addEventListener('click',()=>dialog.showModal());
  document.querySelector('#invite-form').addEventListener('submit',async e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.currentTarget));
    try{
      const result=await api('/invitations',json('POST',data));
      const inviteUrl=location.origin+'/login.html?invite='+encodeURIComponent(result.code);
      const message='¡Hola! Te invito a unirte a nuestra familia en Los Risas. Abre '+inviteUrl+'. El código ya aparecerá rellenado. Crea tu propio usuario y contraseña para entrar. La invitación caduca en '+result.expiresInDays+' días.';
      const resultBox=document.querySelector('#invite-result');
      resultBox.replaceChildren();
      const note=document.createElement('p');note.textContent='Código de invitación: '+result.code;
      const url=document.createElement('p');url.className='tiny';url.textContent=inviteUrl;
      const copy=document.createElement('button');copy.type='button';copy.className='button button-secondary full';copy.textContent='Copiar enlace de invitación';
      copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(inviteUrl);toast('Enlace copiado. Ya puedes enviarlo.')}catch{toast('Mantén pulsado el enlace para copiarlo.')}});
      const share=document.createElement('button');share.type='button';share.className='button button-primary full';share.textContent='Compartir invitación';
      share.addEventListener('click',async()=>{if(navigator.share){try{await navigator.share({title:'Invitación a Los Risas',text:message,url:inviteUrl})}catch{}}else if(result.phone){const phone=result.phone.replace(/\D/g,'');window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener')}else{try{await navigator.clipboard.writeText(message);toast('Invitación copiada para compartir.')}catch{toast('Copia el enlace para compartirlo.')}}});
      resultBox.append(note,url,copy,share);
      if(result.phone){const whatsapp=document.createElement('a');whatsapp.className='button button-secondary full';whatsapp.href='https://wa.me/'+result.phone.replace(/\D/g,'')+'?text='+encodeURIComponent(message);whatsapp.target='_blank';whatsapp.rel='noopener';whatsapp.textContent='Enviar directamente por WhatsApp';resultBox.append(whatsapp)}
      toast('Invitación creada');
    }catch(err){toast(err.message)}
  });
  document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
  await refresh();
}
async function setupAdmin(){
  try{
    const stats=await api('/admin/dashboard');
    document.querySelector('#admin-stats').innerHTML=Object.entries({Familia:stats.users,Conversaciones:stats.chats,Mensajes:stats.messages,Recuerdos:stats.memories}).map(([k,v])=>`<article class="stat-card"><strong>${v}</strong><small>${k}</small></article>`).join('');
    const {users}=await api('/users');
    document.querySelector('#admin-users').innerHTML=users.map(u=>`<article class="surface-card"><strong>${escapeHtml(u.display_name)}</strong><small> @${escapeHtml(u.username)} · ${escapeHtml(u.role)}</small>${u.role!=='fundador'&&currentUser.role==='fundador'?`<select data-role-user="${u.id}"><option value="familiar">Familiar</option><option value="infantil">Infantil</option><option value="administrador">Administrador</option></select>`:''}</article>`).join('');
    document.querySelectorAll('[data-role-user]').forEach(sel=>{sel.value=users.find(u=>u.id===sel.dataset.roleUser)?.role;sel.addEventListener('change',async()=>{try{await api(`/users/${sel.dataset.roleUser}/role`,json('PATCH',{role:sel.value}));toast('Rol actualizado')}catch(e){toast(e.message)}})});
  }catch(error){toast(error.message)}
}
let localStream=null,peer=null,activeCall=null,callTarget=null,callType='voice',pendingOffer=null,iceQueue=[],pendingAccepted=false,pendingAcceptedCallId=null;
async function setupCalls(){
  const target=document.querySelector('#call-target');
  const {users}=await api('/users');
  target.innerHTML=users.filter(u=>u.id!==currentUser.id).map(u=>`<option value="${u.id}">${escapeHtml(u.display_name)}</option>`).join('');
  await refreshCallHistory();
  document.querySelector('#call-form').addEventListener('click',e=>{if(e.target.matches('[data-call-type]'))document.querySelector('#call-form').dataset.type=e.target.dataset.callType});
  document.querySelector('#call-form').addEventListener('submit',async e=>{
    e.preventDefault();const type=e.currentTarget.dataset.type||'voice';const user=target.value;if(!user)return;
    try{await startCall(user,type)}catch(err){setText('#call-status',err.message);toast(err.message)}
  });
  document.querySelector('#end-call').addEventListener('click',endCall);
  socket?.on('call:incoming',payload=>{
    pendingOffer=payload;
    setText('#call-status',`${payload.fromName||'Un familiar'} te está llamando (${payload.type==='video'?'vídeo':'voz'}).`);
    const status=document.querySelector('#call-status');
    let accept=document.querySelector('#accept-call');
    if(!accept){accept=document.createElement('button');accept.id='accept-call';accept.className='button button-primary';accept.textContent='Aceptar llamada';status.after(accept)}
    accept.classList.remove('hidden');
    accept.onclick=()=>acceptIncoming(payload);
  });
  socket?.on('call:accepted',async payload=>{
    if(!activeCall||payload.callId!==activeCall.id){pendingAcceptedCallId=payload.callId;return;}
    if(!peer){pendingAccepted=true;return;}
    await sendCallOffer();
  });
  socket?.on('call:signal',async payload=>{
    if(!activeCall||payload.callId!==activeCall.id)return;
    try{
      if(payload.signal.description){
        await peer.setRemoteDescription(payload.signal.description);
        if(payload.signal.description.type==='offer'){
          const answer=await peer.createAnswer();await peer.setLocalDescription(answer);
          socket.emit('call:signal',{callId:activeCall.id,targetUserId:payload.fromUserId,signal:{description:peer.localDescription}});
        }
        for(const candidate of iceQueue)await peer.addIceCandidate(candidate);
        iceQueue=[];
      }else if(payload.signal.candidate){
        const candidate=new RTCIceCandidate(payload.signal.candidate);
        if(peer.remoteDescription)await peer.addIceCandidate(candidate);else iceQueue.push(candidate);
      }
    }catch(error){toast(`Error de conexión: ${error.message}`)}
  });
  socket?.on('call:ended',payload=>{if(activeCall?.id===payload.callId)finishLocalCall('La llamada ha terminado.');});
}
async function refreshCallHistory(){
  try{
    const {calls}=await api('/calls');
    const history=document.querySelector('#call-history');
    history.innerHTML=calls.length?calls.map(c=>`<article class="surface-card"><strong>${c.type==='video'?'📹 Videollamada':'📞 Llamada de voz'}</strong><p>${escapeHtml(c.other_name||'Familiar')} · ${new Date(c.started_at).toLocaleString('es-ES')}</p><small>${escapeHtml(c.status)}</small></article>`).join(''):'<div class="empty-state">Todavía no hay llamadas registradas.</div>';
  }catch(error){toast(error.message)}
}
async function configurePeer(targetUserId){
  let iceServers=[{urls:'stun:stun.l.google.com:19302'}];
  try { const config=await api('/calls/ice-servers'); if(Array.isArray(config.iceServers)&&config.iceServers.length)iceServers=config.iceServers; } catch {}
  peer=new RTCPeerConnection({iceServers});
  localStream=await navigator.mediaDevices.getUserMedia({audio:true,video:callType==='video'});
  localStream.getTracks().forEach(track=>peer.addTrack(track,localStream));
  peer.ontrack=e=>{document.querySelector('#remote-video').srcObject=e.streams[0]};
  peer.onicecandidate=e=>{
    if(e.candidate&&activeCall)socket?.emit('call:signal',{callId:activeCall.id,targetUserId,signal:{candidate:e.candidate}});
  };
  document.querySelector('#local-video').srcObject=localStream;
  document.querySelector('#end-call').classList.remove('hidden');
}
async function sendCallOffer(){
  if(!activeCall||!peer)return;
  try{
    const offer=await peer.createOffer();await peer.setLocalDescription(offer);
    socket?.emit('call:signal',{callId:activeCall.id,targetUserId:callTarget,signal:{description:peer.localDescription}});
  }catch(error){toast(`No se pudo iniciar la llamada: ${error.message}`)}
}
async function startCall(targetUserId,type){
  if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)throw new Error('Este navegador no permite llamadas WebRTC o necesita HTTPS.');
  callType=type;callTarget=targetUserId;pendingAccepted=false;pendingAcceptedCallId=null;
  const {call}=await api('/calls',json('POST',{targetUserId,type}));
  activeCall=call;socket?.emit('call:join',call.id);
  try{
    await configurePeer(targetUserId);
    if(pendingAccepted||pendingAcceptedCallId===call.id){pendingAccepted=false;pendingAcceptedCallId=null;await sendCallOffer();}
    setText('#call-status','Llamando… espera a que respondan.');
    await refreshCallHistory();
  }catch(error){
    try{await api(`/calls/${call.id}/end`,{method:'POST'});}catch{}
    finishLocalCall('No se pudo iniciar la llamada.');
    throw error;
  }
}
async function acceptIncoming(payload){
  try{
    if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)throw new Error('Las llamadas necesitan un navegador compatible y HTTPS.');
    // Prepara el audio/vídeo antes de aceptar para no perder la oferta del otro móvil.
    activeCall={id:payload.callId};callTarget=payload.fromUserId;callType=payload.type;pendingAccepted=false;
    await configurePeer(payload.fromUserId);
    const {call}=await api(`/calls/${payload.callId}/accept`,{method:'POST'});
    activeCall=call;socket?.emit('call:join',call.id);
    const accept=document.querySelector('#accept-call');accept?.classList.add('hidden');
    setText('#call-status','Conectando llamada…');
  }catch(error){
    if(activeCall){try{await api(`/calls/${activeCall.id}/end`,{method:'POST'});}catch{} finishLocalCall('No se pudo aceptar la llamada.');}
    toast(error.message);
  }
}
function finishLocalCall(message){
  peer?.close();peer=null;localStream?.getTracks().forEach(t=>t.stop());localStream=null;
  document.querySelector('#local-video').srcObject=null;document.querySelector('#remote-video').srcObject=null;
  document.querySelector('#end-call').classList.add('hidden');document.querySelector('#accept-call')?.classList.add('hidden');
  activeCall=null;pendingOffer=null;iceQueue=[];pendingAccepted=false;pendingAcceptedCallId=null;setText('#call-status',message);refreshCallHistory();
}
async function endCall(){
  if(activeCall){try{await api(`/calls/${activeCall.id}/end`,{method:'POST'})}catch{}}
  finishLocalCall('Llamada finalizada.');
}
document.querySelector('#logout-btn')?.addEventListener('click',async()=>{try{await api('/auth/logout',{method:'POST'})}catch{}location.href='/login.html'});
document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
let deferredInstallPrompt=null;
const installButton=document.querySelector('#install-app');
const installedMode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(installButton&&!installedMode)installButton.classList.remove('hidden');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;});
window.addEventListener('appinstalled',()=>{installButton?.classList.add('hidden');deferredInstallPrompt=null;toast('Los Risas ya está instalada en este móvil.');});
installButton?.addEventListener('click',async()=>{
  if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}
  else toast('En Chrome: abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/service-worker.js').catch(()=>{});
init();
