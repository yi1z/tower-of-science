import {lazy,Suspense,useMemo,useRef,useEffect,useState,type ReactNode} from 'react';
import {
 ArrowLeft,ArrowRight,ArrowUpRight,ArrowRightLeft,BookOpen,Check,FlaskConical,Link2,Search,X,Milestone,Pause,
 Earth,Moon,Heart,Camera,AudioLines,Sun,Sigma,Cpu,Layers,Eclipse,Dna,Map,Binary,Droplets,Waves,ChartScatter,
 Orbit,Rabbit,Eye,ScanLine,Image,AudioWaveform,Radio,Construction,Lightbulb,Mountain,Dice5,Network,Workflow,
 type LucideIcon
} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {journeyCatalog,matchingRoutes} from './journeySearch';
import {categories,levels,emptyLibrary,labCount,experiments,experimentAt,experimentIds,journeyMeta,type LibraryFilter} from './journeys';
import {returnToParent} from './strataNavigation';
import {useArticlePosition,useLibraryPosition} from './readingPosition';
import {normalizeSettings,type ExperimentId} from './experiments';
import type {ViewState} from './state';
import type {Tour,Concept} from './types';

const ExperimentPanel=lazy(()=>import('./ExperimentPanel'));
const categoryIcons={earth:Earth,space:Moon,life:Heart,light:Camera,sound:AudioLines,energy:Sun,math:Sigma,computing:Cpu};
const labIcons:Record<ExperimentId,LucideIcon>={
 plates:Layers,eclipse:Eclipse,inheritance:Dna,pinhole:Camera,timbre:AudioLines,solar:Sun,projection:Map,errors:Binary,
 groundwater:Droplets,buoyancy:Waves,stars:ChartScatter,transit:Orbit,populations:Rabbit,detection:Eye,tunneling:ScanLine,
 compression:Image,doppler:Radio,audio:AudioWaveform,bending:Construction,heating:Lightbulb,coastline:Mountain,
 trials:Dice5,classifier:Workflow,ranking:Network
};
type Screen={state:ViewState;change:(patch:Partial<ViewState>,replace?:boolean)=>void;switchView?:()=>void};
export const startExperiment=(id:ExperimentId)=>({experiment:id,settings:normalizeSettings(id,[])});

function StrataSwitch({onClick}:{onClick:()=>void}){
 const label=useLocale().locale==='zh-CN'?'切换到 STRATA':'Switch to STRATA';
 return <button className="reader-switch" onClick={onClick} aria-label={label} title={label}>
   <ArrowRightLeft size={15} aria-hidden="true"/><span>STRATA</span>
 </button>
}

export function ReaderDialog({title,closeLabel,onClose,children,kind,actions,switchView,articleId}:{title:string;closeLabel:string;onClose:()=>void;children:ReactNode;kind:string;actions?:ReactNode;switchView?:()=>void;articleId?:string}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const d=ref.current!;
  d.showModal();
  return ()=>d.close();
 },[]);
 useArticlePosition(ref,'tower',articleId);
 return <dialog className={'reader-dialog '+kind} aria-labelledby="reader-title" ref={ref} onCancel={event=>{event.preventDefault();onClose()}}
   onClick={e=>{if(e.target===ref.current)onClose()}}>
   <div className="reader-interior">
    <div className="reader-top"><h2 id="reader-title">{title}</h2>
      {switchView&&<StrataSwitch onClick={switchView}/>}
      {actions}<button className="reader-close" onClick={onClose} aria-label={closeLabel}><X size={20}/></button>
    </div>
    {children}
   </div>
 </dialog>
}

