import {useLayoutEffect,useMemo,useRef,useState,type RefObject} from 'react';
import type {XY} from './strataMap';
import {atlasProjection,homeCamera,moveCamera,type AtlasCamera} from './strataCamera';
import {useAtlasGestures} from './useAtlasGestures';

export function useStageSize(stage:RefObject<HTMLDivElement|null>){
 const [size,setSize]=useState({x:0,y:0});
 useLayoutEffect(()=>{
  const node=stage.current!;
  const measure=()=>setSize(old=>old.x===node.clientWidth&&old.y===node.clientHeight?
   old:{x:node.clientWidth,y:node.clientHeight});
  const observer=new ResizeObserver(measure);
  observer.observe(node);measure();
  return ()=>observer.disconnect();
 },[stage]);
 return size;
}

// A selected connection is a request to frame the route once. Subsequent
// gestures own the camera until another navigation or explicit fit request.
export function useAtlasCamera(stage:RefObject<HTMLDivElement|null>,size:XY,
 target:AtlasCamera,cue:string,motion:boolean){
 const [camera,setCamera]=useState(homeCamera);
 const current=useRef(camera),frame=useRef(0),ready=useRef(false);
 const update=(next:AtlasCamera)=>{
  current.current=next;
  setCamera(next);
 };
 const stop=()=>cancelAnimationFrame(frame.current);
 function fly(dest:AtlasCamera,animate:boolean){
  stop();
  const from=current.current;
  if(!animate){update(dest);return}
  const start=performance.now(),distance=Math.hypot(from.cx-dest.cx,from.cy-dest.cy);
  const duration=Math.min(650,355+distance*90);
  // Pull back a little during a long trip between two close views.
  const lift=Math.max(0,Math.log(Math.min(from.zoom,dest.zoom)*distance/2.5));
  const tick=(time:number)=>{
   const t=Math.min(1,Math.max(0,(time-start)/duration)),u=t*t*(3-2*t);
   const lerp=(a:number,b:number)=>a+(b-a)*u;
   update(t===1?dest:{cx:lerp(from.cx,dest.cx),cy:lerp(from.cy,dest.cy),
    zoom:Math.max(1,Math.exp(lerp(Math.log(from.zoom),Math.log(dest.zoom))-lift*4*u*(1-u)))});
   if(t<1)frame.current=requestAnimationFrame(tick);
  };
  frame.current=requestAnimationFrame(tick);
 }
 useLayoutEffect(()=>{
  if(!size.x||!size.y)return;
  fly(target,ready.current&&motion);
  ready.current=true;
  return stop;
 },[cue,target.cx,target.cy,target.zoom,size,motion]);
 const center={x:size.x/2,y:size.y/2};
 function zoom(factor:number,anchor=center){
  stop();
  update(moveCamera(size,current.current,anchor,{x:0,y:0},factor));
 }
 function pan(dx:number,dy:number,anchor:XY){
  stop();
  update(moveCamera(size,current.current,anchor,{x:dx,y:dy}));
 }
 const reset=()=>fly(target,motion);
 useAtlasGestures(stage,pan,zoom,reset);
 const view=useMemo(()=>atlasProjection(size,camera),[size,camera]);
 return {view,scale:camera.zoom,zoom,reset};
}
