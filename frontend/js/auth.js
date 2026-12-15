import {api,json} from './api.js';
const forms={login:document.querySelector('#login-form'),register:document.querySelector('#register-form'),bootstrap:document.querySelector('#bootstrap-form')};
document.querySelectorAll('[data-auth-tab]').forEach(button=>button.addEventListener('click',()=>{
  document.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.toggle('active',b===button));
  Object.entries(forms).forEach(([key,form])=>form.classList.toggle('hidden',key!==button.dataset.authTab));
  document.querySelector('#auth-error').textContent='';
}));
for(const [kind,form] of Object.entries(forms)){
  form.addEventListener('submit',async event=>{
    event.preventDefault();const data=Object.fromEntries(new FormData(form));
    try{
      const endpoint=kind==='login'?'/auth/login':kind==='register'?'/auth/register':'/auth/bootstrap';
      await api(endpoint,json('POST',data));location.href='/';
    }catch(error){document.querySelector('#auth-error').textContent=error.message}
  });
}

const inviteCode=new URLSearchParams(location.search).get('invite');
if(inviteCode){
  document.querySelector('[data-auth-tab="register"]')?.click();
  const codeInput=document.querySelector('#register-form [name="code"]');
  if(codeInput)codeInput.value=inviteCode;
}

let deferredInstallPrompt=null;
const installButton=document.querySelector('#install-app');
const installedMode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(installButton&&installedMode)installButton.classList.add('hidden');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;});
installButton?.addEventListener('click',async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}else toast('En Chrome: abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');});
window.addEventListener('appinstalled',()=>installButton?.classList.add('hidden'));
