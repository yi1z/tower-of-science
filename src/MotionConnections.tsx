import {useLayoutEffect,useRef} from 'react';
import {useStoreApi,type Edge} from '@xyflow/react';
import {routeBounds,routeInBounds,type Route,type RouteObstacle} from './graph';
import {recordRender} from './benchmark';

interface View {transform:[number,number,number];width:number;height:number}

function containsView(bounds:RouteObstacle,view:View,pad:number){
 const {transform:[x,y,z],width,height}=view;
 return -x-pad>=bounds.left*z && width-x+pad<=bounds.right*z &&
        -y-pad>=bounds.top*z && height-y+pad<=bounds.bottom*z;
}

/** One store subscription for all SVG hit paths. Keep a small rim around the
 * screen so a short pan need not scan all routes or change the React tree. */
export function visibleRouteSelector(edges:Edge[]){
 let bounds:RouteObstacle|undefined,zoom=0,visible:Edge[]=[];
 return (view:View)=>{
  if(bounds&&view.transform[2]<=zoom*1.5&&containsView(bounds,view,32))return visible;
  zoom=view.transform[2];
  const area=routeBounds(view.transform,view.width,view.height,96);
  bounds=area;
  const next=edges.filter(edge=>routeInBounds(edge.data?.route as Route|undefined,area));
  if(next.length!==visible.length||next.some((edge,i)=>edge!==visible[i]))visible=next;
  return visible;
 };
}

/** Keep a reusable buffer of inactive lines. SVG still owns selection,
 * keyboard focus and hit testing, even while the bitmap is on screen. */
export function MotionConnections({edges}:{edges:Edge[]}){
 const canvas=useRef<HTMLCanvasElement>(null),latest=useRef(edges),refresh=useRef<()=>void>(()=>{}),store=useStoreApi();
 useLayoutEffect(()=>{latest.current=edges;refresh.current();},[edges]);
 useLayoutEffect(()=>{
  const element=canvas.current!,root=element.closest('.react-flow')!;
  const svg=root.querySelector<SVGSVGElement>('.connection-canvas')!;
  const group=svg.querySelector<SVGGElement>('.connection-paths')!,markers=svg.querySelectorAll('marker');
  const labels=root.querySelector<HTMLElement>('.react-flow__edgelabel-renderer');
  const context=element.getContext('2d');
  let timer=0,frame=0,moving=false,bounds:RouteObstacle|undefined,drawnZoom=0,drawnDpr=0;
  const paths=new WeakMap<Route,Path2D>();
  const scaleStrokes=(zoom:number)=>{
   // React Flow scales an HTML ancestor. Move that scale inside the SVG
   // instead, so non-scaling-stroke works on every path without per-edge
   // style writes. The composed transform of the geometry is unchanged.
   svg.style.transform=`scale(${1/zoom})`;
   group.setAttribute('transform',`scale(${zoom})`);
   labels?.style.setProperty('--label-scale',String(1/zoom));
   for(const marker of markers){
    marker.setAttribute('markerWidth',String(7/zoom));
    marker.setAttribute('markerHeight',String(7/zoom));
   }
  };
  const draw=()=>{
   frame=0;if(!moving||!context)return;
   const {transform,width,height}=store.getState(),zoom=transform[2],margin=320,dpr=Math.min(2,window.devicePixelRatio||1);
   const w=width+margin*2,h=height+margin*2;
   const area=routeBounds(transform,width,height,margin),{left,top}=area;
   const pixelWidth=Math.ceil(w*dpr),pixelHeight=Math.ceil(h*dpr);
   if(element.width!==pixelWidth)element.width=pixelWidth;
   if(element.height!==pixelHeight)element.height=pixelHeight;
   context.resetTransform();context.clearRect(0,0,pixelWidth,pixelHeight);
   Object.assign(element.style,{left:left+'px',top:top+'px',width:w/zoom+'px',height:h/zoom+'px',display:'block'});
   context.setTransform(dpr*zoom,0,0,dpr*zoom,-left*dpr*zoom,-top*dpr*zoom);
   context.lineJoin='round';
   const dashes=new Map<string,number[]>();
   recordRender('motionCanvas');
   for(const edge of latest.current){
    if(edge.selected||edge.style?.stroke==='#386454')continue;
    const route=edge.data?.route as Route|undefined;
    if(!route||!routeInBounds(route,area))continue;
    let path=paths.get(route);if(!path){path=new Path2D(route.path);paths.set(route,path);}
    context.strokeStyle=String(edge.style?.stroke??'#849488');context.globalAlpha=Number(edge.style?.opacity??.3)*(zoom<.16?.6:1);
    context.lineWidth=Number(edge.style?.strokeWidth??1)/zoom;
    const pattern=String(edge.style?.strokeDasharray??'');
    let dash=dashes.get(pattern);
    if(!dash){dash=pattern.split(/[ ,]+/).map(Number).filter(v=>v>0).map(v=>v/zoom);dashes.set(pattern,dash);}
    context.setLineDash(dash);
    context.stroke(path);
    const b=route.points.at(-1)!,a=route.points.at(-2)!;
    if(b.x<area.left||b.x>area.right||b.y<area.top||b.y>area.bottom)continue;
    const angle=Math.atan2(b.y-a.y,b.x-a.x),size=6/zoom;
    context.fillStyle=context.strokeStyle;context.beginPath();context.moveTo(b.x,b.y);
    context.lineTo(b.x-size*Math.cos(angle-.45),b.y-size*Math.sin(angle-.45));context.lineTo(b.x-size*Math.cos(angle+.45),b.y-size*Math.sin(angle+.45));context.closePath();context.fill();
   }
   bounds=area;drawnZoom=zoom;drawnDpr=dpr;root.classList.add('motion-raster');
  };
  const request=()=>{if(moving&&!frame)frame=requestAnimationFrame(draw);};
  refresh.current=()=>{bounds=undefined;request();};
  const settle=()=>{
   moving=false;element.style.display='none';root.classList.remove('motion-raster');
  };
  const unsubscribe=store.subscribe((state,old)=>{
   if(state.transform===old.transform&&state.width===old.width&&state.height===old.height)return;
   const zoom=state.transform[2];
   if(zoom!==old.transform[2])scaleStrokes(zoom);
   const resume=!moving;
   moving=true;
   const changedScale=resume&&(drawnZoom!==zoom||drawnDpr!==Math.min(2,window.devicePixelRatio||1));
   if(!bounds||changedScale||zoom>drawnZoom*2||zoom<drawnZoom*.5||(zoom<.16)!==(drawnZoom<.16)||!containsView(bounds,state,0))request();
   else if(resume){
    // Consecutive drags often stay inside the same cached area. Reuse it
    // until the underlying connections change or the view needs new ink.
    element.style.display='block';root.classList.add('motion-raster');
   }
   window.clearTimeout(timer);timer=window.setTimeout(settle,120);
  });
  scaleStrokes(store.getState().transform[2]);
  return()=>{refresh.current=()=>{};unsubscribe();cancelAnimationFrame(frame);window.clearTimeout(timer);settle();};
 },[store]);
 return <canvas ref={canvas} className="motion-connections" aria-hidden="true"/>;
}
