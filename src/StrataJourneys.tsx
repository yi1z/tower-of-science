import {journeyCatalog,matchingRoutes} from './journeySearch';
import {useLibraryPosition} from './readingPosition';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,AudioLines,BookOpen,Camera,Check,ChevronDown,Cpu,Earth,FlaskConical,Heart,MapPinned,Moon,Route,Search,Sigma,Sun,X} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {categories,emptyLibrary,experimentAt,labCount,experiments,journeyMeta,levels,type LibraryFilter} from './journeys';
import type {ExperimentId} from './experiments';
import type {ViewState} from './state';
import type {Discipline,Tour} from './types';
import {journeyFrame,journeySites} from './strataJourneyMap';
import {FieldEmblem} from './FieldEmblem';
import {useRelief} from './useRelief';
import './strata-journeys.css';

interface JourneyProps {
  state:ViewState;
  change:(patch:Partial<ViewState>,replace?:boolean)=>void;
  start:(id:string,step:number)=>void;
  openLab:(id:ExperimentId,fromTour?:string)=>void;
  showMap:(id:string)=>void;
  back:()=>void;
}

const symbols={earth:Earth,space:Moon,life:Heart,light:Camera,sound:AudioLines,energy:Sun,math:Sigma,computing:Cpu};
const number=(i:number)=>String(i+1).padStart(2,'0');
const shortName:Partial<Record<Discipline,string>>={
  earth:'Earth',society:'Society',methods:'Methods',biology:'Life',materials:'Materials',mathematics:'Math'
};

// The line follows the author's reading order. No arrowheads or scientific evidence
// styles are used here, since adjacent stops need not be connected in the graph.
function RouteMap({tour,step,scan=true}:{tour:Tour;step?:number;scan?:boolean}){
  const {index,disciplines,locale}=useLocale();
  const canvas=useRef<HTMLCanvasElement>(null);
  const [size,setSize]=useState({w:0,h:0});
  useLayoutEffect(()=>{
    const el=canvas.current!;
    const measure=()=>setSize(s=>el.clientWidth===s.w&&el.clientHeight===s.h?s:{w:el.clientWidth,h:el.clientHeight});
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return ()=>observer.disconnect();
  },[]);
  const stops=useMemo(()=>tour.steps.map(s=>index.byId.get(s.conceptId)!),[index,tour]);
  const sites=useMemo(()=>journeySites(stops),[stops]);
  const {w,h}=size;
  const bounds=useMemo(()=>journeyFrame(stops,sites,w||1,h||1),[stops,sites,w,h]);
  const {regions,points,labels,segments,radius,ring,compact}=bounds;
  const cue=tour.id+'/'+(step??'');
  useRelief(canvas,w,h,regions,{kind:step===undefined?'preview':'story',cue,scan});
  const current=step===undefined?undefined:points[step];
  const fieldNames=Array.from(new Set(stops.map(c=>disciplines[c.discipline].label)));
  const route=segments.join('');
  const diamond='M0 -'+radius+'L'+radius+' 0L0 '+radius+'L-'+radius+' 0Z';
  const stroke=compact?1.6:2.5;
  return <div className="sj-terrain" data-compact={compact} role="img" aria-label={(locale==='zh-CN'?'途经学科：':'Fields visited · ')+fieldNames.join(' · ')}>
    <canvas ref={canvas} aria-hidden="true"/>
    {w>0&&h>0&&<>
      {scan&&<div key={cue} className="sj-sweep"/>}
      <svg width="100%" height="100%" fill="none" aria-hidden="true" strokeLinejoin="round">
        {current&&<path d={'M'+current.x+' 0V'+h+'M0 '+current.y+'H'+w} stroke="#f9ae2a" opacity=".54" strokeDasharray="3 5"/>}
        <path d={route} stroke="#101517" strokeWidth={stroke+2}/>
        <path d={route} stroke="white" strokeWidth={stroke*.65} strokeDasharray="3 4"/>
        {/* Keep the same path for each leg. Only the leg arriving or
            receding changes when the reader moves from stop to stop. */}
        {segments.map((d,i)=><path key={i} d={d} pathLength="1" stroke="var(--amber)" strokeWidth={stroke}
          className={step===undefined?(scan?'sj-preview-leg':undefined):i===step-1||i===step?'sj-changing-leg':undefined}
          strokeDasharray="1 1" strokeDashoffset={step===undefined||i<step?0:1}
          style={step===undefined&&scan?{animationDelay:i*360/segments.length+'ms'}:undefined}/>)}
        {points.map(({x,y},i)=><path key={i} transform={'translate('+x+' '+y+')'} d={diamond}
          stroke="var(--ink)" strokeWidth={compact?1.1:1.6} fill={step===undefined||i<=step?'var(--amber)':'white'}/>)}
        {current&&<g key={step} transform={'translate('+current.x+' '+current.y+')'}>
          <circle className="sj-pulse" r={ring} stroke="var(--amber)" strokeWidth="1.5"/>
          <g className="sj-target">
            <circle r={ring} stroke="#14181b" strokeWidth="3"/>
            <circle r={ring} stroke="var(--amber)" strokeWidth="1.3"/>
            <path d={diamond} stroke="var(--ink)" strokeWidth="1.5" fill="var(--amber)"/>
            {ring>10&&<path d="M-9 -17H-17V-9M9 -17H17V-9M17 9V17H9M-17 9V17H-9" stroke="var(--amber)" strokeWidth="1.5"/>}
          </g>
        </g>}
      </svg>
      {labels.map(label=>{
        const field=label.id;
        const name=label.width<190&&locale==='en'?shortName[field]:undefined;
        return <span key={field} data-here={step!==undefined&&stops[step].discipline===field}
          style={{left:label.x+label.width/2,top:label.y+label.height/2,maxWidth:label.width,height:label.height}}>
          <FieldEmblem field={field}/><b>{name??disciplines[field].label}</b>
        </span>;
      })}
    </>}
  </div>;
}

