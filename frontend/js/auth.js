import {api,json,toast} from './api.js';
const STATE_KEY='losrisas_account_state';
const $=s=>document.querySelector(s);
const forms={login:$('#login-form'),register:$('#register-form')};
const authError=$('#auth-error');
let deferredInstallPrompt=null;
function activateTab(tab){Object.entries(forms).forEach(([k,f])=>f?.classList.toggle('hidden',k!==tab));document.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.toggle('active',b.dataset.authTab===tab));if(authError)authError.textContent='';}
function openChats(){localStorage.setItem(STATE_KEY,'approved');location.replace('/chats.html');}
const saved=localStorage.getItem('losrisas_username');
const loginUser=$('#login-form [name="username"]');
if(saved&&loginUser)loginUser.value=saved;
$('#remember-username')?.addEventListener('change',e=>{if(!e.target.checked)localStorage.removeItem('losrisas_username');});
document.querySelectorAll('[data-auth-tab]').forEach(b=>b.addEventListener('click',()=>activateTab(b.dataset.authTab)));
document.querySelectorAll('.password-toggle').forEach(b=>b.addEventListener('click',()=>{const i=document.getElementById(b.getAttribute('aria-controls'));const show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Ocultar':'Mostrar';b.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');}));
forms.login?.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(forms.login));try{const r=await api('/auth/login',json('POST',d));if($('#remember-username')?.checked)localStorage.setItem('losrisas_username',String(d.username).trim().toLowerCase());else localStorage.removeItem('losrisas_username');if(r.user?.isApproved===false){throw new Error('Esta cuenta todavía no está habilitada. Contacta con el administrador familiar.');}openChats();}catch(err){authError.textContent=err.message;}});
forms.register?.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(forms.register));d.displayName=d.username;try{const status=await fetch('/api/auth/setup-status',{cache:'no-store'}).then(r=>r.json()).catch(()=>({canCreateFamily:false}));const endpoint=status.canCreateFamily?'/auth/bootstrap':'/auth/register';const r=await api(endpoint,json('POST',d));if(r.user?.isApproved===false)throw new Error('La cuenta necesita habilitación del administrador familiar.');localStorage.setItem('losrisas_username',String(d.username).trim().toLowerCase());openChats();}catch(err){authError.textContent=err.message;}});
(async()=>{try{const r=await fetch('/api/auth/me',{credentials:'include',cache:'no-store'});if(r.ok){const d=await r.json();if(d.user?.isApproved===true)openChats();}}catch{}activateTab('login');})();
const install=$('#install-app');const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(install&&installed)install.classList.add('hidden');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;});
install?.addEventListener('click',async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}else toast('En Chrome, abre el menú ⋮ y elige «Instalar aplicación».');});
window.addEventListener('appinstalled',()=>install?.classList.add('hidden'));
