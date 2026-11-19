// Pixel-sized rectangles; columns are used only to read legacy layouts.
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
  for(const y of [...new Set(ys)].sort((a,b)=>a-b)){
   for(const x of [...new Set(xs)].sort((a,b)=>a-b)){
    const candidate={id:item.id,x,y,...size};if(x+size.width>containerWidth+.1||placed.some(r=>overlaps(candidate,r,gap)))continue;slot=candidate;break;
   }if(slot)break;
  }
  placed.push(slot);
 }
 return {items:placed,height:Math.max(0,...placed.map(r=>r.y+r.height))};
}
export function moveWidget(items,id,targetId){const from=items.findIndex(i=>i.id===id),to=items.findIndex(i=>i.id===targetId);if(from<0||to<0||from===to)return false;const [item]=items.splice(from,1);items.splice(to,0,item);return true;}
