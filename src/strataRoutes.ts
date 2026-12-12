import type {Concept,Discipline,Relationship} from './types';
import type {Box,XY} from './strataMap';

/** Tower selections may span several sources. Only choose a single focus if
 * it really is shared by every member of the selection. */
export function sharedEndpoint(selection:Relationship[],preferred:string){
 if(!selection.length)return preferred;
 const first=selection[0];
 return [preferred,first.source,first.target].find(id=>id&&selection.every(e=>e.source===id||e.target===id))??'';
}

export function destinations(idea:Concept,direct:Relationship[],byId:Map<string,Concept>){
 const groups=new Map<Discipline,Relationship[]>();
 for(const e of direct){
  const other=byId.get(e.source===idea.id?e.target:e.source)!;
  if(!groups.has(other.discipline))groups.set(other.discipline,[]);
  groups.get(other.discipline)!.push(e);
 }
 return groups;
}

/** A collapsed line is a neutral rail ending at a field, never a sample
 * relationship. Local paths and singletons retain their direction/evidence. */
export function groupCrossings(
 here:Discipline,groups:Map<Discipline,Relationship[]>,selection:Relationship[],size:XY,showAll:boolean
){
 const count=Array.from(groups.values()).reduce((n,links)=>n+links.length,0);
 const limit=Math.max(6,Math.min(12,Math.floor(Math.sqrt(size.x*size.y)/66)));
 const crowded=count>limit&&[...groups].some(([id,links])=>id!==here&&links.length>1);
 const rails=new Map<Discipline,Relationship[]>(),individual:Relationship[]=[];
 const selected=new Set(selection.map(e=>e.id));
 for(const [field,links] of groups){
  if(crowded&&!showAll&&field!==here&&links.length>1&&!links.some(e=>selected.has(e.id)))rails.set(field,links);
  else individual.push(...links);
 }
 return {crowded,individual,rails};
}

/** Magnify a field's network while preserving horizontal and vertical order.
 * Reserve all endpoints even for a collapsed group so expanding it doesn't
 * move a nearby idea. Fan out only a dense hub's immediate neighbors. */
export function spreadPins(ids:string[],point:(id:string)=>XY,box:Box,hub?:string){
 const placed=new Map<string,XY>();
 if(!ids.length)return placed;
 const raw=ids.map(point);
 const center={x:box.x+box.width/2,y:box.y+box.height/2};
 const axis=(key:'x'|'y',extent:number)=>{
  const values=raw.map(p=>p[key]),lo=Math.min(...values),hi=Math.max(...values);
  const spread=extent/Math.max(hi-lo,extent*.18,1);
  return (p:XY)=>center[key]+(p[key]-(hi+lo)/2)*spread;
 };
 const x=axis('x',box.width),y=axis('y',box.height);
 const seeds=new Map(ids.map((id,i)=>[id,{x:x(raw[i]),y:y(raw[i])}]));
 if(hub&&ids.includes(hub)&&ids.length>=5){
  const base=point(hub);
  const angle=(id:string)=>Math.atan2(point(id).y-base.y,point(id).x-base.x);
  const ring=ids.filter(id=>id!==hub).sort((a,b)=>angle(a)-angle(b));
  seeds.set(hub,center);
  ring.forEach((id,i)=>{
   const t=2*Math.PI*(i+.5)/ring.length-Math.PI;
   seeds.set(id,{x:center.x+Math.cos(t)*box.width/2,y:center.y+Math.sin(t)*box.height/2});
  });
 }
 // A narrow phone can have more than a dozen local links in one small
 // territory. Fit them to a lattice in the same order as the seeds instead
 // of piling up endpoints at its outer corners.
 if(ids.length>12||ids.length>1&&box.width*box.height/ids.length<360){
  let spacing=0,columns=1;
  for(let n=1;n<=ids.length;n++){
   const rows=Math.ceil(ids.length/n);
   const fit=Math.min(n===1?Infinity:box.width/(n-1),rows===1?Infinity:box.height/(rows-1));
   if(fit>spacing){spacing=fit;columns=n}
  }
  const rows=Math.ceil(ids.length/columns);
  const slots=Array.from({length:rows*columns},(_,i)=>({
   x:columns===1?center.x:box.x+(i%columns)*box.width/(columns-1),
   y:rows===1?center.y:box.y+Math.floor(i/columns)*box.height/(rows-1)
  }));
  for(const id of ids){
   const seed=seeds.get(id)!;
   const distance=(p:XY)=>Math.hypot(p.x-seed.x,p.y-seed.y);
   const best=slots.reduce((a,b)=>distance(a)<distance(b)?a:b);
   placed.set(id,best);
   slots.splice(slots.indexOf(best),1);
  }
  return placed;
 }
 const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max));
 const constrain=({x,y}:XY)=>({x:clamp(x,box.x,box.x+box.width),y:clamp(y,box.y,box.y+box.height)});
 const gap=clamp(Math.sqrt(box.width*box.height/(ids.length+1))*.70,15,65);
 for(const id of ids){
  const seed=constrain(seeds.get(id)!);
  let best=seed,worst=Infinity;
  for(let k=0;k<=96;k++){
   const r=k===0?0:gap*Math.ceil(k/16)/2,a=k*Math.PI/8;
   const q=k===0?seed:constrain({x:seed.x+r*Math.cos(a),y:seed.y+r*Math.sin(a)});
   let penalty=r*.14;
   for(const p of placed.values())penalty+=Math.max(0,gap-Math.hypot(p.x-q.x,p.y-q.y));
   if(penalty<worst){best=q;worst=penalty}
   if(penalty<=r*.14)break;
  }
  placed.set(id,best);
 }
 return placed;
}

