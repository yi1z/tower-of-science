import type {Concept,Discipline,Relationship} from './types';
import {branches} from './branches';

// The same atlas coordinates are used in both languages and for every filter.
// Each field occupies one territory. Landmarks also anchor the opening optics route.
export const fields:Discipline[]=['physics','methods','astronomy','materials','mathematics','earth','chemistry','computing','engineering','biology','society','medicine'];
export type XY={x:number;y:number};
const landmarks:Record<string,[number,number]>={
 'geometric-optics':[.48,.50],'wave-optics':[.4,.71],microscope:[.39,.31],telescope:[.5,.5],spectroscopy:[.39,.72],
 'stellar-parallax':[.31,.32],'astronomical-photography':[.48,.48],'galaxy-classification':[.76,.32],
 'period-luminosity':[.73,.68],'gravitational-lensing':[.33,.74]
};
export const fieldPoint=(d:Discipline):XY=>({x:fields.indexOf(d)%3,y:Math.floor(fields.indexOf(d)/3)});
export function makeGeography(concepts:Concept[]){
 const points=new Map<string,XY>();
 const centers=new Map<string,XY>();
 for(const d of fields){
  const {x,y}=fieldPoint(d);
  const local=branches.filter(b=>b.discipline===d);
  const taken:XY[]=[];
  for(const c of concepts.filter(c=>c.discipline===d&&landmarks[c.id])){
   const [u,v]=landmarks[c.id];const p={x:x+u,y:y+v};points.set(c.id,p);taken.push(p);
  }
  // Assign a permanent location by branch, then date. Preserve a small gap even
  // in fields whose branches have very different numbers of discoveries.
  const sites:XY[]=[];
  for(let j=0;j<11;j++)for(let i=0;i<11;i++){
   const p={x:x+.15+(i+(j%2)*.4)*.067,y:y+.19+j*.062};
   if(taken.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>.046))sites.push(p);
  }
  local.forEach((b,k)=>{
   const angle=2*Math.PI*k/local.length-Math.PI/2;
   const target={x:x+.5+Math.cos(angle)*.245,y:y+.5+Math.sin(angle)*.23};
   centers.set(b.id,target);
   const items=concepts.filter(c=>c.branchId===b.id&&!points.has(c.id)).sort((a,b)=>a.date.year-b.date.year||a.id.localeCompare(b.id));
   const distance=(p:XY)=>Math.hypot(target.x-p.x,target.y-p.y);
   const assigned=sites.sort((a,b)=>distance(a)-distance(b)).splice(0,items.length).sort((a,b)=>a.y-b.y||a.x-b.x);
   items.forEach((c,i)=>points.set(c.id,assigned[i]));
  });
 }
 return {points,centers};
}

export function frame(visibleFields:Discipline[],w:number,h:number,focus?:Discipline){
 // At neighborhood scale omit unoccupied rows and columns.
 const ids=fields.filter(d=>visibleFields.includes(d));
 const strip=ids.length<=3;
 function locate(d:Discipline){return strip?{x:ids.indexOf(d),y:0}:fieldPoint(d)}
 const coords=ids.map(locate);
 const left=Math.min(...coords.map(c=>c.x)),top=Math.min(...coords.map(c=>c.y));
 const cols=Math.max(...coords.map(c=>c.x))-left+1,rows=Math.max(...coords.map(c=>c.y))-top+1;
 const swap=cols>1&&rows===1?w/cols<175&&h>275:(h>w*1.15&&cols>rows)||(w>h*1.3&&rows>cols);
 const across=swap?rows:cols,down=swap?cols:rows;
 const project=({x,y}:XY)=>{
  const gx=Math.floor(x),gy=Math.floor(y);
  const base=locate(fields[gy*3+gx]);
  const a=(base.x+x-gx-left)/cols,b=(base.y+y-gy-top)/rows;
  return {x:w*(swap?b:a),y:h*(swap?a:b)};
 };
 const regions=ids.map(d=>{
  const p=fieldPoint(d),c=project({x:p.x+.5,y:p.y+.5});
  return {id:d,x:c.x/w*100,y:c.y/h*100,rx:42/across,ry:40/down,here:d===focus};
 });
 return {regions,project,across,down};
}

// A branch has its own close-up. Fit the full unfiltered extent so filtering
// never shifts landmarks, and keep the date order from the field overview.
export function closeUp(items:XY[],w:number,h:number){
 const xs=items.map(p=>p.x),ys=items.map(p=>p.y);
 const left=Math.min(...xs),top=Math.min(...ys);
 const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
 return (p:XY)=>({
  x:width?w*(.125+.75*(p.x-left)/width):w/2,
  y:height?h*(.24+.57*(p.y-top)/height):h/2
 });
}

export function connectedArea(idea:Concept,edges:Relationship[],byId:Map<string,Concept>){
 const direct=edges.filter(e=>e.source===idea.id||e.target===idea.id);
 const adjacent=new Set(direct.map(e=>e.source===idea.id?e.target:e.source));
 const territories=new Set([idea.discipline,...Array.from(adjacent,id=>byId.get(id)!.discipline)]);
 const near=new Set([...adjacent,idea.id]);
 const adjacentEdges=edges.filter(e=>(near.has(e.source)||near.has(e.target))&&territories.has(byId.get(e.source)!.discipline)&&territories.has(byId.get(e.target)!.discipline));
 const landmark=(e:Relationship)=>Number(!!landmarks[e.source]&&!!landmarks[e.target]);
 adjacentEdges.sort((a,b)=>landmark(b)-landmark(a));
 // A bounded second ring keeps dense networks legible. Selecting a neighbor
 // reveals its complete set of connections.
 const context=[...direct];
 for(const e of adjacentEdges){
  if(direct.includes(e))continue;
  if(near.has(e.source)&&near.has(e.target)||context.length<direct.length+5)context.push(e);
 }
 return {direct,adjacent,territories,context};
}

export type Box=XY&{width:number;height:number};
export function placeLabel(p:XY,width:number,height:number,bounds:XY,blocked:Box[],below:boolean,required:boolean){
 const {x,y}=p;
 const gap=required?24:14;
 const stack=[{x:x-width/2,y:y-gap-height},{x:x-width/2,y:y+gap}];
 // Keep the label over its own pin even when a neighboring pin clips one corner.
 // A small shift leaves the anchor inside the label's horizontal span.
 const nudge=Math.min(width*.22,18);
 const vertical=(below?stack.reverse():stack).flatMap(o=>[o,{...o,x:o.x-nudge},{...o,x:o.x+nudge}]);
 const options=[...vertical,{x:x+gap,y:y-height/2},{x:x-gap-width,y:y-height/2}];
 const candidates=options.map(o=>({x:Math.max(3,Math.min(bounds.x-width-3,o.x)),y:Math.max(3,Math.min(bounds.y-height-3,o.y)),width,height}));
 const available=candidates.find(r=>blocked.every(q=>r.x+r.width+2<=q.x||r.x>=q.x+q.width+2||r.y+r.height+2<=q.y||r.y>=q.y+q.height+2));
 const box=available;
 if(box)blocked.push(box);
 return box;
}
