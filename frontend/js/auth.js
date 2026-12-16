import {api,json,toast} from './api.js';
const $=s=>document.querySelector(s);
const forms={login:$('#login-form'),register:$('#register-form')};
const authError=$('#auth-error');
let deferredInstallPrompt=null,registrationOpen=false,founderName='el fundador';
function activateTab(tab){Object.entries(forms).forEach(([k,f])=>f?.classList.toggle('hidden',k!==tab));document.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.toggle('active',b.dataset.authTab===tab));$('#pending-panel')?.classList.add('hidden');if(authError)authError.textContent='';}
function openChats(){location.replace('/chats.html');}
function showPending(user){
  forms.login?.classList.add('hidden');forms.register?.classList.add('hidden');$('#auth-tabs')?.classList.add('hidden');$('#pending-panel')?.classList.remove('hidden');
  $('#pending-title').textContent='¡Listo, '+(user?.displayName||'familia')+'!';
  $('#pending-message').textContent='Tu cuenta está esperando la aprobación de '+founderName+'. Vuelve a entrar más tarde.';
  authError.textContent='';
}
function showNoAccess(){activateTab('login');authError.textContent='Tu cuenta no tiene acceso. Habla con el administrador.';}
const saved=localStorage.getItem('losrisas_username');if(saved&&$('#login-form [name="username"]'))$('#login-form [name="username"]').value=saved;
$('#remember-username')?.addEventListener('change',e=>{if(!e.target.checked)localStorage.removeItem('losrisas_username');});
document.querySelectorAll('[data-auth-tab]').forEach(b=>b.addEventListener('click',()=>activateTab(b.dataset.authTab)));
document.querySelectorAll('.password-toggle').forEach(b=>b.addEventListener('click',()=>{const i=document.getElementById(b.getAttribute('aria-controls'));const show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Ocultar':'Mostrar';b.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');}));
forms.login?.addEventListener('submit',async e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(forms.login));
  try{
    const r=await api('/auth/login',json('POST',d));
    if($('#remember-username')?.checked)localStorage.setItem('losrisas_username',String(d.username).trim().toLowerCase());else localStorage.removeItem('losrisas_username');
    if(r.user?.accountStatus==='pending'){showPending(r.user);return;}
    if(r.user?.accountStatus!=='active'){showNoAccess();return;}
    if(r.user?.forcePasswordChange){location.replace('/cambiar-clave.html?required=1');return;}
    openChats();
  }catch(err){if(err.code==='ACCOUNT_NO_ACCESS')showNoAccess();else authError.textContent=err.message;}
});
forms.register?.addEventListener('submit',async e=>{
  e.preventDefault();if(!registrationOpen){$('#registration-closed').classList.remove('hidden');return;}
  const d=Object.fromEntries(new FormData(forms.register));
  try{
    const r=await api('/auth/register',json('POST',d));
    localStorage.setItem('losrisas_username',String(d.username).trim().toLowerCase());
    showPending(r.user);
  }catch(err){if(err.code==='REGISTRATION_CLOSED'){registrationOpen=false;updateRegistrationUI();}authError.textContent=err.message;}
});
function updateRegistrationUI(){
  $('#register-submit').disabled=!registrationOpen;
  $('#registration-closed').classList.toggle('hidden',registrationOpen);
}
$('#check-approval')?.addEventListener('click',async()=>{
  const b=$('#check-approval');b.disabled=true;b.textContent='Comprobando…';
  try{
    const r=await api('/auth/me');
    if(r.user?.accountStatus==='active'){if(r.user.forcePasswordChange)location.replace('/cambiar-clave.html?required=1');else openChats();}
    else showPending(r.user);
  }catch(err){if(err.code==='ACCOUNT_NO_ACCESS')showNoAccess();else $('#pending-message').textContent='Todavía está pendiente. Vuelve a comprobarlo más tarde.';}
  finally{b.disabled=false;b.textContent='Comprobar ahora';}
});
$('#pending-back')?.addEventListener('click',()=>{activateTab('login');$('#auth-tabs')?.classList.remove('hidden');});
(async()=>{
  try{
    const status=await fetch('/api/auth/setup-status',{cache:'no-store'}).then(r=>r.json());
    registrationOpen=status.registrationOpen===true;founderName=status.founderDisplayName||'el fundador';updateRegistrationUI();
    if(new URLSearchParams(location.search).has('no-access'))showNoAccess();
    const r=await fetch('/api/auth/me',{credentials:'include',cache:'no-store'});
    if(r.ok){const d=await r.json();if(d.user?.accountStatus==='pending')showPending(d.user);else if(d.user?.accountStatus==='active'){if(d.user.forcePasswordChange)location.replace('/cambiar-clave.html?required=1');else openChats();}}
    else activateTab('login');
  }catch{registrationOpen=false;updateRegistrationUI();activateTab('login');}
})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/service-worker.js').catch(()=>{});
const install=$('#install-app');const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(install&&installed)install.classList.add('hidden');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;});
install?.addEventListener('click',async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}else toast('En Chrome, abre el menú ⋮ y elige «Instalar aplicación». En iPhone: Compartir > Añadir a pantalla de inicio.');});
window.addEventListener('appinstalled',()=>install?.classList.add('hidden'));