/** Try detours on either side of the direct path, testing the actual
 * polyline or curve against nearby pins and the upright labels. */
export function routeGeometry(a:XY,b:XY,obstacles:Box[],size:XY,angular=false){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
 const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 const curve=(c:XY,t:number)=>({
  x:(1-t)**2*a.x+2*t*(1-t)*c.x+t*t*b.x,
  y:(1-t)**2*a.y+2*t*(1-t)*c.y+t*t*b.y
 });
 // The middle leg runs parallel to the direct path. Its midpoint is the
 // arrow position, including when the reader follows an incoming route.
 const elbow=(c:XY,t:number)=>{
  const weight=Math.min(1,4*t,4*(1-t));
  return {x:a.x+dx*t+(c.x-mid.x)*weight,y:a.y+dy*t+(c.y-mid.y)*weight};
 };
 const sample=angular?elbow:curve;
 const bend=angular?Math.min(24,len*.105):Math.min(38,len*.25);
 const steps=Math.max(4,Math.min(240,Math.ceil(len/9)));
 let best=mid,least=Infinity;
 const candidates=angular&&len>75?[1,-1,0,2,-2,3,-3]:[0,1,-1,2,-2,3,-3];
 for(const k of candidates){
  const c={x:mid.x-dy/len*bend*k,y:mid.y+dx/len*bend*k};
  let penalty=candidates.indexOf(k)*.3;
  if(angular&&len>30&&obstacles.some(r=>c.x>r.x-12&&c.x<r.x+r.width+12&&c.y>r.y-12&&c.y<r.y+r.height+12))penalty+=100;
  for(let i=1;i<steps&&penalty<least;i++){
   const p=sample(c,i/steps);
   if(p.x<5||p.y<5||p.x>size.x-5||p.y>size.y-5)penalty+=10;
   for(const r of obstacles){
    if(p.x>r.x&&p.x<r.x+r.width&&p.y>r.y&&p.y<r.y+r.height)penalty++;
   }
  }
  if(penalty<least){best=c;least=penalty}
  if(!penalty)break;
 }
 if(angular){
  const path=[a,elbow(best,.25),elbow(best,.75),b].map(p=>p.x+' '+p.y).join('L');
  return {d:'M'+path,transform:'translate('+best.x+' '+best.y+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')',length:len,control:best};
 }
 const t=len<100 ? .5 : .61,arrow=sample(best,t);
 const angle=Math.atan2((1-t)*(best.y-a.y)+t*(b.y-best.y),(1-t)*(best.x-a.x)+t*(b.x-best.x))*180/Math.PI;
 return {d:'M'+a.x+' '+a.y+'Q'+best.x+' '+best.y+' '+b.x+' '+b.y,
  transform:'translate('+arrow.x+' '+arrow.y+') rotate('+angle+')',length:len,control:best};
}
