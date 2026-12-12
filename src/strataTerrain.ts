export interface Territory {x:number;y:number;rx:number;ry:number;here:boolean}
const lerp=(x:number,y:number,a:number)=>x+(y-x)*a,fade=(t:number)=>t*t*(3-2*t);
const hash=(x:number,y:number)=>{const v=Math.sin(x*73.915+y*179.67+35.54)*34661.671;return v-Math.floor(v)};
function noise(x:number,y:number){
 const u=Math.floor(x),v=Math.floor(y),a=fade(x-u),b=fade(y-v);
 return lerp(lerp(hash(u,v),hash(u+1,v),a),lerp(hash(u,v+1),hash(u+1,v+1),a),b);
}
function shape(g:CanvasRenderingContext2D,v:number[][],fill?:string|null,stroke?:string,l=1){
 g.beginPath();v.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function line(g:CanvasRenderingContext2D,v:number[][],color:string,size=1,dash:number[]=[]){
 g.beginPath(); v.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=color;g.lineWidth=size;g.setLineDash(dash);g.stroke();g.setLineDash([]);
}
/** Paint only when the framing changes. Network highlights live on a separate layer. */
export function terrain(canvas:HTMLCanvasElement,w:number,h:number,regions:Territory[]){
 const small=w<600, dpr=Math.min(2,window.devicePixelRatio);
 canvas.width=w*dpr; canvas.height=h*dpr;
 const g=canvas.getContext('2d')!;
 g.scale(dpr,dpr);
 const grid=small?32:44;
 for(let i=w/2-grid*Math.floor(w/2/grid);i<w;i+=grid){
  line(g,[[i,0],[i,h]],'#abb8bc1b',.7);
  for(let j=h/2-grid*Math.floor(h/2/grid);j<h;j+=grid){
   if(i<grid)line(g,[[0,j],[w,j]],'#abb8bc1b',.7);
   line(g,[[i-1.8,j],[i+1.8,j]],'#e4edee6b',.7);line(g,[[i,j-1.8],[i,j+1.8]],'#e4edee6b',.7);
  }
 }
 for(let s of [1,-1]){
  const l=s===1?13:w-13;
  for(let j=16,k=0;j<h-10;j+=6,k++)line(g,[[l,j],[l+s*(k%5?2:6),j]],k%5?'#8b979b7d':'#c7ced2aa',.7);
  for(let v of [1,-1]){
   const t=v===1?13:h-13;line(g,[[l+s*15,t],[l,t],[l,t+v*13]],'#ebf0ed',1.6);
  }
 }
 const relief=regions.length>4?.45:1;
 const dx=small?7.2:Math.max(7.7,w/105),dy=dx*.72,ry=dy/1.5,rx=dx/2;
 const cells:[number[][],number,string,string,string,string,number,number,number][]=[];
 const water:[number[][],string,string|null][]=[];
 for(let row=0;row*dy<h+8;row++){
  for(let col=0;col*dx<w+4;col++){
   const x=(col+(row%2)*.5)*dx,y=row*dy,u=x/w*100,v=y/h*100;
   const a=u+4.7*(noise(u*.082,v*.075)-.5)+1.8*(noise(u*.22,v*.21)-.5),b=v+6*(noise(u*.051+22,v*.096)-.5)+3.5*(noise(u*.12+31,v*.19)-.5);
   const vals=regions.map(({x,y,rx,ry},i)=>{
    const u=(a-x)/rx,v=(b-y)/ry;
    return Math.pow(Math.abs(u)**3+Math.abs(v)**3,1/3)+.13*(noise(u*2+i,v*2)-.45);
   });
   const d=Math.min(...vals),region=vals.indexOf(d);
   const diff=Math.min(...vals.filter((_,k)=>k!==region))-d;
   const edge=Math.min(1-d,(diff-.17)*.53);
   const rnd=hash(col+275,row+56),depth=edge+.11*(rnd-.5);
   const hex=(Y:number,ex=0)=>[[x,Y-ry-ex],[x+rx+ex,Y-ry*.5],[x+rx+ex,Y+ry*.5],[x,Y+ry+ex],[x-rx-ex,Y+ry*.5],[x-rx-ex,Y-ry*.5]];
   if(depth<0){
    if(depth>-.25||rnd>.97)water.push([hex(y+4),depth>-.08?'#b2c1c533':'#afbec21a',rnd>.96?'#e5f3f31e':null]);continue;
   }
   const z1=noise(a*.09+8,b*.075),z2=noise(a*.18,b*.23),ridge=Math.max(0,(z1*.74+z2*.26-.45)*2.3);
   const z=Math.floor(ridge*ridge*12+Math.max(0,depth)*3+z2*1.4);
   const elevation=(small?1.5:2.1)*z*relief;
   const base=y+5,top=y-elevation+1;
   const hue=regions[region].here?[4,2,-3]:[-10,-4,-2];
   const lum=Math.min(249,210+Math.round(z*3.5+z2*11+rnd*8)+(depth<.035?-17:0));
   const shade=(amount:number)=>'rgb('+hue.map(c=>Math.max(0,Math.min(255,Math.round(lum*amount+c)))).join(',')+')';
   cells.push([hex(top,.25),base+6,shade(1),shade(.58),shade(.77),shade(.38),rnd,depth,z]);
  }
 }
 for(const [poly,c,f] of water)shape(g,poly,f,c,.65);
 g.save();g.shadowColor='#0009';g.shadowBlur=12;g.shadowOffsetY=11;g.beginPath();
 for(const [p,base] of cells){g.rect(p[4][0],base-ry,dx+.8,dy+.7)}
 g.fillStyle='#060809';g.fill();g.restore();
 for(const [p,base,top,side,side2,bottom,rnd,depth,z] of cells){
  const f=p.map(([x,y],i)=>[x,base+(i===3?ry:ry/2)]);
  shape(g,[p[2],p[3],f[3],f[2]],bottom,side,.4);shape(g,[p[3],p[4],f[4],f[3]],side,side,.4);
  const dz=2+z*relief*(small?1.5:2.1),drop=(i:number)=>[p[i][0],p[i][1]+dz];
  shape(g,[p[2],p[3],drop(3),drop(2)],side);shape(g,[p[3],p[4],drop(4),drop(3)],side2);
  shape(g,p,top,'#747e801f',.48);
  if(z>3||depth<.05)line(g,[p[5],p[0],p[1]],'#ffffffaa',.7);
  if(rnd>.984)line(g,[p[5],p[2]],'#727c7c55',.7);
 }
}
