import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowUpRight,Globe2,Minus,Plus,Scan,SlidersHorizontal,Move} from 'lucide-react';
import {Credits} from './Credits';
import {useLocale} from './i18n/LocaleProvider';
import {defaultState,type ViewState} from './state';
import type {Concept,Relationship,Discipline} from './types';
import {fields,geography as geo,connectedArea,placeLabel,type Box} from './strataMap';
import {FieldEmblem} from './FieldEmblem';
import {StrataReadout} from './StrataReadout';
import {destinations,groupCrossings,routeGeometry,sharedEndpoint} from './strataRoutes';
import {address,around,cameraTarget,edgeIndicator,fieldCenter,onScreen,pinLabel,placePins,routeLabelWidth,screen,site} from './strataAtlas';
import {useStageSize,useAtlasCamera} from './useAtlasCamera';
import {useAtlasTerrain} from './useAtlasTerrain';
import './strata.css';

const short:Record<string,string>={'geometric-optics':'Ray optics','microscope':'Microscope',telescope:'Telescope',spectroscopy:'Spectroscopy',
 'probability':'Probability','heliocentrism':'Heliocentrism','electromagnetic-waves':'EM waves','electromagnetism':'Electromagnetism',
 'period-luminosity':'Cepheid distances','gravitational-lensing':'Light bending','astronomical-photography':'Sky photos','galaxy-classification':'Galaxy shapes'};
