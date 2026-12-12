import {Credits} from './Credits';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,BookOpen,Check,ChevronDown,Columns3,Languages,Link2,MoveRight,Play,RotateCcw,Search,X} from 'lucide-react';
import {useLocale} from './i18n/LocaleProvider';
import {isComposing} from './i18n/language';
import {searchLocalizedConcepts} from './i18n/content';
import {useReaderSearch} from './ReaderSession';
import {fields} from './strataMap';
import {filterGraph,type Filters} from './graph';
import {defaultState,type ViewState} from './state';
import type {Change} from './strataNavigation';
import type {RelationType,Standing} from './types';
import './strata-tools.css';

export type Panel='search'|'filters'|'settings';
interface ToolsProps {
 state:ViewState; change:Change; panel:Panel; close:()=>void; showMap:(id:string)=>void;
 motion:boolean;system:boolean;toggle:()=>void;language:()=>void;toTower:()=>void;guide:()=>void;share:()=>void;
}
export const filterCount=(f:Filters)=>f.branches.length+f.disciplines.length+Number(!!f.era)+Number(!!f.standing)+Number(f.relations.length!==defaultState.relations.length);
const switchItem=<T,>(items:T[],item:T)=>items.includes(item)?items.filter(x=>x!==item):[...items,item];

export function Tools(props:ToolsProps){
 const {panel,close,state,change,language,guide,toTower,share,system,toggle,motion}=props;
 const zh=state.locale==='zh-CN';
 const dialog=useRef<HTMLDialogElement>(null);
 useLayoutEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  el.querySelector<HTMLInputElement>('input[type=search]')?.focus();
  return ()=>el.close();
 },[]);
 const title=panel==='search'?(zh?'搜索概念':'Find an idea'):panel==='settings'?(zh?'设置和帮助':'Settings and help'):(zh?'地图筛选':'Map filters');
 return <dialog className={'sx-tools sx-'+panel} ref={dialog} aria-labelledby="sx-tools-title" onCancel={e=>{e.preventDefault();close()}}
  onClick={e=>{if(e.target===dialog.current)close()}}>
  <div className="sx-tool-inner">
   <div className="sx-tool-heading"><h2 id="sx-tools-title">{title}</h2><button onClick={close} aria-label={zh?'关闭':'Close'}><X/></button></div>
   {panel==='search'?<Finder {...props}/>:panel==='filters'?<FilterEditor {...props}/>:
    <div className="sx-pref">
     <button onClick={language}><Languages/>{zh?'界面语言':'Language'}<b>{zh?'English':'简体中文'}</b></button>
     <button disabled={system} onClick={toggle} aria-pressed={motion}><Play/>{zh?'动态效果':'Motion'}<b>{system?(zh?'系统已关闭':'Off in system'):motion?(zh?'开':'On'):(zh?'关':'Off')}</b></button>
     <button onClick={()=>change({display:state.display==='formal'?'language':'formal'},true)}><Columns3/>{zh?'概念显示':'Concept display'}<b>{state.display==='formal'?(zh?'公式与定义':'Formulas'):(zh?'文字':'Words')}</b></button>
     <button onClick={guide}><BookOpen/>{zh?'地图指南与编写方法':'Field guide and methodology'}<ArrowUpRight/></button>
     <button onClick={()=>{close();share()}}><Link2/>{zh?'复制此页面链接':'Copy link to this screen'}<ArrowUpRight/></button>
     <button onClick={toTower}><MoveRight/>{zh?'切换到科学之塔':'Switch to Tower'}<ArrowUpRight/></button>
   <Credits/>

    </div>}
  </div>
 </dialog>
}
function Finder({state,showMap}:ToolsProps){
 const {msg,disciplines,index,locale}=useLocale(),zh=locale==='zh-CN';
 const {query,setQuery}=useReaderSearch();
 const [active,setActive]=useState(0);
 const choose=(id:string)=>{setQuery('');showMap(id)};
 const results=useMemo(()=>query.trim()?searchLocalizedConcepts(query,state.locale):index.pillars.slice(0,6),[query,index,state.locale]);
 const current=results[active];
 useEffect(()=>{document.getElementById('sx-result-'+active)?.scrollIntoView({block:'nearest'})},[active,query]);
 return <>
  <label className="sx-query"><Search/><input type="search" placeholder={msg('Find an idea, a discovery, a mind…')} aria-label={msg('Search concepts or contributors')}
   role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="sx-results" aria-activedescendant={current?'sx-result-'+active:undefined}
   value={query} onChange={e=>{setQuery(e.target.value);setActive(0)}} onKeyDown={e=>{
    if(isComposing(e.nativeEvent)||!results.length)return;
    if(e.key==='Enter'){e.preventDefault();choose(current.id)}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setActive((active+results.length+(e.key==='ArrowDown'?1:-1))%results.length)}
   }}/></label>
  <div className="sx-result-count" role="status">{query.trim()?msg('{count} ideas found',{count:results.length}):zh?'从支柱概念开始':'Explore a pillar'}</div>
  <div className="sx-results" role="listbox" id="sx-results" aria-label={zh?'概念':'Ideas'}>
   {results.map((c,i)=><button key={c.id} role="option" tabIndex={-1} aria-selected={i===active} id={'sx-result-'+i} onClick={()=>choose(c.id)}>
    <b>{disciplines[c.discipline].symbol}</b><span>{c.title}<small>{disciplines[c.discipline].label} / {c.date.label}</small></span><ArrowRight size={18}/></button>)}
  </div>
  {!results.length&&<p className="sx-nohits">{msg('No matching ideas. Try “zero”, “Einstein”, or “evolution”.')}</p>}
 </>;
}
function FilterEditor({state,change,close}:ToolsProps){
 const {msg,locale,atlas,index,eras,disciplines,branches,relations,standings}=useLocale(),zh=locale==='zh-CN';
 const {era,standing,disciplines:ds,branches:bs,relations:rs}=state;
 const [f,set]=useState<Filters>({era,standing,disciplines:ds,branches:bs,relations:rs});
 const update=(patch:Partial<Filters>)=>set({...f,...patch});
 const filtered=useMemo(()=>filterGraph(atlas.concepts,atlas.relationships,f,'','neighbors',index),[f,index,atlas]);
 function apply(){
  const keep=filtered.matching.has(state.concept);
  change({...f,...(!keep&&state.concept?{concept:''}:{})});
  close();
 }
 return <>
  <div className="sx-filter-scroll">
   <h3>{msg('Historical eras')}</h3>
   <div className="sx-era">
    <button aria-pressed={!f.era} onClick={()=>update({era:''})}><i/>{msg('All')}</button>
    {eras.map((e,i)=><button key={e.id} aria-pressed={e.id===f.era} onClick={()=>update({era:e.id===f.era?'':e.id})}>
     <i/>{e.short}<small>{e.range}</small><b>0{i+1}</b>
    </button>)}
   </div>
   <h3>{zh?'学科与分支':'Fields and branches'}</h3>
   {fields.map(d=><details key={d} className="sx-field-check">
    <summary><label onClick={e=>e.stopPropagation()}><input type="checkbox" checked={f.disciplines.includes(d)} onChange={()=>update({disciplines:switchItem(f.disciplines,d)})}/>{disciplines[d].label}</label>
     <span>{branches.filter(b=>b.discipline===d&&f.branches.includes(b.id)).length||''}</span><ChevronDown size={16}/></summary>
    {branches.filter(b=>b.discipline===d).map(b=><label key={b.id}><input type="checkbox" checked={f.branches.includes(b.id)}
     onChange={()=>update({branches:switchItem(f.branches,b.id)})}/>{b.label}</label>)}
   </details>)}
   <h3>{msg('Current standing')}</h3>
   <select aria-label={msg('Filter by current standing')} value={f.standing} onChange={e=>update({standing:e.target.value as Standing|''})}>
    <option value="">{msg('All standings')}</option>
    {Object.entries(standings).map(([s,name])=><option value={s} key={s}>{name}</option>)}
   </select>
   <h3>{msg('Connections')}</h3>
   {Object.entries(relations).map(([id,r])=><label key={id}><input type="checkbox" checked={f.relations.includes(id as RelationType)}
    onChange={()=>update({relations:switchItem(f.relations,id as RelationType)})}/>{r.label}</label>)}
  </div>
  <div className="sx-apply">
   <button onClick={()=>set({disciplines:[],branches:[],standing:'',era:'',relations:defaultState.relations})}><RotateCcw size={16}/>{msg('Clear filters')}</button>
   <button onClick={apply}><Check size={18}/><span aria-live="polite"><span key={filtered.matching.size}>{zh?'显示 '+filtered.matching.size+' 个概念':'Show '+filtered.matching.size+' ideas'}</span></span></button>
  </div>
 </>
}
