import type {Branch,Concept,Discipline,Relationship} from './types';
import {branches} from './branches';
import {atlas} from './data/atlas';

// Locations belong to the science, independent of filters and translated names.
export const fields:Discipline[]=['physics','methods','astronomy','materials','mathematics','earth','chemistry','computing','engineering','biology','society','medicine'];
export type XY={x:number;y:number};
export type Box=XY&{width:number;height:number};
export const fieldPoint=(d:Discipline):XY=>({x:fields.indexOf(d)%3,y:Math.floor(fields.indexOf(d)/3)});

// The layout follows the shape of each field. Wider regions give larger branches
// space for more steps. All dimensions are fractions of the field's own tile.
type District = [cx:number,cy:number,width:number,height:number];
const districts: Record<string,District>={
  'physics-mechanics':    [.35,.33,.24,.17],
  'physics-thermal':      [.67,.32,.24,.16],
  'physics-fields':       [.50,.51,.54,.15],
  'physics-quantum':      [.37,.69,.30,.17],
  'physics-condensed':    [.67,.68,.17,.14],
  'methods-instruments':  [.50,.36,.49,.21],
  'methods-inference':    [.50,.65,.56,.29],
  'astronomy-observation':[.33,.60,.30,.29],
  'astronomy-stars':      [.42,.34,.31,.17],
  'astronomy-cosmology':  [.67,.60,.26,.22],
  'materials-structure':  [.33,.40,.27,.28],
  'materials-phases':     [.67,.40,.27,.28],
  'materials-functional': [.50,.70,.42,.21],
  'math-number':          [.35,.33,.27,.18],
  'math-geometry':        [.68,.33,.25,.18],
  'math-analysis':        [.50,.52,.54,.15],
  'math-probability':     [.32,.69,.27,.15],
  'math-logic':           [.66,.71,.25,.17],
  'earth-geology':        [.40,.37,.32,.25],
  'earth-climate':        [.68,.47,.20,.25],
  'earth-water':          [.38,.66,.25,.18],
  'chemistry-structure':  [.36,.39,.22,.20],
  'chemistry-reactions':  [.61,.39,.19,.20],
  'chemistry-organic':    [.33,.66,.23,.19],
  'chemistry-biochemistry':[.67,.66,.23,.19],
  'computing-algorithms': [.33,.35,.30,.25],
  'computing-information':[.67,.35,.27,.22],
  'computing-learning':   [.34,.64,.29,.25],
  'computing-systems':    [.66,.65,.25,.22],
  'engineering-control':   [.50,.37,.43,.25],
  'engineering-mechanical':[.36,.61,.18,.19],
  'engineering-electrical':[.65,.62,.20,.20],
  'biology-cells':        [.33,.37,.25,.21],
  'biology-genetics':     [.65,.38,.28,.22],
  'biology-evolution':    [.33,.65,.31,.25],
  'biology-physiology':   [.67,.65,.26,.22],
  'society-psychology':   [.32,.37,.29,.24],
  'society-economics':    [.66,.37,.27,.22],
  'society-networks':     [.33,.65,.22,.17],
  'society-language':     [.67,.65,.22,.17],
  'medicine-disease':     [.50,.34,.43,.23],
  'medicine-immunity':    [.33,.60,.27,.22],
  'medicine-therapeutics':[.65,.58,.24,.17]
};

function region(branch:Branch):Box {
  const origin=fieldPoint(branch.discipline);
  const [cx,cy,width,height]=districts[branch.id];
  return {x:origin.x+cx-width/2, y:origin.y+cy-height/2, width, height};
}