const label=(c:Concept,zh:boolean)=>!zh&&short[c.id]||c.title;
const compactField:Partial<Record<Discipline,string>>={
 materials:'Materials',earth:'Earth',methods:'Methods',society:'Society'
};
const compactChinese:Partial<Record<Discipline,string>>={
 earth:'地球',materials:'材料',methods:'方法',society:'社会'
};
const tinyField:Partial<Record<Discipline,string>>={
 mathematics:'Math',biology:'Life',chemistry:'Chem.',astronomy:'Astro.',engineering:'Eng.',
 computing:'Comp.',medicine:'Med.',materials:'Mater.',physics:'Phys.'
};
const number=(d:Discipline)=>String(fields.indexOf(d)+1).padStart(2,'0');
const emptyLinks:Relationship[]=[];
const noGroups=new Map<Discipline,Relationship[]>();
function textRows(text:string,context:CanvasRenderingContext2D,width:number,zh:boolean){
 const pieces=zh?[...text]:text.split(' ');
 let line='',rows=1;
 for(const word of pieces){
  const next=line&&!zh?line+' '+word:line+word;
  if(line&&context.measureText(next).width>width){rows++;line=word}
  else line=next;
 }
 return rows;
}
interface Props{
 state:ViewState;change:(patch:Partial<ViewState>,replace?:boolean)=>void;
 motion:boolean;filters:()=>void;count:number;
 visible:Set<string>;matching:Set<string>;edges:Relationship[];select:(id:string)=>void
}
export default function Strata({state,change,motion,filters,count,visible,matching,edges,select}:Props){
 const {index,edgeIndex,atlas,locale,disciplines,branches,groupLabel,msg}=useLocale();
 const zh=locale==='zh-CN',network=state.network==='network';
 const surface=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const size=useStageSize(surface);
 const [preview,setPreview]=useState('');
 const [framing,setFraming]=useState<'auto'|'fit'|'focus'>('auto');
 const [showAll,setShowAll]=useState(false);
 const selection=useMemo(()=>state.selectedLinks.map(id=>edgeIndex.get(id)).filter((e):e is Relationship=>!!e),[state.selectedLinks,edgeIndex]);
 const origin=sharedEndpoint(selection,state.concept);
 const multi=selection.length>0&&!origin;
 const bundle=selection.length>1;
 const idea=index.byId.get(origin||selection[0]?.source);
 const field=idea?undefined:state.mapField||undefined;
 const branch=field&&state.mapBranch||undefined;
 const active=multi?undefined:idea?.discipline??field;
 const overview=!idea&&!field;
 const area=useMemo(()=>{
  if(!idea)return null;
  if(multi){
   const adjacent=new Set(selection.flatMap(e=>[e.source,e.target]));
   const territories=new Set([...adjacent].map(id=>index.byId.get(id)!.discipline));
   return {direct:selection,adjacent,territories,context:selection};
  }
  const extra=selection.filter(e=>!edges.includes(e));
  return connectedArea(idea,extra.length?[...edges,...extra]:edges,index.byId);
 },[idea,multi,selection,edges,index]);
 const direct=useMemo(()=>[...area?.direct??[]].sort((a,b)=>Number(b.source===idea?.id)-Number(a.source===idea?.id)),[area,idea]);
 const groups=useMemo(()=>idea&&!multi?destinations(idea,direct,index.byId):noGroups,[direct,index,idea,multi]);
 const cue=[state.mapField,state.mapBranch,state.concept,state.selectedLinks.join(',')].join('/');
 useLayoutEffect(()=>{setPreview('');setFraming('auto');setShowAll(false)},[cue]);
 const fitted=framing==='fit';
 const inspecting=!!selection.length&&framing==='auto';
 const grouped=fitted&&!showAll&&!multi&&!!direct.length;
 const mapped=useMemo(()=>{
  if(grouped)return {crowded:true,individual:emptyLinks,rails:groups,quiet:emptyLinks};
  if(inspecting)return {crowded:false,individual:selection,rails:noGroups,quiet:emptyLinks};
  const plan=idea&&!multi?groupCrossings(idea.discipline,groups,selection,size,showAll)
   :{crowded:false,individual:multi?selection:emptyLinks,rails:noGroups};
  const anchors=new Set(plan.individual.flatMap(e=>[e.source,e.target]));
  const quiet=network?area?.context.filter(e=>!area.direct.includes(e)&&
   !plan.rails.has(index.byId.get(e.source)!.discipline)&&!plan.rails.has(index.byId.get(e.target)!.discipline)&&
   (anchors.has(e.source)||anchors.has(e.target))).slice(0,plan.crowded?3:5)??[]:[];
  return {...plan,quiet};
 },[area,groups,selection,network,size,showAll,idea,multi,index,grouped,inspecting]);
 const link=bundle?undefined:selection[0]??direct[0];
 const focus=link&&index.byId.get(link.source===idea?.id?link.target:link.source);
 const concepts=useMemo(()=>atlas.concepts.filter(c=>visible.has(c.id)&&(!field||c.discipline===field)&&(!branch||c.branchId===branch))
  .sort((a,b)=>a.date.year-b.date.year),[field,branch,atlas,visible]);
 const target=useMemo(()=>cameraTarget(size,field,branch,idea?.id,
  inspecting||multi?selection.flatMap(e=>[e.source,e.target]):[],
  fitted&&area?[...area.territories]:[]),[size,field,branch,idea,selection,area,inspecting,fitted,multi]);
 const {view,scale,zoom,reset}=useAtlasCamera(surface,size,target,cue+'/'+framing,motion);
 useAtlasTerrain(canvas,view,active);
 const connecting=useMemo(()=>{
  if(area){
   const chosen=selection.length?selection:link?[link]:[];
   return [...mapped.quiet,...mapped.individual.filter(e=>!chosen.includes(e)),...mapped.individual.filter(e=>chosen.includes(e))];
  }
  if(field&&network){
   const ids=new Set(concepts.map(c=>c.id));
   return edges.filter(e=>ids.has(e.source)&&ids.has(e.target));
  }
  return [];
 },[area,network,mapped,link,selection,field,concepts,edges]);

 function open(id:string){
  if(!multi&&id===idea?.id){change({article:id});return}
  select(id);
 }
 function pick(e:Relationship){
  const concept=idea&&(e.source===idea.id||e.target===idea.id)?idea.id:e.source;
  if(selection.length===1&&selection[0]===e&&framing==='auto')reset();
  setFraming('auto');
  change({concept,screen:'map',selectedLinks:[e.id]});
 }
 function pickGroup(rows:Relationship[]){
  if(rows.length===1){pick(rows[0]);return}
  setFraming('auto');
  change({selectedLinks:rows.map(e=>e.id)});
 }
 function browse(d:Discipline|'',b=''){
  change({concept:'',screen:'map',mapField:d,mapBranch:b,selectedLinks:[]});
 }
 const toggleFit=()=>{setFraming(fitted?'focus':'fit');setShowAll(false)};
 const home=()=>browse('');
 const named=(id:Discipline)=>disciplines[id].label;
 const mapLabel=multi?(zh?'所选连接':'Selected connections'):branch?groupLabel(branch):field?named(field):idea?named(idea.discipline)+' / '+groupLabel(idea.branchId):zh?'所有学科':'All fields';
 const countShown=field?concepts.length:matching.size;
 const fieldPreview=field&&!branch;
 const browseBranch=(id:string)=>{if(field)browse(field,id)};
 // Mirror the directory on the map. Keyboard focus and pointer hover reveal
 // the same paths without changing the selected idea or the share URL.
 const previewEvents=(id:string)=>{
  const show=()=>setPreview(id),clear=()=>setPreview('');
  return {onMouseEnter:show,onMouseLeave:clear,onFocus:show,onBlur:clear};
 };
 const matchesPreview=(id:string)=>branch?preview===id:preview===index.byId.get(id)?.branchId;

 const center=(id:Discipline)=>screen(view,site(fieldCenter(id)));
 const fieldCounts=useMemo(()=>{
  const counts=new Map<Discipline,number>();
  for(const c of concepts)counts.set(c.discipline,(counts.get(c.discipline)??0)+1);
  return counts;
 },[concepts]);
 const tiny=size.x<510||size.y<240;
 const coords=useMemo(()=>{
  const ids=new Set<string>();
  if(idea&&!grouped){
   ids.add(idea.id);
   if(focus&&!mapped.rails.has(focus.discipline))ids.add(focus.id);
   for(const e of [...selection,...connecting]){
    ids.add(e.source);ids.add(e.target);
   }
  }
  if(field)for(const c of concepts)ids.add(c.id);
  const anchors=new Map([...ids].map(id=>[id,screen(view,address(id))]));
  return fieldPreview?anchors:placePins(anchors,size,inspecting&&!bundle);
 },[idea,field,branch,concepts,focus,selection,connecting,view,grouped,inspecting,bundle,size,fieldPreview]);
 const point=(id:string)=>coords.get(id)!;
 const measure=useMemo(()=>{
  const ctx=document.createElement('canvas').getContext('2d')!;
  ctx.font='750 '+(tiny?11:13)+'px "DM Sans Variable","Microsoft YaHei",sans-serif';
  return ctx;
 },[tiny]);
 const single=inspecting&&!bundle;
 const pins=useMemo(()=>{
  if(fieldPreview||!size.x||!size.y)return [];
  const entries=[...coords].filter(([,p])=>onScreen(p,size,2));
  const blocked:Box[]=entries.map(([id,p])=>around(p,!multi&&id===idea?.id?14:9));
  if(single&&entries.length===2){
   const [[,a],[,b]]=entries;
   blocked.push(around({x:(a.x+b.x)/2,y:(a.y+b.y)/2},14));
  }
  return entries.map(([id,p])=>{
   const c=index.byId.get(id)!,chosen=c===idea&&!multi,near=chosen||area?.adjacent.has(id)||!!branch;
   const text=single?c.title:label(c,zh),important=chosen||c===focus;
   const measured=measure.measureText(text).width;
   const width=Math.min(Math.max(56,Math.ceil(measured)+20),single?routeLabelWidth(size):tiny?144:208);
   const lines=single?textRows(text,measure,width-14,zh):measured>width-15?2:1;
   const h=Math.max(26,10+lines*(tiny?13:15));
   const below=p.y>size.y*.5;
   const date=!tiny&&(important||branch)&&placeLabel(p,width,h+14,size,blocked,below,important);
   const box=date||pinLabel(p,width,h,size,blocked,important);
   return {c,p,text,box,chosen,near,dated:!!date};
  });
 },[fieldPreview,size,coords,index,zh,idea,focus,area,branch,tiny,multi,single,measure]);

 // At local scale, group distant routes at the edge they lead towards.
 // The field stays in place. Its offscreen indicator is only a shortcut
 // to the same links that are available in the reading panel.
 const local=!!idea&&!multi&&!inspecting&&!fitted;
 const occupied:Box[]=pins.flatMap(pin=>pin.box?[around(pin.p,12),pin.box]:[around(pin.p,12)]);
 const fieldTags=fields.flatMap(id=>{
  const here=grouped&&id===active;
  let p=center(id),rows=mapped.rails.get(id);
  let edge=false;
  if(local&&id!==active&&groups.has(id)&&!onScreen(p,size,-32)){
   if(pins.some(pin=>pin.c.discipline===id))return [];
   const indicator=edgeIndicator(point(idea.id),p,size,occupied);
   if(!indicator)return [];
   p=indicator;
   rows=groups.get(id);
   edge=true;
  }
  if(!overview&&!rows&&!here||!onScreen(p,size))return [];
  const n=fieldCounts.get(id)??0;
  const description=here&&!rows?named(id)+' · '+(zh?'聚焦概念':'Focus idea'):
   named(id)+' · '+(rows?rows.length+' '+msg('Connections'):msg('{count} ideas',{count:n}));
  const spacing=view.sx/(1-(fieldCenter(id).y-view.cy)*view.sy*view.sin/view.focal);
  const width=edge?120:Math.max(48,Math.min(spacing*.96,270,2*Math.min(p.x,size.x-p.x)-4));
  const flat=edge||view.sy*view.cos<70;
  const small=flat||width<(rows||count?224:193)||tiny;
  const full=zh?named(id):compactField[id]??named(id);
  const budget=width-(flat?8:14)-(rows||count?flat?14:21:0);
  const name=small&&budget<measure.measureText(full).width?(zh?compactChinese:tinyField)[id]??full:full;
  return [{id,p,n,name,rows,description,here,width,flat,small,edge}];
 });
 const routes=useMemo(()=>{
  const labels=pins.flatMap(pin=>pin.box?[pin.box]:[]);
  const obstacles=pins.map(({p,c})=>({...around(p,10),id:c.id}));
  return connecting.flatMap(e=>{
   const a=point(e.source),b=point(e.target);
   if(!a||!b||(!onScreen(a,size)&&!onScreen(b,size)))return [];
   if(local&&(!onScreen(a,size)||!onScreen(b,size)))return [];
   const route=routeGeometry(a,b,fieldPreview?[]:[...labels,...obstacles.filter(o=>o.id!==e.source&&o.id!==e.target)],size,true);
   return [{e,route}];
  });
 },[coords,pins,connecting,size,fieldPreview,local]);

 return <div className="strata" data-motion={motion} data-overview={overview}>
  <div className="st-bar">
   {!overview&&<button onClick={home} className="st-world" aria-label={zh?'所有学科':'All fields'}><Globe2 size={17}/><span>{zh?'全图':'Atlas'}</span></button>}
   <span className="st-badge" aria-hidden="true">{active&&!multi?<FieldEmblem field={active}/>:multi?selection.length:fields.length}</span>
   <strong className="st-locator" title={mapLabel}>{active&&idea&&size.x<510?(zh?compactChinese:compactField)[active]??named(active):mapLabel}</strong>
   <span className="st-count">{msg('{count} ideas',{count:countShown})}</span>
   {!overview&&<div className="st-modes">
    <button aria-pressed={!network} onClick={()=>change({network:'direct'})}>{zh?'直接':'Direct'}</button>
    <button aria-pressed={network} onClick={()=>change({network:'network'})}>{zh?'网络':'Network'}</button>
   </div>}
   <button className="st-filter" data-active={!!count} onClick={filters} aria-label={zh?'地图筛选':'Map filters'}>
    <SlidersHorizontal size={16}/><span>{zh?'筛选':'Filters'}</span>{!!count&&<b>{count}</b>}
   </button>
  </div>
  <div className="st-main">
   <div className="st-stage" ref={surface} role="group" tabIndex={0} aria-label={mapLabel} data-tight={tiny} data-inspecting={single}
    aria-description={zh?'方向键平移，加减键缩放，Home 键复位':'Pan with arrow keys, zoom with plus or minus, reset with Home'}>
    <canvas ref={canvas} aria-hidden="true"/>
    <svg className="st-routes" aria-hidden="true" width="100%" height="100%">
     {idea&&fieldTags.map(({id,p,rows})=>{
      if(!rows||id===idea.discipline||!onScreen(p,size,20))return null;
      const from=grouped?center(idea.discipline):point(idea.id);
      const path=routeGeometry(from,p,fieldTags.filter(r=>r.id!==id&&r.id!==idea.discipline).map(r=>around(r.p,28)),size,true);
      return <g key={id} className="st-rail" onClick={()=>pickGroup(rows)}>
       <path d={path.d} stroke="transparent" strokeWidth="17"/>
       <path d={path.d} stroke="#10181b" strokeWidth="6"/>
       <path d={path.d} stroke={rows.some(row=>selection.includes(row))?'#ffe329':'#eff5ef'} strokeWidth="3.5"/>
       <path d={path.d} stroke="#142124" strokeWidth="1.5"/>
      </g>
     })}
     {routes.map(({e,route})=>{
      const accent=preview&&(matchesPreview(e.source)||matchesPreview(e.target));
      if(fieldPreview)return <path key={e.id} className="st-ghost" data-accent={!!accent} d={route.d}/>;
      const chosen=e===link||selection.includes(e)||accent,near=chosen||direct.includes(e)||branch;
      const width=chosen&&!bundle?3.5:near&&!branch&&!bundle?2.2:1.6;
      const color=chosen?'#ffe329':near?'#f8faf4':'#a8ced7';
      const dash=e.evidence==='conceptual'?'6 4':e.evidence==='contested'?'2 4':undefined;
      return <g key={e.id} data-link={e.id} data-dim={!!branch&&!!preview&&!accent} className={chosen?'route-lit':near?'route-direct':'route-muted'} onClick={()=>pick(e)}>
       <path d={route.d} stroke="transparent" strokeWidth="14"/>
       <path d={route.d} className="st-case" strokeWidth={width+2.7} stroke="#142027"/>
       <path d={route.d} stroke={color} strokeWidth={width} strokeDasharray={dash}/>
       {route.length>30&&<polygon points={chosen&&!bundle?'-8,-7 9,0 -8,7 -5,0':'-5,-4 6,0 -5,4'} fill={color} stroke="#172026" strokeWidth="1.4" transform={route.transform}/>}
      </g>;
     })}
     {fieldPreview&&concepts.map(c=>{
      const {x,y}=point(c.id),lit=matchesPreview(c.id);
      return <circle key={c.id} cx={x} cy={y} r={lit?4:2.6} fill={lit?'#ffe329':'#15232b'} stroke={lit?'#142127':'#fff'} strokeWidth="1"/>;
     })}
    </svg>
    {fieldTags.map(({id,p,n,rows,description,name,here,width,flat,small,edge})=>{
     return <button key={id} className={overview?'st-overview':'st-field'} data-field={id} data-here={here}
      disabled={!n&&!rows&&!here} aria-label={description} title={description} data-small={small} data-flat={flat} data-edge={edge}
      style={{left:p.x,top:p.y,width,height:flat?32:Math.min(110,Math.max(36,view.sy*view.cos*.63))}}
      onClick={()=>rows?pickGroup(rows):here?toggleFit():browse(id)}>
      <span className="st-flag"><FieldEmblem field={id} className="st-emblem"/><small>{number(id)}</small>
       <strong>{name}</strong>{rows?<b>{rows.length}</b>:!!count&&<b>{n}</b>}
      </span>
      <i aria-hidden="true"/>
     </button>;
    })}
    {fieldPreview&&branches.filter(b=>b.discipline===field).map((b,i)=>{
     const n=concepts.filter(c=>c.branchId===b.id).length;
     if(!n)return null;
     const p=screen(view,site(geo.centers.get(b.id)!));
     if(!onScreen(p,size))return null;
     const compact=view.sx<570||size.y<260;
     return <button key={b.id} className="st-branch" aria-label={b.label+' · '+n} title={b.label} data-compact={compact}
       style={{left:p.x,top:p.y,maxWidth:Math.max(42,view.sx*.23)}} onClick={()=>browseBranch(b.id)} data-highlight={preview===b.id} {...previewEvents(b.id)}>
       {compact?String(i+1).padStart(2,'0'):<>{b.label}<small>{n}</small></>}
     </button>;
    })}
    {pins.map(({c,p,text,box,chosen,near,dated})=>
     <button key={c.id} className={'st-pin '+(chosen?'st-current':near?'st-near':'st-far')} data-focus={c===focus||preview===c.id} aria-label={c.title+' · '+c.date.label} aria-pressed={chosen} title={c.title} style={{left:p.x,top:p.y}} onClick={()=>open(c.id)} {...branch&&previewEvents(c.id)}>
      <i/>{box?<span style={{left:box.x-p.x,top:box.y-p.y,width:box.width}}><strong>{text}</strong>{dated&&<small>{c.date.label}</small>}</span>:
        <span className="st-peek" style={{left:Math.max(-p.x+3,Math.min(-68,size.x-p.x-139)),top:p.y>80?-65:26,width:136}}><strong>{text}</strong><small>{c.date.label}</small></span>}
     </button>)}
    {!concepts.length&&!idea&&<button className="st-empty" onClick={()=>change({era:'',branches:[],disciplines:[],standing:'',relations:defaultState.relations,mapField:'',mapBranch:''})}>{msg('No ideas match these filters.')} · {msg('Clear filters')}</button>}

    <div className="st-calibration" aria-hidden="true"><i/><i/><i/><i/></div>
   </div>
   {field&&<div className="st-directory">
    <button onClick={branch?()=>browse(field):home}><ArrowLeft size={15}/>{branch?named(field):(zh?'所有学科':'All fields')}</button>
    <div key={field+branch} className="st-scroll">
    {branch?concepts.map(c=><button key={c.id} onClick={()=>open(c.id)} data-highlight={preview===c.id} {...previewEvents(c.id)}><small>{c.date.label}</small>{c.title}<ArrowUpRight size={14}/></button>):
     branches.filter(b=>b.discipline===field).map((b,i)=><button key={b.id} disabled={!concepts.some(c=>c.branchId===b.id)} onClick={()=>browseBranch(b.id)} data-highlight={preview===b.id} {...previewEvents(b.id)}>
      {(view.sx<570||size.y<260)&&<small>{String(i+1).padStart(2,'0')}</small>}{b.label}<span>{concepts.filter(c=>c.branchId===b.id).length}</span>
     </button>)}
    </div>
   </div>}

   {idea&&<StrataReadout key={idea.id} {...{idea,direct,selection,groups,multi,link,pickGroup,change,open,pick,fitted,toggleFit}}/>}
  </div>
  <div className="st-key">
   <div className="st-zoom" data-camera-controls="">
    <button aria-label={zh?'缩小':'Zoom out'} title={zh?'缩小':'Zoom out'} onClick={()=>zoom(1/1.3)}><Minus size={17}/></button>
    <output>{Math.round(scale*100)}%</output>
    <button aria-label={zh?'放大':'Zoom in'} title={zh?'放大':'Zoom in'} onClick={()=>zoom(1.3)}><Plus size={17}/></button>
    <button aria-label={zh?'重置视角':'Reset camera'} title={zh?'重置视角':'Reset camera'} onClick={reset}><Scan size={17}/></button>
   </div>
   {overview?<span className="st-hint"><Move size={14}/>{zh?'拖动平移 · 滚动或双指缩放':'Drag to pan · Scroll or pinch to zoom'}</span>:
    idea||branch&&network?<div className="st-legend"><span><i/>{zh?'文献依据':'Documented'}</span><span><i className="st-dash"/>{zh?'概念联系':'Conceptual'}</span>
     {connecting.some(e=>e.evidence==='contested')&&<span><i className="st-contested"/>{zh?'有争议':'Contested'}</span>}
     {!!fieldTags.length&&<span><i className="st-double"/>{zh?'分组':'Group'}</span>}</div>:
    <span className="st-hint">{branch?(zh?'选择概念':'Select an idea'):(zh?'选择分支':'Choose a branch')}</span>}
   {(mapped.crowded||showAll)&&<button className="st-expand" aria-pressed={showAll} onClick={()=>{setShowAll(!showAll);setFraming('fit')}}>
    {showAll?(zh?'合并远处连接':'Group distant links'):(zh?'显示全部连线':'Show all lines')}
   </button>}
   {idea&&!multi&&<button className="st-browse" aria-label={zh?'查看分支':'Browse branch'} onClick={()=>browse(idea.discipline,idea.branchId)}><span>{zh?'查看分支':'Browse branch'}</span><ArrowUpRight size={15}/></button>}
   {overview&&visible.has('telescope')&&<button className="st-example" onClick={()=>open('telescope')}>{zh?'从望远镜出发':'Explore the telescope'} <ArrowUpRight size={15}/></button>}
   <Credits/>
  </div>
 </div>
}
