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
    case 'groundwater': return <>
      <path d="M18 27H55V57H165V46H202V104H18Z" fill={paper} opacity=".14"/>
      <path d="M18 12V104H202V12M55 12V57H165V12" strokeWidth="2"/>
      <path d="M18 27H55M165 46H202" stroke={amber} strokeWidth="3"/>
      <path d="M55 27L165 46M55 57V104M165 57V104" strokeDasharray="3 3"/>
      {Array.from({length:16},(_,i)=><circle key={i} cx={63+i%8*13.5} cy={i<8?66:95}
        r={4+(i*5)%3} fill={paper} fillOpacity=".35"/>)}
      <path d="M33 44V81H187L177 73M187 81L177 89" stroke={amber} strokeWidth="2.8"/>
    </>;
    case 'buoyancy': return <>
      <path d="M14 52H206L184 99H36Z" fill={paper} opacity=".14"/>
      <ellipse cx="109" cy="58" rx="88" ry="22" strokeDasharray="4 3" opacity=".65"/>
      <path d="M73 24L101 12L151 25L123 38Z" fill={paper}/>
      <path d="M73 24L123 38V98L73 84Z" fill="#647076"/>
      <path d="M123 38L151 25V85L123 98Z" fill="#343c41"/>
      <path d="M73 51L123 65L151 52V85L123 98L73 84Z" fill={amber} fillOpacity=".35" stroke={amber}/>
      <path d="M21 51H73L123 65L151 52H201" strokeWidth="2.2"/>
      <path d="M50 99V68L42 77M50 68L58 77M174 99V68L166 77M174 68L182 77" strokeWidth="3" stroke={amber}/>
    </>;
    case 'stars': return <>
      <path d="M23 12V104H204M33 24H17M33 64H17M63 98V110M133 98V110M193 98V110"/>
      <path d="M37 18L182 96M38 27L173 99" strokeDasharray="3 3" opacity=".6"/>
      {[[41,24,5],[51,37,3],[66,33,3],[70,45,4],[85,48,6],[97,58,4],[104,53,3],[118,64,4],
        [131,77,3],[144,76,2],[156,85,3],[175,90,2],[57,76,2],[77,83,2],[144,27,6],[185,45,5]]
        .map(([x,y,r])=><circle key={x} cx={x} cy={y} r={r} fill={paper}/>)}
      <path d="M23 35H165V104" stroke={amber} strokeDasharray="3 3"/>
      <circle cx="165" cy="35" r="11" fill={amber} stroke={amber}/>
      <circle cx="165" cy="35" r="18" stroke={amber} strokeDasharray="23 5"/>
    </>;
    case 'transit': return <>
      <circle cx="110" cy="39" r="30" fill={paper}/>
      <path d="M23 39H197L189 33M197 39L189 45" stroke={amber} strokeWidth="2"/>
      {[71,110,149].map(x=><circle key={x} cx={x} cy="39" r="9" fill={dark} stroke={amber} strokeWidth="2"/>)}
      <path d="M71 49V103M149 49V103M16 81H204" strokeDasharray="3 3" opacity=".55"/>
      <path d="M16 81H71C79 81 80 104 89 104H131C140 104 141 81 149 81H204" strokeWidth="3" stroke={amber}/>
    </>;
    case 'populations': return <>
      <path d="M17 16V104H205M17 59H205" strokeDasharray="4 4" opacity=".55"/>
      <path d="M45 101V12H71V101Z" fill={paper} fillOpacity=".1" strokeDasharray="3 3"/>
      <path d="M17 87C33 87 28 24 45 24S62 87 90 87S118 24 135 24S152 87 180 87Q198 87 205 58" strokeWidth="2.6"/>
      <path d="M17 91C50 98 54 49 71 49S87 93 116 93S144 49 161 49S177 93 205 93" stroke={amber} strokeWidth="2.8"/>
      <circle cx="45" cy="24" r="4.8" fill={paper}/>
      <circle cx="71" cy="49" r="4.8" fill={amber} stroke={amber}/>
    </>;
    case 'detection': return <>
      <path d="M14 98H206M31 94V103M73 94V103M147 94V103M189 94V103"/>
      <path d="M14 97C45 97 43 22 73 22S101 97 143 97" strokeWidth="2.3"/>
      <path d="M77 97C119 97 117 22 147 22S175 97 206 97" stroke={amber} strokeWidth="2.3"/>
      <path d="M77 97C94 97 103 85 110 70V97Z" fill={amber} stroke={amber}/>
      <path d="M143 97C126 97 117 85 110 70V97Z" fill={paper}/>
      <path d="M110 20V105" strokeDasharray="5 3" strokeWidth="2"/>
      <path d="M102 11H118L110 21Z" fill={paper}/>
    </>;
    case 'tunneling': return <>
      <path d="M85 12H135V25L110 49L85 25Z" fill={amber} stroke={amber}/>
      <path d="M110 49L120 25V12H135V25Z" fill={dark} fillOpacity=".42" stroke="none"/>
      <path d="M110 49V73" strokeDasharray="2 3" stroke={amber} strokeWidth="3"/>
      <path d="M148 25H194L186 18M194 25L186 32M72 25H26L34 18M26 25L34 32"/>
      {[0,1].map(row=>Array.from({length:7-row},(_,i)=>
        <circle key={i} cx={26+14*row+28*i} cy={82+22*row} r="11"
          opacity={row ? .5 : 1} fill={i===3 && !row?amber:'#485257'}/>))}
      <path d="M12 68Q26 42 40 68Q54 42 68 68Q82 42 96 68Q110 42 124 68Q138 42 152 68Q166 42 180 68Q194 42 208 68" stroke={amber}/>
    </>;
    case 'compression': return <>
      {[20,128].map((x,i)=><g key={x} transform={'translate('+x+' 24)'}>
        <rect width="72" height="72"/>
        {i ? <>
          <path d="M0 72V48H12V36H24V24H36V36H48V48H60V36H72V72Z" fill={paper}/>
          <path d="M48 12H60V24H48Z" fill={amber} stroke={amber}/>
          {[12,24,36,48,60].map(n=><path key={n} d={'M'+n+' 0V72M0 '+n+'H72'} stroke="#647076" opacity=".7"/>)}
        </> : <>
          <path d="M0 72V51L27 18L48 46L60 35L72 47V72Z" fill={paper}/>
          <circle cx="53" cy="16" r="8" fill={amber} stroke={amber}/>
          <path d="M4 61L27 32L54 64M22 39L31 44L32 39" stroke={dark}/>
        </>}
      </g>)}
      <path d="M98 60H121L113 52M121 60L113 68" stroke={amber} strokeWidth="2.4"/>
    </>;
    case 'doppler': return <>
      {[0,1,2,3,4].map(i=><circle key={i} cx={76+i*9} cy="60" r={51-i*11} opacity={.5+i*.12}/>)}
      <circle cx="121" cy="60" r="6" fill={amber} stroke={amber}/>
      <path d="M91 60H110M133 60H161L154 54M161 60L154 66" stroke={amber} strokeWidth="2.6"/>
      <path d="M172 49C171 28 203 30 203 49C203 60 192 65 191 77Q184 91 174 78M179 49Q186 33 195 48C199 59 184 57 184 70" strokeWidth="2"/>
      <path d="M149 38Q161 46 161 54M149 82Q161 74 161 66" stroke={amber}/>
    </>;
    case 'audio': return <>
      {[21,40,59,78,97].map(y=><path key={y} d={'M14 '+y+'H206'} opacity=".4" strokeDasharray="3 3"/>)}
      <path d="M14 59Q38 -18 62 59T110 59T158 59T206 59" strokeWidth="2"/>
      <path d="M14 59H26V40H38V21H50V40H62V59H74V78H86V97H98V78H110V59H122V40H134V21H146V40H158V59H170V78H182V97H194V78H206V59" stroke={amber} strokeWidth="2.4"/>
      {[59,40,21,40,59,78,97,78,59,40,21,40,59,78,97,78,59].map((y,i)=>
        <circle key={i} cx={14+12*i} cy={y} r="2.5" fill={amber} stroke={amber}/>)}
    </>;
    case 'bending': return <>
      <path d="M19 98H56L37 76ZM164 98H201L183 76Z" fill={paper}/>
      <path d="M16 103H60M160 103H204M23 76H197" strokeDasharray="3 3"/>
      <path d="M22 70Q110 120 198 70" strokeDasharray="5 3" strokeWidth="2"/>
      <path d="M22 56Q110 79 198 56V70Q110 93 22 70Z" fill="#657075"/>
      <path d="M22 56L34 47Q111 66 186 47L198 56Q110 79 22 56Z" fill={paper}/>
      <path d="M110 11V49L101 39M110 49L119 39" stroke={amber} strokeWidth="3.6"/>
      <path d="M70 30H91L99 38H121L129 30H150" stroke={amber} strokeDasharray="3 3"/>
    </>;
    case 'heating': return <>
      <path d="M68 55H30V97H100M152 55H190V97H120M100 82V112M120 89V105" strokeWidth="2.4"/>
      <path d="M68 55L75 42L89 68L103 42L117 68L131 42L145 68L152 55" stroke={amber} strokeWidth="3"/>
      {[87,110,133].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 32C10 23 -10 21 0 10" stroke={amber} strokeWidth="2.2"/>)}
      <path d="M20 83V64L14 71M20 64L26 71M200 64V83L194 76M200 83L206 76" stroke={amber}/>
    </>;
    case 'coastline': return <>
      <path d="M15 89H36L46.5 71L57 89H78L67.5 71L78 53H99L109.5 35L120 53H141L151.5 71L141 89H162L172.5 71L183 89H204V106H15Z" fill={paper} fillOpacity=".16" stroke="none"/>
      <path d="M15 89H36L46.5 71L57 89H78L67.5 71L78 53H99L109.5 35L120 53H141L151.5 71L141 89H162L172.5 71L183 89H204" strokeWidth="2"/>
      <path d="M15 89H78L109.5 35L141 89H204" stroke={amber} strokeWidth="2.4"/>
      {[[15,89],[78,89],[109.5,35],[141,89],[204,89]].map(([x,y])=>
        <circle key={x} cx={x} cy={y} r="3.6" fill={amber} stroke={amber}/>)}
      <path d="M15 18H204M15 11V25M78 11V25M141 11V25M204 11V25"/>
      {[36,57,99,120,162,183].map(x=><path key={x} d={'M'+x+' 18V23'}/>)}
    </>;
    case 'trials': return <>
      {[0,1].map(i=><g key={i} transform={i?'translate(156 60) rotate(14)':'translate(64 60) rotate(-14)'}>
        <rect x="-32" y="-26" width="64" height="64" rx="6" fill="#657075"/>
        <rect x="-32" y="-32" width="64" height="64" rx="6" fill={i?amber:paper} stroke={i?amber:paper}/>
        {(i?[[-15,-15],[15,15],[15,-15],[-15,15]]:[[-15,-15],[0,0],[15,15]]).map(([x,y],j)=>
          <circle key={j} cx={x} cy={y} r="5.5" fill={dark} stroke="none"/>)}
      </g>)}
      <path d="M103 60H117M110 53V67M24 35L13 30M33 25L26 14M196 35L207 30M187 25L194 14" stroke={amber} strokeWidth="2"/>
    </>;
    case 'classifier': return <>
      <path d="M110 12L136 30L110 48L84 30Z" fill={paper}/>
      <path d="M115 23L104 30L115 37" stroke={dark} strokeWidth="2.6"/>
      <path d="M84 30H54V54L48 47M54 54L60 47M136 30H166V54L160 47M166 54L172 47" strokeWidth="2"/>
      <path d="M54 72C19 54 30 115 54 103C78 115 89 54 54 72Z" fill={paper}/>
      <path d="M156 73Q166 54 176 73C177 82 188 83 185 96C182 110 150 110 147 96C144 83 155 82 156 73Z" fill={amber} stroke={amber}/>
      <path d="M54 72Q53 58 65 58M166 67Q164 55 176 55" strokeWidth="2.5"/>
      <path d="M110 54V109" strokeDasharray="4 3" opacity=".55"/>
    </>;
    case 'ranking': return <>
      <path d="M63 30H149L141 24M149 30L141 36M170 49V67L164 61M170 67L176 61M144 90H71L79 84M71 90L79 96M50 73V51L44 57M50 51L56 57" strokeWidth="2"/>
      <path d="M65 37L145 77L139 68M145 77L134 78" stroke={amber} strokeWidth="3"/>
      {[[50,30,15],[170,30,13],[170,90,21],[50,90,16]].map(([x,y,r],i)=>
        <g key={i} transform={'translate('+x+' '+y+')'}>
          <circle r={r} stroke={i===2?amber:paper} fill={i===2?amber:dark}/>
          <text textAnchor="middle" y="5.5" fontSize="16" fontWeight="800" fill={i===2?dark:paper} stroke="none">{'ABCD'[i]}</text>
        </g>)}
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
        {experimentIds.map((id,i)=><button className="sl-tile" type="button" key={id} style={{animationDelay:Math.min(i,8)*20+'ms'}} onClick={()=>openLab(id)}>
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
  const journey = atlas.tours.find(t=>t.id===state.tour && t.steps[state.step]?.conceptId===experiment.concept)
    ?? atlas.tours.find(t=>t.id===experiment.tour)!;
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
        <ExperimentPanel tour={state.tour} id={id} settings={state.settings} zh={zh} strata onChange={settings=>{setShare(undefined);change({settings},true)}}/>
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
