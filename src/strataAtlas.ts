import type {Discipline} from './types';
import {fieldPoint,geography,fields,type XY,type Box,placeLabel} from './strataMap';
import {atlasHeight} from './useAtlasTerrain';
import {clamp,fitSites,homeCamera,type Site,type AtlasProjection} from './strataCamera';

export function fieldCenter(id:Discipline){
 const {x,y}=fieldPoint(id);
 return {x:x+.5,y:y+.5};
}

export function site(p:XY):Site{
 const field=fields[Math.floor(p.y)*3+Math.floor(p.x)];
 return {...p,z:atlasHeight(field,p)};
}
export const address=(id:string)=>site(geography.points.get(id)!);
export const screen=(view:AtlasProjection,point:Site)=>view.project(point,point.z);

export function cameraTarget(size:XY,field:Discipline|undefined,branch:string|undefined,
 focus:string|undefined,endpoints:string[],fit:Discipline[]){
 if(!size.x||!size.y)return homeCamera;
 const padding={x:Math.min(100,size.x*.20),y:Math.min(92,size.y*.28)};
 if(fit.length){
  // Leave space for the whole set of linked coastlines and the field labels.
  const sites=fit.flatMap(id=>{
   const {x,y}=fieldCenter(id);
   return [-.38,.38].flatMap(u=>[-.38,.38].map(v=>({x:x+u,y:y+v,z:.04})));
  });
  return fitSites(size,sites,3.4,{x:Math.min(42,size.x*.05),y:Math.min(54,size.y*.075)});
 }
 if(endpoints.length)return fitSites(size,endpoints.map(address),18,padding);
 if(focus)return fitSites(size,[address(focus)],5.2,padding);
 if(branch){
  const sites:Site[]=[];
  const {x,y,width,height}=geography.regions.get(branch)!;
  for(const p of geography.points.values()){
   if(p.x>=x&&p.y>=y&&p.x<=x+width&&p.y<=y+height)sites.push(site(p));
  }
  return fitSites(size,sites,16,{x:Math.min(size.x*.14,98),y:Math.min(size.y*.2,82)});
 }
 if(field){
  const {x,y}=fieldCenter(field);
  const sites=[-.39,.39].flatMap(u=>[-.39,.39].map(v=>({x:x+u,y:y+v,z:.035})));
  return fitSites(size,sites,4.5,{x:size.x*.05,y:size.y*.046});
 }
 return homeCamera;
}

export const around=(p:XY,r:number):Box=>({x:p.x-r,y:p.y-r,width:2*r,height:2*r});
export const onScreen=(p:XY,size:XY,pad=0)=>p.x>=-pad&&p.y>=-pad&&p.x<=size.x+pad&&p.y<=size.y+pad;

// Distribute field shortcuts along the viewport edges. Omit a shortcut if
// it would cover a visible name or another indicator.
export function edgeIndicator(from:XY,to:XY,size:XY,occupied:Box[]){
 if(!onScreen(from,size,-40))return;
 const dx=to.x-from.x,dy=to.y-from.y;
 const tx=dx?((dx>0?size.x-64:64)-from.x)/dx:Infinity;
 const ty=dy?((dy>0?size.y-25:25)-from.y)/dy:Infinity;
 const t=Math.min(tx,ty);
 if(t<=0||!Number.isFinite(t))return;
 const x=from.x+t*dx,y=from.y+t*dy;
 for(const offset of [0,1,-1,2,-2]){
  const p=tx<ty?{x,y:y+offset*37}:{x:x+offset*123,y};
  if(p.x<61||p.x>size.x-61||p.y<18||p.y>size.y-18)continue;
  const box={x:p.x-60,y:p.y-16,width:120,height:32};
  if(occupied.some(r=>box.x<r.x+r.width&&box.x+box.width>r.x&&box.y<r.y+r.height&&box.y+box.height>r.y))continue;
  occupied.push(box);
  return p;
 }
}

// Only move overlapping markers, leaving the address on the terrain intact.
// Give the selected idea and the inspected endpoint first choice of space.
export function placePins(anchors:Map<string,XY>,size:XY,inspecting:boolean){
 const points=new Map<string,XY>(),occupied:XY[]=[];
 for(const [id,p] of anchors){
  if(!onScreen(p,size,4)){points.set(id,p);continue}
  const spacing=inspecting?Math.min(88,size.y*.31):size.x<500?24:29;
  let best=p,cost=Infinity;
  for(let i=0;i<=72;i++){
   const angle=i*2.399963;
   const radius=i===0?0:spacing*(.87+Math.floor((i-1)/12)*.45);
   const q={x:clamp(p.x+Math.cos(angle)*radius,12,size.x-12),y:clamp(p.y+Math.sin(angle)*radius,12,size.y-12)};
   let penalty=radius*.15;
   for(const o of occupied)penalty+=Math.max(0,spacing-Math.hypot(q.x-o.x,q.y-o.y));
   if(penalty<cost){cost=penalty;best=q}
   if(penalty===radius*.15)break;
  }
  points.set(id,best);occupied.push(best);
 }
 return points;
}

// On a narrow screen the longest route title must fit on either side
// of a pin directly in the middle, even when the route runs vertically.
export const routeLabelWidth=(size:XY)=>Math.min(208,size.x/2-24);

// Shift a long name towards the nearer free corner if every centered
// position would obscure the other endpoint or the direction arrow.
export function pinLabel(p:XY,width:number,height:number,size:XY,blocked:Box[],required:boolean){
 const below=p.y>size.y/2;
 const label=placeLabel(p,width,height,size,blocked,below,required);
 if(label||!required)return label;
 const close=placeLabel(p,width,height,size,blocked,below,false);
 if(close)return close;
 let best:Box|undefined,nearest=Infinity;
 for(let y=3;y+height<=size.y-3;y+=6)for(let x=3;x+width<=size.x-3;x+=6){
  const distance=Math.hypot(x+width/2-p.x,y+height/2-p.y);
  if(distance<nearest&&blocked.every(r=>x+width+2<=r.x||x>=r.x+r.width+2||y+height+2<=r.y||y>=r.y+r.height+2)){
   nearest=distance;
   best={x,y,width,height};
  }
 }
 if(best)blocked.push(best);
 return best;
}
