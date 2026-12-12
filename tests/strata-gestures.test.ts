import test from 'node:test';
import assert from 'node:assert/strict';
import {bindAtlasGestures} from '../src/useAtlasGestures';

function stageFixture(){
  const captures=new Set<number>(), calls:unknown[][]=[];
  let frame:(()=>void)|undefined;
  let control=false;
  const view=Object.assign(new EventTarget(),{
    requestAnimationFrame(fn:()=>void){frame=fn;return 1},
    cancelAnimationFrame(){frame=undefined}
  });
  const stage=Object.assign(new EventTarget(),{
    ownerDocument:{defaultView:view},dataset:{dragging:undefined as string|undefined},
    clientWidth:500,clientHeight:300,closest:()=>control,
    getBoundingClientRect:()=>({left:30,top:50,height:300}),
    setPointerCapture:(id:number)=>captures.add(id),
    hasPointerCapture:(id:number)=>captures.has(id),
    releasePointerCapture:(id:number)=>captures.delete(id)
  });
  const dispose=bindAtlasGestures(stage as unknown as HTMLDivElement,
    (...args)=>calls.push(['pan',...args]),(...args)=>calls.push(['zoom',...args]),()=>calls.push(['reset']));
  const send=(target:EventTarget,type:string,props:object)=>
    target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));
  const pointer=(type:string,id:number,x:number,y:number,pointerType='touch',buttons=1)=>{
    send(type==='down'?stage:view,'pointer'+type,
      {pointerId:id,pointerType,clientX:x+30,clientY:y+50,button:0,buttons,isPrimary:id===1});
    if(type==='up'||type==='cancel')captures.delete(id);
  };
  return {stage,calls,captures,dispose,pointer,paint:()=>frame?.(),control:(v:boolean)=>{control=v},
    emit:(type:string,props:object)=>send(stage,type,props)};
}

test('a short click activates a marker, dragging pans once per frame and preserves keyboard activation',()=>{
  const {pointer,stage,calls,emit,paint,captures,dispose}=stageFixture();
  pointer('down',1,10,20,'mouse');
  pointer('move',1,12,22,'mouse');
  pointer('up',1,12,22,'mouse');
  assert.equal(emit('click',{detail:1}),true);
  assert.deepEqual(calls,[]);
  pointer('down',1,10,20,'mouse');
  pointer('move',1,25,20,'mouse');
  pointer('move',1,30,32,'mouse');
  assert.equal(stage.dataset.dragging,'true');
  assert.ok(captures.has(1));
  paint();
  pointer('up',1,34,32,'mouse');
  assert.deepEqual(calls,[['pan',20,12,{x:10,y:20}],['pan',4,0,{x:30,y:32}]]);
  assert.equal(stage.dataset.dragging,undefined);
  assert.equal(emit('click',{detail:1}),false);
  assert.equal(emit('click',{detail:0}),true);
  dispose();
});

test('a pinch anchors at the old midpoint, moves to the new one and keeps dragging with the remaining finger',()=>{
  const {pointer,paint,calls,dispose}=stageFixture();
  pointer('down',1,50,70);
  pointer('move',1,60,70);
  pointer('down',2,100,70);
  pointer('move',1,50,80);
  pointer('move',2,130,80);
  paint();
  pointer('up',1,50,80);
  pointer('move',2,132,86);
  pointer('up',2,132,86);
  assert.deepEqual(calls,[
    ['pan',10,0,{x:50,y:70}],['zoom',2,{x:80,y:70}],
    ['pan',10,10,{x:80,y:70}],['pan',2,6,{x:130,y:80}]
  ]);
  dispose();
});

test('camera controls are independent, and cancellation drops pending movement and capture',()=>{
  const {pointer,control,emit,calls,paint,captures,dispose}=stageFixture();
  control(true);
  pointer('down',1,50,60);
  pointer('move',1,100,60);
  pointer('up',1,100,60);
  assert.equal(emit('wheel',{deltaY:100}),true);
  control(false);
  pointer('down',2,160,60);
  pointer('move',2,200,90);
  pointer('up',2,200,90);
  pointer('down',1,60,60,'mouse');
  pointer('move',1,130,60,'mouse',0);
  paint();
  pointer('down',1,50,60);
  pointer('down',2,100,60);
  pointer('move',1,80,60);
  pointer('cancel',1,80,60);
  paint();
  assert.equal(captures.size,0);
  assert.deepEqual(calls,[]);
  pointer('down',1,50,60);
  pointer('up',1,50,60);
  assert.equal(emit('click',{detail:1}),true);
  dispose();
});

test('wheel and keyboard zoom have local anchors and leave browser shortcuts alone',()=>{
  const {emit,calls,dispose}=stageFixture();
  assert.equal(emit('wheel',{deltaMode:1,deltaY:-2,clientX:46,clientY:72}),false);
  assert.equal(emit('wheel',{deltaMode:0,deltaY:8,ctrlKey:true,clientX:46,clientY:72}),false);
  assert.equal(emit('keydown',{key:'+',ctrlKey:true}),true);
  for(const key of ['+','-','ArrowRight','Home'])assert.equal(emit('keydown',{key}),false);
  const center={x:250,y:150};
  assert.deepEqual(calls,[
    ['zoom',Math.exp(.08),{x:16,y:22}],['zoom',Math.exp(-.08),{x:16,y:22}],
    ['zoom',1.25,center],['zoom',.8,center],['pan',-56,0,center],['reset']
  ]);
  dispose();
  assert.equal(emit('keydown',{key:'Home'}),true);
});
