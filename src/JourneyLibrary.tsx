import {lazy,Suspense,useMemo,useRef,useEffect,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,Check,FlaskConical,Link2,Search,X,Milestone,Earth,Moon,Heart,Camera,AudioLines,Sun,Sigma,Cpu} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {presentations} from './i18n/content';
import {categories,levels,emptyLibrary,journeyMeta,experimentIds,experiments,experimentAt,readingMinutes,matchesJourney,type LibraryFilter} from './journeys';
import {normalizeSettings,type ExperimentId} from './experiments';
import type {ViewState} from './state';
import type {Tour,Concept} from './types';

const ExperimentPanel=lazy(()=>import('./ExperimentPanel'));
const categoryIcons={earth:Earth,space:Moon,life:Heart,light:Camera,sound:AudioLines,energy:Sun,math:Sigma,computing:Cpu};
type Screen={state:ViewState;change:(patch:Partial<ViewState>,replace?:boolean)=>void};
export const startExperiment=(id:ExperimentId)=>({experiment:id,settings:normalizeSettings(id,[])});

export function ReaderDialog({title,closeLabel,onClose,children,kind,actions}:{title:string;closeLabel:string;onClose:()=>void;children:ReactNode;kind:string;actions?:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const d=ref.current!;
  d.showModal();
  return ()=>d.close();
 },[]);
 return <dialog className={'reader-dialog '+kind} aria-labelledby="reader-title" ref={ref} onCancel={event=>{event.preventDefault();onClose()}}
   onClick={e=>{if(e.target===ref.current)onClose()}}>
   <div className="reader-interior">
    <div className="reader-top"><h2 id="reader-title">{title}</h2>{actions}<button className="reader-close" onClick={onClose} aria-label={closeLabel}><X size={20}/></button></div>
    {children}
   </div>
 </dialog>
}

export function Library({state,change,start}:Screen&{start:(id:string,step:number)=>void}){
 const {atlas,locale,msg}=useLocale(),zh=locale==='zh-CN',l=zh?1:0;
 const f=state.filters;
 const filter=(patch:Partial<LibraryFilter>)=>change({filters:{...f,...patch}},true);
 const results=useRef<HTMLDivElement>(null);
 const paths=useMemo(()=>atlas.tours.map(tour=>{
  const {category,level}=journeyMeta(tour.id)!;
  const minutes=readingMinutes(tour,zh);
  const model=experimentIds.find(id=>experiments[id].tour===tour.id);
  const searchable:string[]=[...categories[category],...levels[level]];
  for(const {atlas:edition,index} of Object.values(presentations)){
   const item=edition.tours.find(t=>t.id===tour.id)!;
   searchable.push(item.title,item.subtitle);
   for(const s of item.steps){
    const c=index.byId.get(s.conceptId)!;
    searchable.push(s.narration,c?.title??s.conceptId,...c?.aliases??[]);
   }
  }
  return {tour,category,level,minutes,model,text:searchable.join(' ')};
 }).sort((a,b)=>Object.keys(levels).indexOf(a.level)-Object.keys(levels).indexOf(b.level)),[atlas,zh]);
 const filtered=paths.filter(p=>matchesJourney(p.tour.id,p.minutes,p.text,f));
 useEffect(()=>{results.current?.scrollTo(0,0)},[f]);
 return <ReaderDialog title={zh?'探索学习旅程':'Guided journeys'} kind="library-dialog" closeLabel={zh?'关闭旅程库':'Close journey library'} onClose={()=>change({library:false})}>
  <div className="journey-filters">
   <label><span>{zh?'搜索旅程':'Search journeys'}</span><div className="journey-keyword"><Search size={16}/><input value={f.keyword} type="search" placeholder={zh?'主题或问题':'Topic or question'} onChange={e=>filter({keyword:e.target.value})}/></div></label>
   <label>{zh?'学习阶段':'Learning level'}<select value={f.level} onChange={e=>filter({level:e.target.value as LibraryFilter['level']})}><option value="">{zh?'所有阶段':'All levels'}</option>{Object.entries(levels).map(([id,label])=><option key={id} value={id}>{label[l]}</option>)}</select></label>
   <label>{zh?'类别':'Category'}<select value={f.category} onChange={e=>filter({category:e.target.value as LibraryFilter['category']})}><option value="">{zh?'所有类别':'All categories'}</option>{Object.entries(categories).map(([id,label])=><option key={id} value={id}>{label[l]}</option>)}</select></label>
   <label>{zh?'阅读时间':'Reading time'}<select value={f.duration} onChange={e=>filter({duration:e.target.value as LibraryFilter['duration']})}><option value="">{zh?'不限':'Any length'}</option><option value="short">{zh?'3 分钟以内':'Up to 3 min'}</option><option value="medium">{zh?'4 分钟':'4 min'}</option><option value="long">{zh?'5 分钟及以上':'5+ min'}</option></select></label>
  </div>
  <div className="lib-status"><strong role="status">{zh?'共 '+filtered.length+' 条旅程':filtered.length+(filtered.length===1?' journey':' journeys')}</strong>
   <span>{zh?'时长仅含导读':'Times exclude optional reading'}</span>
   <button onClick={()=>change({filters:emptyLibrary},true)}>{msg('Clear filters')}</button></div>
  <div className="lib-results" ref={results}>{filtered.map(({tour,category,level,minutes,model})=>{
   const Icon=categoryIcons[category];
   return <div className="lib-route" key={tour.id}><button className="lib-start" onClick={()=>start(tour.id,state.tour===tour.id?state.step:0)}>
    <span className="lib-category"><Icon size={18}/>{categories[category][l]}<ArrowUpRight size={17}/></span>
    <strong>{tour.title}</strong><span className="lib-sub">{tour.subtitle}</span>
    <span className="lib-meta">{levels[level][l]} · {minutes}{zh?' 分钟':' min'} · {tour.steps.length}{zh?' 站':' stops'}{model&&<FlaskConical aria-label={zh?'含实验':'Includes experiment'} size={16}/>}</span>
    </button>{model&&<button className="lib-lab" onClick={()=>{
     start(tour.id,tour.steps.findIndex(s=>s.conceptId===experiments[model].concept));
     change(startExperiment(model),true);
    }}>{zh?'实验':'Experiment'} · {experiments[model].title[l]}</button>}
   </div>
  })}{!filtered.length&&<div className="lib-empty"><Search size={28}/><h3>{zh?'没有符合条件的旅程':'No journeys match these filters'}</h3><button onClick={()=>change({filters:emptyLibrary},true)}>{msg('Clear filters')}</button></div>}</div>
 </ReaderDialog>
}

