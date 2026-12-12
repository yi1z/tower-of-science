import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {destinations,groupCrossings,routeGeometry,sharedEndpoint,spreadPins} from '../src/strataRoutes';
import {geography} from '../src/strataMap';

const byId=new Map(atlas.concepts.map(c=>[c.id,c]));
const phone={x:320,y:230},desktop={x:1200,y:580};
function neighborhood(id:string){
 const focus=byId.get(id)!;
 const direct=atlas.relationships.filter(e=>e.source===id||e.target===id);
 const groups=destinations(focus,direct,byId);
 return {focus,direct,groups};
}

test('routes adapt to density without dropping a link or bundling local discoveries',()=>{
 for(const c of atlas.concepts){
  const {direct,groups}=neighborhood(c.id);
  for(const size of [phone,desktop]){
   const {individual,rails}=groupCrossings(c.discipline,groups,[],size,false);
   const all=[...individual,...Array.from(rails.values()).flat()];
   assert.deepEqual(all.map(e=>e.id).sort(),direct.map(e=>e.id).sort(),c.id);
   for(const [field,rows] of rails){
    assert.notEqual(field,c.discipline);
    assert(rows.length>1);
    const chosen=groupCrossings(c.discipline,groups,[rows[0]],size,false);
    assert(!chosen.rails.has(field)&&rows.every(e=>chosen.individual.includes(e)));
   }
  }
 }
});

test('telescope stays legible while probability supports expansion and full detail',()=>{
 const t=neighborhood('telescope');
 const p=neighborhood('probability');
 for(const size of [phone,desktop]){
  const clear=groupCrossings(t.focus.discipline,t.groups,[],size,false);
  assert.equal(clear.rails.size,0);
  assert.equal(clear.individual.length,5);
  const overview=groupCrossings(p.focus.discipline,p.groups,[],size,false);
  assert.equal(overview.rails.get('computing')?.length,7);
  assert.equal(p.groups.get('mathematics')?.length,8);
  assert(p.groups.get('mathematics')!.every(e=>overview.individual.includes(e)));
  const expanded=groupCrossings(p.focus.discipline,p.groups,[],size,true);
  assert.equal(expanded.rails.size,0);
  assert.equal(expanded.individual.length,34);
 }
});

test('mixed directions and arbitrary Tower groups retain their original endpoints',()=>{
 const links=neighborhood('measurement').groups.get('mathematics')!;
 assert.equal(links.filter(e=>e.source==='measurement').length,2);
 assert.equal(links.filter(e=>e.target==='measurement').length,1);
 assert.equal(sharedEndpoint(links,''),'measurement');
 assert.equal(sharedEndpoint(links,'telescope'),'measurement');
 assert.equal(sharedEndpoint([links[0]],links[0].target),links[0].target);
 assert.equal(sharedEndpoint([...links,...neighborhood('telescope').direct],''),'');
});

test('zoom spreads crowded endpoints inside their continent and arcs around intervening pins',()=>{
 const ids=['probability',...neighborhood('probability').groups.get('mathematics')!.map(e=>e.source==='probability'?e.target:e.source)];
 const origin=(id:string)=>geography.points.get(id)!;
 const positions=spreadPins(ids,origin,{x:17,y:9,width:96,height:80},'probability');
 assert.equal(new Set([...positions.values()].map(p=>p.x+','+p.y)).size,ids.length);
 for(const p of positions.values()){
  assert(p.x>=17&&p.x<=113&&p.y>=9&&p.y<=89);
 }
 const start={x:20,y:50},end={x:240,y:50};
 const empty=routeGeometry(start,end,[],phone);
 const bypass=routeGeometry(start,end,[{x:122,y:42,width:16,height:16}],phone);
 assert.notEqual(empty.d,bypass.d);
 assert.match(bypass.d,/^M20 50Q.+ 240 50$/);
});
