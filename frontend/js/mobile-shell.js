import {api,toast} from './api.js';
const page=document.body.dataset.page;
const paths=[['chats','/chats.html','Chats','💬'],['estados','/estados.html','Momentos','◉'],['llamadas','/llamadas.html','Llamadas','☎']];
const menuItems=[['/','Inicio'],['/familia.html','Familia'],['/perfil.html','Mi perfil'],['/admin.html','Administración','admin'],['/ajustes.html','Ajustes']];
function installShell(){
 const app=document.querySelector('#app');if(!app)return;
 const isMain=['inicio','chats','estados','llamadas'].includes(page);if(!isMain)return;
 const title=page==='chats'?document.querySelector('.wa-chat-titlebar'):null;
 const header=title||(()=>{let h=app.querySelector('.wa-page-header');if(!h){h=document.createElement('header');h.className='wa-page-header';h.innerHTML='<h1>Los Risas</h1>';const layout=app.querySelector('.app-layout');app.insertBefore(h,layout||app.firstChild)}return h})();
 if(page==='chats'){const heading=header.querySelector('h1');if(heading)heading.textContent='Los Risas';const eyebrow=header.querySelector('.eyebrow');if(eyebrow)eyebrow.remove();}
 if(!header.querySelector('.wa-header-actions')){
  const actions=document.createElement('div');actions.className='wa-header-actions';
  if(page==='chats'){const search=document.createElement('button');search.className='wa-menu-button';search.type='button';search.textContent='⌕';search.setAttribute('aria-label','Buscar');search.onclick=()=>document.querySelector('#chat-search')?.focus();actions.append(search)}
  const menu=document.createElement('div');menu.className='wa-menu-wrap';menu.innerHTML='<button class="wa-menu-button" type="button" aria-label="Abrir menú" aria-expanded="false">⋮</button><div class="wa-overflow-menu" hidden></div>';
  const menuButton=menu.querySelector('button'),menuBox=menu.querySelector('.wa-overflow-menu');
  menuItems.forEach(([href,label])=>{const a=document.createElement('a');a.href=href;a.textContent=label;if(href==='/admin.html')a.className='admin-only hidden';menuBox.append(a)});
  const logout=document.createElement('button');logout.type='button';logout.textContent='Cerrar sesión';logout.onclick=async()=>{try{await api('/auth/logout',{method:'POST'})}catch{}location.href='/login.html'};menuBox.append(logout);
  menuButton.onclick=()=>{menuBox.hidden=!menuBox.hidden;menuButton.setAttribute('aria-expanded',String(!menuBox.hidden))};
  document.addEventListener('click',e=>{if(!menu.contains(e.target)){menuBox.hidden=true;menuButton.setAttribute('aria-expanded','false')}});
  actions.append(menu);header.append(actions);
 }
 let nav=document.querySelector('.wa-bottom-nav');if(!nav){nav=document.createElement('nav');nav.className='wa-bottom-nav';nav.setAttribute('aria-label','Secciones principales');paths.forEach(([key,url,label,icon])=>{const a=document.createElement('a');a.href=url;a.dataset.section=key;a.innerHTML='<span class="wa-tab-icon">'+icon+'</span><small>'+label+'</small>';if(key===page)a.setAttribute('aria-current','page');nav.append(a)});app.append(nav)}
 if(page==='chats'){let floating=document.querySelector('.wa-floating-new');if(!floating){floating=document.createElement('button');floating.className='wa-floating-new';floating.type='button';floating.textContent='+';floating.setAttribute('aria-label','Nuevo chat');floating.onclick=async()=>{const dialog=document.querySelector('#new-chat-dialog'),members=document.querySelector('#chat-members');if(!dialog?.showModal){toast('No está disponible el formulario para crear chats.');return;}try{const [people,session]=await Promise.all([api('/users'),api('/auth/me')]);if(members)members.innerHTML=(people.users||[]).filter(u=>u.id!==session.user?.id).map(u=>'<option value="'+esc(u.id)+'">'+esc(u.display_name)+' (@'+esc(u.username)+')</option>').join('');dialog.showModal();}catch(error){toast(error.message||'No se pudieron cargar los familiares.');}};app.append(floating)}}
}
function playTone(kind){if(kind==='Silencio')return;const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=new Ctx(),notes={ 'Clásico Pop':[880,660], 'Nota Suave':[523], 'Campana':[1046,784], 'Doble Toque':[660,880] }[kind]||[880];notes.forEach((f,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=f;gain.gain.setValueAtTime(.0001,ctx.currentTime+i*.16);gain.gain.exponentialRampToValueAtTime(.11,ctx.currentTime+i*.16+.015);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+i*.16+.2);osc.connect(gain);gain.connect(ctx.destination);osc.start(ctx.currentTime+i*.16);osc.stop(ctx.currentTime+i*.16+.22)});setTimeout(()=>ctx.close(),900)}
function applyTheme(){const theme=localStorage.getItem('losrisas_theme')||'dark';document.body.classList.toggle('wa-light',theme==='light');const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='light'?'#ffffff':'#0b141a'}
async function settingsPage(){
 const root=document.querySelector('#settings-root');if(!root)return;
 let user={displayName:'Tu familia',username:''};try{const r=await api('/auth/me');user=r.user}catch{}
 const theme=localStorage.getItem('losrisas_theme')||'dark',sound=localStorage.getItem('losrisas_sound')!=='off',vibrate=localStorage.getItem('losrisas_vibrate')!=='off',tone=localStorage.getItem('losrisas_tone')||'Clásico Pop';
 root.innerHTML='<header class="settings-head"><a href="/chats.html" aria-label="Volver">←</a><h1>Ajustes</h1></header><section class="settings-profile"><div class="settings-avatar">'+(user.displayName||'😄').trim().slice(0,1).toUpperCase()+'</div><div><strong>'+esc(user.displayName||'Familia')+'</strong><small>Cuenta familiar · @'+esc(user.username||'')+'</small></div></section><h2>Chats</h2><section class="settings-card"><label>Tema de la interfaz<select id="setting-theme"><option value="dark" '+(theme==='dark'?'selected':'')+'>Modo oscuro</option><option value="light" '+(theme==='light'?'selected':'')+'>Modo claro / blanco</option></select></label></section><h2>Notificaciones, sonido y vibración</h2><section class="settings-card"><label class="setting-switch">Sonido de mensajes<input id="setting-sound" type="checkbox" '+(sound?'checked':'')+'></label><label class="setting-switch">Vibración<input id="setting-vibrate" type="checkbox" '+(vibrate?'checked':'')+'></label><label>Tono de notificación<select id="setting-tone">'+['Clásico Pop','Nota Suave','Campana','Doble Toque','Silencio'].map(x=>'<option '+(x===tone?'selected':'')+'>'+x+'</option>').join('')+'</select></label><button id="test-tone" class="settings-button">▶ Probar tono</button><p id="notification-state" class="settings-muted"></p><button id="notification-permission" class="settings-button">Activar notificaciones</button></section><h2>Cuenta y familia</h2><section class="settings-card settings-links"><a href="/perfil.html">Mi perfil <span>›</span></a><a href="/familia.html">Familia <span>›</span></a><a href="/">Inicio <span>›</span></a><a href="/admin.html" class="admin-only hidden">Administración <span>›</span></a><button id="settings-logout">Cerrar sesión</button></section>';
 const themeSel=root.querySelector('#setting-theme');themeSel.onchange=()=>{localStorage.setItem('losrisas_theme',themeSel.value);applyTheme()};root.querySelector('#setting-sound').onchange=e=>localStorage.setItem('losrisas_sound',e.target.checked?'on':'off');root.querySelector('#setting-vibrate').onchange=e=>localStorage.setItem('losrisas_vibrate',e.target.checked?'on':'off');root.querySelector('#setting-tone').onchange=e=>{localStorage.setItem('losrisas_tone',e.target.value);if(!window.AndroidBridge)playTone(e.target.value)};root.querySelector('#test-tone').textContent='▶ Probar sonido y vibración';root.querySelector('#test-tone').onclick=()=>{if(window.AndroidBridge?.playToneAndVibrate){window.AndroidBridge.playToneAndVibrate();toast('Prueba de sonido y vibración enviada a Android')}else playTone(root.querySelector('#setting-tone').value)};
 const state=root.querySelector('#notification-state'),btn=root.querySelector('#notification-permission');
 const nativeBridge=!!window.AndroidBridge;
 const refreshPermission=()=>{
  if(nativeBridge){
   const granted=window.AndroidBridge.hasNotificationPermission();
   state.textContent=granted?'Notificaciones nativas activas':'Permiso de notificaciones Android pendiente';
   state.classList.toggle('native-notification-status',granted);
   state.style.color=granted?'#25d366':'#ffb74d';
   btn.textContent=granted?'Permiso Android concedido':'Activar notificaciones Android';
   btn.disabled=granted;
  }else{
   state.textContent='Estado del navegador: '+(!('Notification'in window)?'no compatible':Notification.permission==='granted'?'permitidas':Notification.permission==='denied'?'bloqueadas en el navegador':'pendientes');
   btn.textContent='Activar notificaciones';
  }
 };
 refreshPermission();
 btn.onclick=async()=>{
  if(nativeBridge){window.AndroidBridge.requestNotificationPermission();state.textContent='Solicitud de permiso Android enviada';return;}
  if(!('Notification'in window)){toast('Este navegador no admite notificaciones');return}
  const result=await Notification.requestPermission();refreshPermission();if(result==='granted')toast('Notificaciones activadas')
 };
 window.addEventListener('focus',refreshPermission);
 window.addEventListener('android-notification-permission-changed',refreshPermission);
 document.addEventListener('visibilitychange',refreshPermission);
 root.querySelector('#settings-logout').onclick=async()=>{try{await api('/auth/logout',{method:'POST'})}catch{}location.href='/login.html'};
 try{const r=await api('/auth/me');root.querySelectorAll('.admin-only').forEach(x=>x.classList.toggle('hidden',!['fundador','administrador'].includes(r.user.role)))}catch{}
}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
applyTheme();installShell();
window.__losRisasHandleBack=()=>{
 const page=document.body.dataset.page;
 const menu=document.querySelector('.wa-overflow-menu:not([hidden])');
 if(menu){menu.hidden=true;return true;}
 if(page==='chats'){
  const layout=document.querySelector('.wa-chat-app');
  if(layout?.classList.contains('chat-open')){document.querySelector('#back-to-chats')?.click();return true;}
  return false;
 }
 if(['estados','llamadas','inicio','ajustes','perfil','familia','admin'].includes(page)){location.replace('/chats.html');return true;}
 return false;
};
api('/auth/me').then(r=>document.querySelectorAll('.admin-only').forEach(x=>x.classList.toggle('hidden',!['fundador','administrador'].includes(r.user?.role)))).catch(()=>{});
if(page==='ajustes')settingsPage();
if(page!=='llamadas'&&window.io){const callSocket=window.io();callSocket.on('call:incoming',payload=>{localStorage.setItem('losrisas_pending_call',JSON.stringify({callId:payload.callId,fromUserId:payload.fromUserId,fromName:payload.fromName,type:payload.type}));const who=payload.fromName||'Un familiar';const kind=payload.type==='video'?'videollamada':'llamada de voz';window.AndroidBridge?.showNotification('Llamada entrante · Los Risas',who+' te está llamando ('+kind+').','/llamadas.html');window.AndroidBridge?.startCallToneAndVibrate();});}
if(window.io){const s=window.io();s.on('message:new',m=>{
 const soundOn=localStorage.getItem('losrisas_sound')!=='off',vibrateOn=localStorage.getItem('losrisas_vibrate')!=='off';
 const message=m.body||'Nuevo mensaje familiar',url='/chats.html';
 if(window.AndroidBridge){
  if(document.visibilityState==='hidden')window.AndroidBridge.showNotification('Nuevo mensaje · Los Risas',message,url);
  else if(soundOn||vibrateOn)window.AndroidBridge.playToneAndVibrate();
 }else{
  if(soundOn)playTone(localStorage.getItem('losrisas_tone')||'Clásico Pop');
  if(vibrateOn&&navigator.vibrate)navigator.vibrate([200,100,200]);
  if('Notification'in window&&Notification.permission==='granted'&&document.visibilityState==='hidden')new Notification('Los Risas',{body:message,icon:'/assets/icons/icon-192.png',tag:'lr-'+m.chat_id});
 }
})}
