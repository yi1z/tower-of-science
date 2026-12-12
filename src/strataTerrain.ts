import type {Discipline} from './types';
import {fields} from './strataMap';

export interface Territory {
  id: Discipline;
  x: number; y: number; rx: number; ry: number;
  here: boolean;
}

// Elevation is sampled in local coordinates. Every zoom, directory, journey and
// language therefore shows the same coastline, independent of neighboring fields.
const tones: Record<Discipline, [number,number,number]> = {
  physics:[0,7,7], methods:[9,7,0], astronomy:[1,5,14], materials:[8,4,7],
  mathematics:[4,6,4], earth:[10,8,0], chemistry:[7,4,2], computing:[0,8,10],
  engineering:[3,6,10], biology:[1,10,2], society:[10,3,5], medicine:[8,3,0]
};
const {abs, min, max, sin, cos, floor} = Math;
const length = (x: number,y: number) => Math.sqrt(x*x+y*y);
const contours: Record<Discipline, (x:number,y:number) => number> = {
  physics: (x,y) => 1-length(x,y)-.18*cos(6*x)*sin(y*4)-.12*sin(y*8+x*4),
  methods: (x,y) => 1-max(abs(x+.21*y),abs(y-x*.20),.66*abs(y-x))-.12*cos(x*8),
  astronomy: (x,y) => min(1.045-length(x,y),length(x-.68,y+.63)-.56)+.12*sin(6*x+y),
  materials: (x,y) => 1-max(abs(y+.19*x),abs(x*.85-y*.5),abs(x*.91+y*.52))-.09*abs(sin(13*x)),
  mathematics: (x,y) => 1-length(x,y)+.15*cos(4*Math.atan2(y,x)+2*length(x,y)),
  earth: (x,y) => 1-length(x,y)+.15*sin(5*x+5*y)+.09*cos(8*y+9*x)-(abs(y+x*.7-.2)<.07 ? .16 : 0),
  chemistry: (x,y) => .70-min(length(x+.47,y-.17),length(x,y+.45),length(x-.46,y-.19)),
  computing: (x,y) => .98-max(abs(x),abs(y),.64*(abs(x)+abs(y)))+.078*Math.sign(sin(9*y+2))-.076*Math.sign(cos(x*10)),
  engineering: (x,y) => 1-length(x,y)+.095*sin(9*Math.atan2(y,x))+.09*cos(y*6),
  biology: (x,y) => 1-length(x,y)+.14*sin(4*y+x*4)-.14*cos(x*8-y*4)+.07*sin(y*12),
  society: (x,y) => 1-length(x,y)+.14*cos(5*Math.atan2(y,x)-1)+.05*sin(x*13),
  medicine: (x,y) => 1-length(x,y)+.21*cos(4*Math.atan2(y,x)+.54)-.08*cos(7*y)
};

let seed=771;
const table=Float32Array.from({length:4096},()=>{
  seed=seed*16807%2147483647;
  return seed/2147483647-.5;
});
const smooth=(v:number)=>v*v*(3-2*v);
function noise(x:number,y:number) {
  const u=floor(x),v=floor(y),k=(u+v*67)&4095,t=smooth(x-u),s=smooth(y-v);
  return (1-s)*((1-t)*table[k]+t*table[(k+1)&4095])+s*((1-t)*table[(k+67)&4095]+t*table[(k+68)&4095]);
}

// Coordinates here span one tile, with zero elevation at its shoreline.
export function heightMap(id:Discipline){
  const i=fields.indexOf(id),land=contours[id];
  return (x:number,y:number)=>{
    const u=(x-.5)*2.88,v=(y-.5)*2.94,dx=u+i*4.12,dy=v-i*2.72;
    return land(u,v)+.31*noise(dx*3,dy*3)+.14*noise(dx*7,dy*7)+.067*noise(dx*16,dy*16)
      +.029*noise(dx*41,dy*41)+.012*noise(dx*87,dy*87);
  };
}

