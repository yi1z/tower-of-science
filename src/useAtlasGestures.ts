import {useEffect, useEffectEvent, type RefObject} from 'react';
import type {XY} from './strataMap';

type Pan = (dx:number, dy:number, anchor:XY) => void;
type Zoom = (factor:number, anchor:XY) => void;

function sample(points:Map<number,XY>){
  const [a,b]=points.values();
  if(!b)return {center:a,span:0};
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  return {center,span:Math.max(4,Math.hypot(b.x-a.x,b.y-a.y))};
}

export function bindAtlasGestures(stage:HTMLDivElement, pan:Pan, zoom:Zoom, reset:()=>void){
  const view=stage.ownerDocument.defaultView!;
  const controller=new AbortController();
  const {signal}=controller;
  const points=new Map<number,XY>();
  let previous:ReturnType<typeof sample> | undefined;
  let dragging=false, suppressClick=false, frame=0;
  let kind='', left=0, top=0;
  const controls=(event:Event)=>(event.target as Element).closest('[data-camera-controls]');
  const local=(event:PointerEvent)=>({x:event.clientX-left,y:event.clientY-top});

  // Apply both fingers' latest positions together. Finish any pending motion
  // before adding or lifting a finger so the new midpoint never causes a jump.
  function flush(){
    if(frame)view.cancelAnimationFrame(frame);
    frame=0;
    if(!dragging||!previous)return;
    const next=sample(points), anchor=previous.center;
    const dx=next.center.x-anchor.x, dy=next.center.y-anchor.y;
    if(previous.span && next.span!==previous.span)zoom(next.span/previous.span,anchor);
    if(dx||dy)pan(dx,dy,anchor);
    previous=next;
  }
  function grab(){
    dragging=true;
    suppressClick=true;
    stage.dataset.dragging='true';
    for(const id of points.keys())stage.setPointerCapture(id);
  }
  function down(event:PointerEvent){
    if(event.button!==0||controls(event))return;
    if(points.has(event.pointerId))cancel();
    if(!points.size){
      if(event.pointerType==='touch'&&event.isPrimary===false)return;
      suppressClick=false;
      kind=event.pointerType;
      ({left,top}=stage.getBoundingClientRect());
    }else{
      if(kind!=='touch'||event.pointerType!=='touch'||points.size!==1)return;
      flush();
    }
    points.set(event.pointerId,local(event));
    previous=sample(points);
    // A single short press must still reach the original marker or route.
    if(points.size===2)grab();
  }
  function move(event:PointerEvent){
    if(!previous||!points.has(event.pointerId))return;
    // A short press can leave the browser before capture starts.
    if(kind==='mouse'&&event.buttons===0){cancel();return}
    const p=local(event);
    points.set(event.pointerId,p);
    if(!dragging){
      if(Math.hypot(p.x-previous.center.x,p.y-previous.center.y)<6)return;
      grab();
    }
    event.preventDefault();
    if(!frame)frame=view.requestAnimationFrame(flush);
  }
  function end(event:PointerEvent){
    if(!previous||!points.has(event.pointerId))return;
    const p=local(event);
    points.set(event.pointerId,p);
    if(!dragging && Math.hypot(p.x-previous.center.x,p.y-previous.center.y)>=6){
      dragging=suppressClick=true;
    }
    flush();
    points.delete(event.pointerId);
    previous=points.size?sample(points):undefined;
    if(!points.size){
      dragging=false;
      delete stage.dataset.dragging;
    }
  }
  function cancel(){
    if(frame)view.cancelAnimationFrame(frame);
    frame=0;
    dragging=false;
    previous=undefined;
    delete stage.dataset.dragging;
    for(const id of points.keys())if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);
    points.clear();
  }
  function click(event:MouseEvent){
    if(suppressClick && event.detail!==0 && !controls(event)){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
  function wheel(event:WheelEvent){
    if(controls(event)||!event.deltaY)return;
    event.preventDefault();
    const bounds=stage.getBoundingClientRect();
    const unit=event.deltaMode===1?16:event.deltaMode===2?bounds.height:1;
    // Trackpad pinches arrive as Ctrl+wheel with small pixel deltas.
    const delta=-event.deltaY*unit*(event.ctrlKey ? .01 : .0025);
    zoom(Math.exp(Math.max(-.65,Math.min(.65,delta))),{
      x:event.clientX-bounds.left,y:event.clientY-bounds.top
    });
  }
  function key(event:KeyboardEvent){
    if(event.target!==stage||event.defaultPrevented||event.isComposing||event.ctrlKey||event.altKey||event.metaKey)return;
    const center={x:stage.clientWidth/2,y:stage.clientHeight/2};
    switch(event.key){
      case '+':case '=':zoom(1.25,center);break;
      case '-':zoom(.8,center);break;
      case 'ArrowLeft':pan(56,0,center);break;
      case 'ArrowRight':pan(-56,0,center);break;
      case 'ArrowUp':pan(0,56,center);break;
      case 'ArrowDown':pan(0,-56,center);break;
      case 'Home':reset();break;
      default:return;
    }
    event.preventDefault();
  }

  stage.addEventListener('pointerdown',down,{capture:true,signal});
  view.addEventListener('pointermove',move,{capture:true,passive:false,signal});
  view.addEventListener('pointerup',end,{capture:true,signal});
  view.addEventListener('pointercancel',event=>{if(points.has(event.pointerId))cancel()}, {capture:true,signal});
  // Children lose their implicit touch capture when the stage takes over.
  stage.addEventListener('lostpointercapture',event=>{
    if(event.target===stage&&points.has(event.pointerId))cancel();
  },{signal});
  view.addEventListener('blur',cancel,{signal});
  stage.addEventListener('click',click,{capture:true,signal});
  stage.addEventListener('wheel',wheel,{passive:false,signal});
  stage.addEventListener('keydown',key,{signal});
  return ()=>{controller.abort();cancel()};
}

export function useAtlasGestures(ref:RefObject<HTMLDivElement|null>, onPan:Pan, onZoom:Zoom, reset:()=>void):void{
  const pan=useEffectEvent(onPan), zoom=useEffectEvent(onZoom), home=useEffectEvent(reset);
  useEffect(()=>{
    if(ref.current)return bindAtlasGestures(ref.current,pan,zoom,home);
  },[ref]);
}
