const page=document.body.dataset.page;
const sections=[['chats','/chats.html','💬','Chats'],['llamadas','/llamadas.html','📞','Llamar'],['recuerdos','/recuerdos.html','📸','Fotos'],['familia','/familia.html','👪','Familia']];

const nav=document.createElement('nav');
nav.className='facil-nav';
nav.setAttribute('aria-label','Secciones');
for(const [key,url,icon,label] of sections){
  const a=document.createElement('a');a.href=url;
  if(key===page)a.setAttribute('aria-current','page');
  a.append(icon);const small=document.createElement('small');small.textContent=label;a.append(small);
  nav.append(a);
}
document.querySelector('#app')?.append(nav);

if(page==='inicio'){
  const main=document.querySelector('.main-content');
  const grid=document.createElement('div');grid.className='facil-home';
  for(const [,url,icon,label] of sections){
    const a=document.createElement('a');a.href=url;
    const span=document.createElement('span');span.textContent=icon;a.append(span,label);
    grid.append(a);
  }
  main?.replaceChildren(grid);
}

// Llamadas: un botón de voz y otro de vídeo por cada familiar.
if(page==='llamadas'){
  const form=document.querySelector('#call-form'),select=document.querySelector('#call-target');
  const list=document.createElement('div');list.className='facil-people';form?.before(list);
  const render=()=>{
    list.replaceChildren(...[...select.options].filter(o=>o.value).map(option=>{
      const card=document.createElement('div');card.className='facil-person';
      const name=document.createElement('strong');name.textContent=option.textContent;
      const row=document.createElement('div');
      for(const [type,label] of [['voice','📞 Llamar'],['video','📹 Vídeo']]){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        button.onclick=()=>{select.value=option.value;form.querySelector('[data-call-type="'+type+'"]').click()};
        row.append(button);
      }
      card.append(name,row);return card;
    }));
  };
  if(form&&select){new MutationObserver(render).observe(select,{childList:true});render();}
}

if(page==='recuerdos'){
  const button=document.querySelector('#memory-form button[type="submit"]');
  if(button)button.textContent='Guardar foto';
}

// Aviso de llamada en cualquier pantalla.
function hideCall(callId){
  const box=document.querySelector('#incoming-call');
  if(box&&(!callId||box.dataset.callId===callId))box.remove();
}
function showCall(call){
  if(page==='llamadas')return;
  hideCall();
  try{localStorage.setItem('losrisas_pending_call',JSON.stringify(call))}catch{}
  const box=document.createElement('div');box.id='incoming-call';box.dataset.callId=call.callId;box.setAttribute('role','alertdialog');
  const text=document.createElement('p');text.textContent='📞 '+(call.fromName||'Un familiar')+' te está llamando';
  const answer=document.createElement('a');answer.href='/llamadas.html';answer.textContent='Contestar';
  const reject=document.createElement('button');reject.type='button';reject.textContent='Rechazar';
  reject.onclick=()=>{
    fetch('/api/calls/'+encodeURIComponent(call.callId)+'/end',{method:'POST',credentials:'include'}).catch(()=>{});
    try{localStorage.removeItem('losrisas_pending_call')}catch{}
    hideCall();
  };
  box.append(text,answer,reject);document.body.append(box);
  navigator.vibrate?.([500,300,500]);
}
if(window.io){
  const socket=window.io();
  socket.on('call:incoming',showCall);
  socket.on('call:ended',({callId})=>{
    try{if(JSON.parse(localStorage.getItem('losrisas_pending_call')||'null')?.callId===callId)localStorage.removeItem('losrisas_pending_call')}catch{}
    hideCall(callId);
  });
}
// Si la app se abre mientras ya está sonando una llamada reciente.
if(page!=='llamadas'){
  Promise.all(['/api/auth/me','/api/calls'].map(url=>fetch(url,{credentials:'include'}).then(r=>r.ok?r.json():null))).then(([me,history])=>{
    const call=history?.calls.find(c=>c.status==='ringing'&&c.created_by!==me?.user.id&&Date.now()-new Date(c.started_at)<60000);
    if(call)showCall({callId:call.id,fromUserId:call.created_by,fromName:call.other_name,type:call.type});
  }).catch(()=>{});
}

// Las fotos del álbum se ven directamente.
const album=document.querySelector('#memory-list');
if(album){
  const showPhotos=()=>album.querySelectorAll('.attachment-link a:not([data-preview])').forEach(link=>{
    link.dataset.preview='1';
    const image=document.createElement('img');image.alt='Foto del recuerdo';image.className='facil-photo';
    image.onerror=()=>image.remove();image.src=link.href;
    link.closest('.memory-card').prepend(image);
  });
  new MutationObserver(showPhotos).observe(album,{childList:true});showPhotos();
}
