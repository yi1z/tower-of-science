import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Link2, MapPin, Route } from 'lucide-react';
import { sentBits, waveAt, type ExperimentId } from './experiments';
import { categories, experiments, experimentIds, journeyMeta } from './journeys';
import { useLocale } from './i18n/LocaleProvider';
import type { ViewState } from './state';
import './strata-labs.css';

const ExperimentPanel = lazy(() => import('./ExperimentPanel'));
type Props = {
  state: ViewState;
  change: (patch: Partial<ViewState>, replace?: boolean) => void;
  back: () => void;
  openLab: (id: ExperimentId) => void;
  showMap: (id: string) => void;
  start: (id: string, step: number) => void;
};
const number = (id: ExperimentId) => String(experimentIds.indexOf(id)+1).padStart(2,'0');
const category = (id: ExperimentId) => categories[journeyMeta(experiments[id].tour)!.category];

// Each directory plate is a line drawing of the phenomenon in its experiment.
const amber = 'var(--amber)', paper = 'var(--ivory)', dark = 'var(--ink)';
function Schematic({id}: {id: ExperimentId}) {
  switch (id) {
    case 'plates': return <>
      {[-1,1].map(side => <g key={side} transform={'translate(110 64) scale('+side+' 1)'}>
        <path d="M5 -12L32 -29L89 -7L60 11L39 3L31 5Z" fill={paper}/>
        <path d="M5 -12V20L31 35L39 32L60 41V11L39 3L31 5Z" fill="#677076"/>
        <path d="M60 11L89 -7V23L60 41Z" fill="#343c41"/>
        {[0,1,2].map(i => <path key={i} transform={'translate(0 '+(5+i*8)+')'} d="M5 -12L31 5L39 3L60 11L89 -7" stroke={i===1 ? amber : paper}/>)}
        <path d="M17 -39H54L47 -46M54 -39L47 -32" stroke={amber} strokeWidth="3"/>
      </g>)}
      <path d="M106 101V53L110 45L114 53V101" fill={amber} stroke="none"/>
    </>;
    case 'eclipse': return <>
      <circle cx="105" cy="60" r="47" opacity=".5" strokeDasharray="2 3"/>
      <circle cx="105" cy="60" r="36" fill={amber} stroke={amber}/>
      <circle cx="119" cy="54" r="36" fill={dark}/>
      <path d="M18 85L202 35M31 89L189 46" strokeDasharray="4 4" opacity=".5"/>
      <path d="M105 53V67M98 60H112M112 54H126M119 47V61"/>
      <circle cx="169" cy="43.9" r="4.5" fill={paper}/>
    </>;
    case 'inheritance': return <>
      <path d="M56 31H164M110 31V58M27 90V58H193V90M82 58V90M138 58V90" strokeDasharray="4 2"/>
      {[56,164,27,82,138,193].map((x,i) => <g key={i} transform={'translate('+x+' '+(i<2?31:90)+')'}>
        <circle r="18" fill={i===5 ? dark : amber} stroke={i===5 ? paper : amber}/>
        <text textAnchor="middle" y="5.5" stroke="none" fill={i===5 ? paper : dark} fontSize="16" fontWeight="800">{['Yy','Yy','YY','Yy','Yy','yy'][i]}</text>
      </g>)}
    </>;
    case 'pinhole': return <>
      <path d="M12 60H208" strokeDasharray="4 3" opacity=".6"/>
      <path d="M110 56V13H198V107H110V64" strokeWidth="3"/>
      <path d="M40 19L180 101H198V19L180 19L40 101Z" stroke={amber} fill={amber} fillOpacity=".16"/>
      <path d="M40 101V19M29 32L40 19L51 32" strokeWidth="5"/>
      <path d="M180 19V101M169 88L180 101L191 88" strokeWidth="5" stroke={amber}/>
    </>;
    case 'timbre': return <>
      <path d="M7 60H213M110 11V109" strokeDasharray="3 3" opacity=".55"/>
      {[[],[65,25,40]].map((harmonics,i) => <polyline key={i} stroke={i ? amber : paper}
        strokeWidth={i ? 2.8 : 1.6} points={Array.from({length:201},(_,x) =>
          (x+10)+','+(60-25*waveAt(x/100,harmonics)).toFixed(1)).join(' ')}/>)}
    </>;
    case 'solar': return <>
      <path d="M32 106H189M136 102V72M122 103H150" strokeWidth="3"/>
      <g transform="translate(137 70) rotate(-27) skewX(21)">
        <rect x="-55" y="-14" width="110" height="28" fill="#404950"/>
        {[-44,-33,-22,-11,0,11,22,33,44].map(x=><path key={x} d={'M'+x+' -14V14'}/>)}
        <path d="M-55 0H55M-55 18H55"/>
      </g>
      {[-1,0,1].map(i=><path key={i} transform={'translate('+(i*20)+' '+(-i*7)+')'} d="M53 20L117 61L106 61M117 61L111 51" stroke={amber} strokeWidth="2"/>)}
      <circle cx="53" cy="20" r="14" fill={amber} stroke={amber}/>
    </>;
    case 'projection': return <>
      <circle cx="53" cy="60" r="41"/>
      {[17,32].map(r=><ellipse key={r} cx="53" cy="60" rx={r} ry="41"/>)}
      <path d="M12 60H94M53 19V101M21 35H85M21 85H85M131 18H208V102H131Z"/>
      {[0,1,2].map(i=><path key={i} d={'M131 '+(35+25*i)+'H208M'+(150+19.5*i)+' 18V102'}/>)}
      <path d="M99 60H122L115 53M122 60L115 67" stroke={amber} strokeWidth="2"/>
      <circle cx="53" cy="35" r="6" fill={amber} stroke={amber}/>
      <ellipse cx="169.5" cy="35" rx="13" ry="6" fill={amber} stroke={amber}/>
    </>;
    case 'errors': return <>
      {sentBits.map((bit,i)=><g key={i} transform={'translate('+(20+i*30)+' 0)'}>
        <path d="M0 27V93" strokeDasharray="2 2" opacity=".6"/>
        {[22,98].map(y=><g key={y} transform={'translate(0 '+y+')'}>
          <rect x="-12" y="-14" width="24" height="28" fill={i===5 ? amber : dark} stroke={i===5 ? amber : paper}/>
          <text fill={i===5 ? dark : paper} textAnchor="middle" stroke="none" y="6" fontSize="17">{y===22 && i===5 ? 1-bit : bit}</text>
        </g>)}
      </g>)}
      {[2,4].map((check,i)=><path key={i} d={'M'+(20+(check-1)*30)+' 36V'+(52+i*12)+'H170V84'} stroke={amber} strokeWidth="2"/>)}
      <path d="M163 74L170 81L177 74" stroke={amber} strokeWidth="2"/>
    </>;
  }
}

