import {useLayoutEffect,useRef,type RefObject} from 'react';
import type {AtlasProjection} from './strataCamera';
import {fieldPoint,fields,type XY} from './strataMap';
import {heightMap} from './strataTerrain';
import type {Discipline} from './types';

// The terrain, including the extra margin around each coast, stays in atlas
// coordinates. Height is expressed in units of one row, before camera tilt.
const tileSpan=1.10;
const land=fields.map(id=>{
  const p=fieldPoint(id);
  return {id,x:p.x+.5,y:p.y+.5,sample:heightMap(id)};
});
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>n*n*(3-2*n);
function altitude(h:number){
  if(h<=0)return 0;
  const n=h*9;
  // A steep shelf at sea level and a short bevel on each terrace.
  const terraces=Math.floor(n)+smooth(clamp((n%1-.72)/.28));
  return .043*smooth(clamp(h/.045))+.135*(.42*h+.58*terraces/9);
}
export function atlasHeight(id:Discipline,p:XY){
  const f=land[fields.indexOf(id)];
  return altitude(f.sample(.5+(p.x-f.x)/tileSpan,.5+(p.y-f.y)/tileSpan));
}

export type AtlasTile={
  id:Discipline;x:number;y:number;span:number;steps:number;
  level:Float32Array;z:Float32Array;
};
// Both render paths share the exact same height samples. The larger grid is
// requested only once the camera has stopped over a visible, enlarged field.
function tile(f:typeof land[number],steps:number):AtlasTile{
  const level=new Float32Array((steps+1)**2),z=new Float32Array(level.length);
  for(let y=0;y<=steps;y++)for(let x=0;x<=steps;x++){
    const i=y*(steps+1)+x;
    level[i]=f.sample(x/steps,y/steps);
    z[i]=altitude(level[i]);
  }
  return {id:f.id,x:f.x,y:f.y,span:tileSpan,steps,level,z};
}

function visible(p:AtlasProjection,f:typeof land[number]){
  const half=tileSpan/2;
  const top=(f.y-half-p.cy)*p.sy,bottom=top+tileSpan*p.sy;
  const maxQ=1-top*p.sin/p.focal;
  if(maxQ<=0||bottom*p.cos < -p.height/2*maxQ)return false;
  if(top*p.cos-.27*p.sy*p.sin > p.height/2*maxQ)return false;
  return (Math.abs(f.x-p.cx)-half)*p.sx <= p.width/2*maxQ;
}

// Project the grid on the same plane as the coasts. Subdivide by powers of
// two to keep a stable scale as more detail becomes visible.
function ocean(g:CanvasRenderingContext2D,p:AtlasProjection){
  const {width:w,height:h,sx,sy,cos,sin,project}=p;
  const sea=g.createRadialGradient(w*.42,h*.43,0,w*.42,h*.43,Math.max(w,h)*.71);
  sea.addColorStop(0,'#2b3739');
  sea.addColorStop(.76,'#171e20');
  sea.addColorStop(1,'#101618');
  g.fillStyle=sea;
  g.fillRect(0,0,w,h);
  const unit=2**Math.round(Math.log2(30/Math.sqrt(sx*sy*cos)));
  const left=p.cx-2.5*w/sx,right=p.cx+2.5*w/sx;
  const top=p.cy-2.5*h/(sy*cos);
  const bottom=p.cy+Math.min(2*h/(sy*cos),p.focal*.95/(sy*sin||1));
  const segment=(a:XY,b:XY)=>{g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)};
  for(const interval of [unit,4*unit]){
    g.beginPath();
    for(let x=Math.ceil(left/interval)*interval;x<right;x+=interval)
      segment(project({x,y:top}),project({x,y:bottom}));
    for(let y=Math.ceil(top/interval)*interval;y<bottom;y+=interval)
      segment(project({x:left,y}),project({x:right,y}));
    g.lineWidth=.8;
    g.strokeStyle=interval===unit?'#acc8c91a':'#acc8c923';
    g.stroke();
  }
  g.beginPath();
  const step=unit*4;
  for(let x=Math.ceil(left/step)*step;x<right;x+=step){
    for(let y=Math.ceil(top/step)*step;y<bottom;y+=step){
      const a=project({x,y});
      if(a.x<0||a.y<0||a.x>w||a.y>h)continue;
      g.moveTo(a.x-3,a.y);g.lineTo(a.x+3,a.y);
      g.moveTo(a.x,a.y-3);g.lineTo(a.x,a.y+3);
    }
  }
  g.strokeStyle='#c6dfdc69';g.lineWidth=1;g.stroke();
}

