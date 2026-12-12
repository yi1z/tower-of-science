import {useEffect,useRef} from 'react';
import {useReactFlow} from '@xyflow/react';
import {DelegatedPan} from './interaction';

/** Delegate edge and collapsed-pillar starts; ordinary background panning stays native. */
export function useEdgePan(){
 const surface=useRef<HTMLDivElement>(null);
 const {getViewport,setViewport}=useReactFlow();
 useEffect(()=>{
  const root=surface.current;if(!root)return;
  let gesture:DelegatedPan|null=null,suppressClick=false,frame=0;
  let paneTouch:PointerEvent|null=null;
  const flush=()=>{frame=0;if(gesture)void setViewport(gesture.viewport,{duration:0});};
  let origin={x:0,y:0};
  const local=(event:PointerEvent)=>({x:event.clientX-origin.x,y:event.clientY-origin.y});
  const down=(event:PointerEvent)=>{
   if(!gesture){
    suppressClick=false;
    if(event.button!==0||!(event.target instanceof Element))return;
    const flow=event.target.closest('.react-flow');
    if(!event.target.closest('.react-flow__edge, .bundle-count, .collapsed-pillar')){
     paneTouch=flow&&event.isPrimary&&event.pointerType==='touch'?event:null;
     return;
    }
    // React Flow ignores a second touch on a nopan element. Take over the
    // mixed gesture at the camera and finger position reached by its native pan.
    const first=event.isPrimary?event:paneTouch;
    if(!first)return;
    paneTouch=null;
    const rect=(flow??root).getBoundingClientRect();
    origin={x:rect.left,y:rect.top};
    if(event.target.closest('.collapsed-pillar'))event.stopPropagation();
    gesture=new DelegatedPan(first.pointerId,local(first),getViewport());
    if(first===event)return;
   }
   if(event.pointerType==='touch'&&gesture.addFinger(event.pointerId,local(event))){
    for(const id of gesture.pointers.keys())root.setPointerCapture(id);
    root.classList.add('edge-panning');
   }
  };
  const move=(event:PointerEvent)=>{
   if(paneTouch?.pointerId===event.pointerId)paneTouch=event;
   if(!gesture||!gesture.move(event.pointerId,local(event)))return;
   if(!root.hasPointerCapture(event.pointerId)){
    root.setPointerCapture(event.pointerId);
    root.classList.add('edge-panning');
   }
   event.preventDefault();event.stopPropagation();
   if(!frame)frame=requestAnimationFrame(flush);
  };
  const end=(event:PointerEvent)=>{
   if(paneTouch?.pointerId===event.pointerId)paneTouch=null;
   if(!gesture?.pointers.has(event.pointerId))return;
   const changed=gesture.move(event.pointerId,local(event));
   gesture.lift(event.pointerId);
   if(frame||changed){cancelAnimationFrame(frame);flush();}
   if(gesture.pointers.size)return;
   suppressClick=gesture.dragging;
   gesture=null;
   root.classList.remove('edge-panning');
  };
  const click=(event:MouseEvent)=>{
   if((gesture?.dragging||suppressClick)&&event.detail!==0){
    event.preventDefault();event.stopImmediatePropagation();suppressClick=false;
   }
  };
  const cancel=()=>{
   paneTouch=null;
   if(!gesture)return;
   const previous=gesture;gesture=null;suppressClick=true;
   cancelAnimationFrame(frame);frame=0;
   for(const id of previous.pointers.keys())if(root.hasPointerCapture(id))root.releasePointerCapture(id);
   root.classList.remove('edge-panning');
  };
  const pointerCancel=(event:PointerEvent)=>{if(gesture?.pointers.has(event.pointerId)||paneTouch?.pointerId===event.pointerId)cancel();};
  // A child's implicit touch capture is lost when the root takes over a drag.
  const lost=(event:PointerEvent)=>{if(event.target===root)pointerCancel(event);};
  const touch=(event:TouchEvent)=>{
   if(!gesture)return;
   // Let a short touch synthesize a click, but keep a second finger out of React Flow.
   if(gesture.dragging&&event.cancelable)event.preventDefault();
   event.stopPropagation();
  };
  root.addEventListener('touchstart',touch,{capture:true,passive:false});root.addEventListener('touchmove',touch,{capture:true,passive:false});
  root.addEventListener('pointerdown',down,true);root.addEventListener('lostpointercapture',lost);
  window.addEventListener('pointermove',move,{capture:true,passive:false});
  window.addEventListener('pointerup',end,true);window.addEventListener('pointercancel',pointerCancel,true);
  root.addEventListener('click',click,true);window.addEventListener('blur',cancel);
  return()=>{root.removeEventListener('touchstart',touch,true);root.removeEventListener('touchmove',touch,true);root.removeEventListener('pointerdown',down,true);root.removeEventListener('lostpointercapture',lost);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',end,true);window.removeEventListener('pointercancel',pointerCancel,true);root.removeEventListener('click',click,true);window.removeEventListener('blur',cancel);cancel();};
 },[getViewport,setViewport]);
 return surface;
}