export function StrataLibrary({state,change,start,openLab,back}:JourneyProps){
  const {locale,atlas,msg}=useLocale(),zh=locale==='zh-CN',l=zh?1:0;
  const routes=useMemo(()=>journeyCatalog(atlas.tours,zh),[atlas,zh]);
  const filters=state.filters;
  const selected=state.previewTour||state.tour;
  const list=useRef<HTMLDivElement>(null);
  const returnButton=useRef<HTMLButtonElement>(null);
  const results=matchingRoutes(routes,filters);
  const chosen=results.find(r=>r.tour.id===selected)??results[0];
  const preview=!!state.previewTour&&state.previewTour===chosen?.tour.id;
  const filter=(patch:Partial<LibraryFilter>)=>{
    list.current?.scrollTo(0,0);
    change({filters:{...filters,...patch},previewTour:''},true);
  };
  const begin=(tour:Tour)=>start(tour.id,tour.id===state.tour?state.step:0);
  const startText=(tour:Tour)=>tour.id===state.tour?(zh?'继续旅程':'Resume journey'):(zh?'开始旅程':'Start journey');
  const Icon=chosen&&symbols[chosen.category];
  const returnToList=()=>{
    const button=list.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]');
    change({previewTour:''},true);
    requestAnimationFrame(()=>button?.focus());
  };
  useLayoutEffect(()=>{
    if(!preview)return;
    if(returnButton.current?.offsetWidth)returnButton.current.focus();
    list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  },[preview,state.previewTour]);
  useLibraryPosition(list,'strata');

  return <section className="sj" aria-label={zh?'探索学习旅程':'Guided journeys'}>
    <div className="sj-library" data-preview={preview&&!!chosen}>
      <div className="sj-directory" data-sx-scroll>
        <div className="sj-filters">
          <div className="sj-title">
            <button onClick={back} aria-label={zh?'关闭旅程库':'Close journey library'}><ArrowLeft size={20}/></button>
            <h1>{zh?'选择旅程':'Choose a journey'}</h1>
          </div>
          <label className="sj-query">
            <Search size={18}/>
            <input type="search" aria-label={zh?'搜索旅程':'Search journeys'} value={filters.keyword}
              placeholder={zh?'搜索主题、问题或人物':'Search a topic, question or person'} onChange={e=>filter({keyword:e.target.value})}/>
          </label>
          <div className="sj-selectors">
            <label>{zh?'学习阶段':'Learning level'}
              <select value={filters.level} onChange={e=>filter({level:e.target.value as LibraryFilter['level']})}>
                <option value="">{zh?'所有阶段':'All levels'}</option>
                {Object.entries(levels).map(([id,label])=><option key={id} value={id}>{label[l]}</option>)}
              </select>
            </label>
            <label>{zh?'类别':'Category'}
              <select value={filters.category} onChange={e=>filter({category:e.target.value as LibraryFilter['category']})}>
                <option value="">{zh?'所有类别':'All categories'}</option>
                {Object.entries(categories).map(([id,label])=><option key={id} value={id}>{label[l]}</option>)}
              </select>
            </label>
            <label>{zh?'阅读时间':'Reading time'}
              <select value={filters.duration} onChange={e=>filter({duration:e.target.value as LibraryFilter['duration']})}>
                <option value="">{zh?'不限':'Any length'}</option>
                <option value="short">{zh?'3 分钟以内':'Up to 3 min'}</option>
                <option value="medium">{zh?'4 分钟':'4 min'}</option>
                <option value="long">{zh?'5 分钟及以上':'5+ min'}</option>
              </select>
            </label>
          </div>
          <div className="sj-count">
            <strong role="status">{zh?'共 '+results.length+' 条旅程':results.length+(results.length===1?' journey':' journeys')}</strong>
            <span>{zh?'时长仅含导读':'Times exclude optional reading'}</span>
            <button onClick={()=>filter(emptyLibrary)}>{msg('Clear filters')}</button>
          </div>
        </div>
        <div className="sj-results" data-sx-scroll ref={list}>
          {results.map(r=>{
            const Symbol=symbols[r.category];
            return <div className="sj-item" key={r.tour.id} data-selected={r===chosen} data-journey={r.tour.id}>
              <button className="sj-choose" aria-pressed={r===chosen} onClick={()=>change({previewTour:r.tour.id},true)}>
                <b>{number(routes.indexOf(r))}</b><Symbol size={27} strokeWidth={1.6}/>
                <span>
                  <strong>{r.tour.title}</strong>
                  <small>{categories[r.category][l]} · {levels[r.level][l]} · {r.minutes}{zh?' 分钟':' min'}
                    {r.labs.length>0&&<><FlaskConical size={14}/>{r.labs.length}</>}
                  </small>
                </span>
              </button>
              <button className="sj-quick-start" title={startText(r.tour)} aria-label={startText(r.tour)+' · '+r.tour.title} onClick={()=>begin(r.tour)}>
                <ArrowUpRight size={22}/>
              </button>
            </div>;
          })}
          {!chosen&&<div className="sj-empty"><Search size={30}/><h2>{zh?'没有符合条件的旅程':'No journeys match these filters'}</h2>
            <button onClick={()=>filter(emptyLibrary)}>{msg('Clear filters')}</button></div>}
        </div>
      </div>
      <aside className="sj-preview" aria-label={zh?'旅程预览':'Journey preview'}>
        <button className="sj-list-return" ref={returnButton} onClick={returnToList}><ArrowLeft size={16}/>{zh?'所有旅程':'All journeys'}</button>
        {chosen?<div key={chosen.tour.id} className="sj-sheet" data-sx-scroll>
          <div className="sj-heading">
            <b>{number(routes.indexOf(chosen))}</b>
            <div><span><Icon size={18}/>{categories[chosen.category][l]}</span>
              <small>{levels[chosen.level][l]} · {chosen.tour.steps.length}{zh?' 站':' stops'} · {chosen.minutes}{zh?' 分钟':' min'} · {labCount(chosen.labs.length,zh)}</small></div>
          </div>
          <div className="sj-about" aria-live="polite">
            <h2>{chosen.tour.title}</h2>
            <p>{chosen.tour.subtitle}</p>
          </div>
          <div className="sj-caption"><Route size={15}/>{zh?'学习路线':'Reading route'}</div>
          <RouteMap tour={chosen.tour} scan={preview}/>
          <div className="sj-start">
            {chosen.labs.map(({id,step})=><button key={id} className="sj-model" onClick={()=>openLab(id,chosen.tour.id)}>
              <FlaskConical size={17}/>{zh?'第 '+(step+1)+' 站':'Stop '+(step+1)} · {experiments[id].title[l]}<ArrowUpRight size={16}/>
            </button>)}
            <button className="sj-primary" onClick={()=>begin(chosen.tour)}>{startText(chosen.tour)}<ArrowRight size={21}/></button>
          </div>
        </div>:<Route size={110} strokeWidth={1} aria-hidden="true"/>}
      </aside>
    </div>
  </section>;
}

