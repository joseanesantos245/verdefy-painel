// Pixel-sized rectangles; columns are used only to read legacy layouts.
const ROW_TOLERANCE=40;
const charts=new Set(['funnel','profitHours','hours','products','sources','weekdays']);
export function minimumSize(id){return charts.has(id)?{width:id==='funnel'?260:300,height:id==='funnel'?260:240}:{width:145,height:120};}
export function pixelSize(item,width,height,containerWidth){const min=minimumSize(item.id);return {width:Math.round(Math.max(Math.min(min.width,containerWidth),Math.min(containerWidth,width))*10000)/10000,height:Math.round(Math.max(min.height,Math.min(1600,height))*10000)/10000};}
export function widgetSize(item,containerWidth,gap=18,columns=4){
 const cols=Math.min(columns,containerWidth<300?1:columns),span=Math.min(cols,item.size||1),legacyWidth=(containerWidth-gap*(cols-1))/cols*span+gap*(span-1),rows=item.rows||(charts.has(item.id)?3:1);
 return pixelSize(item,item.width||legacyWidth,item.height||130*rows+gap*(rows-1),containerWidth);
}
export const overlaps=(a,b,gap=0)=>a.x<b.x+b.width+gap-.01&&a.x+a.width+gap>b.x+.01&&a.y<b.y+b.height+gap-.01&&a.y+a.height+gap>b.y+.01;
export function packWidgets(items,containerWidth,{gap=18,columns=4}={}){
 if(!Number.isFinite(containerWidth)||containerWidth<=0)return {items:[],height:0};
 const placed=[];
 for(const item of items){const size=widgetSize(item,containerWidth,gap,columns),xs=[0,...placed.map(r=>r.x+r.width+gap)],ys=[0,...placed.map(r=>r.y+r.height+gap)];let slot;
  const valid=[];
  for(const y of new Set(ys))for(const x of new Set(xs)){const candidate={id:item.id,x,y,...size};if(x+size.width<=containerWidth+.1&&!placed.some(r=>overlaps(candidate,r,gap)))valid.push(candidate);}
  // Mesma "linha" quando a diferença de altura é pequena: assim um card alguns pixels mais alto não deixa buraco à esquerda.
  const top=Math.min(...valid.map(c=>c.y));
  const row=valid.filter(c=>c.y<=top+ROW_TOLERANCE),left=Math.min(...row.map(c=>c.x));
  // Na vaga escolhida, desce até alinhar com o card mais alto da linha (cards da mesma linha ficam no mesmo topo).
  slot=row.filter(c=>c.x===left).sort((a,b)=>b.y-a.y)[0];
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