function layoutBranch(items:Concept[],edges:Relationship[],box:Box,points:Map<string,XY>){
  const before=new Map(items.map(c=>[c.id,[] as string[]]));
  const after=new Map(items.map(c=>[c.id,[] as string[]]));
  for(const {source,target} of edges){
    if(!before.has(target)||!after.has(source))continue;
    before.get(target)!.push(source);
    after.get(source)!.push(target);
  }

  // Constrain chronology by the graph, including discoveries in the same year.
  // Rank and remaining depth give every node a range of legal columns.
  const pending=items.sort((a,b)=>a.date.year-b.date.year||a.id.localeCompare(b.id,'en'));
  const ranks=new Map<string,number>();
  while(pending.length){
    const next=pending.findIndex(c=>before.get(c.id)!.every(id=>ranks.has(id)));
    if(next<0)throw new Error('Cyclic discovery path in '+pending[0].branchId);
    const {id}=pending.splice(next,1)[0];
    ranks.set(id,Math.max(0,...before.get(id)!.map(p=>ranks.get(p)!+1)));
  }
  const order=[...ranks.keys()],depth=new Map<string,number>();
  for(const id of [...order].reverse()){
    depth.set(id,Math.max(0,...after.get(id)!.map(p=>depth.get(p)!+1)));
  }
  const n=Math.max(Math.ceil(Math.sqrt(order.length*1.9)),1+Math.max(...ranks.values()));
  const columns=Array.from({length:n},()=>[] as string[]);
  const indices=new Map<string,number>();
  order.forEach((id,i)=>{
    const first=Math.max(0,...before.get(id)!.map(p=>indices.get(p)!+1));
    const last=n-1-depth.get(id)!;
    const target=(i+.5)*n/order.length-.5;
    const cost=(j:number)=>Math.abs(j-target)+Math.max(0,columns[j].length+1-Math.ceil(order.length/n))*.75;
    let index=first;
    for(let j=first+1;j<=last;j++)if(cost(j)<cost(index))index=j;
    columns[index].push(id);
    indices.set(id,index);
  });

  // Sort by the vertical midpoint of each node's neighbors, alternating sides.
  // Close links then share a lane wherever the rest of the graph permits.
  const lanes=new Map<string,number>();
  function position(col:string[]) {
    col.forEach((id,j)=>lanes.set(id,(j+.5)/col.length));
  }
  columns.forEach(position);
  for(const neighbors of [before,after,before]){
    for(const col of neighbors===before?columns:[...columns].reverse()){
      const midpoint=(id:string)=>{
        const links=neighbors.get(id)!;
        return links.length?links.reduce((sum,k)=>sum+lanes.get(k)!,0)/links.length:lanes.get(id)!;
      };
      col.sort((a,b)=>midpoint(a)-midpoint(b));
      position(col);
    }
  }
  columns.forEach((col,i)=>col.forEach((id,j)=>{
    // Stagger adjacent columns so that a long link rarely bisects another point.
    const u=n===1 ? .5 : i/(n-1);
    const v=(j+.5+(i%2?1:-1)*.25)/col.length;
    points.set(id,{x:box.x+box.width*(.06+.88*u),y:box.y+box.height*v});
  }));
}

export function makeGeography(concepts:Concept[],relationships:Relationship[]=atlas.relationships){
  const points=new Map<string,XY>(),centers=new Map<string,XY>(),regions=new Map<string,Box>();
  for(const branch of branches){
    const box=region(branch);
    regions.set(branch.id,box);
    centers.set(branch.id,{x:box.x+box.width/2,y:box.y+box.height/2});
    layoutBranch(concepts.filter(c=>c.branchId===branch.id),relationships,box,points);
  }
  return {points,centers,regions};
}
export const geography=makeGeography(atlas.concepts);

// Clockwise positions around a selected idea. Neighboring routes fan out
// toward the perimeter without passing through a second ring of continents.
const orbit:Record<number,number[]>={
  4:[0,2,7], 5:[0,2,8,6], 6:[0,1,2,8,6],
  7:[0,1,2,8,7,6], 8:[0,1,2,5,8,6,3], 9:[0,1,2,5,8,7,6,3]
};

// Tile coordinates span the original relief image. Changes in the container
// should expose more ocean, never stretch the coastline or reorder the fields.
export const terrainAspect=780/500;
function fit(w:number,h:number,across:number,down:number){
  const cellH=Math.min(w/(terrainAspect*across),h/down);
  const cellW=cellH*terrainAspect;
  return {cellW,cellH,left:(w-cellW*across)/2,top:(h-cellH*down)/2};
}