export function StrataStory({state,change,start,openLab,showMap}:JourneyProps){
  const {locale,atlas,index,msg,disciplines}=useLocale(),zh=locale==='zh-CN',l=zh?1:0;
  const tour=atlas.tours.find(t=>t.id===state.tour)!;
  const {category,level}=journeyMeta(tour.id)!;
  const Symbol=symbols[category];
  const stops=tour.steps.map(s=>index.byId.get(s.conceptId)!);
  const n=Math.min(state.step,stops.length-1),idea=stops[n],last=n===stops.length-1;
  const lab=experimentAt(idea.id);
  const rail=useRef<HTMLDivElement>(null);
  const page=useRef<HTMLDivElement>(null);
  const previous=useRef(n);
  useEffect(()=>{
    rail.current?.querySelector('[aria-current=step]')?.scrollIntoView({block:'nearest'});
    if(previous.current!==n)page.current?.scrollTo(0,0);
    previous.current=n;
  },[n,tour]);

  return <section className="sj" aria-label={tour.title}>
    <div className="sj-story">
      <div className="sj-sequence" data-sx-scroll>
        <div className="sj-controls">
          <button onClick={()=>change({library:true})}><ArrowLeft size={16}/>{zh?'所有旅程':'All journeys'}</button>
          <button onClick={()=>change({tour:'',step:0})} aria-label={msg('Exit guided journey')} title={msg('Exit guided journey')}><X size={19}/></button>
        </div>
        <div className="sj-series">
          <span><Symbol size={16}/> {categories[category][l]} · {levels[level][l]}</span>
          <h1>{tour.title}</h1>
        </div>
        <div className="sj-stops" ref={rail} data-sx-scroll>
          {stops.map((c,i)=><button key={i} aria-current={n===i?'step':undefined} data-past={i<n} onClick={()=>start(tour.id,i)}>
            <b>{number(i)}</b><i/>{c.title}
          </button>)}
        </div>
        <label className="sj-jump">
          <select value={n} aria-label={zh?'选择站点':'Choose stop'} onChange={e=>start(tour.id,Number(e.target.value))}>
            {stops.map((c,i)=><option key={i} value={i}>{number(i)} / {stops.length} · {c.title}</option>)}
          </select>
          <ChevronDown size={16}/>
        </label>
      </div>
      <div className="sj-reader">
        <div className="sj-page" ref={page} data-sx-scroll>
          <div className="sj-caption">
            <Route size={15}/>{zh?'学习路线':'Reading route'}
            <button onClick={()=>showMap(idea.id)}><MapPinned size={16}/>{zh?'在地图上查看':'Show on map'}<ArrowUpRight size={15}/></button>
          </div>
          <RouteMap tour={tour} step={n}/>
          <div className="sj-copy" aria-live="polite">
            <div key={n}>
              <div className="sj-date"><b>{zh?'第 '+(n+1)+' 站':'Stop '+number(n)}</b>{disciplines[idea.discipline].label} · {idea.date.label}</div>
              <h2>{idea.title}</h2>
              <p>{tour.steps[n].narration}</p>
            </div>
            <div className="sj-tools">
              <button onClick={()=>change({article:idea.id})}><BookOpen size={17}/>{zh?'阅读全文':'Full article'}<ArrowUpRight size={15}/></button>
              {lab&&<button onClick={()=>openLab(lab)}><FlaskConical size={17}/>{zh?'试一试':'Experiment'}<ArrowUpRight size={15}/></button>}
            </div>
          </div>
        </div>
        <div className="sj-next">
          <div className="sj-progress" style={{transform:'scaleX('+(n+1)/stops.length+')'}}/>
          <button disabled={!n} onClick={()=>start(tour.id,n-1)} aria-label={msg('Previous tour stop')}><ArrowLeft size={20}/>{zh?'上一站':'Previous'}</button>
          <span>{number(n)} / {stops.length}</span>
          <button className="sj-primary" onClick={()=>last?change({tour:'',step:0,library:true}):start(tour.id,n+1)}
            aria-label={last?msg('Complete journey'):msg('Next tour stop')}>
            {last?(zh?'完成旅程':'Finish'):(zh?'下一站':'Next stop')}{last?<Check size={20}/>:<ArrowRight size={20}/>}
          </button>
        </div>
      </div>
    </div>
  </section>;
}
