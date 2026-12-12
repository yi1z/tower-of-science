import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {chineseAtlas} from '../src/i18n/content';
import {branches} from '../src/branches';
import {fields,fieldPoint,frame,makeGeography,connectedArea,closeUp,placeLabel,terrainAspect,type Box,type XY} from '../src/strataMap';
import {heightMap,terrainBounds} from '../src/strataTerrain';
import {FieldEmblem} from '../src/FieldEmblem';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const geography=makeGeography(atlas.concepts);
const lookup=new Map(atlas.concepts.map(c=>[c.id,c]));
const widths=[[320,340],[720,450],[1340,720]];
function inside(point:XY,w:number,h:number){
 assert(point.x>0&&point.x<w&&point.y>0&&point.y<h,JSON.stringify(point));
}

test('STRATA gives each idea a distinct permanent address inside its own subject',()=>{
 assert.deepEqual(makeGeography(chineseAtlas.concepts),geography);
 assert.equal(geography.points.size,atlas.concepts.length);
 assert.equal(new Set(Array.from(geography.points.values(),p=>p.x+','+p.y)).size,atlas.concepts.length);
 for(const [w,h] of widths){
  const world=frame(fields,w,h);
  assert.equal(world.regions.length,12);
  for(const [id,p] of geography.points){
   const origin=fieldPoint(lookup.get(id)!.discipline);
   inside({x:p.x-origin.x,y:p.y-origin.y},1,1);
   inside(world.project(p),w,h);
  }
  for(const b of branches){
   const points=atlas.concepts.filter(c=>c.branchId===b.id).map(c=>geography.points.get(c.id)!);
   const project=closeUp(points,w,h);
   for(const p of points)inside(project(p),w,h);
  }
 }
});
test('branch regions do not overlap and the local discovery paths point forward, including ties',()=>{
 assert.equal(geography.regions.size,branches.length);
 const boxes=[...geography.regions];
 for(const [i,[id,a]] of boxes.entries()){
  for(const [other,b] of boxes.slice(i+1)){
   assert(a.x+a.width<=b.x||a.y+a.height<=b.y||b.x+b.width<=a.x||b.y+b.height<=a.y,id+' / '+other);
  }
 }
 for(const c of atlas.concepts){
  const box=geography.regions.get(c.branchId)!;
  const p=geography.points.get(c.id)!;
  inside({x:p.x-box.x,y:p.y-box.y},box.width,box.height);
 }
 for(const {id,source,target} of atlas.relationships){
  if(lookup.get(source)!.branchId!==lookup.get(target)!.branchId)continue;
  assert(geography.points.get(source)!.x<geography.points.get(target)!.x,id);
 }
});
test('all twelve continents have distinct emblems and every pin sits on land at both scales',()=>{
 const badges=fields.map(field=>renderToStaticMarkup(createElement(FieldEmblem,{field})));
 assert.equal(new Set(badges).size,fields.length);
 for(const branch of branches){
  const d=branch.discipline;
  const {regions,project}=frame([d],1,1);
  const field=terrainBounds(regions[0]),crop=terrainBounds(regions[0],true);
  const height=heightMap(d);
  const ideas=atlas.concepts.filter(c=>c.branchId===branch.id);
  const sites=ideas.map(c=>geography.points.get(c.id)!);
  const detail=closeUp(sites,1,1);
  const onLand=(p:XY,b:Box)=>height((p.x-b.x)/b.width,(p.y-b.y)/b.height)>0;
  sites.forEach((p,i)=>{
   assert(onLand(project(p),field),ideas[i].id+' in field');
   assert(onLand(detail(p),crop),ideas[i].id+' in branch');
  });
 }
});
test('resizing centers the atlas, preserving both the field grid and local coordinates',()=>{
 for(const [w,h] of [[320,640],[390,640],[1280,510],[2560,390]]){
  const world=frame(fields,w,h);
  assert.deepEqual([world.across,world.down],[3,4]);
  assert.ok(world.left>=-1e-8&&world.top>=-1e-8);
  assert.ok(Math.abs(world.left*2+world.cellW*world.across-w)<1e-8);
  assert.ok(Math.abs(world.top*2+world.cellH*world.down-h)<1e-8);
  for(const idea of atlas.concepts){
   const p=geography.points.get(idea.id)!;
   const center=world.regions.find(r=>r.id===idea.discipline)!;
   const screen=world.project(p);
   const u=(screen.x-center.x*w/100)/world.cellW+.5;
   const v=(screen.y-center.y*h/100)/world.cellH+.5;
   assert(Math.abs(u-p.x%1)<1e-8&&Math.abs(v-p.y%1)<1e-8,idea.id);
  }
 }
});
test('the terrain image retains its native aspect in previews, networks, atlas and branch close-ups',()=>{
 assert.equal(terrainAspect,780/500);
 for(const [w,h] of [[320,218],[390,640],[1135,720],[1280,510],[780,500]]){
  for(let n=1;n<=fields.length;n++){
   const ids=fields.slice(0,n);
   for(const view of [frame(ids,w,h),frame(ids,w,h,ids[0])]){
    for(const r of view.regions){
     for(const crop of [false,true]){
      const rect=terrainBounds(r,crop);
      assert(Math.abs(rect.width*w/(rect.height*h)-terrainAspect)<1e-8,r.id);
     }
    }
   }
  }
 }
});
test('every journey keeps its shape, order and stop positions relative to the frame across aspect ratios',()=>{
 for(const tour of atlas.tours){
  const ids=tour.steps.map(s=>lookup.get(s.conceptId)!.discipline);
  const initial=frame(ids,1135,720);
  if(tour.title==='Why does your heart beat?'){
   assert.equal(tour.steps.length,8);
   assert.deepEqual(initial.regions.map(r=>r.id),['methods','biology','medicine']);
   assert.equal(initial.down,1);
   assert(initial.top>200);
  }
  for(const [w,h] of [[320,568],[390,220],[1400,310]]){
   const next=frame(ids,w,h);
   assert.equal(next.across,initial.across,tour.id);
   assert.equal(next.down,initial.down,tour.id);
   for(const step of tour.steps){
    const p=geography.points.get(step.conceptId)!;
    const a=initial.project(p),b=next.project(p);
    const scale=next.cellW/initial.cellW;
    assert(Math.abs(b.x-next.left-(a.x-initial.left)*scale)<1e-8,tour.id);
    assert(Math.abs(b.y-next.top-(a.y-initial.top)*scale)<1e-8,tour.id);
   }
  }
 }
});
test('a crowded network centers the selected field with a clear route to each neighboring field',()=>{
 const idea=lookup.get('probability')!;
 const area=connectedArea(idea,atlas.relationships,lookup);
 const view=frame([...area.territories],830,470,idea.discipline);
 const center=view.regions.find(r=>r.here)!;
 assert.deepEqual([center.x,center.y],[50,50]);
 assert.equal(new Set(view.regions.map(r=>r.x+','+r.y)).size,area.territories.size);
});
test('both ends of every atlas link have the same evidence and a visible position in the local map',()=>{
 for(const c of atlas.concepts){
  const area=connectedArea(c,atlas.relationships,lookup);
  const expected=atlas.relationships.filter(e=>e.source===c.id||e.target===c.id);
  assert.deepEqual(area.direct,expected);
  assert(expected.every(e=>area.context.includes(e)));
  for(const [width,height] of widths){
   const view=frame([...area.territories],width,height,c.discipline);
   assert.equal(view.regions.filter(r=>r.here).length,1);
   for(const e of area.context)for(const id of [e.source,e.target])inside(view.project(geography.points.get(id)!),width,height);
  }
 }
 const scope=(id:string)=>connectedArea(lookup.get(id)!,atlas.relationships,lookup);
 assert(scope('probability').adjacent.size>=33);
 assert(scope('telescope').context.length>scope('telescope').direct.length);
 assert(scope('telescope').adjacent.has('stellar-parallax'));
});

test('labels avoid neighboring pins and occupied text, and yield when space runs out',()=>{
 const occupied:Box[]=[{x:60,y:10,width:120,height:35}];
 const viewport={x:260,y:150};
 const box=placeLabel({x:120,y:55},100,30,viewport,occupied,false,true)!;
 assert(box.y>=45);
 assert(box.x>=0&&box.x+box.width<=viewport.x);
 assert(!placeLabel({x:120,y:55},100,30,viewport,[{x:0,y:0,width:260,height:150}],true,true));
});