export function Library({state,change,start,switchView,onClose}:Screen&{start:(id:string,step:number)=>void;onClose?:()=>void}){
 const {atlas,locale,msg}=useLocale(),zh=locale==='zh-CN',l=zh?1:0;
 const labs=state.screen==='labs'&&!state.library;
 const paused=state.tour&&state.screen?atlas.tours.find(t=>t.id===state.tour):undefined;
 const f=state.filters;
 const filter=(patch:Partial<LibraryFilter>)=>change({filters:{...f,...patch},previewTour:''},true);
 const results=useRef<HTMLDivElement>(null);
 const paths=useMemo(()=>journeyCatalog(atlas.tours,zh),[atlas,zh]);
 const filtered=matchingRoutes(paths,f);
 useEffect(()=>{
  const selected=results.current?.querySelector<HTMLButtonElement>('[aria-current="true"]');
  if(!selected){results.current?.scrollTo(0,0);return}
  // A switch from a journey preview or return from a lab restores the active card.
  if(!document.activeElement?.closest('.lib-selector'))selected.focus({preventScroll:true});
  (selected.closest('.lib-route')??selected).scrollIntoView({block:labs?'nearest':'center'});
 },[f,labs,state.previewTour]);
 useLibraryPosition(results,'tower',labs);
 const close=onClose??(()=>change(returnToParent(state,paused)));
 return <ReaderDialog title={zh?'学习库':'Library'} kind="library-dialog" closeLabel={zh?'关闭学习库':'Close library'} onClose={close} switchView={switchView}>
  <div className="lib-sections">
   <div role="group" aria-label={zh?'内容类型':'Library section'} className="lib-selector">
    <button aria-pressed={!labs} onClick={()=>labs&&change({screen:state.tour?'map':'',library:true})}>
     <BookOpen size={16}/>{zh?'学习旅程':'Journeys'} <span>{paths.length}</span>
    </button>
    <button aria-pressed={labs} onClick={()=>!labs&&change({screen:'labs',library:false})}>
     <FlaskConical size={16}/>{zh?'实验室':'Labs'} <span>{experimentIds.length}</span>
    </button>
   </div>
   {paused&&<button className="lib-resume" onClick={()=>start(paused.id,state.step)}>
    <Milestone size={17}/><b>{zh?'继续旅程':'Resume journey'}</b><span>{paused.title}</span>
    <b>{state.step+1} / {paused.steps.length}</b><ArrowRight size={16}/>
   </button>}
  </div>
  {labs?<div className="lib-results lib-directory" ref={results}>
    {experimentIds.map((id,i)=>{
      const experiment=experiments[id],Icon=labIcons[id];
      const category=journeyMeta(experiment.tour)!.category;
      return <button key={id} className="lib-instrument" aria-current={experiment.concept===state.concept||undefined}
       onClick={()=>change({concept:experiment.concept,...startExperiment(id)})}>
       <span className="lib-category">{categories[category][l]}<span>{String(i+1).padStart(2,'0')}</span></span>
       <strong>{experiment.title[l]}</strong>
       <span className="lib-instrument-art"><Icon size={32} strokeWidth={1.4}/></span>
       <span className="lib-launch">{zh?'打开实验':'Open lab'} <ArrowUpRight size={16}/></span>
      </button>
    })}
  </div>:<>
  <div className="journey-filters">
   <label><span>{zh?'搜索旅程':'Search journeys'}</span><div className="journey-keyword"><Search size={16}/><input value={f.keyword} type="search" placeholder={zh?'主题或问题':'Find a topic'} onChange={e=>filter({keyword:e.target.value})}/></div></label>
   <label>{zh?'学习阶段':'Learning level'}<select value={f.level} onChange={e=>filter({level:e.target.value as LibraryFilter['level']})}><option value="">{zh?'所有阶段':'All levels'}</option>{Object.entries(levels).map(([id,label])=><option key={id} value={id}>{label[l]}</option>)}</select></label>
   <label>{zh?'类别':'Category'}<select value={f.category} onChange={e=>filter({category:e.target.value as LibraryFilter['category']})}><option value="">{zh?'所有类别':'All categories'}</option>{Object.entries(categories).map(([id,label])=><option key={id} value={id}>{label[l]}</option>)}</select></label>
   <label>{zh?'阅读时间':'Reading time'}<select value={f.duration} onChange={e=>filter({duration:e.target.value as LibraryFilter['duration']})}><option value="">{zh?'不限':'Any length'}</option><option value="short">{zh?'3 分钟以内':'Up to 3 min'}</option><option value="medium">{zh?'4 分钟':'4 min'}</option><option value="long">{zh?'5 分钟及以上':'5+ min'}</option></select></label>
  </div>
  <div className="lib-status"><strong role="status">{zh?'共 '+filtered.length+' 条旅程':filtered.length+(filtered.length===1?' journey':' journeys')}</strong>
   <span>{zh?'时长仅含导读':'Times exclude optional reading'}</span>
   <button onClick={()=>filter(emptyLibrary)}>{msg('Clear filters')}</button></div>
  <div className="lib-results" ref={results}>{filtered.map(({tour,category,level,minutes,labs})=>{
   const Icon=categoryIcons[category];
   return <div className="lib-route" key={tour.id} data-journey={tour.id}><button className="lib-start" aria-current={tour.id===state.previewTour||undefined} onClick={()=>start(tour.id,state.tour===tour.id?state.step:0)}>
    <span className="lib-category"><Icon size={18}/>{categories[category][l]}<ArrowUpRight size={17}/></span>
    <strong>{tour.title}</strong><span className="lib-sub">{tour.subtitle}</span>
    <span className="lib-meta">{levels[level][l]} · {minutes}{zh?' 分钟':' min'} · {tour.steps.length}{zh?' 站':' stops'} · {labCount(labs.length,zh)}</span>
    </button>{labs.map(({id,step})=><button key={id} className="lib-lab" onClick={()=>{
     start(tour.id,step);
     change(startExperiment(id),true);
    }}><FlaskConical size={15}/>{zh?'第 '+(step+1)+' 站':'Stop '+(step+1)} · {experiments[id].title[l]}</button>)}
   </div>
  })}{!filtered.length&&<div className="lib-empty"><Search size={28}/><h3>{zh?'没有符合条件的旅程':'No journeys match these filters'}</h3><button onClick={()=>filter(emptyLibrary)}>{msg('Clear filters')}</button></div>}</div>
  </>}
 </ReaderDialog>
}

