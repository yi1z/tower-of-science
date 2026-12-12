import {useLayoutEffect, useRef, type RefObject} from 'react';
import {terrain, type Territory} from './strataTerrain';

type Options = {
  kind: 'atlas' | 'preview' | 'story';
  branch?: boolean;
  cue: string;
  motion?: boolean;
  scan?: boolean;
};

export function allowsRelief(kind:Options['kind'],w:number,h:number) {
  return w>0 && h>0 && (kind==='atlas' || (kind==='preview' && w>=560 && h>=200));
}

let renderer:typeof import('./strataRelief') | undefined;
let unavailable=false;

// Keep the same canvas and DOM controls alive while the lighting layer loads.
// Size and filter changes redraw the map but never initiate another sweep.
export function useRelief(ref:RefObject<HTMLCanvasElement|null>, w:number, h:number,
  regions:Territory[], {kind,branch=false,cue,motion,scan=true}:Options) {
  const geometry=JSON.stringify(regions);
  const event=useRef<{cue:string;start:number;scan:boolean} | null>(null);
  useLayoutEffect(()=>{
    const canvas=ref.current;
    if(!canvas || !w || !h || !regions.length)return;
    const draw=()=>{
      terrain(canvas,w,h,regions,branch);
      canvas.dataset.terrain='shaded';
    };
    draw();
    if(event.current?.cue!==cue||event.current.scan!==scan)event.current={cue,start:performance.now(),scan};
    if(!allowsRelief(kind,w,h) || unavailable || !window.WebGL2RenderingContext)return;

    const shell=canvas.closest<HTMLElement>('.sx-shell');
    const start=event.current.start;
    let active=true,visible=false,pending=false;
    let stop:(()=>void)|undefined;
    function hide(){
      stop?.();
      stop=undefined;
    }
    const show=()=>{
      if(!active||!visible||document.hidden||!canvas.isConnected||!canvas.clientWidth){
        hide();
        return;
      }
      if(stop||pending||unavailable)return;
      if(!renderer){
        pending=true;
        import('./strataRelief').then(module=>{
          renderer=module;
          pending=false;
          show();
        }).catch(()=>{unavailable=true});
        return;
      }
      const animate=scan&&(motion??shell?.dataset.motion==='true');
      stop=renderer.illuminate(canvas,w,h,regions,branch,animate?start:null,draw);
    };
    const observer=new IntersectionObserver(entries=>{
      const entry=entries[entries.length-1];
      visible=entry.isIntersecting&&entry.intersectionRatio>=.001;
      show();
    },{threshold:.001});
    observer.observe(canvas);
    document.addEventListener('visibilitychange',show);
    // Journey previews inherit their motion setting from the shell.
    const preference=new MutationObserver(()=>{hide();show()});
    if(shell&&motion===undefined)preference.observe(shell,{attributes:true,attributeFilter:['data-motion']});
    return ()=>{
      active=false;
      observer.disconnect();
      preference.disconnect();
      document.removeEventListener('visibilitychange',show);
      hide();
    };
  },[ref,w,h,geometry,branch,kind,cue,motion,scan]);
}