export function StrataLabs({state, openLab}: Props) {
  const zh = state.locale==='zh-CN', l = zh?1:0;
  return <section data-sx-scroll className="sl-space sl-directory">
    <div className="sl-wrap">
      <header className="sl-head">
        <h1>{zh?'互动实验':'Experiments'}<sup>{String(experimentIds.length).padStart(2,'0')}</sup></h1>
        <p>{zh?'选择一个模型。改变一个条件，观察结果。':'Choose a model. Change one setting and see what happens.'}</p>
      </header>
      <div className="sl-catalog">
        {experimentIds.map((id,i)=><button className="sl-tile" type="button" key={id} style={{animationDelay:i*23+'ms'}} onClick={()=>openLab(id)}>
          <span className="sl-figure" aria-hidden="true">
            <span>{number(id)}</span>
            <svg viewBox="0 0 220 120" fill="none" stroke={paper} strokeWidth="1.25" focusable="false"><Schematic id={id}/></svg>
          </span>
          <span className="sl-name">
            <span>{category(id)[l]}</span>
            <strong>{experiments[id].title[l]}</strong>
            <ArrowUpRight size={19} aria-hidden="true"/>
          </span>
        </button>)}
      </div>
    </div>
  </section>;
}

export function StrataInstrument({state, change, back, start, showMap}: Props) {
  const {atlas,index} = useLocale();
  const [share,setShare] = useState<{url:string; copied:boolean}>();
  useEffect(()=>{
    if(!share?.copied)return;
    const timer=window.setTimeout(()=>setShare(undefined),2200);
    return ()=>window.clearTimeout(timer);
  },[share]);
  const zh = state.locale==='zh-CN', l = zh?1:0;
  const id = state.experiment;
  if (!id) return null;
  const experiment = experiments[id];
  const journey = atlas.tours.find(t=>t.id===experiment.tour)!;
  const current = share?.url===window.location.href ? share : undefined;
  const returnLabel = state.article ? (zh?'返回文章':'Back to article') : state.screen==='labs' ? (zh?'返回实验室':'Back to labs')
    : state.tour&&!state.screen ? (zh?'返回旅程':'Return to journey') : (zh?'返回地图':'Return to map');
  async function copy() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setShare({url,copied:true});
    } catch {
      setShare({url,copied:false});
    }
  }
  return <section data-sx-scroll className="sl-space sl-instrument">
    <div className="sl-wrap">
      <div className="sl-tools">
        <button type="button" onClick={back}><ArrowLeft size={17}/>{returnLabel}</button>
        <span>{category(id)[l]}</span>
        <button type="button" className="sl-share" onClick={copy} aria-live="polite">
          {current?.copied ? <><Check size={16}/>{zh?'已复制链接':'Link copied'}</> : <><Link2 size={16}/>{zh?'分享设置':'Share settings'}</>}
        </button>
      </div>
      {current && !current.copied && <label className="sl-copy" role="status">
        {zh?'复制此链接以分享实验设置':'Copy this link to share your settings'}
        <input autoFocus readOnly value={current.url} onFocus={e=>e.currentTarget.select()} onClick={e=>e.currentTarget.select()}/>
      </label>}
      <header className="sl-title">
        <span aria-hidden="true">{number(id)}</span>
        <h1>{experiment.title[l]}</h1>
      </header>
      <Suspense fallback={<p role="status">{zh?'加载实验中…':'Loading experiment…'}</p>}>
        <ExperimentPanel id={id} settings={state.settings} zh={zh} strata onChange={settings=>{setShare(undefined);change({settings},true)}}/>
      </Suspense>
      <div className="sl-next">
        <button type="button" onClick={()=>showMap(experiment.concept)}>
          <MapPin size={21}/><span><small>{zh?'在地图中查看':'Locate on map'}</small>{index.byId.get(experiment.concept)?.title}</span><ArrowUpRight size={18}/>
        </button>
        <button type="button" onClick={()=>start(journey.id,state.tour===journey.id?state.step:0)}>
          <Route size={21}/><span><small>{state.tour===journey.id ? (zh?'继续旅程':'Resume journey') : (zh?'开始旅程':'Start journey')}</small>{journey.title}</span><ArrowUpRight size={18}/>
        </button>
      </div>
    </div>
  </section>;
}
