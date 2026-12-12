import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeftRight,ArrowUpRight,Check,CircleHelp,Link2,Search,Settings2,X} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {isComposing,savePreferredLocale} from './i18n/language';
import {filterGraph} from './graph';
import {defaultState,type ViewState} from './state';
import {destination,lab,returnToParent,section,stop,tower,type Change,type Destination} from './strataNavigation';
import type {ExperimentId} from './experiments';
import './strata-shell.css';
import Strata from './Strata';
import {StrataLibrary,StrataStory} from './StrataJourneys';
import {StrataArticle} from './StrataArticle';
import {StrataLabs,StrataInstrument} from './StrataLabs';
import {Directory,FieldGuide} from './StrataDirectory';
import {Tools,type Panel,filterCount} from './StrataTools';
import './strata-motion.css';

const rail=['map','library','index','pillars','labs'] as const;
type RailItem=typeof rail[number];
function Glyph({id}:{id:RailItem}){
 return <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" strokeWidth="1.7" fill="none">
  {id==='map'?<><path d="m3 8 9-4 8 4 9-4v20l-9 4-8-4-9 4ZM12 4v20m8-16v20"/><path d="m6 20 4-5 7 3 8-8" strokeDasharray="2 2"/><path d="m25 7 3 3-3 3-3-3Z" fill="currentColor"/></>:
   id==='library'?<><path d="m4 27 9-9h9l6-6V6h-7l-7 7V6H5"/><path d="m5 23 4 4-4 4-4-4ZM2 3h6v6H2zM24 3h6v6h-6z" fill="currentColor"/></>:
   id==='index'?<><path d="M6 3h21v26H6ZM3 8h6m-6 8h6m-6 8h6m4-15h10M13 15h10m-10 6h6"/><path d="M21 24h6v5h-6z" fill="currentColor"/></>:
   id==='pillars'?<><path d="M2 28h28M4 24V13h5v11m4 0V4h6v20m4 0V9h5v15"/><path d="M13 4h6v20h-6z" fill="currentColor"/></>:
   <><path d="M10 4h12m-9 0v9L4 27h24l-9-14V4"/><path d="M10 19h12l5 8H5Z" fill="currentColor"/><path d="M23 10h7m-3.5-3.5v7"/></>}
 </svg>
}
function Mark(){
 return <svg className="sx-mark" viewBox="0 0 52 44" fill="currentColor" aria-hidden="true">
  <path d="M0 41 7 30h14l-6.6 11zm19 0 6.6-11H45l7 11zM10 25l6.5-11H30l-6.4 11zm18 0 6.4-11h1.2L42 25z"/>
  <path fill="#ffb02e" d="m19 10 6-10h2l6 10z"/>
 </svg>
}
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
function useMotion(){
 const [system,setSystem]=useState(reduced.matches);
 const [paused,setPaused]=useState(()=>{try{return localStorage.getItem('strata.motion')==='off'}catch{return false}});
 useEffect(()=>{
  const sync=()=>setSystem(reduced.matches);
  reduced.addEventListener('change',sync);
  return ()=>reduced.removeEventListener('change',sync);
 },[]);
 function toggle(){
  setPaused(!paused);
  try{localStorage.setItem('strata.motion',paused?'on':'off')}catch{/* Optional preference. */}
 }
 return {motion:!paused&&!system,system,toggle};
}

// The same rail runs across the bottom on phones and down the left on desktop.
// Trace the actual distance between the two selections, including the guide.
function useRailTrace(active:Destination,motion:boolean){
 const trace=useRef<HTMLSpanElement>(null);
 const previous=useRef<HTMLButtonElement|null>(null);
 useLayoutEffect(()=>{
  const line=trace.current!,nav=line.parentElement!;
  const from=previous.current;
  const to=nav.querySelector<HTMLButtonElement>('[aria-current]');
  previous.current=to;
  if(!motion||!from?.offsetWidth||!to?.offsetWidth||from===to||!line.animate)return;
  const row=from.offsetLeft!==to.offsetLeft;
  const center=(b:HTMLElement)=>row?b.offsetLeft+b.offsetWidth/2:b.offsetTop+b.offsetHeight/2;
  const start=center(from),distance=center(to)-start;
  const length=Math.abs(distance);
  const transform=(at:number,scale:number)=>row?
   `translateX(${at}px) scaleX(${scale})`:`translateY(${at}px) scaleY(${scale})`;
  const animation=line.animate([
   {transform:transform(start,0),opacity:1},
   {transform:transform(start,distance/3),opacity:1,offset:.45},
   {transform:transform(start+distance,0),opacity:0}
  ],{duration:Math.min(320,170+length*.25),easing:'cubic-bezier(.2,.6,.45,1)'});
  return ()=>animation.cancel();
 },[active,motion]);
 return trace;
}

