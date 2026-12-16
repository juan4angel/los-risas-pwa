import { api, json } from './api.js';
const form=document.querySelector('#profile-form');
function safeOn(element,event,handler,options){if(element&&typeof element.addEventListener==='function')element.addEventListener(event,handler,options);return element;}
const nameInput=document.querySelector('#display-name');
const usernameInput=document.querySelector('#username');
const roleInput=document.querySelector('#role');
const photoInput=document.querySelector('#photo');
const avatar=document.querySelector('#avatar');
const placeholder=document.querySelector('#avatar-placeholder');
const status=document.querySelector('#status');
let avatarFileId=null;
let currentAvatarUrl=null;
function showAvatar(url){
  if(url){avatar.src=url;avatar.hidden=false;placeholder.hidden=true;}
  else{avatar.hidden=true;placeholder.hidden=false;}
}
async function load(){
  try{
    const {user}=await api('/auth/me');
    nameInput.value=user.displayName||'';
    usernameInput.value=user.username||'';
    roleInput.value=({fundador:'Fundador',administrador:'Administrador',familiar:'Familiar',infantil:'Infantil'})[user.role]||user.role;
    currentAvatarUrl=user.avatarUrl||null;
    showAvatar(currentAvatarUrl);
  }catch(error){location.href='/login.html';}
}
safeOn(photoInput,'change',async()=>{
  const file=photoInput.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){status.textContent='Selecciona una imagen válida.';return;}
  if(file.size>50*1024*1024){status.textContent='La foto supera el límite de 50 MB.';return;}
  status.textContent='Subiendo tu foto…';
  try{
    const data=new FormData();data.append('file',file);
    const result=await api('/uploads',{method:'POST',body:data});
    avatarFileId=result.file.id;
    showAvatar(URL.createObjectURL(file));
    status.textContent='Foto cargada. Pulsa «Guardar cambios» para aplicarla a tu perfil.';
  }catch(error){status.textContent=error.message;}
});
safeOn(form,'submit',async event=>{
  event.preventDefault();status.textContent='Guardando…';
  try{
    const body={displayName:nameInput.value.trim()};
    if(avatarFileId)body.avatarFileId=avatarFileId;
    const {user}=await api('/users/me',json('PATCH',body));
    avatarFileId=null;currentAvatarUrl=user.avatarUrl||currentAvatarUrl;
    showAvatar(currentAvatarUrl);
    status.textContent='¡Perfil actualizado correctamente!';
  }catch(error){status.textContent=error.message;}
});
load();
