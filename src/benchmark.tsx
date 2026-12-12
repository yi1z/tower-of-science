import {useEffect, useRef, useState} from 'react';
import {useReactFlow} from '@xyflow/react';
import {useLocale} from './i18n/LocaleProvider';

/** Opt-in local QA panel. No observers or counters run in ordinary atlas sessions. */
export const benchmarkEnabled=typeof window!=='undefined'&&new URLSearchParams(window.location.search).has('benchmark');
const counters:Record<string,number>={};
export function recordRender(name:string){if(benchmarkEnabled)counters[name]=(counters[name]??0)+1;}

function timing(samples:number[]) {
  samples.sort((a,b)=>a-b);
  const percentile=(p:number)=>samples.length ? +samples[Math.floor(samples.length*p)].toFixed(1) : null;
  return {p50ms:percentile(.5),p95ms:percentile(.95)};
}

export function MotionBenchmark({center,labels}:{center:{x:number;y:number};labels:{title:string;run:string;measuring:string}}){
  const {msg}=useLocale();
  const {getViewport,setViewport}=useReactFlow();
  const [result,setResult]=useState(''),[running,setRunning]=useState(false);
  const [transitions,setTransitions]=useState<number|null>(null);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);

  async function run(sweep:boolean) {
    if(active.current)return;
    const controller=new AbortController();
    active.current=controller;
    const original=getViewport(),output=[];
    const cases=sweep ? [['sweep',.06,.65]] as const :
      [['cards',.65,.85],['subbranches',.17,.27],['sections',.045,.075]] as const;
    const interrupt=()=>controller.abort();
    document.addEventListener('visibilitychange',interrupt);
    window.addEventListener('resize',interrupt);
    setRunning(true);setResult('');setTransitions(null);
    try {
      const flow=document.querySelector('.react-flow')!;
      const surface=flow.closest<HTMLElement>('.tower-surface')!;
      for(const [name,low,high] of cases){
        const {width,height}=flow.getBoundingClientRect();
        const position=(zoom:number,angle:number)=>({
          x:width/2-center.x*zoom+Math.sin(angle)*150,
          y:height/2-center.y*zoom+Math.sin(angle*2)*70,
          zoom,
        });
        await setViewport(position(low,0),{duration:0});
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        await new Promise(resolve=>setTimeout(resolve,600));
        const frames:number[]=[],tasks:number[]=[],requestDelays:number[]=[],levels:string[]=[];
        const collect=(entries:PerformanceEntry[])=>entries.forEach(e=>tasks.push(e.duration));
        const observer=typeof PerformanceObserver!=='undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')
          ? new PerformanceObserver(list=>collect(list.getEntries())) : null;
        observer?.observe({type:'longtask'});
        Object.keys(counters).forEach(k=>counters[k]=0);
        try {
          await new Promise<void>(resolve=>{
            let start=0,last=0,requested=0;
            const tick=(now:number)=>{
              if(controller.signal.aborted||document.hidden||surface.hidden){interrupt();resolve();return;}
              if(!start)start=now;
              if(last){
                frames.push(now-last);
                // Synthetic viewport request to the next frame callback, not input-to-paint latency.
                requestDelays.push(performance.now()-requested);
              }
              if(sweep){
                const level=surface.classList.contains('overview-cards')?'cards':
                  surface.classList.contains('overview-branch')?'branch':'section';
                if(level!==levels.at(-1))levels.push(level);
              }
              const elapsed=now-start;
              if(elapsed>=(sweep?4800:2400)){resolve();return;}
              const angle=elapsed/2400*Math.PI*2,progress=(1-Math.cos(angle))/2;
              // Log spacing gives the overview levels time to render in both directions.
              const zoom=sweep ? low*(high/low)**progress : low+(high-low)*progress;
              last=now;requested=performance.now();
              void setViewport(position(zoom,angle),{duration:0});
              requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          });
        } finally {
          if(observer){collect(observer.takeRecords());observer.disconnect();}
        }
        const throttledFrames=frames.filter(ms=>ms>=900).length;
        const complete=!sweep||levels.join(',')==='section,branch,cards,branch,section,branch,cards,branch,section';
        output.push({
          name,viewport:{width,height},validTiming:!controller.signal.aborted&&complete&&frames.length>=30&&!throttledFrames,
          throttledFrames,frames:frames.length,...timing(frames),viewportRequestToNextRaf:timing(requestDelays),
          longTasks:observer?tasks.length:null,maxTaskMs:observer?+Math.max(0,...tasks).toFixed(1):null,
          renders:{...counters},...(sweep?{levels}:{}),
        });
        if(sweep)setTransitions(Math.max(0,levels.length-1));
        if(controller.signal.aborted)break;
      }
      setResult(JSON.stringify(output,null,2));
    } catch(error) {
      setResult(JSON.stringify([{validTiming:false,error:String(error)}],null,2));
    } finally {
      document.removeEventListener('visibilitychange',interrupt);
      window.removeEventListener('resize',interrupt);
      await setViewport(original,{duration:0});
      active.current=null;
      setRunning(false);
    }
  }
  return <details className="motion-benchmark" style={{position:'absolute',left:12,bottom:45,zIndex:50,background:'#fffdf4',padding:8,maxWidth:'min(330px, calc(100% - 24px))',maxHeight:'min(320px, 90%)',overflow:'auto',fontSize:12}}>
    <summary>{labels.title}</summary>
    <button disabled={running} onClick={()=>run(false)}>{labels.run}</button>
    <button disabled={running} onClick={()=>run(true)} title={msg('Zoom sweep')}>{msg('Run zoom sweep')}</button>
    {transitions!==null&&<div>{msg('Zoom transitions')} · {transitions}</div>}
    <pre data-benchmark-result>{running?labels.measuring:result}</pre>
  </details>;
}
