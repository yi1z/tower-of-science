import test from 'node:test';
import assert from 'node:assert/strict';
import {revealCard} from '../src/preview';

const camera={x:-200,y:1210,zoom:.5};
const space={left:8,top:48,width:374,height:334};
test('a visible card stays exactly where it is when the preview opens',()=>{
 assert.deepEqual(revealCard(camera,{left:100,top:120,width:160,height:116},space),camera);
});
test('move by only the covered portion, preserving the zoom',()=>{
 assert.deepEqual(revealCard(camera,{left:250,top:305,width:160,height:116},space),
  {x:-228,y:1171,zoom:.5});
 assert.deepEqual(revealCard(camera,{left:-12,top:12,width:160,height:116},space),
  {x:-180,y:1246,zoom:.5});
});
test('a large card on a short screen reveals the title instead of zooming out',()=>{
 assert.deepEqual(revealCard({...camera,zoom:1.5},{left:40,top:-110,width:480,height:348},{...space,height:100}),
  {x:-232,y:1368,zoom:1.5});
});
test('at high zoom a short landscape window crops metadata before the title',()=>{
 const card={left:8,top:48,width:480,height:348};
 const view={...camera,zoom:1.5};
 const small={...space,height:56};
 assert.deepEqual(revealCard(view,card,small,{top:65,height:46}),{...view,y:1155});
 assert.deepEqual(revealCard(view,card,small,{top:65,height:92}),{...view,y:1145});
});
