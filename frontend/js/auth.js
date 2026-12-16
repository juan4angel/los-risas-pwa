import {api,json,toast} from './api.js';

const STATE_KEY='losrisas_account_state';
const $=selector=>document.querySelector(selector);
const forms={
  login:$('#login-form'),
  register:$('#register-form'),
  bootstrap:$('#bootstrap-form')
};
const pendingPanel=$('#approval-pending');
const authTabs=$('.auth-tabs');
const authError=$('#auth-error');
let approvalTimer=null;
let deferredInstallPrompt=null;

function activateTab(tab){
  pendingPanel?.classList.add('hidden');
  authTabs?.classList.remove('hidden');
  Object.entries(forms).forEach(([key,form])=>form?.classList.toggle('hidden',key!==tab));
  document.querySelectorAll('[data-auth-tab]').forEach(button=>button.classList.toggle('active',button.dataset.authTab===tab));
  if(authError)authError.textContent='';
}

function showPending(){
  localStorage.setItem(STATE_KEY,'pending');
  authTabs?.classList.add('hidden');
  Object.values(forms).forEach(form=>form?.classList.add('hidden'));
  pendingPanel?.classList.remove('hidden');
  if(authError)authError.textContent='';
  startApprovalPolling();
}

function openChats(){
  localStorage.setItem(STATE_KEY,'approved');
  if(approvalTimer)clearInterval(approvalTimer);
  location.replace('/chats.html');
}

async function checkApproval(){
  try{
    const response=await fetch('/api/auth/me',{credentials:'include',cache:'no-store'});
    if(!response.ok)return false;
    const data=await response.json();
    if(data.user?.isApproved===true){openChats();return true;}
    showPending();
    return true;
  }catch{return false;}
}

function startApprovalPolling(){
  if(approvalTimer)return;
  approvalTimer=setInterval(async()=>{
    const response=await fetch('/api/auth/me',{credentials:'include',cache:'no-store'}).catch(()=>null);
    if(!response?.ok)return;
    const data=await response.json().catch(()=>({}));
    if(data.user?.isApproved===true)openChats();
  },10000);
}

const savedUsername=localStorage.getItem('losrisas_username');
const loginUsername=$('#login-form [name="username"]');
const rememberUsername=$('#remember-username');
if(savedUsername&&loginUsername)loginUsername.value=savedUsername;
rememberUsername?.addEventListener('change',()=>{if(!rememberUsername.checked)localStorage.removeItem('losrisas_username');});

$('.password-toggle')?.addEventListener('click',event=>{
  const input=$('#login-password');
  const visible=input.type==='password';
  input.type=visible?'text':'password';
  event.currentTarget.textContent=visible?'Ocultar':'Mostrar';
  event.currentTarget.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');
});

document.querySelectorAll('[data-auth-tab]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.authTab)));
$('#pending-login')?.addEventListener('click',()=>activateTab('login'));

for(const [kind,form] of Object.entries(forms)){
  form?.addEventListener('submit',async event=>{
    event.preventDefault();
    const data=Object.fromEntries(new FormData(form));
    try{
      const endpoint=kind==='login'?'/auth/login':kind==='register'?'/auth/register':'/auth/bootstrap';
      const result=await api(endpoint,json('POST',data));
      if(kind==='login'&&rememberUsername?.checked)localStorage.setItem('losrisas_username',String(data.username||'').trim().toLowerCase());
      if(result.user?.isApproved===false){showPending();return;}
      openChats();
    }catch(error){if(authError)authError.textContent=error.message;}
  });
}

fetch('/api/auth/setup-status',{cache:'no-store'}).then(r=>r.json()).then(status=>{
  if(!status.canCreateFamily){document.querySelector('[data-auth-tab="bootstrap"]')?.remove();forms.bootstrap?.remove();}
}).catch(()=>{});

const inviteCode=new URLSearchParams(location.search).get('invite');
if(inviteCode){
  activateTab('register');
  const codeInput=$('#register-form [name="code"]');
  if(codeInput)codeInput.value=inviteCode;
}

(async()=>{
  const hasSession=await checkApproval();
  if(hasSession)return;
  const state=localStorage.getItem(STATE_KEY);
  activateTab(state==='approved'?'login':'register');
  if(state==='pending')$('#auth-error').textContent='Tu solicitud sigue pendiente. Si ya tienes una cuenta, inicia sesión para comprobar su estado.';
})();

const installButton=$('#install-app');
const installedMode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(installButton&&installedMode)installButton.classList.add('hidden');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;});
installButton?.addEventListener('click',async()=>{
  if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}
  else toast('En Chrome: abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');
});
window.addEventListener('appinstalled',()=>installButton?.classList.add('hidden'));
