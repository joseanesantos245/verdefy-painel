// Pixel-sized rectangles; columns are used only to read legacy layouts.
const ROW_TOLERANCE=40;
const charts=new Set(['funnel','profitHours','hours','products','sources','weekdays']);
export function minimumSize(id){return charts.has(id)?{width:id==='funnel'?260:300,height:id==='funnel'?260:240}:{width:145,height:120};}
export function pixelSize(item,width,height,containerWidth){const min=minimumSize(item.id);return {width:Math.round(Math.max(Math.min(min.width,containerWidth),Math.min(containerWidth,width))*10000)/10000,height:Math.round(Math.max(min.height,Math.min(1600,height))*10000)/10000};}
export function widgetSize(item,containerWidth,gap=18,columns=4,rowHeight=130){
 const cols=Math.min(columns,containerWidth<300?1:columns),span=Math.min(cols,item.size||1),legacyWidth=(containerWidth-gap*(cols-1))/cols*span+gap*(span-1),rows=item.rows||(charts.has(item.id)?3:1);
 const size=pixelSize(item,item.width||legacyWidth,item.height||rowHeight*rows+gap*(rows-1),containerWidth);
 // Celular: cards de número mais baixos por padrão (sem espaço vazio embaixo); tamanhos salvos são respeitados.
 if(!item.height&&rowHeight<130&&!charts.has(item.id))size.height=rowHeight*rows+gap*(rows-1);
 return size;
}
export const overlaps=(a,b,gap=0)=>a.x<b.x+b.width+gap-.01&&a.x+a.width+gap>b.x+.01&&a.y<b.y+b.height+gap-.01&&a.y+a.height+gap>b.y+.01;
export function packWidgets(items,containerWidth,{gap=18,columns=4}={}){
 if(!Number.isFinite(containerWidth)||containerWidth<=0)return {items:[],height:0};
 const placed=[];
 for(const item of items){const size=widgetSize(item,containerWidth,gap,columns);let slot;
  slot=findSlot(placed,item.id,size,containerWidth,gap);
  placed.push(slot);
 }
 return {items:placed,height:Math.max(0,...placed.map(r=>r.y+r.height))};
}
export function moveWidget(items,id,targetId){const from=items.findIndex(i=>i.id===id),to=items.findIndex(i=>i.id===targetId);if(from<0||to<0||from===to)return false;const [item]=items.splice(from,1);items.splice(to,0,item);return true;}
// Posição na ordem de leitura onde o card arrastado deve entrar, a partir do ponto do ponteiro (inclui espaços vazios).
export function dropIndex(items,positions,id,x,y){
 const others=items.filter(i=>i.id!==id);
 for(let i=0;i<others.length;i++){const p=positions.get(others[i].id);if(!p)continue;
  const sameRow=y>=p.y-ROW_TOLERANCE/2&&y<=p.y+p.height;
  if(sameRow?x<p.x+p.width/2:p.y>y)return i;}
 return others.length;
}
export function placeAt(items,id,index){const from=items.findIndex(i=>i.id===id);if(from<0)return false;const others=items.filter(i=>i.id!==id);const next=[...others.slice(0,index),items[from],...others.slice(index)];if(next.every((v,i)=>v===items[i]))return false;items.splice(0,items.length,...next);return true;}
// Primeira vaga livre (de cima para baixo, da esquerda para a direita) para um card sem posição salva.
export function findSlot(placed,id,size,containerWidth,gap=18){
 const xs=[0,...placed.map(r=>r.x+r.width+gap)],ys=[0,...placed.map(r=>r.y+r.height+gap)],valid=[];
 for(const y of new Set(ys))for(const x of new Set(xs)){const candidate={id,x,y,...size};if(x+size.width<=containerWidth+.1&&!placed.some(r=>overlaps(candidate,r,gap)))valid.push(candidate);}
 if(!valid.length)return {id,x:0,y:Math.max(0,...placed.map(r=>r.y+r.height+gap)),...size};
 // Mesma "linha" quando a diferença de altura é pequena; na vaga escolhida alinha com o card mais baixo da linha.
 const top=Math.min(...valid.map(c=>c.y)),row=valid.filter(c=>c.y<=top+ROW_TOLERANCE),left=Math.min(...row.map(c=>c.x));
 return row.filter(c=>c.x===left).sort((a,b)=>b.y-a.y)[0];
}
// Layout livre: cada card fica na posição salva (x, y). Nada sobe para ocupar espaço vazio.
// Só quando dois cards se sobrepõem o de baixo é empurrado para baixo. "fixed" é o card sendo arrastado/redimensionado, que tem prioridade.
export function arrangeFree(items,containerWidth,{gap=18,columns=4,fixed=null,rowHeight=130}={}){
 if(!Number.isFinite(containerWidth)||containerWidth<=0)return {items:[],height:0};
 const sized=items.map(item=>({item,size:widgetSize(item,containerWidth,gap,columns,rowHeight)})),has=s=>Number.isFinite(s.item.x)&&Number.isFinite(s.item.y);
 const placed=[];
 const put=r=>{for(let moved=true,guard=0;moved&&guard<500;guard++){moved=false;for(const p of placed)if(overlaps(r,p,gap-1)){r.y=p.y+p.height+gap;moved=true;}}placed.push(r);};
 const positioned=sized.filter(has).sort((a,b)=>(b.item.id===fixed)-(a.item.id===fixed)||a.item.y-b.item.y||a.item.x-b.item.x);
 for(const {item,size} of positioned)put({id:item.id,x:Math.max(0,Math.min(item.x,containerWidth-size.width)),y:Math.max(0,item.y),...size});
 for(const {item,size} of sized.filter(s=>!has(s)))placed.push(findSlot(placed,item.id,size,containerWidth,gap));
 const order=new Map(items.map((x,i)=>[x.id,i]));placed.sort((a,b)=>order.get(a.id)-order.get(b.id));
 return {items:placed,height:Math.max(0,...placed.map(r=>r.y+r.height))};
}
// Ímã: perto (até 14 px) das bordas de outro card ou do painel, encaixa alinhado.
export function snapPosition(others,width,height,x,y,containerWidth,gap=18,distance=24){
 const xs=[0,containerWidth-width],ys=[0];
 for(const o of others){xs.push(o.x,o.x+o.width+gap,o.x+o.width-width,o.x-gap-width);ys.push(o.y,o.y+o.height+gap,o.y+o.height-height,o.y-gap-height);}
 const near=(v,list)=>{let best=Math.round(v),d=distance;for(const c of list){const e=Math.abs(c-v);if(e<d){d=e;best=c;}}return best;};
 let px=Math.max(0,Math.min(containerWidth-width,near(x,xs))),py=Math.max(0,near(y,ys));
 // Se ficou só um pouco por cima de um vizinho, o próprio card desliza para a vaga livre ao lado (não empurra o outro).
 for(let k=0;k<4;k++){const o=others.find(o=>overlaps({x:px,y:py,width,height},o,gap));if(!o)break;
  const moves=[[o.x-gap-width-px,0],[o.x+o.width+gap-px,0],[0,o.y-gap-height-py],[0,o.y+o.height+gap-py]].filter(([dx,dy])=>Math.abs(dx)<=width*.45&&Math.abs(dy)<=height*.45&&px+dx>=0&&px+dx+width<=containerWidth+.1&&py+dy>=0).sort((a,b)=>Math.abs(a[0])+Math.abs(a[1])-Math.abs(b[0])-Math.abs(b[1]));
  if(!moves.length)break;px+=moves[0][0];py+=moves[0][1];}
 return {x:px,y:py};
}
// Onde o card arrastado vai cair: ímã nas bordas dos vizinhos (com linhas-guia), desliza para a vaga livre
// e, se ainda não couber, diminui sozinho (até o tamanho mínimo legível) para caber no espaço.
export function dropTarget(others,item,x,y,containerWidth,gap=18,distance=30){
 const min=minimumSize(item.id);let width=Math.min(item.width,containerWidth),height=item.height;
 const fits=r=>!others.some(o=>overlaps(r,o,gap));
 let {x:px,y:py}=snapPosition(others,width,height,x,y,containerWidth,gap,distance);
 if(!fits({x:px,y:py,width,height})){
  const cx=x+width/2,cy=y+height/2;
  // Largura livre na faixa horizontal do card.
  const rowBlock=others.filter(o=>o.y<py+height+gap&&o.y+o.height+gap>py);
  const left=Math.max(0,...rowBlock.filter(o=>o.x+o.width/2<=cx).map(o=>o.x+o.width+gap)),right=Math.min(containerWidth,...rowBlock.filter(o=>o.x+o.width/2>cx).map(o=>o.x-gap));
  if(right-left>=min.width){const w=Math.min(width,right-left),nx=Math.max(left,Math.min(px,right-w));if(fits({x:nx,y:py,width:w,height})){px=nx;width=w;}}
 }
 if(!fits({x:px,y:py,width,height})){
  const cy=y+height/2,colBlock=others.filter(o=>o.x<px+width+gap&&o.x+o.width+gap>px);
  const top=Math.max(0,...colBlock.filter(o=>o.y+o.height/2<=cy).map(o=>o.y+o.height+gap)),bottom=Math.min(...colBlock.filter(o=>o.y+o.height/2>cy).map(o=>o.y-gap),Infinity);
  if(bottom-top>=min.height){const h=Math.min(height,bottom-top),ny=Math.max(top,Math.min(py,bottom-h));if(fits({x:px,y:ny,width,height:h})){py=ny;height=h;}}
 }
 // Linhas-guia: bordas que ficaram exatamente alinhadas com algum vizinho.
 const guides=[];const near=(a,b)=>Math.abs(a-b)<.5;
 for(const o of others){
  for(const [a,b] of [[px,o.x],[px+width,o.x+o.width],[px,o.x+o.width+gap],[px+width,o.x-gap]])if(near(a,b))guides.push({axis:'x',at:a});
  for(const [a,b] of [[py,o.y],[py+height,o.y+o.height],[py,o.y+o.height+gap],[py+height,o.y-gap]])if(near(a,b))guides.push({axis:'y',at:a});
 }
 const uniq=[...new Map(guides.map(g=>[g.axis+Math.round(g.at),g])).values()];
 return {x:px,y:py,width:Math.round(width*100)/100,height:Math.round(height*100)/100,guides:uniq};
}
