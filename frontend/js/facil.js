const page=document.body.dataset.page;
const sections=[['chats','/chats.html','💬','Chats'],['llamadas','/llamadas.html','📞','Llamar'],['recuerdos','/recuerdos.html','📸','Fotos'],['familia','/familia.html','👪','Familia']];

const nav=document.createElement('nav');
nav.className='facil-nav';
nav.setAttribute('aria-label','Secciones');
for(const [key,url,icon,label] of sections){
  const a=document.createElement('a');a.href=url;
  if(key===page)a.setAttribute('aria-current','page');
  a.append(icon);const small=document.createElement('small');small.textContent=label;a.append(small);
  nav.append(a);
}
document.querySelector('#app')?.append(nav);

if(page==='inicio'){
  const main=document.querySelector('.main-content');
  const grid=document.createElement('div');grid.className='facil-home';
  for(const [,url,icon,label] of sections){
    const a=document.createElement('a');a.href=url;
    const span=document.createElement('span');span.textContent=icon;a.append(span,label);
    grid.append(a);
  }
  main?.replaceChildren(grid);
}

// Llamadas: un botón de voz y otro de vídeo por cada familiar.
if(page==='llamadas'){
  const form=document.querySelector('#call-form'),select=document.querySelector('#call-target');
  const list=document.createElement('div');list.className='facil-people';form?.before(list);
  const render=()=>{
    list.replaceChildren(...[...select.options].filter(o=>o.value).map(option=>{
      const card=document.createElement('div');card.className='facil-person';
      const name=document.createElement('strong');name.textContent=option.textContent;
      const row=document.createElement('div');
      for(const [type,label] of [['voice','📞 Llamar'],['video','📹 Vídeo']]){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        button.onclick=()=>{select.value=option.value;form.querySelector('[data-call-type="'+type+'"]').click()};
        row.append(button);
      }
      card.append(name,row);return card;
    }));
  };
  if(form&&select){new MutationObserver(render).observe(select,{childList:true});render();}
}

if(page==='recuerdos'){
  const button=document.querySelector('#memory-form button[type="submit"]');
  if(button)button.textContent='Guardar foto';
}