export default function StrataShell({state:raw,change,switchView}:{state:ViewState;change:Change;switchView:(patch:Partial<ViewState>)=>void}){
 const {locale,atlas,index,msg}=useLocale(),zh=locale==='zh-CN';
 const [panel,setPanel]=useState<Panel>();
 const [notice,setNotice]=useState('');
 const [copied,setCopied]=useState(false);
 const [manual,setManual]=useState('');
 const motion=useMotion();
 const tour=atlas.tours.find(t=>t.id===raw.tour);
 const selected=raw.concept&&index.byId.has(raw.concept)?raw.concept:'';
 const article=index.byId.has(raw.article)?raw.article:'';
 const step=tour?Math.min(raw.step,tour.steps.length-1):0;
 const concept=tour&&!raw.screen&&!raw.experiment?tour.steps[step].conceptId:selected;
 const state={...raw,concept,article,step,tour:tour?.id??''};
 const screen=destination(state);
 const key=screen==='article'?screen+article:screen==='experiment'?screen+state.experiment:screen==='story'?screen+state.tour:screen;
 const names:Record<Destination,string>=zh?
  {map:'知识地图',library:'学习旅程',story:'旅程',index:'概念索引',pillars:'支柱概念',labs:'实验室',experiment:'互动实验',article:'概念档案',about:'地图指南'}:
  {map:'Knowledge map',library:'Journeys',story:'Journey',index:'Concept index',pillars:'Pillars',labs:'Laboratory',experiment:'Experiment',article:'Concept file',about:'Field guide'};
 const labels=zh?['地图','旅程','索引','支柱','实验室']:['Map','Journeys','Index','Pillars','Labs'];
 const active=screen==='story'?'library':screen==='experiment'?'labs':screen==='article'?destination({...state,article:''}):screen;
 const railTrace=useRailTrace(active,motion.motion);
 const main=useRef<HTMLElement>(null);
 const positions=useRef(new Map<string,number[]>());
 useLayoutEffect(()=>{
  const elements=Array.from(main.current!.querySelectorAll<HTMLElement>('[data-sx-scroll]'));
  const stored=positions.current.get(key);
  if(stored)elements.forEach((el,i)=>{el.scrollTop=stored[i]??0});
  main.current?.focus({preventScroll:true});
 },[key]);
 useEffect(()=>{
  if(raw.concept!==concept||raw.tour!==state.tour||raw.article!==article||raw.step!==step){
   if(raw.tour!==state.tour)setNotice(msg('That journey could not be found. Choose an available journey.'));
   else if(raw.article!==article||raw.concept!==selected)setNotice(msg('This concept is not in this edition. Search the atlas to find another idea.'));
   change({concept,tour:state.tour,article,step},true);
  }
 },[raw,article,concept,step,state.tour,change,msg]);
 useEffect(()=>{setManual('');setCopied(false)},[raw]);
 useEffect(()=>{
  if(!copied)return;
  const timeout=setTimeout(()=>setCopied(false),2100);
  return ()=>clearTimeout(timeout);
 },[copied]);
 useEffect(()=>{
  const shortcut=(e:KeyboardEvent)=>{
   if(isComposing(e))return;
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();setPanel('search');
   }else if(e.key==='Escape'&&!panel){
    if(manual||notice){setManual('');setNotice('')}
    else if(screen==='article'||screen==='experiment'||screen==='library')change(returnToParent(state,tour));
   }
  };
  window.addEventListener('keydown',shortcut);
  return ()=>window.removeEventListener('keydown',shortcut);
 },[panel,state,screen,tour,change,manual,notice]);
 const filtered=useMemo(()=>filterGraph(atlas.concepts,atlas.relationships,raw,concept,raw.trace,index),
  [atlas,index,concept,raw.trace,raw.era,raw.branches,raw.disciplines,raw.standing,raw.relations]);
 const start=(id:string,n:number)=>{
  const path=atlas.tours.find(t=>t.id===id);
  if(path)change(stop(path,n));
 };
 const showMap=useCallback((id:string)=>{setPanel(undefined);change(section('map',id))},[change]);
 const back=()=>change(returnToParent(state,tour));
 const openLab=(id:ExperimentId,fromTour?:string)=>change(lab(state,id,atlas.tours,fromTour));
 const actions={state,change,back,showMap,start,openLab};
 const toTower=()=>switchView(tower(state,tour));
 function visit(id:RailItem|'about'){
  setPanel(undefined);
  if(id==='library'){
   // Opening the library while exploring must not reactivate a paused story.
   const parent=state.screen==='labs'?(state.tour?'map':''):state.screen;
   change({...section(parent),library:true});
  }
  else change(section(id));
 }
 async function share(){
  const url=location.href;
  try{await navigator.clipboard.writeText(url);setCopied(true)}
  catch{setManual(url)}
 }
 const language=()=>{const locale=zh?'en':'zh-CN';savePreferredLocale(locale);change({locale},true)};
 const filters=()=>setPanel('filters');
 const clear=()=>change({disciplines:[],branches:[],era:'',standing:'',relations:defaultState.relations});
 const tools={...motion,language,toTower,guide:()=>visit('about'),share};
 return <div className="sx-shell" data-motion={motion.motion} data-screen={screen}>
  <a className="sx-skip" href="#main-content" onClick={e=>{e.preventDefault();main.current?.focus()}}>{msg('Skip to atlas')}</a>
  <header className="sx-head">
   <button className="sx-logo" onClick={()=>visit('map')} aria-label={names.map}><Mark/><b>STRATA</b></button>
   <div className="sx-title" key={screen}><span aria-hidden="true"/>{names[screen]}</div>
   <div className="sx-ticks" key={'ticks-'+screen}/>
   <button className="sx-find" onClick={()=>setPanel('search')} aria-label={msg('Search concepts or contributors')}><Search size={17}/><span>{zh?'搜索概念或人物':'Find an idea or a person'}</span><kbd>Ctrl K</kbd></button>
   {screen!=='experiment'&&<button className="sx-share" aria-label={msg('Copy link to current view')} title={msg('Copy link to current view')} onClick={share}>{copied?<Check size={19}/>:<Link2 size={20}/>}</button>}
   <button className="sx-language" aria-label="Language / 语言" title={zh?'English':'简体中文'} onClick={language}>{zh?'EN':'中文'}</button>
   <button className="sx-settings" aria-label={zh?'设置和帮助':'Settings and help'} title={zh?'设置和帮助':'Settings and help'} onClick={()=>setPanel('settings')}><Settings2 size={21}/></button>
  </header>
  <nav className="sx-rail" aria-label={msg('Atlas navigation')}>
   <span className="sx-rail-trace" ref={railTrace} aria-hidden="true"/>
   {rail.map((id,i)=><button key={id} className="sx-dest" aria-current={active===id||active==='story'&&id==='library'?'page':undefined}
    onClick={()=>visit(id)}><Glyph id={id}/><span>{labels[i]}</span></button>)}
   <div className="sx-spacer"/>
   <button className="sx-help" onClick={()=>visit('about')} aria-current={screen==='about'?'page':undefined} title={names.about}><CircleHelp size={21}/>{zh?'指南':'Guide'}</button>
   <button className="sx-tower" onClick={toTower} aria-label={zh?'切换到科学之塔':'Switch to Tower'} title={zh?'切换到科学之塔':'Switch to Tower'}><ArrowLeftRight size={20}/>{msg('Tower')}</button>
  </nav>
  <main className="sx-body" ref={main} id="main-content" tabIndex={-1} aria-label={names[screen]}
   onScrollCapture={e=>{
    if(e.target instanceof HTMLElement&&e.target.hasAttribute('data-sx-scroll')){
     positions.current.set(key,Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-sx-scroll]'),el=>el.scrollTop));
    }
   }}>
   {tour&&screen!=='story'&&screen!=='article'&&screen!=='experiment'&&<div className="sx-resume">
    <button onClick={()=>start(tour.id,step)}><b>{zh?'继续旅程':'Resume journey'}</b><span>{tour.title}</span>{step+1} / {tour.steps.length}<ArrowUpRight size={17}/></button>
    <button aria-label={msg('Exit guided journey')} onClick={()=>change({tour:'',step:0})}><X size={17}/></button>
   </div>}
   <div className="sx-view" key={key}>
    {screen==='map'?<Strata state={state} change={change} visible={filtered.visible} matching={filtered.matching} edges={filtered.edges}
      select={showMap} motion={motion.motion} filters={filters} count={filterCount(state)}/>:
     screen==='library'?<StrataLibrary {...actions}/>:screen==='story'?<StrataStory {...actions}/>:
     screen==='article'?<StrataArticle {...actions}/>:screen==='labs'?<StrataLabs {...actions}/>:
     screen==='experiment'?<StrataInstrument {...actions}/>:screen==='about'?<FieldGuide back={back} showMap={showMap}/>:
     <Directory {...actions} matching={filtered.matching} filters={filters} clear={clear} pillars={screen==='pillars'}
      query={screen==='pillars'?state.pillarSearch:state.indexSearch}
      search={value=>change(screen==='pillars'?{pillarSearch:value}:{indexSearch:value},true)}/>}
   </div>
  </main>
  {(notice||copied||manual)&&<div role="status" className="sx-alert">
   {notice||(copied?(zh?'链接已复制':'Link copied'):msg('Copy the address from your browser to share this view.'))}
   {manual&&<input aria-label={zh?'链接':'Link'} autoFocus readOnly onFocus={e=>e.currentTarget.select()} value={manual}/>}
   <button aria-label={msg('Dismiss message')} onClick={()=>{setNotice('');setCopied(false);setManual('')}}><X size={18}/></button>
  </div>}
  {panel&&<Tools key={panel} panel={panel} close={()=>setPanel(undefined)} {...tools} {...actions}/>}
 </div>
}
