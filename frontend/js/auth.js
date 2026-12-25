import {api,json,toast} from './api.js';
const form=document.querySelector('#quick-name-form');
const error=document.querySelector('#auth-error');
const forgotButton=document.querySelector('#forgot-pin-btn');
const recoveryPanel=document.querySelector('#pin-recovery-panel');
const recoveryStatus=document.querySelector('#pin-recovery-status');
const newPinForm=document.querySelector('#new-pin-form');
let recovery=null,pollTimer=null;
const selectedName=new URLSearchParams(location.search).get('name');
const nameInput=form?.elements.namedItem('name');
if(nameInput&&selectedName&&!nameInput.value)nameInput.value=selectedName;

form?.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  if(button)button.disabled=true;
  if(error)error.textContent='';
  forgotButton?.classList.add('auth-hidden');
  const data=Object.fromEntries(new FormData(form));
  try{
    await api('/auth/quick-name',json('POST',{name:data.name,pin:data.pin,inviteCode:data.inviteCode}));
    location.replace('/chats.html');
  }catch(err){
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
