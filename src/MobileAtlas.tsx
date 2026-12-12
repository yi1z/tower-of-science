import {useLayoutEffect,useSyncExternalStore,type RefObject} from 'react';
import {ArrowUpRight, Maximize, X} from 'lucide-react';
import type {Concept} from './types';
import {useLocale} from './i18n/LocaleProvider';

const phone=window.matchMedia('(max-width:759px), (max-height:500px) and (max-width:1000px) and (pointer:coarse)');
const tablet=window.matchMedia('(min-width:760px) and (max-width:1000px)');
const subscribe=(notify:()=>void)=>{
 phone.addEventListener('change',notify);
 tablet.addEventListener('change',notify);
 return ()=>{phone.removeEventListener('change',notify);tablet.removeEventListener('change',notify);};
};
export const useLayoutMode=()=>useSyncExternalStore(subscribe,()=>phone.matches?'phone':tablet.matches?'tablet':'desktop');

// Measure real content, including translated text, rather than reserving a
// fixed number of pixels above the bottom of every phone.
export function usePhoneInsets(root:RefObject<HTMLDivElement|null>,mobile:boolean,preview:boolean,journey:boolean){
 useLayoutEffect(()=>{
  const shell=root.current;
  if(!mobile||!shell)return;
  const sizes=new Map<Element,string>();
  const bind=(selector:string,variable:string)=>{
   const element=shell.querySelector(selector);
   if(element)sizes.set(element,variable);
  }
  bind('.idea-preview','--preview-height');
  bind('.tour-player','--journey-height');
  const observer=new ResizeObserver(entries=>{
   for(const entry of entries){
    const height=entry.borderBoxSize?.[0]?.blockSize??entry.target.getBoundingClientRect().height;
    shell.style.setProperty(sizes.get(entry.target)!,Math.ceil(height)+'px');
   }
  });
  for(const [element,variable] of sizes){
   shell.style.setProperty(variable,Math.ceil(element.getBoundingClientRect().height)+'px');
   observer.observe(element,{box:'border-box'});
  }
  return ()=>{observer.disconnect();for(const variable of sizes.values())shell.style.removeProperty(variable);};
 },[root,mobile,preview,journey]);
}

// The on-screen keyboard can shrink only the visual viewport. Limit the
// results list without resizing the underlying map or resetting its camera.
export function useSearchViewport(input:RefObject<HTMLInputElement|null>,open:boolean){
 useLayoutEffect(()=>{
  const viewport=window.visualViewport,field=input.current;
  if(!open||!field)return;
  field.focus();
  const wrapper=field.parentElement;
  if(!viewport||!wrapper)return;
  const update=()=>{
   const available=viewport.offsetTop+viewport.height-wrapper.getBoundingClientRect().bottom-10;
   wrapper.style.setProperty('--search-space',Math.max(0,available)+'px');
  };
  update();
  viewport.addEventListener('resize',update);
  viewport.addEventListener('scroll',update);
  return ()=>{
   viewport.removeEventListener('resize',update);
   viewport.removeEventListener('scroll',update);
   wrapper.style.removeProperty('--search-space');
  };
 },[input,open]);
}

export function IdeaPreview({concept,onExpand,onClose,onFit}:{concept:Concept;onExpand:()=>void;onClose:()=>void;onFit:()=>void}){
 const {disciplines,msg}=useLocale(),discipline=disciplines[concept.discipline];
 return <aside className="idea-preview" aria-label={msg('Idea preview')}>
  <div className="preview-heading">
   <span className="preview-discipline"><span style={{color:discipline.color}}>{discipline.symbol}</span>{discipline.label}</span>
   <span className="preview-date">{concept.date.label}</span>
   <button className="preview-close" onClick={onClose} aria-label={msg('Close preview')}><X size={19}/></button>
  </div>
  <div aria-live="polite" aria-atomic="true">
   <h2>{concept.title}</h2>
   <p>{concept.summary}</p>
  </div>
  <div className="preview-actions">
   <button className="preview-expand" onClick={onExpand}>{msg('Read full article')} <ArrowUpRight size={17}/></button>
   <button className="preview-fit" onClick={()=>{onClose();onFit();}}><Maximize size={15}/>{msg('Fit path')}</button>
  </div>
 </aside>;
}