// In the 2D fallback bake terraced heights into a shaded relief. Horizontal
// strips follow the change in perspective across the field during navigation.
const charts=new WeakMap<AtlasTile,{slope:number;selected:boolean;image:HTMLCanvasElement}>();
function chart(t:AtlasTile,slope:number,selected:boolean){
  const prior=charts.get(t);
  if(prior?.slope===slope&&prior.selected===selected)return prior.image;
  const {steps:n,z,level}=t;
  const image=document.createElement('canvas');
  const w=image.width=n+1,h=image.height=n+1;
  const ctx=image.getContext('2d')!;
  const frame=ctx.createImageData(w,h),pixels=frame.data;
  for(let j=1;j<n;j++)for(let i=1;i<n;i++){
    const k=j*w+i,b=level[k];
    if(b<-.15)continue;
    const dx=(z[k+1]-z[k-1])*n/(2*tileSpan),dy=(z[k+w]-z[k-w])*n/(2*tileSpan);
    const light=(dx*.72+dy*.64+.91)/(1.32*Math.sqrt(1+dx*dx+dy*dy));
    const contour=Math.floor(b*9+.32)!==Math.floor(level[k-w]*9+.32);
    const shade=(96+99*smooth(clamp((b+.03)/.95)))*(.64+.56*light)+(contour?19:0);
    const coast=selected&&Math.abs(b-.042)<Math.max(.004,1.8/n);
    const top=Math.round(j-z[k]*slope*n/tileSpan);
    const bottom=Math.max(top+1,Math.round(j+1-z[k+w]*slope*n/tileSpan));
    for(let y=Math.max(0,top);y<bottom;y++){
      const index=(y*w+i)*4,l=b<0?15:shade,rim=coast&&y===top;
      pixels[index]=rim?255:l-11;
      pixels[index+1]=rim?225:l+3;
      pixels[index+2]=rim?32:l;
      pixels[index+3]=b<0?190*smooth(1+b/.15):255;
    }
  }
  ctx.putImageData(frame,0,0);
  charts.set(t,{slope,image,selected});
  return image;
}
function shade(g:CanvasRenderingContext2D,p:AtlasProjection,tiles:AtlasTile[],active?:Discipline){
  const slope=Math.max(.20,Math.round(p.sin/p.cos*3)/3);
  for(const t of tiles){
    const image=chart(t,slope,t.id===active),steps=Math.min(128,Math.ceil(p.sy/7));
    const x=t.x-tileSpan/2,y=t.y-tileSpan/2;
    for(let i=0;i<steps;i++){
      const a=p.project({x,y:y+tileSpan*i/steps});
      const b=p.project({x:x+tileSpan,y:y+tileSpan*(i+1)/steps});
      if(b.y<0||a.y>p.height)continue;
      g.drawImage(image,0,image.height*i/steps,image.width,image.height/steps,
        a.x,a.y,b.x-a.x,b.y-a.y+.65);
    }
  }
}

function mount(canvas:HTMLCanvasElement){
  const g=canvas.getContext('2d')!;
  const surfaces=new Map<Discipline,AtlasTile>();
  let engine:ReturnType<typeof import('./atlasRelief').createAtlasRelief>|undefined;
  let projection:AtlasProjection,active:Discipline|undefined;
  let timer=0,closed=false;
  function fallback(){
    engine?.dispose();engine=undefined;
    if(!closed){paint();refine()}
  }
  function paint(){
    const p=projection;
    if(!p||p.width<=1||p.height<=1)return;
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2600000/(p.width*p.height)));
    const w=Math.round(p.width*ratio),h=Math.round(p.height*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    g.setTransform(w/p.width,0,0,h/p.height,0,0);
    ocean(g,p);
    const tiles=land.filter(f=>visible(p,f)).map(f=>{
      const current=surfaces.get(f.id)??tile(f,96);
      surfaces.set(f.id,current);
      return current;
    });
    if(engine){
      try{
        engine.paint(p,tiles,active);
        canvas.dataset.terrain='relief';
        return;
      }catch{fallback();return}
    }
    shade(g,p,tiles,active);
    canvas.dataset.terrain='shaded';
  }
  // Never rebuild the mesh in a pan or zoom frame. Limit the work per
  // refresh on slower devices and discard the queue on the next gesture.
  function refine(){
    window.clearTimeout(timer);
    timer=window.setTimeout(()=>{
      if(projection.width<=1||projection.height<=1)return;
      const fields=land.filter(f=>visible(projection,f));
      const enlarged=projection.sx>520&&fields.length<=6;
      const steps=engine?(enlarged?232:96):(enlarged?420:192);
      const pending=fields.filter(f=>surfaces.get(f.id)?.steps!==steps);
      const batch=()=>{
        if(!pending.length)return;
        const start=performance.now();
        do{
          const f=pending.shift()!;
          surfaces.set(f.id,tile(f,steps));
        }while(pending.length&&performance.now()-start<8);
        paint();
        if(pending.length)timer=window.setTimeout(batch,16);
      };
      batch();
    },150);
  }
  if(window.WebGL2RenderingContext){
    import('./atlasRelief').then(({createAtlasRelief})=>{
      if(closed)return;
      engine=createAtlasRelief(canvas,fallback);
      paint();refine();
    }).catch(fallback);
  }
  return {
    update(p:AtlasProjection,selected?:Discipline){
      if(p===projection&&selected===active)return;
      projection=p;active=selected;
      paint();refine();
    },
    dispose(){
      closed=true;
      window.clearTimeout(timer);
      engine?.dispose();
    }
  };
}

export function useAtlasTerrain(ref:RefObject<HTMLCanvasElement|null>,projection:AtlasProjection,active:Discipline|undefined){
  const layer=useRef<ReturnType<typeof mount>|null>(null);
  useLayoutEffect(()=>{
    if(!ref.current)return;
    const controller=layer.current=mount(ref.current);
    return ()=>{controller.dispose();layer.current=null};
  },[ref]);
  useLayoutEffect(()=>{layer.current?.update(projection,active)},[projection,active]);
}