export function Story({state,change,tour,idea,start,switchView,pause}:Screen&{tour:Tour;idea:Concept;start:(id:string,step:number)=>void;pause:()=>void}){
 const {msg,locale}=useLocale(),zh=locale==='zh-CN';
 const pauseLabel=zh?'暂停旅程，探索地图':'Pause journey and explore the map';
 const n=Math.min(state.step,tour.steps.length-1),last=n===tour.steps.length-1;
 const model=experimentAt(idea.id);
 const finish=()=>change({tour:'',step:0,library:true});
 return <section className="story" aria-label={tour.title}>
  <div className="story-inner">
   <div className="story-top">
    <button onClick={()=>change({library:true})}><Milestone size={16}/>{tour.title}</button>
    {switchView&&<StrataSwitch onClick={switchView}/>}
    <button className="story-pause" onClick={pause} aria-label={pauseLabel} title={pauseLabel}><Pause size={15}/><span>{zh?'暂停':'Pause'}</span></button>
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

export function Lab({state,change,id,switchView}:Screen&{id:ExperimentId}){
 const zh=state.locale==='zh-CN';
 const {atlas}=useLocale();
 const tour=!state.screen?atlas.tours.find(t=>t.id===state.tour):undefined;
 const [copy,setCopy]=useState('');
 const share=async()=>{
  try{await navigator.clipboard.writeText(window.location.href);setCopy('copied')}
  catch{setCopy(window.location.href)}
 };
 const close=()=>change(returnToParent(state,tour));
 const returnLabel=state.article?(zh?'返回文章':'Return to article'):state.screen==='labs'?(zh?'返回实验室':'Return to labs')
  :state.library?(zh?'返回学习库':'Return to library'):tour?(zh?'返回旅程':'Return to journey')
  :state.screen==='index'||state.view==='list'?(zh?'返回索引':'Return to index'):state.screen==='pillars'?(zh?'返回支柱概念':'Return to pillars')
  :(zh?'返回地图':'Return to map');
 return <ReaderDialog title={experiments[id].title[zh?1:0]} kind="experiment-dialog" closeLabel={zh?'关闭实验':'Close experiment'} onClose={close} switchView={switchView}
  actions={<button className="lab-share" onClick={share}>{copy==='copied'?<Check size={16}/>:<Link2 size={16}/>}{copy==='copied'?(zh?'已复制':'Copied'):(zh?'分享':'Share')}</button>}>
  <div className="lab-area">
   {copy&&copy!=='copied'&&<input aria-label={zh?'实验链接':'Experiment link'} readOnly value={copy} onFocus={e=>e.target.select()}/>}
   <Suspense fallback={<p>{zh?'加载中…':'Loading…'}</p>}>
    <ExperimentPanel tour={tour?.id??''} id={id} settings={state.settings} zh={zh} strata={state.view==='strata'} onChange={settings=>{setCopy('');change({settings},true)}}/>
   </Suspense>
   <button className="lab-return" onClick={close}><ArrowLeft size={16}/>{returnLabel}</button>
  </div>
 </ReaderDialog>
}
