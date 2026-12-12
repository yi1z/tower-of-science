import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,MapPin,Search,SlidersHorizontal} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {searchLocalizedConcepts} from './i18n/content';
import {eraFor} from './config';
import {fields} from './strataMap';
import {Expression} from './Expression';
import {filterCount} from './StrataTools';
import type {Concept} from './types';
import type {Change} from './strataNavigation';
import type {ViewState} from './state';
import './strata-directory.css';

interface Props{
 state:ViewState;change:Change;showMap:(id:string)=>void;matching:Set<string>;filters:()=>void;clear:()=>void;
 pillars:boolean;query:string;search:(value:string)=>void;
}
const num=(n:number)=>String(n).padStart(2,'0');
function Influence({idea,showMap}:{idea:Concept;showMap:(id:string)=>void}){
 const {locale,disciplines,index}=useLocale();
 const zh=locale==='zh-CN';
 const connected=index.walk(idea.id,'outgoing');
 const totals=fields.map(id=>({id,total:[...connected].filter(k=>index.byId.get(k)?.discipline===id).length})).filter(f=>f.total).sort((a,b)=>b.total-a.total);
 const max=totals[0]?.total||1;
 return <div className="si-impact">
  <div className="si-metrics"><div><b>{index.direct(idea.id)}</b>{zh?'直接后继':'Direct descendants'}</div><div><b>{connected.size}</b>{zh?'全部后继':'All descendants'}</div></div>
  <h3>{zh?'各学科后继概念数量':'Descendants by field'}</h3>
  {totals.map(({id,total},i)=><div key={id} className="si-bar"><span>{disciplines[id].label}</span><i><i style={{width:total/max*100+'%',animationDelay:i*14+'ms'}}/></i><b>{total}</b></div>)}
  <h3>{zh?'直接连接':'Direct connections'}</h3>
  {index.outgoing.get(idea.id)?.map(e=><button key={e.id} className="si-related" onClick={()=>showMap(e.target)}>
    <ArrowRight size={15}/>{index.byId.get(e.target)?.title}<ArrowUpRight size={15}/></button>)}
 </div>
}
export function Directory({state,change,matching,filters,clear,pillars,query,search,showMap}:Props){
 const {atlas,locale,msg,index,disciplines,eras,groupLabel}=useLocale(),zh=locale==='zh-CN';
 const scroll=useRef<HTMLDivElement>(null);
 const [expanded,setExpanded]=useState('');
 const results=useMemo(()=>{
  const hits=query.trim()?new Set(searchLocalizedConcepts(query,locale).map(c=>c.id)):matching;
  const list=(pillars?index.pillars:atlas.concepts).filter(c=>matching.has(c.id)&&hits.has(c.id));
  if(!pillars)list.sort((a,b)=>a.date.year-b.date.year||a.title.localeCompare(b.title));
  return list;
 },[query,pillars,locale,atlas,index,matching]);
 const idea=results.find(c=>c.id===state.concept)??results[0];
 const selected=filterCount(state);
 const header=pillars?zh?'支柱概念':'Pillars':zh?'概念索引':'Concept index';
 useLayoutEffect(()=>{
  const active=scroll.current?.querySelector<HTMLElement>('[aria-pressed=true]');
  if(active&&scroll.current&&active.offsetTop>scroll.current.clientHeight)active.scrollIntoView({block:'center'});
 },[]);
 function preview(c:Concept){
  return <div className="si-detail" key={c.id}>
   <div className="si-field"><b>{num(fields.indexOf(c.discipline)+1)}</b>{disciplines[c.discipline].label} / {groupLabel(c.branchId)}</div>
   <h2>{c.title}</h2><time>{c.date.label}</time>
   {state.display==='formal'&&c.representation?<div className="si-formula"><Expression text={c.representation.expression}/><p>{c.representation.explanation}</p></div>:<p>{c.summary}</p>}
   <div className="si-buttons"><button onClick={()=>change({article:c.id})}><BookOpen size={15}/>{zh?'阅读全文':'Full article'}</button>
    <button onClick={()=>showMap(c.id)}><MapPin size={15}/>{zh?'在地图上查看':'Show on map'}</button></div>
   {pillars?<Influence idea={c} showMap={showMap}/>:<>
    <h3>{zh?'问题的起点':'The problem'}</h3><p>{c.problem}</p>
    <h3>{msg('Connections')}</h3>
    {[...index.incoming.get(c.id)!,...index.outgoing.get(c.id)!].map(e=>{
     const next=c.id===e.source;
     const id=next?e.target:e.source;
     return <button className="si-related" key={e.id} onClick={()=>showMap(id)}>
      {next?<ArrowRight size={16}/>:<ArrowLeft size={16}/>}{index.byId.get(id)?.title}<ArrowUpRight size={15}/></button>
    })}
   </>}
  </div>
 }
 return <section className="si-directory" data-searching={!!query.trim()&&idea?.id!==state.concept}>
  <div className="si-list">
   <div className="si-heading">
    <div><h1>{header}</h1><b key={results.length}>{results.length}</b></div>
    {pillars&&<p>{msg('Five or more supported direct descendants make a pillar in this edition.')}</p>}
    <div className="si-controls">
     <label><Search size={17}/><input type="search" aria-label={msg('Search concepts or contributors')} placeholder={zh?'搜索概念或人物':'Search ideas'} value={query}
       onChange={e=>{search(e.target.value);scroll.current!.scrollTop=0}}/></label>
     <button onClick={filters}><SlidersHorizontal size={16}/>{zh?'筛选':'Filters'}{selected?' / '+selected:''}</button>
    </div>
   </div>
   <div className="si-rows" data-sx-scroll ref={scroll}>
    {results.map((c,i)=>{
     const era=eras.find(e=>e.id===eraFor(c.date.year).id)!;
     return <div key={c.id}>
      {!pillars&&(!i||eraFor(results[i-1].date.year).id!==era.id)&&<h3>{era.label}<small>{era.range}</small></h3>}
      <button className="si-row" aria-pressed={idea===c} data-expanded={expanded===c.id} onClick={e=>{
       change({concept:c.id},true);
       setExpanded(current=>current===c.id?'':c.id);
       const row=e.currentTarget;
       if(expanded!==c.id&&window.matchMedia('(max-width: 759px)').matches)requestAnimationFrame(()=>row.scrollIntoView({block:'start'}));
      }}>
       {pillars?<b>{num(i+1)}</b>:<time>{c.date.label}</time>}
       <span>{c.title}<small>{disciplines[c.discipline].label}{pillars?' / '+c.date.label:''}</small></span>
       {pillars&&<strong>{index.direct(c.id)}<small>{zh?'直接':'direct'}</small></strong>}<ArrowUpRight size={16}/>
      </button>
      {idea===c&&expanded===c.id&&<div className="si-mobile">{preview(c)}</div>}
     </div>
    })}
    {!idea&&<div className="si-empty"><p>{msg('No ideas match these filters.')}</p><button onClick={()=>{search('');clear()}}>{msg('Clear filters')}</button></div>}
   </div>
  </div>
  <aside key={idea?.id} data-sx-scroll className="si-side">{idea?preview(idea):<Search size={56}/>}</aside>
 </section>
}

