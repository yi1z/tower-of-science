import type {XY} from './strataMap';

// A world unit is one field. Preserve the atlas's three columns and four
// rows independently of the screen, locale, filters and visible connections.
export type AtlasCamera={cx:number;cy:number;zoom:number};
export type Site=XY & {z?:number};
export const homeCamera:AtlasCamera={cx:1.5,cy:2.15,zoom:1};
export const maxZoom=24;
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

export function atlasProjection(size:XY,camera:AtlasCamera){
 const width=Math.max(1,size.x),height=Math.max(1,size.y);
 const {cx,cy,zoom}=camera;
 const overview=clamp(49+(width/height-1.6)*12,28,56);
 const tilt=8+(overview-8)/Math.pow(zoom,1.12);
 const sin=Math.sin(tilt*Math.PI/180),cos=Math.cos(tilt*Math.PI/180);
 const sx=Math.min(width*.266,height*.7)*zoom;
 const sy=Math.min(height*.206/Math.cos(overview*Math.PI/180),width*.48)*zoom;
 const focal=Math.max(height*1.9,width*.83,sy*1.3);
 // y increases towards the camera, z is elevation. Keep this transform in
 // sync with the mesh shader and use its inverse for cursor-anchored zoom.
 function project(p:XY,z=0):XY{
  const y=(p.y-cy)*sy,h=z*sy;
  const q=Math.max(.04,1-(y*sin+h*cos)/focal);
  return {x:width/2+(p.x-cx)*sx/q,y:height/2+(y*cos-h*sin)/q};
 }
 function unproject(screen:XY,z=0):XY{
  const v=screen.y-height/2,h=z*sy;
  const y=(v*(1-h*cos/focal)+h*sin)/(cos+v*sin/focal);
  const q=1-(y*sin+h*cos)/focal;
  return {x:cx+(screen.x-width/2)*q/sx,y:cy+y/sy};
 }
 return {width,height,cx,cy,sx,sy,sin,cos,focal,project,unproject,tilt};
}
export type AtlasProjection=ReturnType<typeof atlasProjection>;

export function moveCamera(size:XY,camera:AtlasCamera,anchor:XY,delta:XY,factor=1):AtlasCamera{
 const zoom=clamp(camera.zoom*factor,1,maxZoom);
 const from=atlasProjection(size,camera).unproject(anchor);
 const to=atlasProjection(size,{...camera,zoom}).unproject({x:anchor.x+delta.x,y:anchor.y+delta.y});
 return {cx:clamp(camera.cx+from.x-to.x,0,3),cy:clamp(camera.cy+from.y-to.y,0,4),zoom};
}

function extent(points:XY[]){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const p of points){
  left=Math.min(left,p.x);right=Math.max(right,p.x);
  top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
 }
 return {x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top};
}

// At a given zoom the two ends of a route have different depths. Center
// their projected bounds, then solve for the closest zoom with label space.
export function fitSites(size:XY,sites:Site[],limit:number,padding:XY):AtlasCamera{
 if(!sites.length)return homeCamera;
 const mid=extent(sites);
 const place=(zoom:number)=>{
  let camera={cx:mid.x,cy:mid.y,zoom};
  for(let i=0;i<5;i++){
   const view=atlasProjection(size,camera);
   const box=extent(sites.map(p=>view.project(p,p.z)));
   if(box.width>size.x*1.5||box.height>size.y*1.5)return;
   if(Math.abs(box.x-size.x/2)+Math.abs(box.y-size.y/2)<.3||i===4){
    if(box.width<=size.x-2*padding.x&&box.height<=size.y-2*padding.y)return camera;
    return;
   }
   const offset=view.unproject(box);
   camera={cx:offset.x,cy:offset.y,zoom};
  }
 };
 const best=place(limit);
 if(best)return best;
 let lo=1,hi=limit,result=place(1)??homeCamera;
 for(let i=0;i<13;i++){
  const zoom=(lo+hi)/2,candidate=place(zoom);
  if(candidate){result=candidate;lo=zoom}
  else hi=zoom;
 }
 return result;
}
