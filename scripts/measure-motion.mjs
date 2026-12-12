// Optional local QA. Run with Playwright and Chrome installed, against a production build.
// node scripts/measure-motion.mjs [build directory] [--controls] [--no-trace]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const {chromium}=createRequire(import.meta.url)('playwright');
const controls=process.argv.includes('--controls'),tracing=!process.argv.includes('--no-trace');
const folder=resolve(process.argv.slice(2).find(arg=>!arg.startsWith('--'))??'dist');
const origin='http://atlas.test/';
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu',...(process.platform==='win32'?['--use-angle=d3d11']:[])],ignoreDefaultArgs:['--enable-unsafe-swiftshader','--hide-scrollbars']});
const summary=values=>{
 if(!values.length)return null;
 values.sort((a,b)=>a-b);
 const q=p=>+values[Math.floor(values.length*p)].toFixed(1);
 return {samples:values.length,p50:q(.5),p95:q(.95),max:q(.99999)};
};

// Chrome can emit two records for the same wheel event. Only use events
// with both the original input timestamp and a completed frame swap.
function swaps(trace,kind){
 const durations=new Map();
 for(const event of trace){
  if(event.name!=='InputLatency::'+kind||event.ph!=='b')continue;
  const stages=event.args?.chrome_latency_info?.component_info??[];
  const timestamp=stage=>stages.find(s=>s.component_type==='COMPONENT_INPUT_EVENT_LATENCY_'+stage)?.time_us;
  const start=timestamp('ORIGINAL'),end=timestamp('FRAME_SWAP');
  if(start&&end>start)durations.set(start,(end-start)/1000);
 }
 return [...durations.values()];
}

async function measure(page,cdp,kind,gesture){
 const trace=[];
 const collect=({value})=>trace.push(...value);
 if(tracing){
  cdp.on('Tracing.dataCollected',collect);
  await cdp.send('Tracing.start',{categories:'benchmark,latencyInfo'});
 }
 await page.evaluate(()=>{
  const frames=[],tasks=[],surface=document.querySelector('.react-flow__viewport');
  let previous=surface.style.transform,changes=0;
  let prev=0,stop=false,hidden=document.hidden;
  const observer=new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration)));
  observer.observe({type:'longtask'});
  function tick(now){
   if(stop)return;
   if(prev)frames.push(now-prev);
   if(surface.style.transform!==previous){previous=surface.style.transform;changes++;}
   prev=now;hidden||=document.hidden;requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.finishMotion=()=>{
   stop=true;
   tasks.push(...observer.takeRecords().map(e=>e.duration));observer.disconnect();
   return {frames,tasks,hidden,changes};
  };
 });
 await gesture();
 await page.waitForTimeout(48);
 const data=await page.evaluate(()=>window.finishMotion());
 if(tracing){
  const complete=new Promise(done=>cdp.once('Tracing.tracingComplete',done));
  await cdp.send('Tracing.end');await complete;cdp.off('Tracing.dataCollected',collect);
 }
 assert(data.changes>0,'No camera movement detected');
 assert(!data.hidden&&data.frames.length>=30&&Math.max(...data.frames)<900,'Hidden, throttled or insufficient sample');
 return {...data,latencies:swaps(trace,kind)};
}

async function run(scene){
 const phone=scene==='phone',viewport=phone?{width:390,height:844}:{width:1440,height:900};
 const page=await browser.newPage({viewport,hasTouch:phone,isMobile:phone,reducedMotion:controls?'no-preference':'reduce',locale:'en'});
 const cdp=await page.context().newCDPSession(page);
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  return url.origin+'/'===origin?route.fulfill({path:resolve(folder,url.pathname.slice(1)||'index.html')}):route.abort();
 });
 await page.goto(origin+'#lang=en'+(scene==='dense'?'&concept=diffusion-models&connections=all&trace=ancestors':''));
 page.setDefaultTimeout(6000);
 await page.waitForFunction(()=>document.querySelector('.react-flow__viewport')?.style.transform.includes('scale(0.'));
 await page.waitForTimeout(750);
 if(!phone&&!controls){
  await page.locator('.tower-overview svg').press('Enter');
  await page.waitForTimeout(650);
  await page.locator('.overview-section').waitFor();
  await page.waitForTimeout(650);
 }
 const rect=await page.locator('.react-flow').boundingBox();
 const x=Math.round(rect.x+rect.width*.55),y=Math.round(rect.y+rect.height*.48);
 const records={};
 async function record(name,kind,gesture){
  const result=await measure(page,cdp,kind,gesture);
  (records[name]??=[]).push(result);
  await page.waitForTimeout(200);
 }
 for(let run=0;run<3;run++){
  if(controls){
   await page.mouse.move(x,y);
   await record('wheelPan','MouseWheel',async()=>{
    for(let j=0;j<40;j++)await page.mouse.wheel(j<20?10:-10,j<20?14:-14);
   });
   const buttons=page.locator('.canvas-controls button');
   const zoomButtons=await Promise.all([0,1].map(i=>buttons.nth(i).boundingBox()));
   await record('buttons','MouseUp',async()=>{
    for(let j=0;j<12;j++){
     const b=zoomButtons[j%2];
     await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
     await page.waitForTimeout(300);
    }
   });
   const mini=page.locator('.tower-overview svg'),box=await mini.boundingBox();
   const centerX=box.x+box.width/2,centerY=box.y+box.height/2;
   await page.mouse.move(centerX,centerY);await page.mouse.down();await page.waitForTimeout(350);
   await record('minimap','MouseMove',async()=>{
    for(let j=1;j<=56;j++){
     const d=Math.sin(j*Math.PI*2/56);
     await page.mouse.move(centerX+d*8,centerY+d*16);
    }
    await page.mouse.up();await page.waitForTimeout(300);
   });
  }else if(phone){
   const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:1},{x:x+d,y,id:2}]:[]});
   await touch('touchStart',32);
   await record('pinch','TouchMove',async()=>{
    for(let j=1;j<=48;j++)await touch('touchMove',32+98*Math.sin(j*Math.PI/48));
    await touch('touchEnd');
   });
  }else{
   await page.mouse.move(x,y);await page.mouse.down();
   await record('pan','MouseMove',async()=>{
    for(let j=1;j<=56;j++){
     const d=Math.sin(j*Math.PI*2/56);
     await page.mouse.move(x+d*145,y+d*52);
    }
    await page.mouse.up();
   });
   await page.mouse.move(x,y);await page.keyboard.down('Control');
   await record('zoom','MouseWheel',async()=>{
    for(let j=0;j<44;j++)await page.mouse.wheel(0,j<22?-104:104);
   });
   await page.keyboard.up('Control');
   await page.locator('.overview-section').waitFor();
  }
 }
 await page.close();
 for(const [name,runs] of Object.entries(records)){
  const tasks=runs.flatMap(r=>r.tasks);
  console.log(JSON.stringify({scene,name,viewport,cameraUpdates:runs.reduce((sum,r)=>sum+r.changes,0),frameGapMs:summary(runs.flatMap(r=>r.frames)),
   inputToSwapMs:summary(runs.flatMap(r=>r.latencies)),longTasks:tasks.length,maxTaskMs:Math.max(0,...tasks)}));
 }
}

try{
 console.log('Chrome',browser.version(),{tracing,controls});
 for(const scene of controls?['controls']:['overview','dense','phone'])await run(scene);
}finally{await browser.close();}
