import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {chineseAtlas} from '../src/i18n/content';
import {branches} from '../src/branches';
import {fields,fieldPoint,frame,makeGeography,connectedArea,closeUp,placeLabel,type Box,type XY} from '../src/strataMap';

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
