import {api,json,toast} from './api.js';
const form=document.querySelector('#quick-name-form');
const error=document.querySelector('#auth-error');
const forgotButton=document.querySelector('#forgot-pin-btn');
const recoveryPanel=document.querySelector('#pin-recovery-panel');
const recoveryStatus=document.querySelector('#pin-recovery-status');
const newPinForm=document.querySelector('#new-pin-form');
let recovery=null,pollTimer=null;

// Modo fácil: el enlace familiar trae el código y el móvil recuerda el nombre.
const read=key=>{try{return localStorage.getItem(key)||''}catch{return ''}};
const save=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
if(form){
  const params=new URLSearchParams(location.search);
  const code=params.get('codigo')||params.get('invite')||'';
  const savedName=read('losrisas_name');
  const nameInput=form.elements.name,pinInput=form.elements.pin;
  const show=(selector,visible)=>document.querySelector(selector)?.classList.toggle('auth-hidden',!visible);
  form.elements.inviteCode.value=code;
  if(code||savedName)show('#code-field',false);
  if(savedName){
    nameInput.value=savedName;
    show('#name-field',false);show('#not-me-btn',true);show('#hello',true);
    document.querySelector('#hello').textContent='¡Hola, '+savedName+'!';
    pinInput.focus();
  }
  document.querySelector('#not-me-btn')?.addEventListener('click',()=>{
    nameInput.value='';pinInput.value='';
    show('#name-field',true);show('#code-field',!code);show('#not-me-btn',false);show('#hello',false);
    nameInput.focus();
  });
}

form?.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  if(button)button.disabled=true;
  if(error)error.textContent='';
  forgotButton?.classList.add('auth-hidden');
  const data=Object.fromEntries(new FormData(form));
  try{
    await api('/auth/quick-name',json('POST',{name:data.name,pin:data.pin,inviteCode:data.inviteCode}));
    save('losrisas_name',String(data.name).trim());
    location.replace('/');
  }catch(err){
    if(/c[oó]digo de invitaci[oó]n/i.test(err.message||''))document.querySelector('#code-field')?.classList.remove('auth-hidden');
    if(error)error.textContent=err.message||'No se pudo acceder. Comprueba tu nombre y tu PIN.';
    if(/PIN personal|PIN personal|PIN secreto/i.test(err.message||''))forgotButton?.classList.remove('auth-hidden');
    if(button)button.disabled=false;
  }
});

forgotButton?.addEventListener('click',async()=>{
  const name=String(new FormData(form||document.createElement('form')).get('name')||'').trim();
  if(!name){if(error)error.textContent='Escribe primero tu nombre para localizar tu cuenta.';return;}
  forgotButton.disabled=true;
  if(error)error.textContent='';
  try{
    recovery=await api('/auth/pin-access',json('POST',{name}));
    recoveryPanel?.classList.remove('auth-hidden');
    if(recoveryStatus)recoveryStatus.textContent='Solicitud enviada al Fundador. Esperando autorización…';
    if(pollTimer)clearInterval(pollTimer);
    pollTimer=setInterval(checkRecovery,2500);
    await checkRecovery();
  }catch(err){if(error)error.textContent=err.message;forgotButton.disabled=false;}
});

async function checkRecovery(){
  if(!recovery)return;
  try{
    const result=await api('/auth/pin-access/'+encodeURIComponent(recovery.requestId)+'?token='+encodeURIComponent(recovery.token));
    if(result.status==='approved'){
      clearInterval(pollTimer);pollTimer=null;
      if(recoveryStatus)recoveryStatus.textContent='¡Acceso autorizado! Elige ahora tu nuevo PIN secreto.';
      newPinForm?.classList.remove('auth-hidden');
      forgotButton?.classList.add('auth-hidden');
    }else if(result.status==='rejected'||result.status==='expired'||result.status==='completed'){
      clearInterval(pollTimer);pollTimer=null;
      if(recoveryStatus)recoveryStatus.textContent=result.status==='rejected'?'El Fundador ha rechazado la solicitud. Contacta con él para resolverlo.':'La solicitud ha caducado. Puedes volver a solicitar acceso.';
      forgotButton.disabled=false;
    }
  }catch(err){
    clearInterval(pollTimer);pollTimer=null;
    if(recoveryStatus)recoveryStatus.textContent=err.message||'No se pudo consultar la solicitud.';
    forgotButton.disabled=false;
  }
}

newPinForm?.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!recovery)return;
  const button=newPinForm.querySelector('button[type="submit"]');
  if(button)button.disabled=true;
  const pin=new FormData(newPinForm).get('pin');
  try{
    await api('/auth/pin-access/'+encodeURIComponent(recovery.requestId)+'/reset',json('POST',{token:recovery.token,pin}));
    if(recoveryStatus)recoveryStatus.textContent='PIN guardado. Entrando en tus conversaciones…';
    location.replace('/chats.html');
  }catch(err){if(error)error.textContent=err.message;if(button)button.disabled=false;}
});

let deferredInstallPrompt=null;
const installButton=document.querySelector('#install-app');
const installedMode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(installButton&&installedMode)installButton.classList.add('hidden');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;});
installButton?.addEventListener('click',async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}else toast('En Chrome: abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');});
window.addEventListener('appinstalled',()=>installButton?.classList.add('hidden'));
