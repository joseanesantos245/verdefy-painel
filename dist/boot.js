(()=>{
  const root=document.documentElement,loader=document.getElementById('boot-loader');
  if(!loader||!root.classList.contains('app-booting'))return;
  let done=false;
  // Túnel de estrelas em vórtice desenhado em canvas; para sozinho quando a abertura termina.
  const canvas=loader.querySelector('.boot-warp');
  // A pedido do proprietário a abertura anima sempre; com "reduzir movimento" o túnel fica mais calmo.
  const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.55:1;
  if(canvas&&canvas.getContext){
    const ctx=canvas.getContext('2d'),light=root.dataset.theme==='light';
    let w=0,h=0,stars=[];const start=performance.now();
    const spawn=(s,far)=>{s.x=(Math.random()*2-1)*w;s.y=(Math.random()*2-1)*h;s.z=far?w:Math.random()*w;s.pz=s.z;s.hue=148+Math.random()*28;return s;};
    const resize=()=>{const dpr=Math.min(2,window.devicePixelRatio||1);w=canvas.clientWidth||innerWidth;h=canvas.clientHeight||innerHeight;canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);stars=Array.from({length:Math.min(420,Math.round(w*h/2600))},()=>spawn({},false));};
    resize();window.addEventListener('resize',resize);
    const frame=now=>{
      if(done||!loader.isConnected){window.removeEventListener('resize',resize);return;}
      const t=(now-start)/1000,cx=w/2,cy=h/2,f=w*0.55,speed=w*(0.006+Math.min(t,4)*0.004)*(1+0.35*Math.sin(t*1.7))*calm,twist=t*0.35*calm;
      ctx.fillStyle=light?'rgba(228,243,234,0.32)':'rgba(1,6,4,0.30)';ctx.fillRect(0,0,w,h);
      const c=Math.cos(twist),s=Math.sin(twist);
      for(const st of stars){
        st.pz=st.z;st.z-=speed;
        if(st.z<1){spawn(st,true);continue;}
        const rx=st.x*c-st.y*s,ry=st.x*s+st.y*c;
        const x=cx+rx/st.z*f,y=cy+ry/st.z*f,px=cx+rx/st.pz*f,py=cy+ry/st.pz*f;
        if(x<-50||x>w+50||y<-50||y>h+50){spawn(st,true);continue;}
        const depth=1-st.z/w;
        ctx.strokeStyle='hsla('+st.hue+','+(light?'70%,32%,':'90%,'+(55+depth*25)+'%,')+(0.15+depth*0.85)+')';
        ctx.lineWidth=0.4+depth*2.6;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  const slow=setTimeout(()=>{const status=document.getElementById('boot-status');if(status)status.textContent='Sua conexão está demorando um pouco...';},6000);
  // Logo após o login (cookie de uso único), a abertura fica pelo menos 3 s; nas próximas aberturas segue a velocidade normal.
  const welcome=/(?:^|;\s*)verdefy_welcome=1/.test(document.cookie),bootStart=performance.now();
  if(welcome)document.cookie='verdefy_welcome=; Path=/; Max-Age=0; Secure; SameSite=Lax';
  const finish=()=>{if(done)return;done=true;window.__verdefyBoot={...window.__verdefyBoot,exitAt:Math.round(performance.now()),welcome};clearTimeout(slow);document.removeEventListener('verdefy:boot-ready',finish);requestAnimationFrame(()=>{root.classList.remove('app-booting');loader.classList.add('is-leaving');setTimeout(()=>loader.remove(),520);});};
  // Sempre sai com o painel completo (vendas + Meta) já montado por trás, sem "—" pendentes.
  // Pós-login também exige pelo menos 3 s. Limite de segurança: 10 s (o theme-init ainda libera aos 15 s).
  let shown=false,complete=false,timer=0;const minimum=welcome?3000:0,cap=10000;
  const check=()=>{if(done)return;clearTimeout(timer);const elapsed=performance.now()-bootStart;if(elapsed>=cap)return finish();if(shown&&complete&&elapsed>=minimum)return finish();timer=setTimeout(check,shown&&complete?minimum-elapsed:200);};
  timer=setTimeout(check,cap);
  document.addEventListener('verdefy:data-complete',()=>{complete=true;window.__verdefyBoot={...window.__verdefyBoot,completeAt:Math.round(performance.now())};check();},{once:true});
  document.addEventListener('verdefy:boot-ready',()=>{shown=true;check();},{once:true});
  window.addEventListener('pageshow',event=>{if(event.persisted)finish();});
})();
