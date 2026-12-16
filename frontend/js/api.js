// La sesión se guarda únicamente en la cookie HttpOnly lr_access.
export async function api(path,options={}) {
  const headers={...(options.headers||{})};
  if(!(options.body instanceof FormData) && options.body) headers['Content-Type']='application/json';
  const response=await fetch(`/api${path}`,{...options,headers,credentials:'include'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) {
    if(response.status===401 && !location.pathname.endsWith('login.html')) location.href='/login.html';
    if(response.status===403 && data.code==='ACCOUNT_NO_ACCESS' && !location.pathname.endsWith('login.html')) location.href='/login.html?no-access=1';
    if(response.status===403 && data.code==='ACCOUNT_PENDING' && !location.pathname.endsWith('login.html')) location.href='/login.html?pending=1';
    if(response.status===403 && data.code==='PASSWORD_CHANGE_REQUIRED' && !location.pathname.endsWith('cambiar-clave.html')) location.href='/cambiar-clave.html?required=1';
    const error=new Error(data.error||'No se pudo completar la operación.');error.code=data.code;throw error;
  }
  return data;
}
export const json=(method,body)=>({method,body:JSON.stringify(body)});
export function toast(message){const el=document.querySelector('#toast');if(!el)return;el.textContent=message;el.classList.add('show');clearTimeout(window.__toastTimer);window.__toastTimer=setTimeout(()=>el.classList.remove('show'),2800)}
export function escapeHtml(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
