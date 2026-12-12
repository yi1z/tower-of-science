import test from 'node:test';
import assert from 'node:assert/strict';
import {PillarLabels} from '../src/viewport';
import {visibleRouteSelector} from '../src/MotionConnections';
import {routeBounds,routeInBounds,routeInViewport} from '../src/graph';
import type {BranchSummary} from '../src/overview';

const summary:BranchSummary={id:'region:branch:modern:math-probability',groupId:'math-probability',eraId:'modern',discipline:'mathematics',level:'branch',memberIds:[],position:{x:0,y:0},anchor:{x:192,y:1500},width:384,height:3000};
function caption(){
 const style={transform:'',color:'teal',removeProperty(name:string){if(name==='transform'){const previous=this.transform;this.transform='';return previous;}return '';}};
 return {style,dataset:{unrelated:'preserved'} as Record<string,string>,querySelector:()=>({textContent:'∑ Probability & statistics'})} as unknown as HTMLElement;
}
function fontMeasurement(t:test.TestContext){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>({font:'',measureText:(text:string)=>({width:text.length*10})})})}});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');});
}

test('pillar measurement caches by the actual language, text, and font family',t=>{
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document'),oldStyle=Object.getOwnPropertyDescriptor(globalThis,'getComputedStyle');
 let family='Georgia',text='Mathematics';const measured:string[]=[];
 const context={font:'',measureText(value:string){measured.push(`${this.font}:${value}`);return {width:value.length*20};}};
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>context})}});
 Object.defineProperty(globalThis,'getComputedStyle',{configurable:true,value:()=>({fontFamily:family,fontWeight:'400'})});
 t.after(()=>{for(const [key,value] of [['document',oldDocument],['getComputedStyle',oldStyle]] as const){if(value)Object.defineProperty(globalThis,key,value);else Reflect.deleteProperty(globalThis,key);}});
 const element=caption();element.querySelector=(()=>({get textContent(){return text;}})) as typeof element.querySelector;
 const labels=new PillarLabels();labels.register(element,summary);labels.register(element,summary);assert.equal(measured.length,1);
 family='SimSun';labels.register(element,summary);assert.equal(measured.length,2);assert.match(measured[1],/SimSun/);
 text='数学';labels.register(element,summary);assert.equal(measured.length,3);assert.match(measured[2],/数学/);
 labels.refreshFonts();assert.equal(measured.length,4);
});

test('leaving summary mode clears rotation and scale before an element can become a branch heading',t=>{
 fontMeasurement(t);
 const labels=new PillarLabels(),element=caption(),unregister=labels.register(element,summary);
 labels.update(.2);
 assert.equal(element.dataset.rotated,'true');assert.match(element.style.transform,/rotate\(-90deg\)/);
 unregister();
 assert.equal(element.style.transform,'');assert.equal(element.dataset.rotated,undefined);assert.equal(element.dataset.count,undefined);
 assert.equal(element.style.color,'teal');assert.equal(element.dataset.unrelated,'preserved');
 labels.update(.6);labels.refreshFonts();
 assert.equal(element.style.transform,'','zoom and delayed font refresh must leave normal headings untouched');
});

test('repeated summary registration uses the current zoom and cleanup leaves other captions active',t=>{
 fontMeasurement(t);
 const labels=new PillarLabels(),element=caption(),other=caption(),removeOther=labels.register(other,summary);
 for(const zoom of [.2,.55,.28,.95]){
  labels.update(zoom);
  const unregister=labels.register(element,summary),before=other.style.transform;
  assert.equal(element.style.transform,other.style.transform);
  labels.refreshFonts();unregister();labels.update(zoom+.01);
  assert.equal(element.style.transform,'');assert.notEqual(other.style.transform,before);
 }
 removeOther();assert.equal(other.style.transform,'');
});

function crossing(id:string,x:number){
 const route={points:[{x,y:-10000},{x,y:10000}],path:'',label:{x,y:0}};
 return {id,source:'start',target:'end',data:{route}};
}
test('canvas culling keeps crossing lines and includes its overscan at every zoom',()=>{
 for(const zoom of [.02,.5,1.5]){
  const bounds=routeBounds([20,-30,zoom],300,200,320);
  assert(routeInBounds(crossing('through',100/zoom).data.route,bounds));
  assert(routeInBounds(crossing('margin',590/zoom).data.route,bounds));
  assert(!routeInBounds(crossing('outside',610/zoom).data.route,bounds));
  const corner={points:[{x:-500/zoom,y:0},{x:-500/zoom,y:650/zoom},{x:0,y:650/zoom}],path:'',label:{x:0,y:0}};
  assert(!routeInBounds(corner,bounds));
 }
});

test('buffered SVG list stays stable on small moves and always includes visible hits',()=>{
 const edges=Array.from({length:80},(_,i)=>crossing(String(i),i*75-1500));
 const select=visibleRouteSelector(edges);
 const first=select({width:320,height:180,transform:[0,0,1]});
 assert.equal(select({width:320,height:180,transform:[20,10,1]}),first);
 for(const zoom of [1,.5,.02,.16,.37,1.5]){
  for(const width of [320,1050]){
   for(let x=-375;x<=375;x+=25){
    const view={width,height:180,transform:[x,0,zoom] as [number,number,number]};
    const visible=select(view);
    for(const edge of edges){
     if(routeInViewport(edge.data.route,view.transform,width,view.height))assert(visible.includes(edge));
    }
    assert.equal(select(view),visible);
   }
  }
 }
});

test('zoom changes do not rewrite unchanged caption attributes',t=>{
 fontMeasurement(t);
 const labels=new PillarLabels(),element=caption();
 let writes=0;
 Object.defineProperty(element,'dataset',{value:new Proxy({},{
  set(target,key,value){writes++;return Reflect.set(target,key,value);}
 })});
 labels.register(element,summary);
 labels.update(.2);
 const before=writes;
 labels.update(.201);labels.update(.202);
 assert.equal(writes,before);
 labels.update(1);
 assert(writes>before);
});