export function Story({state,change,tour,idea,start}:Screen&{tour:Tour;idea:Concept;start:(id:string,step:number)=>void}){
 const {msg,locale}=useLocale(),zh=locale==='zh-CN';
 const n=Math.min(state.step,tour.steps.length-1),last=n===tour.steps.length-1;
 const model=experimentAt(idea.id);
 const finish=()=>change({tour:'',step:0,library:true});
 return <section className="story" aria-label={tour.title}>
  <div className="story-inner">
   <div className="story-top">
    <button onClick={()=>change({library:true})}><Milestone size={16}/>{tour.title}</button>
    <button onClick={()=>change({tour:'',step:0})} aria-label={msg('Exit guided journey')}><X size={18}/></button>
   </div>
   <div className="story-copy" key={tour.id+n} aria-live="polite">
    <h2>{idea.title} <small>{idea.date.label}</small></h2>
    <p>{tour.steps[n].narration}</p>
   </div>
   <div className="story-controls">
    <button onClick={()=>change({article:idea.id})}><BookOpen size={15}/>{zh?'阅读全文':'Full article'}</button>
    {model&&<button className="run-model" onClick={()=>change(startExperiment(model))}><FlaskConical size={15}/>{zh?'试一试':'Experiment'}</button>}
    <div className="story-nav">
     <button disabled={!n} onClick={()=>start(tour.id,n-1)} aria-label={msg('Previous tour stop')}><ArrowLeft size={17}/></button>
     <select value={n} aria-label={zh?'选择站点':'Choose stop'} onChange={e=>start(tour.id,Number(e.target.value))}>{tour.steps.map((_,i)=><option key={i} value={i}>{i+1} / {tour.steps.length}</option>)}</select>
     <button className="next-stop" onClick={last?finish:()=>start(tour.id,n+1)} aria-label={last?msg('Complete journey'):msg('Next tour stop')}>{last?<Check size={18}/>:<ArrowRight size={18}/>}</button>
    </div>
   </div>
  </div><div className="story-track"><i style={{width:(n+1)/tour.steps.length*100+'%'}}/></div>
 </section>
}

export function Lab({state,change,id}:Screen&{id:ExperimentId}){
 const zh=state.locale==='zh-CN';
 const [copy,setCopy]=useState('');
 const share=async()=>{
  try{await navigator.clipboard.writeText(window.location.href);setCopy('copied')}
  catch{setCopy(window.location.href)}
 };
 const close=()=>change({experiment:'',settings:[]});
 return <ReaderDialog title={experiments[id].title[zh?1:0]} kind="experiment-dialog" closeLabel={zh?'关闭实验':'Close experiment'} onClose={close}
  actions={<button className="lab-share" onClick={share}>{copy==='copied'?<Check size={16}/>:<Link2 size={16}/>}{copy==='copied'?(zh?'已复制':'Copied'):(zh?'分享':'Share')}</button>}>
  <div className="lab-area">
   {copy&&copy!=='copied'&&<input aria-label={zh?'实验链接':'Experiment link'} readOnly value={copy} onFocus={e=>e.target.select()}/>}
   <Suspense fallback={<p>{zh?'加载中…':'Loading…'}</p>}>
    <ExperimentPanel id={id} settings={state.settings} zh={zh} strata={state.view==='strata'} onChange={settings=>{setCopy('');change({settings},true)}}/>
   </Suspense>
   <button className="lab-return" onClick={close}><ArrowLeft size={16}/>{state.tour?(zh?'返回旅程':'Return to journey'):(zh?'返回地图':'Return to map')}</button>
  </div>
 </ReaderDialog>
}
