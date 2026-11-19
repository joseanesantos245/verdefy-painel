(()=>{
  const root=document.documentElement,loader=document.getElementById('boot-loader');
  if(!loader||!root.classList.contains('app-booting'))return;
  let done=false;
  const slow=setTimeout(()=>{const status=document.getElementById('boot-status');if(status)status.textContent='Sua conexão está demorando um pouco...';},6000);
  const finish=()=>{if(done)return;done=true;clearTimeout(slow);document.removeEventListener('verdefy:boot-ready',finish);requestAnimationFrame(()=>{root.classList.remove('app-booting');loader.classList.add('is-leaving');setTimeout(()=>loader.remove(),240);});};
  document.addEventListener('verdefy:boot-ready',finish,{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)finish();});
})();
