import {api,json,toast,escapeHtml} from './api.js';

const page=document.body.dataset.page;
let currentUser=null, socket=null, activeChat=null, messagesSeen=new Set();

// A control can be absent on redesigned pages; its absence must never abort page startup.
function safeOn(element,event,handler,options){
  if(element && typeof element.addEventListener==='function') element.addEventListener(event,handler,options);
  return element;
}

async function init(){
  if(page==='login')return;
  try{
    const result=await api('/auth/me');currentUser=result.user;
    const userChip=document.querySelector('#current-user');if(userChip)userChip.textContent=`Hola, ${currentUser.displayName}`;
    document.querySelector('#logout-btn')?.classList.remove('hidden');
    document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!['fundador','administrador'].includes(currentUser.role)));
    document.querySelectorAll('[data-nav]').forEach(el=>el.classList.toggle('active',el.dataset.nav===page));
    applySettings();
    if(window.io){
      socket=window.io();
      socket.on('connect_error',()=>{});
      socket.on('pin:access-request',payload=>{
        if(currentUser?.role!=='fundador')return;
        const message=(payload.displayName||'Un familiar')+' ha olvidado su PIN y pide entrar a Los Risas.';
        window.AndroidBridge?.showNotification('Solicitud de acceso · Los Risas',message,'/admin.html');
        toast(message);
        if(page==='admin')window.dispatchEvent(new CustomEvent('losrisas-pin-request'));
      });
    }
    await loadPage();
  }catch(error){toast(error.message||'No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.');}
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
    const anniversaryList=document.querySelector('#anniversary-list');if(anniversaryList)anniversaryList.innerHTML=anniversaries.memories.length?anniversaries.memories.map(memoryCard).join(''):'<div class="empty-state">Aún no hay un recuerdo de hoy. ¡Hay que crear historias! 💚</div>';
  }catch(error){toast(error.message)}
}
function setText(selector,value){const el=document.querySelector(selector);if(el)el.textContent=value}
async function uploadAttachment(file){if(!file)return null;const form=new FormData();form.append('file',file);const result=await api('/uploads',{method:'POST',body:form});return result.file.id}
function attachmentLink(url,label='Abrir archivo adjunto'){return url?`<p class="attachment-link"><a href="${escapeHtml(url)}" target="_blank" rel="noopener">📎 ${escapeHtml(label)}</a></p>`:''}
function memoryCard(m){return `<article class="memory-card"><div class="memory-icon">📸</div><small>${escapeHtml(m.category||'familia')} ${m.years_ago?`· Hace ${m.years_ago} años`:''}</small><h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.description||'Un recuerdo para guardar.')}</p>${attachmentLink(m.file_url,'Ver recuerdo adjunto')}</article>`}
async function setupChats(){
  const list=document.querySelector('#chat-list');
  const search=document.querySelector('#chat-search');
  const contacts=document.querySelector('#contact-results');
  const layout=document.querySelector('.wa-chat-app');
  const dialog=document.querySelector('#new-chat-dialog');
  const filterButtons=[...document.querySelectorAll('[data-chat-filter]')];
  let chats=[], users=[], activeFilter='all', activeChat=null, messageCache=new Map(), refreshing=false;
  const savedKey='losrisas_saved_chats_v1', readKey='losrisas_chat_read_v1';
  const readState=()=>{try{return JSON.parse(localStorage.getItem(readKey)||'{}')}catch{return {}}};
  const savedState=()=>{try{return JSON.parse(localStorage.getItem(savedKey)||'[]')}catch{return []}};
  const isSaved=id=>savedState().includes(id);
  const initials=name=>String(name||'😄').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
  const chatTitle=c=>{const p=Array.isArray(c.participants)?c.participants:[];return c.type==='direct'?(p[0]?.display_name||p[0]?.username||c.title||'Conversación'):(c.title||p.map(x=>x.display_name||x.username).filter(Boolean).join(', ')||'Grupo familiar')};
  const otherPerson=c=>(Array.isArray(c.participants)?c.participants:[])[0];
  const markRead=id=>{const state=readState();state[id]=new Date().toISOString();localStorage.setItem(readKey,JSON.stringify(state));};
  const isUnread=c=>{if(!c.last_message_at||c.last_sender_id===currentUser.id)return false;const seen=readState()[c.id];return !seen||new Date(c.last_message_at)>new Date(seen)};
  function renderList(){
    const query=(search?.value||'').trim().toLocaleLowerCase('es');
    let visible=chats.filter(c=>{
      const match=!query||chatTitle(c).toLocaleLowerCase('es').includes(query)||(c.last_message||'').toLocaleLowerCase('es').includes(query);
      if(!match)return false;
      if(activeFilter==='groups'&&c.type!=='group')return false;
      if(activeFilter==='saved'&&!isSaved(c.id))return false;
      if(activeFilter==='unread'&&!isUnread(c))return false;
      return true;
    });
    if(list)list.innerHTML=visible.length?visible.map(c=>{
      const title=chatTitle(c), person=otherPerson(c), unread=isUnread(c), saved=isSaved(c.id);
      const time=c.last_message_at?new Date(c.last_message_at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'';
      const preview=c.last_message|| (c.type==='group'?'Grupo creado':'Todavía no hay mensajes');
      return '<div role="button" tabindex="0" class="wa-chat-row '+(activeChat?.id===c.id?'active ':'')+(unread?'is-unread':'')+'" data-chat-id="'+escapeHtml(c.id)+'">'+
        '<span class="wa-avatar">'+(person?.avatar_url?'<img src="'+escapeHtml(person.avatar_url)+'" alt="">':escapeHtml(initials(title)))+'</span>'+
        '<span class="wa-row-copy"><span class="wa-name-line"><strong>'+escapeHtml(title)+'</strong><time>'+escapeHtml(time)+'</time></span>'+
        '<span class="wa-preview-line"><small>'+escapeHtml(preview)+'</small><span class="wa-row-meta">'+'<button type="button" class="wa-star-toggle '+(saved?'is-saved':'')+'" data-save-chat="'+escapeHtml(c.id)+'" aria-label="'+(saved?'Quitar de guardados':'Guardar conversación')+'" title="'+(saved?'Quitar de guardados':'Guardar conversación')+'">'+(saved?'★':'☆')+'</button>'+(unread?'<span class="wa-unread-dot" aria-label="No leído"></span>':'')+'</span></span></span></div>';
    }).join(''):'<div class="wa-empty">'+(activeFilter==='unread'?'No tienes conversaciones sin leer.':activeFilter==='saved'?'Aún no has guardado chats.':activeFilter==='groups'?'Todavía no hay grupos.':'No hay conversaciones que coincidan. Empieza un chat con el botón +.')+'</div>';
    filterButtons.forEach(b=>{const active=b.dataset.chatFilter===activeFilter;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  }
  function showContacts(query){
    if(!contacts)return;
    if(!query){contacts.classList.add('hidden');contacts.innerHTML='';return;}
    const matches=users.filter(u=>u.id!==currentUser.id&&((u.display_name||'').toLocaleLowerCase('es').includes(query)||(u.username||'').toLocaleLowerCase('es').includes(query)));
    contacts.classList.remove('hidden');
    contacts.innerHTML='<h3>Miembros de la familia</h3>'+(matches.length?matches.map(u=>'<button type="button" class="wa-contact-result" data-user-id="'+escapeHtml(u.id)+'"><span class="wa-avatar">'+escapeHtml(initials(u.display_name))+'</span><span><strong>'+escapeHtml(u.display_name)+'</strong><small>@'+escapeHtml(u.username)+'</small></span><span class="wa-start-icon">＋</span></button>').join(''):'<p class="wa-empty">No hay familiares con ese nombre.');
  }
  function renderMessage(m){
    const mine=m.sender_id===currentUser.id;
    const time=new Date(m.created_at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
    const content=m.attachment_url?'<a class="wa-attachment-link" href="'+escapeHtml(m.attachment_url)+'" target="_blank" rel="noopener">📎 Abrir archivo adjunto</a>':'<div class="wa-message-text">'+escapeHtml(m.body)+'</div>';
    return '<article class="wa-bubble '+(mine?'mine':'received')+'" data-message-id="'+escapeHtml(m.id)+'">'+(!mine?'<strong class="wa-sender">'+escapeHtml(m.sender_name||'Familiar')+'</strong>':'')+content+'<small class="wa-message-time">'+escapeHtml(time)+(m.edited_at?' · editado':'')+(mine?' <span class="wa-sent-mark" aria-label="Enviado">✓</span>':'')+'</small>'+(mine?'<button type="button" class="wa-message-menu-btn" aria-label="Opciones del mensaje" aria-expanded="false">⋮</button><div class="wa-message-actions"><button type="button" class="edit-message" data-id="'+escapeHtml(m.id)+'" data-body="'+escapeHtml(m.body)+'">Editar</button><button type="button" class="delete-message" data-id="'+escapeHtml(m.id)+'">Eliminar</button></div>':'')+'</article>';
  }
  async function loadMessages({preserveScroll=false}={}){
    if(!activeChat)return;
    const area=document.querySelector('#message-list');if(!area)return;
    const wasAtBottom=area.scrollHeight-area.scrollTop-area.clientHeight<90;
    const {messages}=await api('/chats/'+encodeURIComponent(activeChat.id)+'/messages');
    messageCache.set(activeChat.id,messages);
    area.innerHTML=messages.map(renderMessage).join('');
    if(!preserveScroll||wasAtBottom)area.scrollTop=area.scrollHeight;
    markRead(activeChat.id);renderList();
  }
  async function openChat(chat){
    if(activeChat&&activeChat.id!==chat.id)socket?.emit('chat:leave',activeChat.id);
    activeChat=chat;
    document.querySelector('#chat-placeholder')?.classList.add('hidden');
    document.querySelector('#conversation')?.classList.remove('hidden');
    layout?.classList.add('chat-open');
    const title=chatTitle(chat),person=otherPerson(chat);
    setText('#conversation-title',title);
    setText('#conversation-subtitle',chat.type==='group'?(chat.participants?.length+' miembros'):(person?.last_seen_at?'Miembro de la familia':'Cuenta familiar'));
    setText('#conversation-avatar',initials(title));
    socket?.emit('chat:join',chat.id);
    renderList();
    await loadMessages();
  }
  async function startDirectChat(userId){
    try{
      const {chat}=await api('/chats',json('POST',{type:'direct',memberIds:[userId]}));
      await refreshChats();
      const actual=chats.find(c=>c.id===chat.id)||chat;
      if(search)search.value='';showContacts('');renderList();await openChat(actual);
    }catch(error){toast(error.message)}
  }
  async function refreshChats(){
    if(refreshing)return;refreshing=true;
    try{const data=await api('/chats');chats=data.chats||[];renderList();}
    catch(error){toast(error.message)}
    finally{refreshing=false;}
  }
  async function hideChat(chat){
    if(!chat||!confirm('¿Ocultar esta conversación de tu lista? No se borrarán los mensajes ni afectará a los demás participantes.'))return;
    try{
      await api('/chats/'+encodeURIComponent(chat.id)+'/hide',json('PATCH',{}));
      socket?.emit('chat:leave',chat.id);
      if(activeChat?.id===chat.id){activeChat=null;layout?.classList.remove('chat-open');document.querySelector('#conversation')?.classList.add('hidden');document.querySelector('#chat-placeholder')?.classList.remove('hidden');}
      document.querySelector('#chat-menu')?.classList.add('hidden');
      await refreshChats();
      toast('Conversación ocultada. Volverá a aparecer cuando recibas un mensaje.');
    }catch(error){toast(error.message)}
  }
  safeOn(list,'keydown',e=>{const row=e.target.closest('[data-chat-id]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const chat=chats.find(c=>c.id===row.dataset.chatId);if(chat)openChat(chat).catch(err=>toast(err.message));}});
  let holdTimer=null,suppressRowClick=false;
  safeOn(list,'pointerdown',e=>{const row=e.target.closest('[data-chat-id]');if(!row||e.target.closest('button'))return;suppressRowClick=false;holdTimer=setTimeout(()=>{const chat=chats.find(c=>c.id===row.dataset.chatId);if(chat){suppressRowClick=true;hideChat(chat);}},650);});
  ['pointerup','pointerleave','pointercancel'].forEach(type=>safeOn(list,type,()=>clearTimeout(holdTimer)));
  safeOn(list,'contextmenu',e=>{const row=e.target.closest('[data-chat-id]');if(!row)return;e.preventDefault();const chat=chats.find(c=>c.id===row.dataset.chatId);if(chat)hideChat(chat);});
  safeOn(list,'click',e=>{if(suppressRowClick){suppressRowClick=false;e.preventDefault();return;}const save=e.target.closest('[data-save-chat]');if(save){e.stopPropagation();const id=save.dataset.saveChat,values=savedState(),next=values.includes(id)?values.filter(x=>x!==id):[...values,id];localStorage.setItem(savedKey,JSON.stringify(next));renderList();toast(next.includes(id)?'Conversación guardada en este móvil':'Conversación quitada de guardados');return;}const row=e.target.closest('[data-chat-id]');if(row){const chat=chats.find(c=>c.id===row.dataset.chatId);if(chat)openChat(chat).catch(err=>toast(err.message));}});
  safeOn(contacts,'click',e=>{const row=e.target.closest('[data-user-id]');if(row)startDirectChat(row.dataset.userId);});
  safeOn(search,'input',()=>{const q=search.value.trim().toLocaleLowerCase('es');renderList();showContacts(q);});
  filterButtons.forEach(b=>safeOn(b,'click',()=>{activeFilter=b.dataset.chatFilter;renderList();}));
  safeOn(document.querySelector('#back-to-chats'),'click',()=>{layout?.classList.remove('chat-open');document.querySelector('#message-input')?.blur();});
  safeOn(document.querySelector('#emoji-btn'),'click',()=>{const input=document.querySelector('#message-input');if(input){input.value+=' 😊';input.focus();}});
  safeOn(document.querySelector('#message-form'),'submit',async e=>{
    e.preventDefault();if(!activeChat)return;
    const input=document.querySelector('#message-input'),fileInput=document.querySelector('#message-file');if(!input)return;
    const body=input.value.trim(),file=fileInput?.files?.[0];
    if(!body&&!file)return;
    const submit=e.currentTarget.querySelector('[type=submit]');submit.disabled=true;
    try{const fileId=await uploadAttachment(file);const {message}=await api('/chats/'+encodeURIComponent(activeChat.id)+'/messages',json('POST',{body,fileId}));input.value='';if(fileInput)fileInput.value='';await loadMessages();await refreshChats();}
    catch(err){toast(err.message)}
    finally{submit.disabled=false;input.focus({preventScroll:true});}
  });
  const messageList=document.querySelector('#message-list');
  let messageHoldTimer=null;
  safeOn(messageList,'pointerdown',e=>{const bubble=e.target.closest('.wa-bubble.mine');if(!bubble)return;messageHoldTimer=setTimeout(()=>bubble.classList.add('actions-open'),550);});
  ['pointerup','pointerleave','pointercancel'].forEach(type=>safeOn(messageList,type,()=>clearTimeout(messageHoldTimer)));
  safeOn(messageList,'contextmenu',e=>{const bubble=e.target.closest('.wa-bubble.mine');if(!bubble)return;e.preventDefault();bubble.classList.toggle('actions-open');});
  safeOn(messageList,'click',async e=>{
    const menu=e.target.closest('.wa-message-menu-btn');
    if(menu){const bubble=menu.closest('.wa-bubble');bubble.classList.toggle('actions-open');menu.setAttribute('aria-expanded',String(bubble.classList.contains('actions-open')));return;}
    const edit=e.target.closest('.edit-message'),del=e.target.closest('.delete-message');
    try{if(edit){const body=prompt('Editar mensaje:',edit.dataset.body);if(body?.trim())await api('/messages/'+edit.dataset.id,json('PATCH',{body}));}
      if(del&&confirm('¿Borrar este mensaje?'))await api('/messages/'+del.dataset.id,{method:'DELETE'});
      if(edit||del)await loadMessages();
    }catch(err){toast(err.message)}
  });
  safeOn(document.querySelector('#refresh-messages'),'click',()=>loadMessages().catch(e=>toast(e.message)));
  const chatMenu=document.querySelector('#chat-menu'),chatMenuButton=document.querySelector('#chat-menu-btn');
  safeOn(chatMenuButton,'click',()=>{if(!chatMenu)return;const open=chatMenu.classList.toggle('hidden')===false;chatMenuButton.setAttribute('aria-expanded',String(open));});
  safeOn(document.querySelector('#hide-chat-btn'),'click',()=>hideChat(activeChat));
  safeOn(document,'click',e=>{if(!e.target.closest('#chat-menu')&&!e.target.closest('#chat-menu-btn')){chatMenu?.classList.add('hidden');chatMenuButton?.setAttribute('aria-expanded','false');}});
  safeOn(document.querySelector('#new-chat-btn'),'click',async()=>{
    try{users=(await api('/users')).users||[];const members=document.querySelector('#chat-members');if(members)members.innerHTML=users.filter(u=>u.id!==currentUser.id).map(u=>'<option value="'+escapeHtml(u.id)+'">'+escapeHtml(u.display_name)+' (@'+escapeHtml(u.username)+')</option>').join('');if(dialog?.showModal)dialog.showModal();else toast('El formulario de nuevo chat no está disponible en esta pantalla.');}
    catch(error){toast(error.message)}
  });
  safeOn(document.querySelector('#new-chat-type'),'change',e=>document.querySelector('#new-chat-title-label')?.classList.toggle('hidden',e.target.value!=='group'));
  safeOn(document.querySelector('#new-chat-form'),'submit',async e=>{
    e.preventDefault();const type=document.querySelector('#new-chat-type')?.value||'direct',members=document.querySelector('#chat-members');const memberIds=[...(members?.selectedOptions||[])].map(o=>o.value);
    try{if(type==='direct'&&memberIds.length!==1)throw new Error('Selecciona exactamente un familiar para un chat individual.');if(type==='group'&&!memberIds.length)throw new Error('Selecciona al menos un familiar para el grupo.');
      const {chat}=await api('/chats',json('POST',{type,title:new FormData(e.currentTarget).get('title'),memberIds}));dialog?.close();await refreshChats();const actual=chats.find(c=>c.id===chat.id)||chat;await openChat(actual);
    }catch(err){toast(err.message)}
  });
  document.querySelectorAll('[data-close-dialog]').forEach(b=>safeOn(b,'click',()=>b.closest('dialog')?.close()));
  safeOn(document.querySelector('#chat-list'),'click',e=>{
    const row=e.target.closest('[data-chat-id]');if(row&&e.target.closest('.wa-row-meta')){e.preventDefault();}
  });
  socket?.on('message:new',message=>{
    if(message.sender_id!==currentUser.id){
      const bridge=window.AndroidBridge;
      if(bridge?.showNotification)bridge.showNotification('Nuevo mensaje · Los Risas',message.body||('Mensaje de '+(message.sender_name||'un familiar')),'/chats.html');
      if(bridge?.playToneAndVibrate&&localStorage.getItem('losrisas_sound')!=='off')bridge.playToneAndVibrate();
    }
    if(activeChat?.id===message.chat_id){loadMessages({preserveScroll:true}).catch(()=>{});}
    else{const item=chats.find(c=>c.id===message.chat_id);if(item){item.last_message=message.body;item.last_message_at=message.created_at;item.last_sender_id=message.sender_id;}refreshChats();}
  });
  socket?.on('message:updated',message=>{if(activeChat?.id===message.chat_id)loadMessages({preserveScroll:true}).catch(()=>{});refreshChats();});
  socket?.on('message:deleted',()=>{if(activeChat)loadMessages({preserveScroll:true}).catch(()=>{});refreshChats();});
  safeOn(document,'keydown',e=>{if(e.key==='Escape'&&layout?.classList.contains('chat-open'))layout.classList.remove('chat-open');});
  try{users=(await api('/users')).users||[];}catch{}
  await refreshChats();
}
async function setupStates(){
  const list=document.querySelector('#states-list');if(!list){try{await api('/states')}catch{}return;}
  async function refresh(){const {states}=await api('/states');list.innerHTML=states.length?states.map(s=>`<article class="state-card"><small>${escapeHtml(s.display_name)} · ${new Date(s.created_at).toLocaleString('es-ES')}</small><h3>${s.kind==='photo'?'📷 Foto':s.kind==='video'?'🎬 Vídeo':s.kind==='music'?'🎵 Audio':'✨ Momento'}</h3><p>${escapeHtml(s.body||'')}</p>${attachmentLink(s.file_url,'Ver momento adjunto')}</article>`).join(''):'<div class="empty-state">No hay momentos recientes.</div>'}
  safeOn(document.querySelector('#state-form'),'submit',async e=>{e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));const file=form.querySelector('[name=attachment]').files[0];delete data.attachment;try{data.fileId=await uploadAttachment(file);await api('/states',json('POST',data));form.reset();toast('Momento compartido');refresh()}catch(err){toast(err.message)}});
  await refresh();
}
async function setupMemories(){
  const list=document.querySelector('#memory-list');if(!list)return;
  async function refresh(){const {memories}=await api('/memories');list.innerHTML=memories.length?memories.map(memoryCard).join(''):'<div class="empty-state">El álbum está esperando su primera historia. 💚</div>'}
  safeOn(document.querySelector('#memory-form'),'submit',async e=>{e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));const file=form.querySelector('[name=attachment]').files[0];delete data.attachment;if(data.takenAt)data.takenAt=new Date(`${data.takenAt}T12:00:00`).toISOString();try{data.fileId=await uploadAttachment(file);await api('/memories',json('POST',data));form.reset();toast('Recuerdo guardado');refresh()}catch(err){toast(err.message)}});
  safeOn(document.querySelector('#lola-form'),'submit',async e=>{e.preventDefault();const q=new FormData(e.currentTarget).get('q');try{const result=await api(`/lola/search?q=${encodeURIComponent(q)}`);document.querySelector('#lola-results').innerHTML=`<p>${escapeHtml(result.answer)}</p>${result.results.map(memoryCard).join('')}`||'<p>No he encontrado nada.</p>'}catch(err){toast(err.message)}});
  await refresh();
}
async function setupFamily(){
  const list=document.querySelector('#family-list');if(!list)return;
  async function refresh(){
    try{
      const {members}=await api('/family');
      list.innerHTML=members.length?members.map(m=>'<article class="family-card"><div class="family-avatar">'+(m.role==='infantil'?'🧒':m.role==='fundador'?'👑':'🙂')+'</div><h3>'+escapeHtml(m.display_name)+'</h3><small>@'+escapeHtml(m.username)+' · '+escapeHtml(m.role)+'</small>'+(m.phone?'<p class="tiny">📞 '+escapeHtml(m.phone)+'</p>':'')+'<a class="button button-secondary" href="/chats.html">Conversaciones</a></article>').join(''):'<div class="empty-state">Aún no hay familiares registrados. Invita a alguien para que aparezca aquí como contacto.</div>';
    }catch(err){toast(err.message)}
  }
  const dialog=document.querySelector('#invite-dialog');
  safeOn(document.querySelector('#invite-btn'),'click',()=>dialog?.showModal?.());
  safeOn(document.querySelector('#invite-form'),'submit',async e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.currentTarget));
    try{
      const result=await api('/invitations',json('POST',data));
      const inviteUrl=location.origin+'/login.html?invite='+encodeURIComponent(result.code);
      const message='¡Hola! Te invito a unirte a nuestra familia en Los Risas. Abre '+inviteUrl+'. El código ya va puesto: escribe tu nombre e inventa un PIN de 4 cifras. La invitación caduca en '+result.expiresInDays+' días.';
      const resultBox=document.querySelector('#invite-result');
      resultBox.replaceChildren();
      const note=document.createElement('p');note.textContent='Código de invitación: '+result.code;
      const url=document.createElement('p');url.className='tiny';url.textContent=inviteUrl;
      const copy=document.createElement('button');copy.type='button';copy.className='button button-secondary full';copy.textContent='Copiar enlace de invitación';
      safeOn(copy,'click',async()=>{try{await navigator.clipboard.writeText(inviteUrl);toast('Enlace copiado. Ya puedes enviarlo.')}catch{toast('Mantén pulsado el enlace para copiarlo.')}});
      const share=document.createElement('button');share.type='button';share.className='button button-primary full';share.textContent='Compartir invitación';
      safeOn(share,'click',async()=>{if(navigator.share){try{await navigator.share({title:'Invitación a Los Risas',text:message,url:inviteUrl})}catch{}}else if(result.phone){const phone=result.phone.replace(/\D/g,'');window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(message),'_blank','noopener')}else{try{await navigator.clipboard.writeText(message);toast('Invitación copiada para compartir.')}catch{toast('Copia el enlace para compartirlo.')}}});
      resultBox.append(note,url,copy,share);
      if(result.phone){const whatsapp=document.createElement('a');whatsapp.className='button button-secondary full';whatsapp.href='https://wa.me/'+result.phone.replace(/\D/g,'')+'?text='+encodeURIComponent(message);whatsapp.target='_blank';whatsapp.rel='noopener';whatsapp.textContent='Enviar directamente por WhatsApp';resultBox.append(whatsapp)}
      toast('Invitación creada');
    }catch(err){toast(err.message)}
  });
  document.querySelectorAll('[data-close-dialog]').forEach(b=>safeOn(b,'click',()=>b.closest('dialog')?.close()));
  await refresh();
}
async function setupAdmin(){
  try{
    const stats=await api('/admin/dashboard');
    const statsRoot=document.querySelector('#admin-stats');
    if(statsRoot)statsRoot.innerHTML=Object.entries({Familia:stats.users,Conversaciones:stats.chats,Mensajes:stats.messages,Recuerdos:stats.memories}).map(([k,v])=>`<article class="stat-card"><strong>${v}</strong><small>${k}</small></article>`).join('');
    const usersResult=await api('/users');
    const users=usersResult.users||[];
    const usersRoot=document.querySelector('#admin-users');
    const isFounder=currentUser.role==='fundador';
    if(usersRoot)usersRoot.innerHTML=users.map(u=>`<article class="surface-card admin-member-card"><strong>${escapeHtml(u.display_name)}</strong><small> @${escapeHtml(u.username)} · ${escapeHtml(u.role)}</small>${isFounder&&u.role!=='fundador'? `<select data-role-user="${u.id}"><option value="familiar">Familiar</option><option value="infantil">Infantil</option><option value="administrador">Administrador</option></select>`:''}${isFounder&&(u.role!=='fundador'||u.id===currentUser.id)?`<button type="button" class="button button-secondary" data-reset-pin-user="${u.id}">Restablecer PIN</button>`:''}</article>`).join('');
    document.querySelectorAll('[data-role-user]').forEach(sel=>{
      sel.value=users.find(u=>u.id===sel.dataset.roleUser)?.role;
      safeOn(sel,'change',async()=>{try{await api(`/users/${sel.dataset.roleUser}/role`,json('PATCH',{role:sel.value}));toast('Rol actualizado')}catch(e){toast(e.message)}});
    });
    if(isFounder){
      let section=document.querySelector('#pin-requests-section');
      if(!section&&statsRoot){section=document.createElement('section');section.id='pin-requests-section';section.className='pin-requests-section';section.innerHTML='<div class="pin-requests-heading"><div><span>🔐 ACCESO FAMILIAR</span><h2>Solicitudes para recuperar el PIN</h2><p>Autoriza a un familiar para que pueda crear un PIN nuevo.</p></div><strong id="pin-request-count">0</strong></div><div id="pin-requests" aria-live="polite"><p class="tiny muted">Cargando solicitudes…</p></div>';statsRoot.before(section);}
      const requestRoot=document.querySelector('#pin-requests');
      const countRoot=document.querySelector('#pin-request-count');
      async function refreshRequests(){
        try{
          const {requests=[]}=await api('/admin/pin-requests');
          if(countRoot)countRoot.textContent=String(requests.length);
          if(requestRoot)requestRoot.innerHTML=requests.length?requests.map(r=>`<article class="pin-request-card"><div><strong>${escapeHtml(r.display_name)}</strong><small>@${escapeHtml(r.username)} · ${new Date(r.created_at).toLocaleString('es-ES')}</small><p>Ha olvidado su PIN y pide entrar a Los Risas.</p></div><div class="pin-request-actions"><button type="button" class="button button-primary" data-approve-pin-request="${r.id}">Autorizar entrada (y permitir nuevo PIN)</button><button type="button" class="button button-secondary" data-reject-pin-request="${r.id}">Rechazar</button></div></article>`).join(''):'<p class="tiny muted">No hay solicitudes pendientes.</p>';
        }catch(error){if(requestRoot)requestRoot.innerHTML='<p class="tiny muted">No se pudieron cargar las solicitudes: '+escapeHtml(error.message)+'</p>';}
      }
      safeOn(requestRoot,'click',async event=>{
        const approve=event.target.closest('[data-approve-pin-request]');
        const reject=event.target.closest('[data-reject-pin-request]');
        if(!approve&&!reject)return;
        const id=(approve||reject).dataset.approvePinRequest||(approve||reject).dataset.rejectPinRequest;
        try{
          await api('/admin/pin-requests/'+encodeURIComponent(id)+(approve?'/approve':'/reject'),json('POST',{}));
          toast(approve?'Acceso autorizado. El familiar ya puede elegir un PIN nuevo.':'Solicitud rechazada.');
          await refreshRequests();
        }catch(error){toast(error.message)}
      });
      safeOn(window,'losrisas-pin-request',refreshRequests);
      await refreshRequests();
      safeOn(usersRoot,'click',async event=>{
        const button=event.target.closest('[data-reset-pin-user]');
        if(!button)return;
        const entered=window.prompt('Escribe el nuevo PIN de 4 cifras. Déjalo vacío para borrar el PIN y obligar a solicitar acceso al Fundador.');
        if(entered===null)return;
        if(entered!==''&&!/^\d{4}$/.test(entered)){toast('El PIN debe tener exactamente 4 cifras.');return;}
        try{
          const result=await api('/admin/users/'+encodeURIComponent(button.dataset.resetPinUser)+'/pin',json('POST',{pin:entered||null}));
          toast(result.hasPin?'PIN actualizado correctamente.':'PIN borrado. El familiar deberá solicitar acceso.');
        }catch(error){toast(error.message)}
      });
    }
  }catch(error){toast(error.message)}
}
let localStream=null,peer=null,activeCall=null,callTarget=null,callType='voice',pendingOffer=null,iceQueue=[],pendingAccepted=false,pendingAcceptedCallId=null,pendingSignals=[];
async function setupCalls(){
  const target=document.querySelector('#call-target');
  const {users}=await api('/users');
  if(target)target.innerHTML=users.filter(u=>u.id!==currentUser.id).map(u=>`<option value="${u.id}">${escapeHtml(u.display_name)}</option>`).join('');
  await refreshCallHistory();
  safeOn(document.querySelector('#call-form'),'click',e=>{if(e.target.matches('[data-call-type]'))document.querySelector('#call-form').dataset.type=e.target.dataset.callType});
  safeOn(document.querySelector('#call-form'),'submit',async e=>{
    e.preventDefault();const type=e.currentTarget.dataset.type||'voice';const user=target.value;if(!user)return;
    try{await startCall(user,type)}catch(err){setText('#call-status',err.message);toast(err.message)}
  });
  safeOn(document.querySelector('#end-call'),'click',endCall);
  safeOn(document.querySelector('#check-connection'),'click',checkConnection);
  socket?.on('call:incoming',payload=>{
    localStorage.setItem('losrisas_pending_call',JSON.stringify({callId:payload.callId,fromUserId:payload.fromUserId,fromName:payload.fromName,type:payload.type}));
    const incomingText=(payload.fromName||'Un familiar')+' te está llamando ('+(payload.type==='video'?'vídeo':'voz')+').';
    if(window.AndroidBridge?.showNotification){
      window.AndroidBridge.showNotification('Llamada entrante · Los Risas',incomingText,'/llamadas.html');
      window.AndroidBridge.startCallToneAndVibrate();
    }
    pendingOffer=payload;
    setText('#call-status',`${payload.fromName||'Un familiar'} te está llamando (${payload.type==='video'?'vídeo':'voz'}).`);
    const status=document.querySelector('#call-status');
    let accept=document.querySelector('#accept-call');
    if(!accept){accept=document.createElement('button');accept.id='accept-call';accept.className='button button-primary';accept.textContent='Aceptar llamada';status.after(accept)}
    accept.classList.remove('hidden');
    accept.onclick=()=>acceptIncoming(payload);
  });
  socket?.on('call:accepted',async payload=>{
    window.AndroidBridge?.stopCallToneAndVibrate();
    if(!activeCall||payload.callId!==activeCall.id){pendingAcceptedCallId=payload.callId;return;}
    if(!peer){pendingAccepted=true;return;}
    await sendCallOffer();
  });
  socket?.on('call:signal',async payload=>{
    if(!activeCall||payload.callId!==activeCall.id)return;
    if(!peer){pendingSignals.push(payload);return;}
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
  try {
    const saved=JSON.parse(localStorage.getItem('losrisas_pending_call')||'null');
    if(saved?.callId){
      pendingOffer=saved;
      setText('#call-status',`${saved.fromName||'Un familiar'} te está llamando (${saved.type==='video'?'vídeo':'voz'}).`);
      const status=document.querySelector('#call-status');
      let accept=document.querySelector('#accept-call');
      if(!accept){accept=document.createElement('button');accept.id='accept-call';accept.className='button button-primary';accept.textContent='Aceptar llamada';status.after(accept)}
      accept.classList.remove('hidden');
      accept.onclick=()=>acceptIncoming(saved);
    }
  } catch {}
}

async function checkConnection(){
  const out=document.querySelector('#connection-check');
  const say=m=>{if(out)out.textContent=m;};
  say('Comprobando si el sonido puede pasar en este móvil…');
  let iceServers=[{urls:'stun:stun.l.google.com:19302'}];
  try{const config=await api('/calls/ice-servers');if(Array.isArray(config.iceServers)&&config.iceServers.length)iceServers=config.iceServers;}catch{ say('No se pudo pedir la configuración de llamada al servidor. Revisa tu conexión y vuelve a intentarlo.'); return; }
  const pc=new RTCPeerConnection({iceServers});
  let relay=false, srflx=false;
  try{
    pc.createDataChannel('check');
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise(resolve=>{
      const timer=setTimeout(resolve,9000);
      pc.onicecandidate=e=>{
        if(!e.candidate){clearTimeout(timer);resolve();return;}
        if(e.candidate.type==='relay')relay=true;
        if(e.candidate.type==='srflx')srflx=true;
      };
    });
  }catch{}
  pc.close();
  if(relay)say('✅ Conexión lista: en este móvil el sonido y el vídeo pueden pasar.');
  else if(srflx)say('⚠️ Este móvil llega a internet, pero el servidor de paso no responde. Prueba con Wi-Fi o vuelve a comprobar en un minuto.');
  else say('❌ Este móvil no consigue salir para llamadas. Prueba con Wi-Fi o con datos y vuelve a comprobar.');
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
  peer=new RTCPeerConnection({iceServers,iceCandidatePoolSize:4});
  try{
    localStream=await navigator.mediaDevices.getUserMedia({
      audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},
      video:callType==='video'?{facingMode:'user'}:false});
  }catch(error){
    if(callType!=='video')throw error;
    // Si la cámara falla, la llamada sigue solo con voz en vez de caerse.
    localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    toast('No se pudo abrir la cámara; llamada solo de voz.');
  }
  localStream.getTracks().forEach(track=>{track.enabled=true;peer.addTrack(track,localStream)});
  const remoteStream=new MediaStream();
  peer.ontrack=e=>{
    const tracks=e.streams&&e.streams[0]?e.streams[0].getTracks():[e.track];
    tracks.forEach(track=>{track.enabled=true;if(!remoteStream.getTracks().includes(track))remoteStream.addTrack(track)});
    const video=document.querySelector('#remote-video');
    if(video){
      video.srcObject=remoteStream;video.muted=false;video.volume=1;
      video.setAttribute('playsinline','');video.classList.add('video-active');
      const play=()=>video.play().catch(()=>{});
      play();video.addEventListener('loadedmetadata',play,{once:true});
      document.addEventListener('click',play,{once:true});
    }
    setText('#call-status','Llamada en curso.');
  };
  let iceRestarted=false;
  peer.oniceconnectionstatechange=()=>{
    if(!peer)return;
    const state=peer.iceConnectionState;
    if(state==='connected'||state==='completed')setText('#call-status','Llamada en curso.');
    else if(state==='checking'){setText('#call-status','Conectando sonido y vídeo…');setTimeout(()=>{if(peer&&peer.iceConnectionState==='checking')setText('#call-status','Sigue conectando… Si no pasa de aquí, cuelga, cierra y reabre la app en los dos móviles y pulsa «Comprobar conexión».');},15000);}
    else if(state==='disconnected')setText('#call-status','Conexión floja, intentando recuperar…');
    else if(state==='failed'){
      if(!iceRestarted&&callTarget&&activeCall&&activeCall.created_by===currentUser.id){
        iceRestarted=true;setText('#call-status','Reintentando la conexión…');
        peer.createOffer({iceRestart:true}).then(offer=>peer.setLocalDescription(offer))
          .then(()=>socket?.emit('call:signal',{callId:activeCall.id,targetUserId:callTarget,signal:{description:peer.localDescription}}))
          .catch(()=>setText('#call-status','No se pudo conectar el sonido. Cuelga y vuelve a llamar.'));
      }else setText('#call-status','No se pudo conectar el sonido. Cuelga y vuelve a llamar.');
    }
  };
  peer.onicecandidate=e=>{
    if(e.candidate&&activeCall)socket?.emit('call:signal',{callId:activeCall.id,targetUserId,signal:{candidate:e.candidate}});
  };
  const localVideo=document.querySelector('#local-video');if(localVideo){localVideo.srcObject=localStream;localVideo.muted=true;localVideo.setAttribute('playsinline','');localVideo.classList.add('video-active');localVideo.play().catch(()=>{})}
  document.querySelector('#end-call').classList.remove('hidden');
  if(pendingSignals.length){const queued=pendingSignals;pendingSignals=[];for(const payload of queued){try{if(payload.signal.description){await peer.setRemoteDescription(payload.signal.description);if(payload.signal.description.type==='offer'){const answer=await peer.createAnswer();await peer.setLocalDescription(answer);socket.emit('call:signal',{callId:activeCall.id,targetUserId:payload.fromUserId,signal:{description:peer.localDescription}})}for(const candidate of iceQueue)await peer.addIceCandidate(candidate);iceQueue=[]}else if(payload.signal.candidate){const candidate=new RTCIceCandidate(payload.signal.candidate);if(peer.remoteDescription)await peer.addIceCandidate(candidate);else iceQueue.push(candidate)}}catch(error){toast(`Error de conexión: ${error.message}`)}}}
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
  window.AndroidBridge?.startCallToneAndVibrate();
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
    window.AndroidBridge?.stopCallToneAndVibrate();
    localStorage.removeItem('losrisas_pending_call');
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
  window.AndroidBridge?.stopCallToneAndVibrate();
  localStorage.removeItem('losrisas_pending_call');
  peer?.close();peer=null;localStream?.getTracks().forEach(t=>t.stop());localStream=null;
  const localVideo=document.querySelector('#local-video'),remoteVideo=document.querySelector('#remote-video');if(localVideo){localVideo.srcObject=null;localVideo.classList.remove('video-active')}if(remoteVideo){remoteVideo.srcObject=null;remoteVideo.classList.remove('video-active')}
  document.querySelector('#end-call').classList.add('hidden');document.querySelector('#accept-call')?.classList.add('hidden');
  activeCall=null;pendingOffer=null;iceQueue=[];pendingSignals=[];pendingAccepted=false;pendingAcceptedCallId=null;setText('#call-status',message);refreshCallHistory();
}
async function endCall(){
  if(activeCall){try{await api(`/calls/${activeCall.id}/end`,{method:'POST'})}catch{}}
  finishLocalCall('Llamada finalizada.');
}
safeOn(document.querySelector('#logout-btn'),'click',async()=>{try{await api('/auth/logout',{method:'POST'})}catch{}location.href='/login.html'});
document.querySelectorAll('[data-close-dialog]').forEach(b=>safeOn(b,'click',()=>b.closest('dialog')?.close()));
let deferredInstallPrompt=null;
const installButton=document.querySelector('#install-app');
const installedMode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(installButton&&!installedMode)installButton.classList.remove('hidden');
safeOn(window,'beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;});
safeOn(window,'appinstalled',()=>{installButton?.classList.add('hidden');deferredInstallPrompt=null;toast('Los Risas ya está instalada en este móvil.');});
safeOn(installButton,'click',async()=>{
  if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}
  else toast('En Chrome: abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/service-worker.js').catch(()=>{});
init();