export function terrainBounds(r:Territory,branch=false){
  // Keep the bay offset and magnification relative to the fitted cell,
  // even in a tall viewport. Return fractions of the entire viewport.
  const bay=branch&&r.id==='astronomy';
  const crop=bay?1.91:branch?1.76:1;
  const cellW=r.rx/42,cellH=r.ry/40;
  const width=cellW*1.092*crop,height=cellH*1.092*crop;
  return {
    x:r.x/100+(bay ? .16*cellW : 0)-width/2,
    y:r.y/100-(bay ? .09*cellH : 0)-height/2,
    width,height
  };
}

function markings(ctx:CanvasRenderingContext2D,id:Discipline) {
  ctx.globalCompositeOperation='source-atop';
  ctx.scale(ctx.canvas.width/400,ctx.canvas.height/260);
  ctx.strokeStyle='#1b3e4836';
  ctx.lineWidth=.65;
  for(let j=0;j<17;j++){
    ctx.beginPath();
    switch(id){
      case 'physics':
      case 'earth':
      case 'biology':
        for(let x=0;x<401;x+=3){
          const y=id==='earth'?j*19+66-abs(x-148)*.72:
            id==='physics'?j*18-17+12*sin(x*.049+j*.31):j*17-17+23*cos(x*.025+j*.5);
          ctx.lineTo(x,y);
        }
        break;
      case 'methods':
      case 'astronomy':
      case 'mathematics':
      case 'society': {
        const r=j*14+18;
        const tilt=id==='astronomy'?-.58:id==='mathematics'?j*.19:.24;
        ctx.ellipse(164+(id==='society'?j%3*85:0),124,r,r*(id==='astronomy'? .44 :id==='methods'?1:.78),tilt,0,2*Math.PI);
        break;
      }
      default:
        ctx.moveTo(0,j*19);ctx.lineTo(400,j*19);
        ctx.moveTo(j*24,0);ctx.lineTo(j*24+(id==='computing'?0:id==='materials'?136:-155),260);
    }
    ctx.stroke();
  }
}

// The overview stays cached. Bound the larger tiles because readers may visit
// all twelve fields in one sitting. Neither cache depends on viewport size.
const overview = new Map<string,HTMLCanvasElement>();
const enlarged = new Map<string,HTMLCanvasElement>();
function tile(id:Discipline,detail:boolean) {
  const tiles=detail?enlarged:overview;
  const cached=tiles.get(id);
  if(cached)return cached;
  const i=fields.indexOf(id),tone=tones[id],elevation=heightMap(id);
  const canvas=document.createElement('canvas');
  const w=canvas.width=detail?780:273,h=canvas.height=detail?500:175;
  const ctx=canvas.getContext('2d')!;
  const image=ctx.createImageData(w,h),pixels=image.data;
  const z=new Float32Array(w*h);
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++)z[x+y*w]=elevation(x/w,y/h);
  }
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const j=x+y*w,t=z[j],p=j*4;
    if(t<0){
      if(t>-.024){
        pixels[p]=66;pixels[p+1]=92;pixels[p+2]=102;pixels[p+3]=225;
      }else if(abs(t+.074)<.007||abs(t+.137)<.005){
        pixels[p]=146;pixels[p+1]=178;pixels[p+2]=187;pixels[p+3]=110;
      }
      continue;
    }
    const light=(z[j+1]-z[j-1]+z[j+w]-z[j-w])*w;
    const level=floor(t*9),slope=min(1,level/4);
    const cliff=level!==floor(z[j-w]*9)||level!==floor(z[j-1]*9);
    const stripe=(x+y*(i%2?-1:1))*(detail?1:3);
    const hatch=abs(stripe)%11<1.75&&t<.41?18:0;
    const shade=min(238,134+89*slope+max(-18,min(18,light*.64))-(cliff?41:0)+table[j&4095]*8+(t*9%1)*9-hatch);
    for(let k=0;k<3;k++)pixels[p+k]=shade+tone[k]+(k*6-5)*(1-slope);
    pixels[p+3]=255;
  }
  ctx.putImageData(image,0,0);
  markings(ctx,id);
  if(detail&&tiles.size>=6)tiles.delete(tiles.keys().next().value!);
  tiles.set(id,canvas);
  return canvas;
}

