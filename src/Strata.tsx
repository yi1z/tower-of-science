import {Credits} from './Credits';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,ChevronDown,FlaskConical,Globe2,SlidersHorizontal,LocateFixed,X} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {atlas} from './data/atlas';
import type {ViewState} from './state';
import type {Concept,Relationship,Discipline} from './types';
import {experimentAt} from './journeys';
import {startExperiment} from './JourneyLibrary';
import {fields,makeGeography,frame,closeUp,connectedArea,placeLabel,type Box,type XY} from './strataMap';
import {terrain} from './strataTerrain';
import './strata.css';

const geo=makeGeography(atlas.concepts);
const short:Record<string,string>={'geometric-optics':'Ray optics','microscope':'Microscope',telescope:'Telescope',spectroscopy:'Spectroscopy',
 'period-luminosity':'Cepheid distances','gravitational-lensing':'Light bending','astronomical-photography':'Sky photos','galaxy-classification':'Galaxy shapes'};
const label=(c:Concept,zh:boolean)=>!zh&&short[c.id]||c.title;
const compactField:Partial<Record<Discipline,string>>={
 materials:'Materials',earth:'Earth',methods:'Methods',society:'Society',biology:'Life'
};
const percent=(x:number)=>x+'%';
function connection(a:XY,b:XY,offset:number,space:number){
 const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy)||1;
 const start=Math.min(offset,dist*.2),end=Math.min(space,dist*.25);
 const tx=b.x-dx*end/dist,ty=b.y-dy*end/dist;
 return 'M '+(a.x+dx*start/dist)+' '+(a.y+dy*start/dist)+' L '+tx+' '+ty;
}
interface Props{
 state:ViewState;change:(patch:Partial<ViewState>,replace?:boolean)=>void;
 motion:boolean;filters:()=>void;count:number;
 visible:Set<string>;matching:Set<string>;edges:Relationship[];select:(id:string)=>void
}
export default function Strata({state,change,motion,filters,count,visible,matching,edges,select}:Props){
 const {index,atlas,locale,disciplines,branches,groupLabel,relations,evidenceLabel,msg}=useLocale();
 const zh=locale==='zh-CN',current=index.byId.get(state.concept),network=state.network==='network';
 const [browse,setBrowse]=useState<{field?:Discipline;branch?:string}|null>(null);
 const [edgeId,setEdgeId]=useState('');
 const [inspect,setInspect]=useState(false);
 const [readingLink,setReadingLink]=useState(false);
 const [group,setGroup]=useState<Discipline>();
 const [size,setSize]=useState({x:0,y:0});
 const surface=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const drawer=useRef<HTMLDivElement>(null);
 const idea=browse?undefined:current;
 const field=browse?.field;
 const branch=browse?.branch;
 const active=idea?.discipline??field;
 const model=idea&&experimentAt(idea.id);
 useEffect(()=>{
  if(!inspect)return;
  const previous=document.activeElement;
  drawer.current?.querySelector('button')?.focus({preventScroll:true});
  const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!document.querySelector('dialog[open]'))setInspect(false)};
  window.addEventListener('keydown',close);
  return ()=>{
   window.removeEventListener('keydown',close);
   if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});
  };
 },[inspect]);
 useLayoutEffect(()=>{
  const el=surface.current!;
  const measure=()=>setSize(s=>s.x===el.clientWidth&&s.y===el.clientHeight?s:{x:el.clientWidth,y:el.clientHeight});
  const observer=new ResizeObserver(measure);observer.observe(el);measure();return ()=>observer.disconnect();
 },[]);
 useLayoutEffect(()=>{setBrowse(null);setInspect(false);setReadingLink(false);setGroup(undefined)},[state.concept,state.step,state.tour,state.era,state.branches,state.disciplines,state.standing,state.relations]);
 const area=useMemo(()=>idea?connectedArea(idea,edges,index.byId):null,[idea,edges,index]);
 const direct=useMemo(()=>[...area?.direct??[]].sort((a,b)=>Number(b.source===idea?.id)-Number(a.source===idea?.id)),[area,idea]);
 const link=direct.find(e=>e.id===edgeId)??direct[0];
 const other=(e:Relationship)=>index.byId.get(e.source===idea?.id?e.target:e.source)!;
 const focus=link?other(link):undefined;
 const groups=useMemo(()=>{
  const counts=new Map<Discipline,Relationship[]>();
  for(const e of direct){
   const d=other(e).discipline;
   if(!counts.has(d))counts.set(d,[]);
   counts.get(d)!.push(e);
  }
  return counts;
 },[direct,index,idea]);
 // Use a representative route and an exact count for each crowded destination.
 // The inspector always has the complete list, in both connection modes.
 const crowded=direct.length>(size.x<650?6:10);
 const mapped=useMemo(()=>{
  const routes=crowded?[...groups.values()].map(g=>g.includes(link)?link:g[0]):direct;
  const anchors=new Set(routes.flatMap(e=>[e.source,e.target]));
  const nearby=area?.context.filter(e=>!area.direct.includes(e)&&(anchors.has(e.source)||anchors.has(e.target)))??[];
  const quiet=network?nearby.slice(0,crowded?3:5):[];
  return {routes,quiet};
 },[area,groups,link,crowded,direct,network]);
 const bounds=useMemo(()=>frame(field?[field]:area?[...area.territories]:fields,Math.max(1,size.x),Math.max(1,size.y),active),[area,field,active,size]);
 const groundKey=JSON.stringify(bounds.regions);
 useLayoutEffect(()=>{
  if(size.x&&size.y&&canvas.current)terrain(canvas.current,size.x,size.y,bounds.regions);
 },[size,groundKey]);
 const project=useMemo(()=>branch?closeUp(atlas.concepts.filter(c=>c.branchId===branch).map(c=>geo.points.get(c.id)!),size.x,size.y):bounds.project,[bounds,branch,size,atlas]);
 const point=(id:string)=>project(geo.points.get(id)!);
 const compact=size.x/bounds.across<195||size.y/bounds.down<165;
 const sideLabels=bounds.across===1&&bounds.down>1;
 const fieldX=(x:number)=>sideLabels?17:x;
 const pins=useMemo(()=>{
  if(!size.x||!size.y||(!idea&&!branch))return [];
  const ids=new Set<string>();
  if(idea&&area){
   ids.add(idea.id); if(focus)ids.add(focus.id);
   for(const e of [...mapped.routes,...mapped.quiet]){ids.add(e.source);ids.add(e.target)}
  }else{
   for(const c of atlas.concepts)if(c.branchId===branch&&visible.has(c.id))ids.add(c.id);
  }
  const entries=Array.from(ids,id=>({c:index.byId.get(id)!,p:point(id)}));
  const blocked:Box[]=entries.map(({p,c})=>{
   const radius=c===idea?21:8;
   return {x:p.x-radius,y:p.y-radius,width:radius*2,height:radius*2};
  });
  for(const r of bounds.regions){
   const width=Math.min(sideLabels?96:140,size.x/bounds.across*.90);
   blocked.push({x:fieldX(r.x)*size.x/100-width/2,y:r.y*size.y/100-size.y/bounds.down*.37-12,width,height:25});
  }
  const measure=document.createElement('canvas').getContext('2d')!;
  const small=window.innerWidth<760;
  measure.font='750 '+(small?11:13)+'px "DM Sans Variable", sans-serif';
  return entries.map(({c,p})=>{
   const chosen=c===idea,near=chosen||area?.adjacent.has(c.id)||!!branch;
   const text=label(c,zh),w=Math.min(size.x*.41,compact?115:147,Math.max(46,Math.ceil(measure.measureText(text).width)+(chosen?16:12)));
   const titleHeight=measure.measureText(text).width>w-12?32:18;
   const below=p.y>size.y*.48&&p.y<size.y-65;
   const dated=!compact||chosen&&size.y>285;
   const full=dated&&placeLabel(p,w,titleHeight+16+(chosen?9:0),size,blocked,below,chosen);
   const box=full||placeLabel(p,w,titleHeight+(chosen?10:0),size,blocked,below,chosen);
   return {c,p,text,box,chosen,near,dated:!!full};
  });
 },[size,bounds,idea,area,focus,index,zh,branch,atlas,visible,mapped]);
 const concepts=useMemo(()=>atlas.concepts.filter(c=>visible.has(c.id)&&(!field||c.discipline===field)&&(!branch||c.branchId===branch)).sort((a,b)=>a.date.year-b.date.year),[field,branch,atlas,visible]);
 const connecting=useMemo(()=>{
  if(area)return [...mapped.quiet,...mapped.routes.filter(e=>e!==link),...link?[link]:[]];
  if(branch&&network){
   const ids=new Set(concepts.map(c=>c.id));
   return edges.filter(e=>ids.has(e.source)&&ids.has(e.target));
  }
  return [];
 },[area,network,mapped,link,branch,concepts,edges]);
 function open(id:string){
  if(id===idea?.id){change({article:id});return}
  const joined=direct.find(e=>e.source===id||e.target===id);
  setEdgeId(joined?.id??'');setBrowse(null);select(id);
 }
 function pick(e:Relationship){
  setReadingLink(true);
  if(!direct.includes(e))open(e.target);
  else if(e===link){setGroup(undefined);setInspect(true)}
  else setEdgeId(e.id);
 }
 const cycle=(d:number)=>setEdgeId(direct[(direct.indexOf(link)+d+direct.length)%direct.length].id);
 const home=()=>{setInspect(false);setBrowse({})};
 const named=(id:Discipline)=>disciplines[id].label;

 const showEdge=!!link&&!!focus&&!!idea;
 const mapLabel=branch?groupLabel(branch):field?named(field):idea?named(idea.discipline)+' / '+groupLabel(idea.branchId):zh?'所有学科':'All fields';
 const path=(e:Relationship)=>connection(point(e.source),point(e.target),e.source===idea?.id?21:9,e.target===idea?.id?22:10);
 return <div className="strata" data-motion={motion}>
  <div className="st-bar">
   <button onClick={home} className="st-world" aria-label={zh?'所有学科':'All fields'}><Globe2 size={16}/><span>{zh?'全图':'Atlas'}</span></button>
   <span className="st-grid" aria-hidden="true">{fields.map(d=><i key={d} data-here={active===d}/>)}</span><span className="st-locator">{mapLabel}</span>
   {current&&browse&&<button onClick={()=>setBrowse(null)} aria-label={zh?'返回所选概念':'Return to selection'}><LocateFixed size={17}/></button>}
   <span className="st-count">{msg('{count} ideas',{count:matching.size})}</span>
   <div className="st-modes"><button aria-pressed={!network} onClick={()=>change({network:'direct'})}>{zh?'直接':'Direct'}</button><button aria-pressed={network} onClick={()=>change({network:'network'})}>{zh?'网络':'Network'}</button></div>
   <button className="st-filter" data-active={!!count} onClick={filters} aria-label={zh?'地图筛选':'Map filters'}><SlidersHorizontal size={16}/><span>{zh?'筛选':'Filters'}</span>{!!count&&<b>{count}</b>}</button>
  </div>
  <div className="st-main" data-directory={!!field}>
   <div className="st-stage" ref={surface} role="group" aria-label={mapLabel}>
    <canvas ref={canvas} aria-hidden="true" key={groundKey}/>
    <svg className="st-routes" aria-hidden="true" width="100%" height="100%">
     <defs>{['#171a1b','#ffad21','#506267'].map((color,i)=><marker key={i} id={'st-tip'+i} markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L10 5L0 10Z" fill={color} stroke={i===1?'#191c20':'white'} strokeWidth=".7"/></marker>)}</defs>
     {connecting.map(e=>{
      const chosen=e===link,near=chosen||direct.includes(e)||branch;
      const d=path(e);
      return <g key={e.id} className={chosen?'route-lit':near?'route-direct':'route-muted'} onClick={()=>pick(e)}>
       <path d={d} stroke="transparent" strokeWidth="14"/>
       <path d={d} className="st-case" strokeWidth={chosen?6:near?5:3} stroke="white"/>
       <path d={d} stroke={near?'#171a1b':'#435358'} strokeWidth={chosen?4:near?2.4:1.6} strokeDasharray={e.evidence==='conceptual'?'6 4':e.evidence==='contested'?'2 4':undefined} markerEnd={'url(#st-tip'+(chosen?1:near?0:2)+')'}/>
       {chosen&&<path d={d} stroke="#ffac24" strokeWidth="2.5" strokeDasharray={e.evidence==='conceptual'?'6 4':e.evidence==='contested'?'2 4':undefined}/>}
       {chosen&&motion&&<path key={idea!.id} className="st-flash" d={d} pathLength="1" stroke="#ffbe40" strokeWidth="5"/>}
      </g>
     })}
    </svg>
    {bounds.regions.map(r=>{
     const count=concepts.filter(c=>c.discipline===r.id).length;
     const overview=!idea&&!field;
     const compressed=size.x/bounds.across<100||size.y/bounds.down<76;
     const name=compressed&&!overview?disciplines[r.id].symbol:!zh&&(compact||!overview||sideLabels)?compactField[r.id]??named(r.id):named(r.id);
     const total=crowded?groups.get(r.id)?.length:0;
     const description=total?named(r.id)+' · '+total+' '+msg('Connections'):named(r.id)+' · '+count;
     return <button key={r.id} className={'st-field '+(r.here?'st-here ':'')+(overview?'st-overview':'')} disabled={!count} aria-label={description} title={description}
      style={{left:percent(fieldX(r.x)),top:percent(r.y-(overview?0:37/bounds.down)),maxWidth:percent(sideLabels?33:96/bounds.across)}} onClick={()=>{if(total){setGroup(r.id);setInspect(true)}else setBrowse({field:r.id})}}>
      {name}{!!total&&<b>{total}</b>}{overview&&<small>{msg('{count} ideas',{count})}</small>}
     </button>
    })}
    {field&&!branch&&branches.filter(b=>b.discipline===field).map(b=>{
     const c=concepts.filter(c=>c.branchId===b.id);
     if(!c.length)return null;
     const p=bounds.project(geo.centers.get(b.id)!);
     return <button key={b.id} className="st-branch" style={{left:p.x,top:p.y}} onClick={()=>setBrowse({field,branch:b.id})}>{b.label}<small>{c.length}</small></button>
    })}
    {pins.map(({c,p,text,box,chosen,near,dated})=>
     <button key={c.id} className={'st-pin '+(chosen?'st-current':near?'st-near':'st-far')} data-focus={c===focus} aria-label={c.title+' · '+c.date.label} aria-pressed={chosen} title={c.title} style={{left:p.x,top:p.y}} onClick={()=>open(c.id)}>
      <i/>{box?<span style={{left:box.x-p.x,top:box.y-p.y,width:box.width}}><strong>{text}</strong>{dated&&<small>{c.date.label}</small>}</span>:
        <span className="st-peek" style={{left:Math.max(-p.x+3,Math.min(-68,size.x-p.x-139)),top:p.y>80?-65:26,width:136}}><strong>{text}</strong><small>{c.date.label}</small></span>}
     </button>)}
    {!matching.size&&!idea&&<button className="st-empty" onClick={()=>{change({era:'',branches:[],disciplines:[],standing:''});home()}}>{msg('No ideas match these filters.')} · {msg('Clear filters')}</button>}
   </div>
   {field&&<div className="st-directory">
    <button onClick={branch?()=>setBrowse({field}):home}><ArrowLeft size={15}/>{branch?named(field):(zh?'所有学科':'All fields')}</button>
    <div key={field+branch} className="st-scroll">
    {branch?concepts.map(c=><button key={c.id} onClick={()=>open(c.id)}><small>{c.date.label}</small>{c.title}<ArrowUpRight size={14}/></button>):
     branches.filter(b=>b.discipline===field).map(b=><button key={b.id} disabled={!concepts.some(c=>c.branchId===b.id)} onClick={()=>setBrowse({field,branch:b.id})}>{b.label}<span>{concepts.filter(c=>c.branchId===b.id).length}</span></button>)}
    </div>
   </div>}
  </div>
  <div className="st-key">
   {idea?<><span><i/>{zh?'文献依据':'Documented'}</span><span><i/>{zh?'概念联系':'Conceptual'}</span>{connecting.some(e=>e.evidence==='contested')&&<span><i/>{zh?'有争议':'Contested'}</span>}</>:<span>{branch?(zh?'选择概念':'Select an idea'):field?(zh?'选择分支':'Choose a branch'):(zh?'选择学科以放大':'Choose a field to zoom in')}</span>}
   {idea&&<button onClick={()=>setBrowse({field:idea.discipline,branch:idea.branchId})}>{zh?'查看分支':'Browse branch'} <ArrowUpRight size={13}/></button>}
   {!idea&&!field&&!current&&visible.has('telescope')&&<button onClick={()=>open('telescope')}>{zh?'从望远镜出发':'Explore the telescope'} <ArrowUpRight size={14}/></button>}
   <Credits/>
  </div>
  {idea&&<div key={idea.id} className="st-readout" data-link={readingLink} aria-live="polite">
   <div className="st-tabs">
    <button aria-pressed={!readingLink} onClick={()=>setReadingLink(false)}>{zh?'概念':'Idea'}</button>
    <button aria-pressed={readingLink} onClick={()=>setReadingLink(true)}>{msg('Connections')} · {direct.length}</button>
   </div>
   <div className="st-about">
    <small><b>{String(fields.indexOf(idea.discipline)+1).padStart(2,'0')}</b> {named(idea.discipline)} / {groupLabel(idea.branchId)}</small>
    <h2>{idea.title} <time>{idea.date.label}</time></h2>
    <p>{idea.summary}</p>
    <div><button onClick={()=>change({article:idea.id})}><BookOpen size={15}/>{zh?'阅读全文':'Full article'}</button>
    {model&&<button onClick={()=>change(startExperiment(model))}><FlaskConical size={15}/>{zh?'试一试':'Experiment'}</button>}</div>
   </div>
   {showEdge?<div className="st-meaning">
    <div className="st-control">
     <button className="st-inspect" onClick={()=>{setGroup(undefined);setInspect(!inspect)}} aria-expanded={inspect}>{zh?'连接':'Connections'} {direct.indexOf(link)+1} / {direct.length}<ChevronDown size={15}/></button>
     <button aria-label={zh?'上一条连接':'Previous connection'} disabled={direct.length===1} onClick={()=>cycle(-1)}><ArrowLeft size={16}/></button>
     <button aria-label={zh?'下一条连接':'Next connection'} disabled={direct.length===1} onClick={()=>cycle(1)}><ArrowRight size={16}/></button>
    </div>
    <small>{evidenceLabel(link.evidence)} · {relations[link.type].label}</small>
    <button className="st-follow" onClick={()=>open(focus.id)}>{link.source===idea.id?'→':'←'} {focus.title}<ArrowUpRight size={16}/></button>
    <p key={link.id}>{link.explanation}</p>
   </div>:<div className="st-meaning"><p>{msg('No connections match these filters.')}</p></div>}
  </div>}
  {inspect&&showEdge&&<div className="st-drawer" ref={drawer} role="region" aria-label={msg('Connections')}>
   <div className="st-control"><strong>{idea.title} · {direct.length}</strong><button onClick={()=>setInspect(false)} aria-label={zh?'关闭':'Close connections'}><X size={16}/></button></div>
   <div className="st-scroll">
   {group&&<button onClick={()=>setGroup(undefined)}><ArrowLeft size={15}/>{zh?'全部连接':'All connections'}</button>}
   {[...groups].filter(([d])=>!group||d===group).map(([d,links])=><section key={d}><h3>{named(d)} · {links.length}</h3>{links.map(e=><button key={e.id} onClick={()=>{setEdgeId(e.id);setReadingLink(true);setInspect(false)}} aria-pressed={link===e}>
    {e.source===idea.id?'→':'←'}<span>{other(e).title}<small>{relations[e.type].label} · {evidenceLabel(e.evidence)}</small></span></button>)}</section>)}
   </div>
  </div>}
 </div>
}