export function FieldGuide({back,showMap}:{back:()=>void;showMap:(id:string)=>void}){
 const {locale,msg,atlas,relations,index}=useLocale(),zh=locale==='zh-CN';
 const example=index.outgoing.get('telescope')!.find(edge=>edge.target==='stellar-parallax')!;
 return <article className="si-guide" data-sx-scroll>
  <header>
   <button onClick={back}><ArrowLeft size={17}/>{zh?'返回地图':'Back to map'}</button>
   <h1>{zh?'地图指南':'Field guide'}</h1>
   <p>{msg('The Tower of Science maps how ideas build on, challenge, and transform one another. It is a curated guide to scientific development, not a complete family tree of human knowledge.')}</p>
   <div>{msg('{ideas} ideas · {connections} connections',{ideas:atlas.concepts.length,connections:atlas.relationships.length})}</div>
   <button className="si-example" onClick={()=>showMap(example.source)}>
    <span>{index.byId.get(example.source)?.title}</span>
    <ArrowRight size={32}/>
    <span>{index.byId.get(example.target)?.title}</span>
    <small>{example.explanation}</small>
    <b>{zh?'在地图上查看':'Show on map'} <ArrowUpRight size={15}/></b>
   </button>
  </header>
  <div>
   <section><h2>{zh?'找到一个概念':'Locate an idea'}</h2>
    <p>{zh?'每个学科在全图中都有固定的位置。依次选择学科、分支和概念，地图会聚焦到所选概念，黄色菱形标出它的位置。地形的高度不表示重要性。':'Each field has a fixed place on the map. Choose a field, a branch, then an idea. The map centers on your idea and marks it with a yellow diamond. Elevation carries no ranking.'}</p>
    <p>{zh?'拖动地图可平移，滚动滚轮或双指捏合可缩放。视角会随缩放自动倾斜。地图获得焦点后，按方向键平移，按 + 或 − 缩放，按 Home 重置视角。':'Drag to pan. Scroll or pinch to zoom. The tilt adjusts automatically as you zoom. With the map focused, use the arrow keys to pan, + or − to zoom, and Home to reset the camera.'}</p>
    <p>{zh?'“直接”显示与所选概念相连的路径。“网络”还会显示附近的连接。选择“查看全部连接”可一览相关学科，选择“聚焦概念”可回到当前概念。':'Direct shows links to your idea. Network adds nearby connections. Choose “Fit connections” to see all the linked fields, then “Focus idea” to return to your idea.'}</p>
   </section>
   <section><h2>{zh?'沿箭头阅读':'Follow the arrows'}</h2>
    <p>{zh?'选择一条连线或从“全部连接”中选择一项，地图会同时显示两端的概念。查看连接的依据后，选择“前往”即可探索另一端的概念。':'Select a line on the map or an entry in “All connections” to see both ends of the route. Read the evidence, then choose “Follow” to explore the idea at the other end.'}</p>
    <p>{zh?'箭头从较早的成果指向以它为基础或对它作出修正的概念。旅程图中的折线没有箭头，表示建议的阅读顺序。':'An arrow points from an earlier idea to one that builds on it or revises it. A journey uses a line without arrows to show the suggested reading order.'}</p>
    <div className="si-legend">{(zh?['文献依据','概念联系','有争议']:['Documented','Conceptual','Contested']).map(item=><span key={item}><i/>{item}</span>)}</div>
    <p>{msg('Documented connections are supported by the cited accounts. Conceptual connections are editorial interpretations of prerequisites, not evidence of historical transmission. Contested links identify uncertainty. The graph represents development without claiming that history was inevitable.')}</p>
    {Object.values(relations).map(r=><div key={r.label} className="si-type"><b>{r.label}</b>{r.definition}</div>)}
   </section>
   <section><h2>{msg('What makes a pillar?')}</h2><p>{msg('A pillar has five or more distinct, supported direct descendants in this edition. Documented and explicitly identified conceptual links count; contested links do not. Total descendants include indirect paths, counted once per concept. These are properties of this collection, not universal rankings of scientific value.')}</p></section>
   <section><h2>{msg('Dates, credit, and scientific standing')}</h2><p>{msg('Dates usually identify a publication, formulation, observation, or surviving record. Approximate dates and disputed priority are explained inside entries. Credit includes named contributors and collective traditions. Superseded models remain visible for their historical role; useful approximations retain their domains of validity. Open questions and speculative proposals carry explicit labels.')}</p></section>
   <section><h2>{msg('Sources and editorial approach')}</h2><p>{msg('Entries cite scholarly histories, original research, textbooks, museums, and scientific institutions. Citations beside the introduction and history link claims to their supporting sources. Edge citations support the stated relationship or the ingredients of a conceptual inference. Guided tours are narratives through the atlas; consecutive stops do not imply a direct derivation.')}</p>
    <p>{msg('Coverage includes natural and formal sciences and selected social sciences. The collection is an introductory, source-linked synthesis, not a substitute for specialist historical review. Its sources and interpretations can be revised as evidence improves.')}</p>
    <small>{msg('Edition {version} · Content reviewed {date}',{date:atlas.reviewedAt,version:atlas.version})}</small>
   </section>
  </div>
 </article>
}
