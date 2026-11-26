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