export function frame(visibleFields:Discipline[],w:number,h:number,focus?:Discipline){
  const ids=fields.filter(d=>visibleFields.includes(d)),count=ids.length;
  let across=3,down=3;
  const locations=new Map<Discipline,XY>();
  if(focus&&ids.includes(focus)&&orbit[count]){
    locations.set(focus,{x:1,y:1});
    const origin=fieldPoint(focus);
    const bearing=(d:Discipline)=>{
      const p=fieldPoint(d);
      return (Math.atan2(p.y-origin.y,p.x-origin.x)+Math.PI*.875+Math.PI*2)%(Math.PI*2);
    };
    const neighbors=ids.filter(d=>d!==focus).sort((a,b)=>bearing(a)-bearing(b));
    neighbors.forEach((d,i)=>{
      const slot=orbit[count][i];
      locations.set(d,{x:slot%3,y:Math.floor(slot/3)});
    });
  }else{
    // The overview follows the permanent geography, three fields per row.
    // Keep a short route on one row even in a tall phone preview.
    across=count===4?2:Math.max(1,Math.min(3,count));
    down=Math.max(1,Math.ceil(count/across));
    ids.forEach((d,i)=>{
      const y=Math.floor(i/across),rowSize=Math.min(across,count-y*across);
      locations.set(d,{x:i%across+(across-rowSize)/2,y});
    });
  }
  const {cellW,cellH,left,top}=fit(w,h,across,down);
  const project=({x,y}:XY)=>{
    const gx=Math.floor(x),gy=Math.floor(y),base=locations.get(fields[gy*3+gx])!;
    return {x:left+cellW*(base.x+x-gx),y:top+cellH*(base.y+y-gy)};
  };
  const regions=ids.map(id=>{
    const p=locations.get(id)!;
    return {id,x:50+100*(p.x+.5-across/2)*cellW/w,y:50+100*(p.y+.5-down/2)*cellH/h,
      rx:42*cellW/w,ry:40*cellH/h,here:id===focus};
  });
  return {regions,project,across,down,cellW,cellH,left,top};
}

// A branch has its own close-up. Fit the full unfiltered extent so filtering
// never shifts landmarks, and keep the date order from the field overview.
export function closeUp(items:XY[],w:number,h:number){
 const cell=fit(w,h,1,1);
 const xs=items.map(p=>p.x),ys=items.map(p=>p.y);
 const left=Math.min(...xs),top=Math.min(...ys);
 const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
 return (p:XY)=>({
  x:width?cell.left+cell.cellW*(.125+.75*(p.x-left)/width):w/2,
  y:height?cell.top+cell.cellH*(.24+.57*(p.y-top)/height):h/2
 });
}

export function connectedArea(idea:Concept,edges:Relationship[],byId:Map<string,Concept>){
 const direct=edges.filter(e=>e.source===idea.id||e.target===idea.id);
 const adjacent=new Set(direct.map(e=>e.source===idea.id?e.target:e.source));
 const territories=new Set([idea.discipline,...Array.from(adjacent,id=>byId.get(id)!.discipline)]);
 const near=new Set([...adjacent,idea.id]);
 const adjacentEdges=edges.filter(e=>(near.has(e.source)||near.has(e.target))&&territories.has(byId.get(e.source)!.discipline)&&territories.has(byId.get(e.target)!.discipline));
 const local=(e:Relationship)=>Number(byId.get(e.source)!.branchId===byId.get(e.target)!.branchId);
 adjacentEdges.sort((a,b)=>local(b)-local(a));
 // A bounded second ring keeps dense networks legible. Selecting a neighbor
 // reveals its complete set of connections.
 const context=[...direct];
 for(const e of adjacentEdges){
  if(direct.includes(e))continue;
  if(near.has(e.source)&&near.has(e.target)||context.length<direct.length+5)context.push(e);
 }
 return {direct,adjacent,territories,context};
}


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
 const box=candidates.find(r=>blocked.every(q=>r.x+r.width+2<=q.x||r.x>=q.x+q.width+2||r.y+r.height+2<=q.y||r.y>=q.y+q.height+2));
 if(box)blocked.push(box);
 return box;
}
