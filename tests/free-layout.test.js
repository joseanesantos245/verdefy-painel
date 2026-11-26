import test from 'node:test';import assert from 'node:assert/strict';
import {pixelSize,packWidgets,overlaps,moveWidget} from '../dist/modules/free-layout.js';
import {normalizeLayout} from '../dist/modules/dashboard-metrics.js';
test('sizes follow every pixel, preserve independent widths and clamp only readable/container bounds',()=>{
 const item={id:'funnel'};const a=pixelSize(item,530,400,1200),b=pixelSize(item,529,399,1200);assert.equal(a.width-b.width,1);assert.equal(a.height-b.height,1);assert.deepEqual(pixelSize(item,1400,2000,351),{width:351,height:1600});assert.deepEqual(pixelSize(item,10,20,220),{width:220,height:260});
});
test('free rectangles fill available gaps, preserve size when reordered and never overlap',()=>{
 const items=[{id:'revenue',width:413,height:120},{id:'spend',width:317,height:147},{id:'funnel',width:521,height:323},{id:'profit',width:219,height:120}];
 for(const width of [1400,1200,730,351]){const result=packWidgets(items,width);assert.equal(result.items.length,items.length);for(const a of result.items){assert.ok(a.x>=0&&a.x+a.width<=width+.1);assert.ok(a.y+a.height<=result.height+.1);for(const b of result.items)if(a!==b)assert.equal(overlaps(a,b,18),false);}}
 const before=packWidgets(items,1200).items.find(i=>i.id==='funnel');assert.equal(moveWidget(items,'funnel','revenue'),true);const after=packWidgets(items,1200).items.find(i=>i.id==='funnel');assert.equal(before.width,after.width);assert.equal(before.height,after.height);assert.equal(after.x,0);assert.equal(after.y,0);
});
test('legacy layout remains valid and pixel preferences are sanitized without rounding to column spans',()=>{
 const raw=[{id:'funnel',size:2,rows:3,width:521.5,height:323.2},{id:'revenue',size:1,width:-100,height:Infinity}];assert.deepEqual(normalizeLayout(raw),[{id:'funnel',size:2,rows:3,width:521.5,height:323.2},{id:'revenue',size:1}]);const old=packWidgets([{id:'revenue',size:1},{id:'funnel',size:2,rows:3}],1200);assert.equal(old.items[0].width,286.5);assert.equal(old.items[1].width,591);assert.equal(old.items[1].height,426);assert.deepEqual(packWidgets([],0),{items:[],height:0});
});

test('legacy quarter widths fit the container without cumulative tenth-pixel rounding',()=>{const result=packWidgets(['revenue','spend','roi','profit'].map(id=>({id,size:1})),1611);assert.ok(result.items.every(r=>r.y===0));assert.equal(result.items[3].x+result.items[3].width,1611);});

test('a card a few pixels taller does not leave a hole on the next row',()=>{
 const items=[{id:'net',width:250,height:126},...['spend','profit','roi'].map(id=>({id,width:250,height:120})),{id:'revenue',width:250,height:120}];
 const r=packWidgets(items,1100).items.find(i=>i.id==='revenue');assert.equal(r.x,0);assert.ok(r.y<=126+18+1);
});
test('dropping on empty space puts the card in reading order where the pointer is',async()=>{
 const {dropIndex,placeAt}=await import('../dist/modules/free-layout.js');
 const items=['a','b','c','d','e','f'].map(id=>({id,width:250,height:120}));const pos=new Map(packWidgets(items,1100).items.map(p=>[p.id,p]));
 // f está na 2ª linha; soltar no começo da 2ª linha mantém a ordem; soltar no começo da 1ª coloca f primeiro.
 assert.equal(placeAt(items,'f',dropIndex(items,pos,'f',5,5)),true);assert.equal(items[0].id,'f');
 const pos2=new Map(packWidgets(items,1100).items.map(p=>[p.id,p]));assert.equal(placeAt(items,'b',dropIndex(items,pos2,'b',1090,pos2.get('e').y+60)),true);assert.equal(items.at(-1).id,'b');
});

test('free layout: moving a card leaves its spot empty, overlap pushes only the card below',async()=>{
 const {arrangeFree,snapPosition}=await import('../dist/modules/free-layout.js');
 const items=['a','b','c','d'].map(id=>({id,width:250,height:120}));
 // Sem posição salva: igual ao encaixe automático.
 const legacy=arrangeFree(items,1100).items,packed=packWidgets(items,1100).items;assert.deepEqual(legacy.map(p=>[p.x,p.y]),packed.map(p=>[p.x,p.y]));
 const saved=items.map((it,i)=>({...it,x:legacy[i].x,y:legacy[i].y}));
 // "a" vai para baixo: o lugar dele fica vazio e ninguém se mexe.
 saved[0].y=400;const moved=new Map(arrangeFree(saved,1100).items.map(p=>[p.id,p]));
 assert.equal(moved.get('a').y,400);assert.equal(moved.get('b').x,legacy[1].x);assert.equal(moved.get('b').y,0);
 // "a" solto em cima de "c": "a" fica, "c" desce logo abaixo dele.
 saved[0].x=legacy[2].x;saved[0].y=0;const over=new Map(arrangeFree(saved,1100,{fixed:'a'}).items.map(p=>[p.id,p]));
 assert.equal(over.get('a').y,0);assert.equal(over.get('c').y,120+18);assert.equal(over.get('b').y,0);
 // Ímã: 8 px ao lado do vizinho encaixa com o espaçamento certo.
 assert.deepEqual(snapPosition([{x:0,y:0,width:250,height:120}],250,120,260,6,1100),{x:268,y:0});
});
test('magnet: landing slightly over a neighbour slides the card into the free spot',async()=>{
 const {snapPosition}=await import('../dist/modules/free-layout.js');
 const others=[{x:0,y:0,width:250,height:120},{x:536,y:0,width:250,height:120}];
 // Vaga entre os dois é x=268; soltou em x=300 (32 px por cima do vizinho da direita).
 assert.deepEqual(snapPosition(others,250,120,300,4,1100),{x:268,y:0});
});
test('drop into a smaller gap shrinks the card to fit; alignment guides are reported',async()=>{
 const {dropTarget}=await import('../dist/modules/free-layout.js');
 const others=[{id:'a',x:0,y:0,width:250,height:120},{id:'b',x:468,y:0,width:250,height:120}];
 // Vaga entre a e b: 268..450 (182 px). Card de 250 px cai no meio → diminui para 182 e fica alinhado no topo.
 const r=dropTarget(others,{id:'pendingRevenue',width:250,height:120},250,5,1100);
 assert.equal(r.x,268);assert.equal(r.y,0);assert.equal(r.width,182);assert.ok(r.guides.some(g=>g.axis==='y'&&g.at===0));
 // Espaço livre: mantém o tamanho.
 assert.equal(dropTarget(others,{id:'pendingRevenue',width:250,height:120},740,3,1100).width,250);
});
test('saved positions a fraction of a pixel apart never push a card to the next row',async()=>{
 const {arrangeFree}=await import('../dist/modules/free-layout.js');
 const W=(1749-54)/4,items=['a','b','c','d'].map((id,i)=>({id,width:W,height:130,x:Math.round(i*(W+18)),y:0}));
 assert.ok(arrangeFree(items,1749).items.every(p=>p.y===0));
});
