import {api,json} from './api.js';
const savedUsername=localStorage.getItem('losrisas_username');
const loginUsername=document.querySelector('#login-form [name="username"]');
const rememberUsername=document.querySelector('#remember-username');
if(savedUsername&&loginUsername)loginUsername.value=savedUsername;
rememberUsername?.addEventListener('change',()=>{if(!rememberUsername.checked)localStorage.removeItem('losrisas_username');});
document.querySelector('.password-toggle')?.addEventListener('click',event=>{const input=document.querySelector('#login-password');const visible=input.type==='password';input.type=visible?'text':'password';event.currentTarget.textContent=visible?'Ocultar':'Mostrar';event.currentTarget.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');});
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
      await api(endpoint,json('POST',data));
      if(kind==='login'&&rememberUsername?.checked)localStorage.setItem('losrisas_username',String(data.username||'').trim().toLowerCase());
      location.replace('/chats.html');
    }catch(error){document.querySelector('#auth-error').textContent=error.message}
  });
}

fetch('/api/auth/setup-status').then(r=>r.json()).then(status=>{if(!status.canCreateFamily){document.querySelector('[data-auth-tab="bootstrap"]')?.remove();forms.bootstrap?.remove();}}).catch(()=>{});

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
