import type {Concept,Discipline} from './types';
import {fieldPoint,frame,geography,terrainAspect,type XY} from './strataMap';
import {heightMap,terrainBounds} from './strataTerrain';
import {routeGeometry} from './strataRoutes';

type Stop=Pick<Concept,'discipline'|'id'>;

// Choose positions in local field coordinates, once per journey. A cluster
// such as the six Life sciences stops needs room even on a 320px screen.
// Avoid coastlines, leave a strip for the name and prefer each idea's
// geographic position. These offsets scale together with the relief.
function sites(field:Discipline,stops:Stop[]){
  const land=heightMap(field),origin=fieldPoint(field);
  const rect=terrainBounds(frame([field],terrainAspect,1).regions[0]);
  const candidates:XY[]=[];
  for(let i=8;i<=32;i++){
    for(let j=15;j<=30;j++){
      const x=i/40,y=j/40;
      if(land((x-rect.x)/rect.width,(y-rect.y)/rect.height)>.06)candidates.push({x,y});
    }
  }
  const used:XY[]=[];
  const gap=Math.min(.30,.61/Math.sqrt(stops.length));
  const distance=(a:XY,b:XY)=>Math.hypot((a.x-b.x)*terrainAspect,a.y-b.y);
  return stops.map(stop=>{
    const point=geography.points.get(stop.id)!;
    const target=stops.length===1?{x:.5,y:.5}:{x:point.x-origin.x,y:point.y-origin.y};
    let best=candidates[0],cost=Infinity;
    for(const p of candidates){
      let score=distance(p,target);
      for(const pin of used)score+=Math.max(0,gap-distance(p,pin))*8;
      if(score<cost){best=p;cost=score}
    }
    used.push(best);
    return {id:stop.id,x:origin.x+best.x,y:origin.y+best.y};
  });
}

export function journeySites(stops:Stop[]){
  const pins=new Map<string,XY>();
  for(const field of new Set(stops.map(s=>s.discipline))){
    for(const {id,x,y} of sites(field,stops.filter(s=>s.discipline===field)))pins.set(id,{x,y});
  }
  const sitesInOrder=stops.map(s=>pins.get(s.id)!);
  // Route order is fixed by the author. When two nearby sites in a field
  // could trade places, prefer a clear path. Stay close to the original
  // geography when the alternatives are equally clear.
  const map=frame(stops.map(s=>s.discipline),1000,300);
  const points=sitesInOrder.map(map.project);
  const order=points.map((_,i)=>i);
  const side=(a:XY,b:XY,p:XY)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
  const cost=()=>{
    let score=0;
    for(let i=0;i<order.length;i++){
      const a=points[order[i]];
      score+=Math.hypot(a.x-points[i].x,a.y-points[i].y);
      if(!i)continue;
      const b=points[order[i-1]],dx=b.x-a.x,dy=b.y-a.y;
      for(let j=0;j<order.length;j++){
        const p=points[order[j]];
        if(j<i-1&&j>0){
          const q=points[order[j-1]];
          if(side(a,b,p)*side(a,b,q)<0&&side(p,q,a)*side(p,q,b)<0)score+=5*map.cellH;
        }
        if(j===i-1||j===i)continue;
        const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
        const clearance=Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
        score+=18*Math.max(0,map.cellH*.15-clearance);
      }
    }
    return score;
  };
  let best=cost();
  for(let pass=0;pass<stops.length;pass++){
    const prior=best;
    for(let i=0;i<order.length;i++)for(let j=0;j<i;j++){
      if(stops[i].discipline!==stops[j].discipline)continue;
      [order[i],order[j]]=[order[j],order[i]];
      const trial=cost();
      if(trial<best)best=trial;
      else [order[i],order[j]]=[order[j],order[i]];
    }
    if(prior===best)break;
  }
  return order.map(i=>sitesInOrder[i]);
}

export function journeyFrame(stops:Stop[],sites:XY[],w:number,h:number){
  const fields=stops.map(s=>s.discipline);
  // Give single-row labels a margin above the relief, even on very wide
  // story maps. Keep the entire map centered, including its pins.
  const pad=new Set(fields).size<=3?Math.min(h*.17,28):0;
  const {regions:raw,project,cellW,cellH,top:margin}=frame(fields,w,h-2*pad);
  const regions=raw.map(r=>({...r,y:50+(r.y-50)*(1-2*pad/h),ry:r.ry*(1-2*pad/h)}));
  const points=sites.map(project).map(({x,y})=>({x,y:y+pad}));
  const compact=cellH<95;
  const labelH=compact?15:21;
  const labels=regions.map(r=>{
    const top=r.y*h/100-cellH/2;
    // Put the first row's names in open water where there is room.
    const y=margin+pad>=labelH+4&&top<margin+pad+1?top-labelH-4:top+Math.max(0,cellH*.085-labelH/2);
    const width=cellW*.96;
    return {id:r.id,x:r.x*w/100-width/2,y,width,height:labelH};
  });
  let separation=Infinity;
  for(const a of points)for(const b of points){
    if(a!==b)separation=Math.min(separation,Math.hypot(a.x-b.x,a.y-b.y));
  }
  const radius=Math.min(5.5,cellH*.054,separation*.29);
  const ring=Math.min(12,cellH*.11,separation*.52);
  // Route at a single reference scale. Pixel-based collision checks would
  // otherwise make the curves flip to the other side of a stop on resize.
  const scale=68/cellH;
  const pathPoints=points.map(p=>({x:p.x*scale,y:p.y*scale}));
  const pathLabels=labels.map(r=>({x:r.x*scale,y:r.y*scale,width:r.width*scale,height:r.height*scale}));
  const marker=8.5;
  const curves:XY[]=[];
  const segments=pathPoints.slice(1).map((end,i)=>{
    const start=pathPoints[i];
    const obstacles=pathPoints.filter(p=>p!==start&&p!==end)
      .map(p=>({x:p.x-marker,y:p.y-marker,width:marker*2,height:marker*2}));
    // Give each other leg a narrow lane so a detour goes around
    // the adjacent leg rather than doubling back over it.
    for(let j=0;j<pathPoints.length-1;j++){
      if(j===i)continue;
      const a=pathPoints[j],b=pathPoints[j+1];
      const c=curves[j]??{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const s=marker*.55;
      for(let t=.2;t<1;t+=.2)obstacles.push({
        x:(1-t)**2*a.x+2*t*(1-t)*c.x+t*t*b.x-s,
        y:(1-t)**2*a.y+2*t*(1-t)*c.y+t*t*b.y-s,
        width:s*2,height:s*2
      });
    }
    const {control}=routeGeometry(start,end,[...pathLabels,...obstacles],{x:w*scale,y:h*scale});
    curves.push(control);
    return `M${points[i].x} ${points[i].y}Q${control.x/scale} ${control.y/scale} ${points[i+1].x} ${points[i+1].y}`;
  });
  return {regions,points,labels,segments,radius,ring,compact};
}
