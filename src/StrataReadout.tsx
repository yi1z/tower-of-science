import {useId,useLayoutEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,ChevronDown,ChevronUp,ChevronsRight,
  FlaskConical,Focus,List,Scan,X} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {experimentAt} from './journeys';
import {startExperiment} from './JourneyLibrary';
import {fields} from './strataMap';
import {FieldEmblem} from './FieldEmblem';
import type {ViewState} from './state';
import type {Concept,Discipline,Relationship} from './types';
import './strata-readout.css';

interface Props {
  idea:Concept;
  direct:Relationship[];
  selection:Relationship[];
  groups:Map<Discipline,Relationship[]>;
  multi:boolean;
  link?:Relationship;
  change:(patch:Partial<ViewState>,replace?:boolean)=>void;
  open:(id:string)=>void;
  pick:(edge:Relationship)=>void;
  pickGroup:(edges:Relationship[])=>void;
  fitted:boolean;
  toggleFit:()=>void;
}

export function StrataReadout({idea,direct,selection,groups,multi,link,change,open,pick,pickGroup,fitted,toggleFit}:Props){
  const {locale,index,disciplines,groupLabel,evidenceLabel,relations,msg}=useLocale();
  const zh=locale==='zh-CN';
  const [collapsed,setCollapsed]=useState(false);
  const [readingLink,setReadingLink]=useState(selection.length>0);
  const [inspect,setInspect]=useState(false);
  const drawer=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement|null>(null);
  const connectionTab=useRef<HTMLButtonElement>(null);
  const body=useRef<HTMLDivElement>(null);
  const bodyId=useId();
  const bundle=selection.length>1;
  const count=bundle?selection.length:direct.length;
  const model=experimentAt(idea.id);
  const named=(id:Discipline)=>disciplines[id].label;
  const concept=(id:string)=>index.byId.get(id)!;
  const other=(e:Relationship)=>concept(e.source===idea.id?e.target:e.source);
  const focus=link&&other(link);
  const selectedGroup=bundle?[...groups].find(([,links])=>
    links.length===selection.length&&links.every(e=>selection.includes(e)))?.[0]:undefined;
  const groupTitle=selectedGroup?named(selectedGroup):(zh?'所选连接':'Selected connections');
  const allLinks=zh?'全部连接':'All connections';

  // A new inspection, including Back to an earlier route, should reveal its
  // evidence even if the reader collapsed the previous sheet.
  useLayoutEffect(()=>{
    setReadingLink(selection.length>0);
    setCollapsed(false);
    setInspect(false);
    if(body.current)body.current.scrollTop=0;
  },[selection]);

  useLayoutEffect(()=>{
    if(inspect)drawer.current?.querySelector('button')?.focus({preventScroll:true});
    else if(trigger.current){
      const previous=trigger.current;
      trigger.current=null;
      (previous.isConnected?previous:connectionTab.current)?.focus({preventScroll:true});
    }
  },[inspect]);

  function showList(button:HTMLButtonElement){
    trigger.current=button;
    setInspect(true);
  }
  function inspectLink(e:Relationship){
    setInspect(false);
    setReadingLink(true);
    pick(e);
  }
  function showTab(connections:boolean){
    setCollapsed(false);
    setReadingLink(connections);
    if(body.current)body.current.scrollTop=0;
  }
  function cycle(delta:number){
    if(link)inspectLink(direct[(direct.indexOf(link)+delta+direct.length)%direct.length]);
  }
  function direction(e:Relationship){
    return e.source===idea.id?
      <ArrowRight size={16} role="img" aria-label={zh?'指向':'To'}/>:
      <ArrowLeft size={16} role="img" aria-label={zh?'来自':'From'}/>;
  }
  function listRow(e:Relationship){
    const title=multi?concept(e.source).title+' → '+concept(e.target).title:other(e).title;
    return <button key={e.id} onClick={()=>{
      if(!inspect)connectionTab.current?.focus({preventScroll:true});
      inspectLink(e);
    }} aria-pressed={selection.length===1&&selection[0].id===e.id}>
      {!multi&&direction(e)}
      <span>{title}<small>{!multi&&groupLabel(other(e).branchId)+' · '}{relations[e.type].label} · {evidenceLabel(e.evidence)}</small></span>
    </button>;
  }

  function connectionList(){
    return <div className="st-link-list">
      {[...groups].map(([id,links])=><section key={id}>
        <h3>{named(id)} <b>{links.length}</b></h3>
        {links.map(listRow)}
      </section>)}
    </div>;
  }

  function about(){
    if(multi){
      const linkedIdeas=new Set(selection.flatMap(e=>[e.source,e.target]));
      const territories=new Set([...linkedIdeas].map(id=>concept(id).discipline));
      return <div className="st-about">
        <small>{[...territories].map(named).join(' / ')}</small>
        <h2>{groupTitle}</h2>
        <p>{msg('{count} ideas',{count:linkedIdeas.size})} · {zh?'选择一条连接以查看它的方向与依据。':'Select a connection to inspect its direction and evidence.'}</p>
        <div className="st-link-list">{selection.map(listRow)}</div>
      </div>;
    }
    return <div className="st-about">
      <small><b>{String(fields.indexOf(idea.discipline)+1).padStart(2,'0')}</b>
        {named(idea.discipline)} / {groupLabel(idea.branchId)}</small>
      <h2>{idea.title} <time>{idea.date.label}</time></h2>
      <p>{idea.summary}</p>
      <div className="st-actions">
        <button onClick={()=>change({article:idea.id})}><BookOpen size={15}/>{zh?'阅读全文':'Full article'}</button>
        {model&&<button onClick={()=>change(startExperiment(model))}><FlaskConical size={15}/>{zh?'试一试':'Experiment'}</button>}
      </div>
      {direct.length>0?<div className="st-destinations">
        <button className="st-inspect" onClick={e=>showList(e.currentTarget)} aria-expanded={inspect}>
          <List size={16}/>{allLinks}<b>{direct.length}</b><ArrowUpRight size={15}/>
        </button>
        {[...groups].map(([id,links])=><button key={id} onClick={()=>{
          connectionTab.current?.focus({preventScroll:true});
          pickGroup(links);
        }}>
          <FieldEmblem field={id}/><span>{named(id)}</span><b>{links.length}</b><ChevronsRight size={14}/>
        </button>)}
      </div>:<p>{msg('No connections match these filters.')}</p>}
    </div>;
  }

  function connections(){
    if(bundle)return <div className="st-meaning st-group-detail">
      <div className="st-control">
        <strong>{groupTitle} · {selection.length}</strong>
        <button onClick={()=>change({selectedLinks:[]})} aria-label={zh?'关闭分组':'Clear selection'}><X size={16}/></button>
      </div>
      <div className="st-link-list">{selection.map(listRow)}</div>
    </div>;
    // Browsing the list leaves the camera and selected idea in place.
    if(!selection.length||!link||!focus)return <div className="st-meaning">
      {direct.length?connectionList():<p>{msg('No connections match these filters.')}</p>}
    </div>;
    return <div className="st-meaning">
      <div className="st-control">
        <button className="st-inspect" onClick={e=>showList(e.currentTarget)} aria-expanded={inspect}>
          <List size={16}/>{zh?'连接':'Connection'} {direct.indexOf(link)+1} / {direct.length}<ChevronDown size={14}/>
        </button>
        <button aria-label={zh?'上一条连接':'Previous connection'} disabled={direct.length<2} onClick={()=>cycle(-1)}><ArrowLeft size={17}/></button>
        <button aria-label={zh?'下一条连接':'Next connection'} disabled={direct.length<2} onClick={()=>cycle(1)}><ArrowRight size={17}/></button>
      </div>
      <div className="st-preview">
        <small>{evidenceLabel(link.evidence)} · {relations[link.type].label}</small>
        <span>{idea.title}</span>
        <h2>{direction(link)} {focus.title}</h2>
        <div className="st-link-field">
          <FieldEmblem field={focus.discipline}/>{named(focus.discipline)} · {focus.date.label}
        </div>
        <p>{link.explanation}</p>
        <button className="st-follow" onClick={()=>open(focus.id)} aria-label={(zh?'前往 ':'Follow ')+focus.title}>
          {zh?'前往':'Follow'}<ArrowUpRight size={18}/>
        </button>
      </div>
    </div>;
  }

  return <aside className="st-readout" data-link={readingLink} data-collapsed={collapsed}
    aria-label={multi?groupTitle:idea.title} onKeyDown={e=>{
      if(inspect&&e.key==='Escape'){e.stopPropagation();setInspect(false)}
    }}>
    <div className="st-tabs" inert={inspect}>
      <button aria-pressed={!readingLink} onClick={()=>showTab(false)}>{multi?(zh?'分组':'Group'):(zh?'概念':'Idea')}</button>
      <button ref={connectionTab} aria-pressed={readingLink} onClick={()=>showTab(true)}>
        {msg('Connections')} <b>{count}</b>
      </button>
    </div>
    <button className="st-collapse" inert={inspect} aria-expanded={!collapsed} aria-controls={bodyId}
      aria-label={collapsed?(zh?'展开详情':'Expand details'):(zh?'收起详情':'Collapse details')}
      onClick={()=>setCollapsed(!collapsed)}>{collapsed?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</button>
    <div className="st-sheet" ref={body} id={bodyId} inert={inspect} aria-live="polite">
      {readingLink?connections():about()}
    </div>
    {direct.length>0&&<button className="st-fit" inert={inspect} onClick={toggleFit}>
      {fitted?<Focus size={17}/>:<Scan size={17}/>}
      {fitted?(multi?(zh?'聚焦分组':'Focus group'):(zh?'聚焦概念':'Focus idea')):(zh?'查看全部连接':'Fit connections')}
    </button>}
    {inspect&&<div className="st-drawer" ref={drawer} role="region" aria-label={msg('Connections')}>
      <div className="st-control"><strong>{idea.title} · {direct.length}</strong>
        <button onClick={()=>setInspect(false)} aria-label={zh?'关闭连接列表':'Close connections'}><X size={17}/></button>
      </div>
      {connectionList()}
    </div>}
  </aside>;
}
