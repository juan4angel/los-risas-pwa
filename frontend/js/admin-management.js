import {api,json,toast,escapeHtml} from './api.js';
const root=document.querySelector('#managed-users');
const form=document.querySelector('#create-family-account');
const status=document.querySelector('#managed-users-status');
function render(users){
  if(!root)return;
  root.innerHTML=users.map(u=>`<article class="surface-card admin-member-card">
    <strong>${escapeHtml(u.display_name)}</strong>
    <small>@${escapeHtml(u.username)} · ${escapeHtml(u.role)} · ${u.has_pin?'PIN configurado':'Sin PIN'} · ${u.is_active?'Activa':'Bloqueada'}</small>
    ${u.role==='fundador'?'':`<button class="button button-secondary" type="button" data-set-pin="${u.id}" data-name="${escapeHtml(u.display_name)}">${u.has_pin?'Cambiar PIN':'Asignar PIN'}</button><button class="button ${u.is_active?'button-secondary':'button-primary'}" type="button" data-toggle-account="${u.id}" data-active="${u.is_active?'false':'true'}">${u.is_active?'Bloquear cuenta':'Reactivar cuenta'}</button><button class="button button-danger" type="button" data-delete-account="${u.id}" data-name="${escapeHtml(u.display_name)}">Eliminar usuario</button>`}
  </article>`).join('')||'<p class="muted">Todavía no hay familiares.</p>';
}
async function load(){
  try{
    const {user}=await api('/auth/me');
    const founder=user?.role==='fundador';
    form?.classList.toggle('hidden',!founder);
    root?.closest('section')?.classList.toggle('hidden',!founder);
    if(!founder){if(status)status.textContent='Solo el Superadministrador puede gestionar cuentas.';return;}
    const {users=[]}=await api('/admin/users');render(users);if(status)status.textContent=users.length+' cuentas familiares';
  }
  catch(e){if(status)status.textContent=e.message;toast(e.message);}
}
form?.addEventListener('submit',async e=>{
  e.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;
  const data=Object.fromEntries(new FormData(form));
  try{
    const {user}=await api('/admin/users',json('POST',{name:data.name,pin:data.pin,role:data.role}));
    toast('Cuenta creada para '+user.display_name+'. Comparte su nombre de usuario y PIN de forma privada.');
    form.reset();await load();
  }catch(error){toast(error.message);}
  finally{button.disabled=false;}
});
root?.addEventListener('click',async e=>{
  const pinButton=e.target.closest('[data-set-pin]');
  if(pinButton){
    const pin=prompt('Introduce el nuevo PIN de 4 cifras para '+pinButton.dataset.name+'.');
    if(pin===null)return;
    if(!/^\d{4}$/.test(pin)){toast('El PIN debe tener exactamente 4 cifras.');return;}
    pinButton.disabled=true;
    try{await api('/admin/users/'+encodeURIComponent(pinButton.dataset.setPin)+'/pin',json('POST',{pin}));toast('PIN actualizado para '+pinButton.dataset.name+'.');await load();}
    catch(error){toast(error.message||'No se pudo actualizar el PIN.');pinButton.disabled=false;}
    return;
  }
  const del=e.target.closest('[data-delete-account]');
  if(del){
    const name=del.dataset.name;
    if(!confirm('¿Eliminar definitivamente la cuenta de '+name+'? Se borrarán sus recuerdos y estados personales. Los mensajes compartidos se conservarán. Esta acción no se puede deshacer.'))return;
    del.disabled=true;
    try{await api('/admin/users/'+encodeURIComponent(del.dataset.deleteAccount),{method:'DELETE'});toast('Cuenta de '+name+' eliminada. El historial compartido se conserva.');await load();}
    catch(error){toast(error.message||'No se pudo eliminar la cuenta.');del.disabled=false;}
    return;
  }
  const button=e.target.closest('[data-toggle-account]');if(!button)return;
  const active=button.dataset.active==='true';
  if(!confirm(active?'¿Reactivar esta cuenta familiar?':'¿Bloquear esta cuenta? Sus conversaciones y fotos se conservarán.'))return;
  button.disabled=true;
  try{await api('/admin/users/'+encodeURIComponent(button.dataset.toggleAccount)+'/active',json('PATCH',{active}));toast(active?'Cuenta reactivada.':'Cuenta bloqueada. Los datos se conservan.');await load();}
  catch(error){toast(error.message);button.disabled=false;}
});
load();
