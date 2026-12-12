export interface Viewport { x:number; y:number; zoom:number }
export interface CameraState { concept:string; era:string; view:'tower'|'list' }
export type CameraIntent = { kind:'home' } | { kind:'concept'; id:string } | { kind:'era'; id:string } | {kind:'point';x:number;y:number;zoom:number};

/** State transitions never interpret deselection or a resize as a request to go home. */
export function cameraIntent(previous:CameraState|null,next:CameraState):CameraIntent|null {
 if(next.view!=='tower')return null;
 if(!previous)return next.concept?{kind:'concept',id:next.concept}:next.era?{kind:'era',id:next.era}:{kind:'home'};
 if(next.concept&&next.concept!==previous.concept)return {kind:'concept',id:next.concept};
 return null;
}
export interface DragGesture { pointerId:number; startX:number; startY:number; viewport:Viewport; dragging:boolean }
export function dragViewport(gesture:DragGesture,x:number,y:number):Viewport|null {
 const dx=x-gesture.startX,dy=y-gesture.startY;
 if(!gesture.dragging&&Math.hypot(dx,dy)<6)return null;
 gesture.dragging=true;
 return {...gesture.viewport,x:gesture.viewport.x+dx,y:gesture.viewport.y+dy};
}
export interface TouchPoint { x:number;y:number }
export interface PinchGesture { viewport:Viewport; midpoint:TouchPoint; distance:number }
export function pinchViewport(gesture:PinchGesture,a:TouchPoint,b:TouchPoint):Viewport {
 const zoom=Math.min(1.5,Math.max(.02,gesture.viewport.zoom*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,gesture.distance)));
 const ratio=zoom/gesture.viewport.zoom;
 return {zoom,x:(a.x+b.x)/2-(gesture.midpoint.x-gesture.viewport.x)*ratio,y:(a.y+b.y)/2-(gesture.midpoint.y-gesture.viewport.y)*ratio};
}

/** Keep the latest camera here so a finger change can precede the next painted frame. */
export class DelegatedPan {
 readonly pointers=new Map<number,TouchPoint>();
 private drag:DragGesture;
 private pinch:PinchGesture|null=null;
 constructor(pointerId:number,start:TouchPoint,public viewport:Viewport){
  this.pointers.set(pointerId,start);
  this.drag={pointerId,startX:start.x,startY:start.y,viewport,dragging:false};
 }
 get dragging(){return this.drag.dragging;}
 addFinger(pointerId:number,b:TouchPoint){
  if(this.pointers.size!==1||this.pointers.has(pointerId))return false;
  const a=this.pointers.get(this.drag.pointerId)!;
  this.pointers.set(pointerId,b);
  this.pinch={viewport:this.viewport,midpoint:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance:Math.hypot(a.x-b.x,a.y-b.y)};
  this.drag.dragging=true;
  return true;
 }
 move(pointerId:number,point:TouchPoint){
  const previous=this.pointers.get(pointerId);
  if(!previous||(previous.x===point.x&&previous.y===point.y))return false;
  this.pointers.set(pointerId,point);
  if(this.pinch){
   const [a,b]=this.pointers.values();
   this.viewport=pinchViewport(this.pinch,a,b);
  }else{
   const next=dragViewport(this.drag,point.x,point.y);
   if(!next)return false;
   this.viewport=next;
  }
  return true;
 }
 lift(pointerId:number){
  if(!this.pointers.delete(pointerId))return;
  this.pinch=null;
  if(this.pointers.size){
   const [[id,position]]=this.pointers;
   this.drag={pointerId:id,startX:position.x,startY:position.y,viewport:this.viewport,dragging:true};
  }
 }
}