// Share the texture and its exact footprint between the 2D and 3D renderers.
export function terrainTile(r:Territory,w:number,h:number,branch:boolean){
  const rect=terrainBounds(r,branch);
  const width=rect.width*w,height=rect.height*h;
  const image=tile(r.id,width>435);
  return {image,x:rect.x*w,y:rect.y*h,width,height};
}

// Quiet survey marks give the ocean a scale, particularly in the open water
// on a portrait display. Draw below every field, label and route.
function ocean(g:CanvasRenderingContext2D,w:number,h:number){
  const sea=g.createRadialGradient(w*.46,h*.51,0,w*.46,h*.51,max(w,h)*.69);
  sea.addColorStop(0,'#263e48');
  sea.addColorStop(.56,'#172931');
  sea.addColorStop(1,'#0b151b');
  g.fillStyle=sea;
  g.fillRect(0,0,w,h);
  const grid=w<600?26:36;
  g.fillStyle='#8da8b01c';
  for(let x=w/2%grid;x<w;x+=grid)g.fillRect(x,0,1,h);
  for(let y=h/2%grid;y<h;y+=grid)g.fillRect(0,y,w,1);
  if(min(w,h)<185)return;
  g.save();
  g.translate(w/2+.5,h/2+.5);
  const interval=grid*4;
  g.fillStyle='#bdced652';
  for(let x=-floor(w/2/interval)*interval;x<w/2;x+=interval){
    for(let y=-floor(h/2/interval)*interval;y<h/2;y+=interval){
      g.fillRect(x-3.5,y-.5,7,1);
      g.fillRect(x-.5,y-3.5,1,7);
    }
  }
  const r=max(w,h)*.452;
  g.strokeStyle='#9cbdc527';
  g.lineWidth=.8;
  g.beginPath();
  g.arc(0,0,r,0,2*Math.PI);
  g.stroke();
  g.beginPath();
  for(let i=0;i<180;i++){
    const a=i*Math.PI/90,outer=r+(i%5?4:8);
    g.moveTo((r+1)*cos(a),(r+1)*sin(a));
    g.lineTo(outer*cos(a),outer*sin(a));
  }
  g.strokeStyle='#9cbdc540';
  g.stroke();
  g.setLineDash([2,7]);
  g.beginPath();
  g.arc(0,0,.91*r,0,2*Math.PI);
  g.stroke();
  g.restore();
}

/** Redraw terrain only on changes in framing. Pins and connections are separate. */
export function terrain(canvas:HTMLCanvasElement,w:number,h:number,regions:Territory[],branch=false) {
  if(!w||!h)return;
  const dpr=min(2,window.devicePixelRatio);
  canvas.width=max(1,Math.round(w*dpr));
  canvas.height=max(1,Math.round(h*dpr));
  const g=canvas.getContext('2d')!;
  g.scale(canvas.width/w,canvas.height/h);
  ocean(g,w,h);
  for(const r of regions){
    const {image,x,y,width,height}=terrainTile(r,w,h,branch);
    g.shadowOffsetY=(w<600?2:4)*dpr;
    g.shadowColor='#40515b';
    g.drawImage(image,x,y,width,height);
  }
  g.shadowColor='transparent';
  const grid=w<600?26:36;
  g.fillStyle='#d6e1df58';
  for(let x=w/2%grid;x<w;x+=grid){
    g.fillRect(x,0,1,7);g.fillRect(x,h-7,1,7);
  }
}
