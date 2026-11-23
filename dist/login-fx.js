// Fundo animado das telas de login: túnel de estrelas em vórtice (mesmo efeito da abertura).
(()=>{
  const canvas=document.createElement('canvas');canvas.className='login-warp';canvas.setAttribute('aria-hidden','true');
  const aurora=document.createElement('span');aurora.className='login-aurora';aurora.setAttribute('aria-hidden','true');
  document.body.prepend(canvas,aurora);
  const ctx=canvas.getContext&&canvas.getContext('2d');if(!ctx)return;
  const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.5:0.75;
  let w=0,h=0,stars=[];const start=performance.now();
  const spawn=(s,far)=>{s.x=(Math.random()*2-1)*w;s.y=(Math.random()*2-1)*h;s.z=far?w:Math.random()*w;s.pz=s.z;s.hue=148+Math.random()*28;return s;};
  const resize=()=>{const dpr=Math.min(2,window.devicePixelRatio||1);w=innerWidth;h=innerHeight;canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);stars=Array.from({length:Math.min(420,Math.round(w*h/2600))},()=>spawn({},false));};
  resize();addEventListener('resize',resize);
  const frame=now=>{
    if(!document.hidden){
      const t=(now-start)/1000,cx=w/2,cy=h/2,f=w*0.55,speed=w*(0.006+Math.min(t,4)*0.003)*(1+0.3*Math.sin(t*1.3))*calm,twist=t*0.25*calm;
      ctx.fillStyle='rgba(1,6,4,0.30)';ctx.fillRect(0,0,w,h);
      const c=Math.cos(twist),s=Math.sin(twist);
      for(const st of stars){
        st.pz=st.z;st.z-=speed;if(st.z<1){spawn(st,true);continue;}
        const rx=st.x*c-st.y*s,ry=st.x*s+st.y*c,x=cx+rx/st.z*f,y=cy+ry/st.z*f,px=cx+rx/st.pz*f,py=cy+ry/st.pz*f;
        if(x<-50||x>w+50||y<-50||y>h+50){spawn(st,true);continue;}
        const depth=1-st.z/w;ctx.strokeStyle='hsla('+st.hue+',90%,'+(55+depth*25)+'%,'+(0.12+depth*0.8)+')';ctx.lineWidth=0.4+depth*2.4;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
