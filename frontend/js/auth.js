import {api,json,toast} from './api.js';
const form=document.querySelector('#quick-name-form');
const error=document.querySelector('#auth-error');
form?.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;error.textContent='';
  const data=Object.fromEntries(new FormData(form));
  try{await api('/auth/quick-name',json('POST',{name:data.name,pin:data.pin}));location.replace('/chats.html');}
  catch(err){error.textContent=err.message||'No se pudo acceder. Comprueba el nombre y el PIN.';button.disabled=false;}
});
let deferredInstallPrompt=null;
const installButton=document.querySelector('#install-app');
const installedMode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(installButton&&installedMode)installButton.classList.add('hidden');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;});
installButton?.addEventListener('click',async()=>{if(deferredInstallPrompt){deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;}else toast('En Chrome: abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');});
window.addEventListener('appinstalled',()=>installButton?.classList.add('hidden'));
