import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus, RotateCcw, SlidersHorizontal, Square, Volume2 } from 'lucide-react';
import {
  alleles, checkBits, controls, decodeTransmission, eclipseAtObserver, moonRadius,
  normalizeSettings, panelModel, peaCross, pinholeModel, projectedCircle, sentBits,
  sunRadius, waveAt, type ExperimentId
} from './experiments';
import './experiments.css';

type Props = {
  id: ExperimentId;
  settings: number[];
  onChange: (settings: number[]) => void;
  zh: boolean;
  strata: boolean;
};
type ModelProps = {
  strata: boolean;
  reset: () => void;
  t: (english: string, chinese: string) => string;
  values: number[];
  set: (index: number, value: number) => void;
  replace: Props['onChange'];
};
type LayoutProps = {
  model: ModelProps;
  question: string;
  diagram: ReactNode;
  children: ReactNode;
  metrics: [string, string][];
  explanation: string;
};

const gold = '#ffc363';
const blue = '#85e4df';
const range = (n: number) => Array.from({length:n}, (_, i) => i);

function Layout({model, question, diagram, children, metrics, explanation}: LayoutProps) {
  const {t, strata, reset} = model;
  return <>
    <div className="lab-question">{question}</div>
    <div className="lab-grid">
      <div className="lab-screen">
        {diagram}
        <div className="lab-metrics" role="status">
          {metrics.map(([label, value]) => <div key={label}><span>{label}</span><b key={value}>{value}</b></div>)}
        </div>
      </div>
      <div className="lab-inputs">
        {strata && <div className="sl-control-head">
          <h2><SlidersHorizontal size={16}/>{t('Controls','实验控制')}</h2>
          <button type="button" onClick={reset}><RotateCcw size={15}/>{t('Reset','重置')}</button>
        </div>}
        {children}
      </div>
    </div>
    <p className="lab-explain">{strata && <strong>{t('What’s happening?','原理探究')}</strong>}{explanation}</p>
  </>;
}

function Drawing({label, children}: {label:string; children: ReactNode}) {
  return <svg className="lab-drawing" role="img" aria-label={label} viewBox="0 0 480 240">
    {children}
  </svg>;
}

function Key({items}: {items: [string, string][]}) {
  return <div className="lab-key">{items.map(([label, color]) =>
    <span key={label}><i style={{backgroundColor:color}}/>{label}</span>
  )}</div>;
}

type ControlProps = {model:ModelProps; index:number; label:string};
function Slider({model, index, label, id, format}: ControlProps & {
  id: ExperimentId; format: (n:number) => string;
}) {
  const [min, max] = controls[id][index];
  const value = model.values[index];
  const slider = <input type="range" aria-label={label} aria-valuetext={format(value)} min={min} max={max}
    value={value} onChange={event => model.set(index, event.currentTarget.valueAsNumber)}/>;
  if (model.strata) return <div className="lab-slider">
    <span>{label}<b>{format(value)}</b></span>
    <div className="sl-adjust">
      <button type="button" aria-label={model.t('Decrease ','减小')+label} disabled={value<=min} onClick={()=>model.set(index,value-1)}><Minus size={15}/></button>
      {slider}
      <button type="button" aria-label={model.t('Increase ','增大')+label} disabled={value>=max} onClick={()=>model.set(index,value+1)}><Plus size={15}/></button>
    </div>
  </div>;
  return <label className="lab-slider">
    <span>{label}<b>{format(value)}</b></span>
    {slider}
  </label>;
}

function Choices({model, index, label, options}: ControlProps & {options:string[]}) {
  return <div className="lab-group" role="group" aria-label={label}>
    <b>{label}</b>
    <div className="lab-options">{options.map((option, i) =>
      <button type="button" key={i} aria-pressed={model.values[index] === i}
        onClick={() => model.set(index, i)}>{option}</button>
    )}</div>
  </div>;
}

function Subject({scene}: {scene:number}) {
  return <>
    <rect width="142" height="164" fill="#63a9c3" />
    <circle cx="108" cy="32" r="16" fill="#ffe199"/>
    <path d="M0 60L25 45L34 51L57 33L110 78L142 64V164H0Z" fill="#4a8194"/>
    <path d="M0 99L64 65L83 78L112 60L142 78V164H0Z" fill="#346579"/>
    <rect y="107" width="142" height="57" fill="#295467"/>
    {range(8).map(i => <rect key={i} x={16 + (i * 29) % 100} y={112 + 6*i} width={i % 2 ? 12 : 22} height="2" fill="#93d7d5"/>)}
    {scene === 0 && <>
      <path d="M0 134L28 109L64 106L101 135L128 139L142 155V164H0Z" fill="#173841"/>
      <path d="M40 114L49 40H67L77 114Z" fill="#fff2c8"/>
      <path d="M47 56H69L71 71H45ZM43 86H73L75 101H41ZM42 29L58 16L74 29Z" fill="#e25932"/>
      <rect x="48" y="29" width="20" height="12" fill={gold} stroke="#1b323c" strokeWidth="3"/>
      <path d="M39 43H77M58 21V10" stroke="#203947" strokeWidth="4"/>
      <path d="M70 31L142 16V54L70 37Z" fill="#fff4cb" opacity=".45"/>
    </>}
    {scene === 1 && <>
      <path d="M0 161L47 121L98 116L142 128V164H0Z" fill="#163c37"/>
      {[[-7,64,.68],[80,56,.75],[25,7,1]].map(([x,y,k],i) =>
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <rect x="43" y="94" width="10" height="37" fill="#362f29"/>
          <path d="M48 2L19 51H31L11 86H26L5 111H91L70 86H85L65 51H77Z" fill={i===2 ? '#226353':'#1f4b3e'}/>
          <path d="M48 2L19 51H31L48 36L65 51H77Z" fill="#fff3d8"/>
          <path d="M30 53L11 86H24L37 68M24 88L5 111H24L35 98" fill="#a4e6b2"/>
        </g>)}
    </>}
    {scene === 2 && <>
      <path d="M72 15V122M16 121H128" fill="none" stroke="#24384a" strokeWidth="4"/>
      <path d="M66 23L20 114H66Z" fill="#fff2c8"/>
      <path d="M79 41L121 114H79Z" fill="#e45d39"/>
      <path d="M72 14V28L45 21Z" fill={gold}/>
      <path d="M14 121H128L110 140H31Z" fill="#172f41"/>
      <path d="M33 126H114" stroke="#eef4cf" strokeWidth="4" strokeDasharray="7 5"/>
    </>}
  </>;
}

function Pinhole(model: ModelProps) {
  const {t, values:[size, scene]} = model;
  const {mm, light, blur} = pinholeModel(size);
  const uid = useId();
  const gap = 1 + mm * 12;
  return <Layout model={model}
    question={t('Can you make the image brighter without losing the fine lines?', '怎样让图像更亮，同时保留清晰的细节？')}
    diagram={<>
      <Key items={[[t('Scene','景物'),blue],[t('Light rays','光线'),gold],[t('Inverted image','倒像'),'#fff2d6']]}/>
      <Drawing label={t('Light crosses at the pinhole to form an upside-down image.','光线在小孔处交叉，形成倒像。')}>
        <defs>
          <g id={uid+'-scene'}><Subject scene={scene}/></g>
          <filter id={uid+'-lens'} colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation={Math.max(0.1, (blur - 0.35) * 9)}/>
          </filter>
          <clipPath id={uid+'-crop'}><rect width="142" height="164"/></clipPath>
        </defs>
        <rect x="240" y="21" width="233" height="198" fill="#051416" opacity=".72"/>
        <path d="M240 21H473V219H240" stroke="#738b88" strokeWidth="2" fill="none"/>
        <path d="M7 120H473" stroke="#aecac9" strokeDasharray="4 6"/>
        <use href={'#'+uid+'-scene'} x="17" y="38" />
        <rect x="17" y="38" width="142" height="164" stroke={blue} strokeWidth="2" fill="none"/>
          {[49,191].map(y =>
          <g key={y}>
            <path d={`M159 ${y}L240 ${120-gap}L321 ${240-y-gap*2}V${240-y+gap*2}L240 ${120+gap}Z`} fill={gold} opacity=".28"/>
            <path d={`M159 ${y}L321 ${240-y}`} stroke={gold} strokeWidth="2"/>
            <circle cx="159" cy={y} r="4" fill={gold}/>
          </g>)}
        <path d={`M240 17V${120-gap}M240 ${120+gap}V223`} stroke="#f5ecd4" strokeWidth="7"/>
        <g transform="translate(463 202) rotate(180)" clipPath={`url(#${uid}-crop)`}>
          <rect width="142" height="164" fill="#030909"/>
          <use href={'#'+uid+'-scene'} filter={`url(#${uid}-lens)`} opacity={Math.pow(light/(light+1.5),.48)}/>
        </g>
        <rect x="321" y="38" width="142" height="164" stroke="#fff2d6" strokeWidth="2" fill="none"/>
      </Drawing>
    </>}
    metrics={[[t('Relative light','相对进光量'),light.toFixed(2)+'×'],[t('Est. blur diameter','估算模糊斑直径'),blur.toFixed(2)+' mm']]}
    explanation={t('Doubling the diameter lets in four times as much light. Wide holes mix nearby rays. Very small holes spread light by diffraction. Compare with a 0.30 mm hole at the same exposure and a 50 mm screen distance. The drawing exaggerates the opening.',
      '孔径加倍，进光量变为四倍。大孔让相邻的光线混在一起，孔太小又会因衍射而模糊。曝光时间不变，屏距为 50 毫米，进光量以 0.30 毫米孔径为基准。图中的小孔已放大。')}>
    <Slider id="pinhole" model={model} index={0} label={t('Pinhole diameter','孔径')} format={v => (v/100).toFixed(2)+' mm'}/>
    <Choices model={model} index={1} label={t('Scene','景物')} options={[t('Beacon','灯塔'),t('Pines','松林'),t('Sailboat','帆船')]}/>
  </Layout>;
}

function MotionArrow({x,y,angle}: {x:number; y:number; angle:number}) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <path d="M-32 0H28M13 -14L29 0L13 14" fill="none" stroke="#13282a" strokeWidth="11"/>
    <path d="M-32 0H28M13 -14L29 0L13 14" fill="none" stroke={gold} strokeWidth="5"/>
  </g>;
}

function Plates(model: ModelProps) {
  const {t, values:[motion, amount]} = model;
  const displacement = amount / 100;
  const gap = 80 * displacement, rise = 88 * displacement;
  const direction = [t('Apart','分离'),t('Together','碰撞'),t('Slide past','错动')];
  const outcomes = [t('New crust','新地壳'), t('Mountain belt','山脉'), t('Offset stream','河道错位')];
  const science = [
    t('At a mid-ocean ridge, the plates pull apart. Hot mantle rock rises and some of it melts as pressure drops. Cooling magma fills the space with new oceanic crust.',
      '在大洋中脊，两侧板块分离。高温地幔岩石上升，压力降低使部分岩石熔化。岩浆冷却，在缝隙中形成新的洋壳。'),
    t('Here two continents collide. Their crust shortens and thickens as rocks fold and slide over one another. Part rises into mountains and part extends deeper below.',
      '这里是两块大陆相撞。岩层褶皱、相互推挤，地壳缩短并增厚。一部分抬升成山，另一部分向地下延伸。'),
    t('Seen from above, two plates slide past each other along a fault. Follow the blue stream across the fault to see its banks shift. This motion creates little new crust.',
      '从上方看，两块板块沿断层相互滑过。沿着蓝色河流观察断层两侧的河岸如何错开。这种运动几乎不会产生新地壳。')
  ];
  return <Layout model={model} question={t('Which motion can lift a mountain range?', '哪种板块运动可以抬升山脉？')}
    diagram={<>
      <Key items={[[motion === 2 ? t('Top view','俯视') : t('Cross section','剖面'),'#cce5db'],
        [t('Plate motion','板块运动'),gold],[motion === 2 ? t('Stream','河道') : t('Mantle','地幔'),motion === 2 ? blue : '#cf7048']]}/>
      <Drawing label={science[motion]}>
        {motion < 2 && <>
          {motion === 0 && <path d="M0 54H480V154H0Z" fill="#387695" opacity=".72"/>}
          <path d="M0 124H480V240H0Z" fill="#a84e38"/>
          {range(4).map(i => <path key={i} d={`M0 ${201+i*9}q60 -12 120 0t120 0t120 0t120 0`} fill="none" stroke="#ffbd7b" opacity=".43" strokeWidth="2"/>)}
          {motion === 0 && <>
            <path d={`M${240-gap} 124L240 ${124-36*displacement}L${240+gap} 124V174H${240-gap}Z`} fill="#dd8a45"/>
            <path d={`M187 240Q238 206 235 ${132-30*displacement}L240 ${124-36*displacement}L245 ${132-30*displacement}Q242 206 293 240Z`} fill="#ffc562" opacity={displacement}/>
            {[-1,1].map(side => <g key={side} transform={`translate(${240 + side*gap} 0) scale(${side} 1)`}>
              <rect y="124" width="240" height="50" fill="#506165"/>
              <path d="M0 135H240M0 160H240" stroke="#829896" strokeWidth="4"/>
              <path d="M0 124H240" stroke="#c4d9c1" strokeWidth="10"/>
            </g>)}
          </>}
          {motion === 1 && [-1,1].map(side => {
            const top = `M0 ${124-rise*.65}L25 ${124-rise}L40 ${124-rise*.6}L56 ${124-rise*.76}L91 ${124-rise*.32}L118 ${124-rise*.49}L160 124H240`;
            return <g key={side} transform={`translate(240 0) scale(${side} 1)`}>
              <path d={top+`V168H118L0 ${168+rise*.55}Z`} fill={side>0?'#526660':'#6a8274'}/>
              <path d={top} fill="none" stroke="#b9d59d" strokeWidth="8"/>
              {range(3).map(i => <path key={i} d={`M0 ${140+i*11+rise*(i-1)*.28}Q44 ${140+i*11-rise*.82} 86 ${140+i*11-rise*.12}Q112 ${140+i*11-rise*.42} 156 ${140+i*11}H240`} fill="none" stroke="#d9c0a1" strokeWidth="3"/>)}
            </g>;
          })}
          <MotionArrow x={125 + (motion ? 1 : -1)*amount*.33} y={motion?166:86} angle={motion?0:180}/>
          <MotionArrow x={355 + (motion ? -1 : 1)*amount*.33} y={motion?166:86} angle={motion?180:0}/>
        </>}
        {motion === 2 && [-1,1].map(side => <g key={side} transform={`translate(240 ${120+side*gap}) scale(${side} ${side})`}>
          <rect x="2" y="-220" width="238" height="440" fill={side>0?'#425c55':'#526a60'}/>
          {range(12).map(i => <path key={i} d={`M0 ${-202+i*39}q90 43 120 1t120 0`} stroke="#c4d9c1" strokeWidth="2" fill="none" opacity=".3"/>)}
          <path d="M0 0C48 0 63 -39 101 -39S164 42 240 23" stroke={blue} strokeWidth="16" fill="none"/>
          <MotionArrow x={131} y={28-gap} angle={90}/>
        </g>)}
      </Drawing>
    </>}
    metrics={[[t('Motion','运动'),direction[motion]],[t('Typical result','典型结果'),outcomes[motion]]]}
    explanation={science[motion]}>
    <Choices model={model} index={0} label={t('Plate motion','板块运动')} options={direction}/>
    <Slider model={model} id="plates" index={1} label={t('Relative movement','相对位移')} format={n=>n+'%'}/>
  </Layout>;
}

function Eclipse(model: ModelProps) {
  const {t, values:[offset]} = model;
  const uid = useId(), result = eclipseAtObserver(offset);
  const label = {total:t('Total','日全食'),partial:t('Partial','日偏食'),none:t('No eclipse','无日食')}[result];
  const shadow = {total:t('Umbra','本影'),partial:t('Penumbra','半影'),none:t('Outside','影区外')}[result];
  const center = 110 + 1.5 * offset;
  const cone = (radius:number) => `M258 ${110+offset-moonRadius}L358 ${center-radius}V${center+radius}L258 ${110+offset+moonRadius}Z`;
  return <Layout model={model} question={t('Can you put the observer in the darkest part of the shadow?', '怎样让观察者进入最暗的影区？')}
    diagram={<>
      <Key items={[[t('Sun','太阳'),gold],[t('Moon','月球'),'#c2c6bb'],[t('Earth','地球'),blue],[t('Observer','观察者'),'white']]}/>
      <Drawing label={t('The Moon casts a shadow toward a white point on Earth. The inset shows the sky from that point.', '月球向地球投下阴影。白点是观察者，右下角是观察者看到的天空。')}>
        <defs>
          <radialGradient id={uid+'sun'}>
            <stop stopColor="#fff3b0"/><stop offset=".85" stopColor={gold}/><stop offset="1" stopColor="#ed8c3f"/>
          </radialGradient>
          <linearGradient id={uid+'earth'}>
            <stop stopColor="#50abcf"/><stop offset="1" stopColor="#103252"/>
          </linearGradient>
          <clipPath id={uid+'sky'}><circle cx="424" cy="193" r="42"/></clipPath>
        </defs>
        <path d="M58 110H358" stroke="#fff" strokeDasharray="6 6" opacity=".55"/>
        <path d={cone(48)} fill="#8c939e" fillOpacity=".44"/>
        <path d={cone(6)} fill="#030910"/>
        {[-1,1].map(side => <g key={side}>
          <path d={`M58 ${110+side*sunRadius}L358 ${center+side*6}`} stroke={gold} strokeWidth="1.5" opacity=".9"/>
          <path d={`M58 ${110-side*sunRadius}L358 ${center+side*48}`} stroke={gold} strokeWidth="1.5" opacity=".5"/>
        </g>)}
        <circle cx="58" cy="110" r="52" fill={gold} opacity=".18"/>
        <circle cx="58" cy="110" r={sunRadius} fill={`url(#${uid}sun)`}/>
        <g transform={`translate(258 ${110+offset})`}>
          <circle r={moonRadius} fill="#9ea8ac"/>
          <path d="M0 -18A18 18 0 0 1 0 18Q-8 0 0 -18" fill="#565c69"/>
          <circle r="4" cx="-8" cy="-3" fill="#717986"/>
          <circle r="2" cx="-7" cy="9" fill="#69737d"/>
        </g>
        <circle cx="394" cy="110" r="36" fill={`url(#${uid}earth)`} stroke={blue} strokeWidth="2"/>
        <path d="M367 90L379 79L395 78L402 86L390 95L391 110L384 113L380 104L369 101ZM397 103L408 107L417 126L407 136L401 122L390 116Z" fill="#82c79a"/>
        <path d="M358 110L344 152L382 193" fill="none" stroke="white" strokeDasharray="4 5"/>
        <circle cx="358" cy="110" r="5" fill="white" stroke="#182027" strokeWidth="2"/>
        <g clipPath={`url(#${uid}sky)`}>
          <circle cx="424" cy="193" r="42" fill="#223038"/>
          <circle cx="424" cy="193" r="31" fill={gold} opacity=".15"/>
          <circle cx="424" cy="193" r="21" fill="#ffe596"/>
          <circle cx="424" cy={193+offset*1.5} r="27" fill="#050d13"/>
        </g>
        <circle cx="424" cy="193" r="42" stroke="white" fill="none" strokeWidth="2"/>
      </Drawing>
    </>}
    metrics={[[t('Shadow zone','所在影区'),shadow],[t('Observer sees','观察结果'),label]]}
    explanation={t('The inset shows the sky at the white dot. A total eclipse happens inside the Moon’s dark inner shadow. In the lighter outer shadow, some sunlight gets through. The Moon’s tilted orbit usually takes it above or below this line. Sizes and distances are exaggerated.',
      '右下图是白点处看到的天空。观察者处于月球的本影时，能看到日全食。在较浅的半影中，仍有部分阳光到达。由于月球轨道倾斜，它通常从这条连线的上方或下方经过。天体大小和距离未按比例绘制。')}>
    <Slider model={model} id="eclipse" index={0} label={t('Moon offset','月球偏移量')} format={n => n===0 ? t('Aligned','对齐') : (n>0?'↓ ':'↑ ')+Math.abs(n)}/>
    <button type="button" className="lab-action" onClick={()=>model.set(0,0)}>{t('Align all three','三者对齐')}</button>
  </Layout>;
}

function Inheritance(model: ModelProps) {
  const {t, values:[a,b]} = model;
  const children = peaCross(a,b);
  const green = children.filter(pair=>pair==='yy').length * 25;
  return <Layout model={model} question={t('Can two yellow-seeded plants produce green seeds?', '两株黄粒豌豆能结出绿粒种子吗？')}
    diagram={<>
      <Key items={[[t('Yellow seed','黄粒'),gold],[t('Green seed','绿粒'),'#9ccf75']]}/>
      <Drawing label={t('Four equally likely allele pairs','四种等可能的组合')+' · '+children.join(' / ')}>
        {[0,1].map(i => <g key={i} fontSize="23" fontWeight="700" fill="#dbf2ed" textAnchor="middle">
          <text x={196+i*144} y="29">{alleles[b][i]}</text>
          <text x="92" y={97+i*95}>{alleles[a][i]}</text>
        </g>)}
        {children.map((pair,i) => <g key={i} transform={`translate(${128+144*(i%2)} ${45+Math.floor(i/2)*95})`}>
          <rect width="136" height="86" fill="#304344" stroke="#647678"/>
          <circle cx="36" cy="44" r="22" fill={pair==='yy'?'#9ccf75':gold}/>
          <path d="M22 43Q25 30 36 30" stroke="white" opacity=".68" strokeWidth="5" strokeLinecap="round" fill="none"/>
          <path d="M38 62Q51 59 54 46" stroke="#47321c" opacity=".25" strokeWidth="5" strokeLinecap="round" fill="none"/>
          <text x="94" y="52" fill="white" fontSize="27" textAnchor="middle" fontWeight="700">{pair}</text>
        </g>)}
      </Drawing>
    </>}
    metrics={[[t('Yellow seed','黄粒概率'),(100-green)+'%'],[t('Green seed','绿粒概率'),green+'%']]}
    explanation={t('Each parent passes on one copy of the gene at random. One Y is enough for yellow, so only yy gives green. The four boxes give probabilities for each seed. A small harvest can have a different mix.',
      '每个亲本随机传递一个基因副本。只要有一个 Y 就是黄粒，所以只有 yy 是绿粒。四个格子表示每颗种子的概率，实际收获少量豌豆时，比例可能不同。')}>
    <Choices model={model} index={0} label={t('Parent A · rows','亲本甲 · 行')} options={alleles}/>
    <Choices model={model} index={1} label={t('Parent B · columns','亲本乙 · 列')} options={alleles}/>
  </Layout>;
}

function ToneButton({values, t}: ModelProps) {
  const context = useRef<AudioContext | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  function stop() {
    const audio = context.current;
    context.current = null;
    if (audio && audio.state !== 'closed') void audio.close();
    setPlaying(false);
  }
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [values[0], values[1], values[2]]);
  async function play() {
    if (context.current) return stop();
    setFailed(false);
    try {
      const audio = new AudioContext();
      context.current = audio;
      setPlaying(true);
      await audio.resume();
      if (audio !== context.current) return;
      const tone = audio.createOscillator(), volume = audio.createGain();
      // Sine coefficients are the same as those drawn in the oscilloscope.
      const imaginary = new Float32Array([0,1,...values.map(v=>v/100)]);
      tone.setPeriodicWave(audio.createPeriodicWave(new Float32Array(5), imaginary, {disableNormalization:true}));
      tone.frequency.value = 220;
      tone.connect(volume).connect(audio.destination);
      const start = audio.currentTime;
      volume.gain.setValueAtTime(0,start);
      volume.gain.linearRampToValueAtTime(0.08,start+.03);
      volume.gain.setValueAtTime(0.08,start+1.35);
      volume.gain.linearRampToValueAtTime(0,start+1.5);
      tone.onended = () => { if (context.current === audio) stop(); };
      tone.start(start);
      tone.stop(start+1.5);
    } catch {
      stop();
      setFailed(true);
    }
  }
  return <>
    <button type="button" className="lab-action" onClick={play}>
      {playing ? <Square size={16}/> : <Volume2 size={18}/>}
      {playing ? t('Stop','停止') : t('Play note','播放声音')}
    </button>
    {failed && <span role="alert">{t('Audio is unavailable in this browser.', '此浏览器无法播放声音。')}</span>}
  </>;
}

const percent = (n:number) => n+'%';
const degrees = (n:number) => n+'°';

function Timbre(model: ModelProps) {
  const {t,values} = model;
  const plot = (harmonics:number[]) => range(481)
    .map(i=>`${i},${(86 - waveAt(i/240, harmonics)*22).toFixed(2)}`).join(' ');
  return <Layout model={model} question={t('Can one note sound smoother or brighter at the same pitch?', '音高不变时，怎样让声音变得柔和或明亮？')}
    diagram={<>
      <Key items={[[t('Pure tone','纯音'),blue],[t('Mix','合成音'),gold]]}/>
      <Drawing label={t('Two cycles of the waveform above its four component frequencies.', '上方是波形的两个周期，下方是四个频率分量。')}>
        <path d="M0 86H480M240 8V155" stroke="#849298" strokeWidth="1.5" strokeDasharray="4 6"/>
        <polyline points={plot([])} stroke={blue} strokeWidth="3" fill="none" strokeDasharray="6 4"/>
        <polyline points={plot(values)} stroke={gold} strokeWidth="4" fill="none" strokeLinejoin="round"/>
        {[100,...values].map((amp,i) => <g key={i} transform={`translate(${60+120*i} 0)`}>
          <rect x="-15" y="151" width="30" height="52" fill="#4a5a5b"/>
          <rect x="-15" y={203-amp*.52} width="30" height={amp*.52} fill={i?gold:blue}/>
          <text x="0" y="230" fill="white" textAnchor="middle" fontSize="21">{220*(i+1)} Hz</text>
        </g>)}
      </Drawing>
    </>}
    metrics={[[t('Fundamental','基频'),'220 Hz'],[t('Added harmonics','叠加谐波数'),String(values.filter(v=>v>0).length)]]}
    explanation={t('Set all three sliders to zero to hear a pure tone. Add frequencies at two, three and four times the fundamental. The repeating wave changes shape, so the sound changes color even while the lowest pitch stays the same.',
      '将三个滑块都调到零，听一听纯音。再加入基频的二倍、三倍和四倍频率。合成波形改变了，虽然最低音的音高不变，音色却不同了。')}>
    {values.map((_,i)=><Slider key={i} model={model} id="timbre" index={i}
      label={t(['Second','Third','Fourth'][i]+' · '+(i+2)*220+' Hz','第'+['二','三','四'][i]+'谐波 · '+(i+2)*220+' Hz')} format={percent}/>)}
    <div className="lab-options">
      <ToneButton {...model}/>
      <button type="button" onClick={()=>model.replace([0,0,0])}>{t('Pure tone','纯音')}</button>
    </div>
  </Layout>;
}

function Solar(model: ModelProps) {
  const {t,values:[tilt,elevation]} = model;
  const {incidence, fraction, watts} = panelModel(tilt,elevation);
  const beta = tilt*Math.PI/180, alpha = elevation*Math.PI/180;
  const cos = Math.cos, sin = Math.sin;
  const cx = 274, cy = 142;
  const sunX = cx-115*cos(alpha), sunY = cy-115*sin(alpha);
  return <Layout model={model} question={t('What tilt collects the most power at this Sun angle?', '太阳在这个高度时，怎样倾斜才能获得最大功率？')}
    diagram={<>
      <Key items={[[t('Sunlight','阳光'),gold],[t('Perpendicular to panel','面板法线'),blue]]}/>
      <Drawing label={t('Parallel sunlight reaches a tilted panel. The dotted line is perpendicular to the panel.', '平行阳光照在倾斜的面板上。虚线垂直于面板。')}>
        <path d="M0 232H480M126 142H424" stroke="#a7b5a8" strokeDasharray="5 6"/>
        <path d="M274 142V229M222 229H326" stroke="#849b9c" strokeWidth="8"/>
        <g transform={`translate(${cx} ${cy}) rotate(${elevation})`} opacity=".19" stroke={gold} strokeWidth="2">
          {[-130,-105,105,130].map(y=><path key={y} d={`M-360 ${y}H60M-85 ${y-6}l11 6l-11 6`}/>)}
        </g>
        <g transform={`translate(${cx} ${cy}) rotate(${-tilt})`}>
          <rect x="-80" y="-3" width="160" height="14" fill="#316389" stroke="#d2e2dc" strokeWidth="2"/>
          {range(9).map(i=><path key={i} d={`M${-64+16*i} -2v12`} stroke="#b2d1dd" strokeWidth="2"/>)}
        </g>
        {range(11).map(i=>{
          const s = i*15-75;
          const x = cx+s*cos(beta)-4*sin(beta), y = cy-s*sin(beta)-4*cos(beta);
          return <g key={i} transform={`translate(${x} ${y}) rotate(${elevation})`} opacity={0.24+fraction*.76}>
            <path d="M-290 0H0" stroke={gold} strokeWidth="2"/>
            <path d="M-48 -5L-36 0L-48 5Z" fill={gold}/>
          </g>;
        })}
        <path d={`M${cx},${cy}l${-91*sin(beta)},${-91*cos(beta)}`} stroke={blue} strokeDasharray="7 5" strokeWidth="3"/>
        <circle cx={sunX} cy={sunY} r="25" fill={gold} opacity=".25"/>
        <circle cx={sunX} cy={sunY} r="16" fill={gold}/>
        <circle cx={cx} cy={cy} r="5" fill="#f2faf1"/>
        <rect x="431" y="22" width="21" height="196" fill="#405051"/>
        <rect x="431" y={218-fraction*196} width="21" height={fraction*196} fill={gold}/>
        {range(11).map(i=><path key={i} d={`M456 ${22+i*19.6}h${i%5?5:10}`} stroke="#c5d4d4" strokeWidth="2"/>)}
      </Drawing>
    </>}
    metrics={[[t('Angle from normal','入射角'),degrees(incidence)],[t('Power','功率'),Math.round(watts)+' W']]}
    explanation={t('Turn the panel to face the incoming rays. Perpendicular light gives the peak output of 200 W. This model assumes a 1 m² panel, 20% efficiency and a fixed direct beam of 1,000 W/m². It omits weather and scattered light.',
      '让面板正对阳光。光垂直入射时达到峰值 200 瓦。模型假设面板面积为 1 平方米、效率为 20%，直射辐照度固定为每平方米 1000 瓦，忽略天气和散射光。')}>
    <Slider model={model} id="solar" index={0} label={t('Panel tilt','面板倾角')} format={degrees}/>
    <Slider model={model} id="solar" index={1} label={t('Sun elevation','太阳高度角')} format={degrees}/>
  </Layout>;
}

function Projection(model: ModelProps) {
  const {t,values:[method,latitude]} = model;
  const project = (lat:number)=>projectedCircle(method,lat);
  const {horizontal,vertical,area} = project(latitude);
  const y = (lat:number)=>120 - project(lat).y*47;
  const lineX = (lon:number)=>240 + 47*lon*Math.PI/180;
  const bound = method===0 ? 80 : 90;
  const projections = [t('Mercator','墨卡托'),t('Plate carrée','等经纬'),t('Lambert equal-area','兰伯特圆柱等积')];
  const science = [
    t('Mercator stretches east and north equally near a point, so a tiny circle stays round. At 60° both lengths double, and the area grows fourfold.',
      '墨卡托投影在局部沿东西和南北方向等比例放大，所以小圆依旧是圆。纬度为 60° 时，两条直径均变为两倍，面积变为四倍。'),
    t('Plate carrée gives every degree of latitude and longitude the same spacing. Away from the equator it stretches circles sideways because meridians really converge.',
      '等经纬投影使每一度经纬线的间距相同。地球上的经线向两极汇聚，在这张图上却彼此平行，所以离开赤道后圆会被横向拉长。'),
    t('Lambert’s cylindrical equal-area projection stretches east and squeezes north by reciprocal factors. Each small circle keeps its area as its shape changes.',
      '兰伯特圆柱等积投影沿东西方向拉长，沿南北方向按倒数比例压缩。因此小圆变形后，面积仍然相同。')
  ];
  return <Layout model={model} question={t('Which projection keeps the area of a tiny circle unchanged?', '哪种投影能保持小圆的面积不变？')}
    diagram={<>
      <Key items={[[t('Equator','赤道'),blue],[degrees(latitude)+t(' N',' 北纬'),gold]]}/>
      <Drawing label={t('Equally sized ground circles projected at the equator and the chosen northern latitude.', '地球上两个一样大的小圆，分别位于赤道和所选北纬。')}>
        {range(13).map(i=><path key={i} d={`M${lineX(-180+i*30)} ${y(bound)}V${y(-bound)}`} stroke="#849d9c" opacity=".6"/>)}
        {[-bound,-75,-60,-45,-30,-15,0,15,30,45,60,75,bound,latitude].map((lat,i)=>
          <path key={i} d={`M${lineX(-180)} ${y(lat)}H${lineX(180)}`} stroke={lat===latitude?gold:lat===0?blue:'#718681'} strokeWidth={lat===latitude||lat===0?2:1}/>)}
        {[-120,-60,0,60,120].map(lon=><g key={lon} transform={`translate(${lineX(lon)} 0)`}>
          <circle cy="120" r="6.8" stroke={blue} strokeWidth="2" fill="#265c61"/>
          <ellipse cy={y(latitude)} rx={6.8*horizontal} ry={6.8*vertical} stroke={gold} strokeWidth="2" fill="#96602b"/>
        </g>)}
        <text x="79" y={y(latitude)+6} textAnchor="end" fill={gold} fontSize="22">{degrees(latitude)}</text>
        <text x="401" y="127" fill={blue} fontSize="22">0°</text>
      </Drawing>
    </>}
    metrics={[[t('Area vs equator','相对赤道面积'),area.toFixed(2)+'×'],[t('Width ÷ height','宽高比'),(horizontal/vertical).toFixed(2)]]}
    explanation={t('These marks represent equal circles on a sphere. ', '这些标记表示球面上同样大小的圆。')+science[method]}>
    <Choices model={model} index={0} label={t('Projection','投影')} options={projections}/>
    <Slider model={model} id="projection" index={1} label={t('Latitude','纬度')} format={v=>degrees(v)+t(' N',' 北纬')}/>
  </Layout>;
}

function Errors(model: ModelProps) {
  const {t,values:[mask]} = model;
  const {received, syndrome, errors, decoded} = decodeTransmission(mask);
  const status = errors===0 ? t('Intact','完好') : errors===1 ? t('Corrected','已纠正') : t('Incorrect','错误');
  const reason = errors===0
    ? t('All checks pass. Flip one bit and watch which checks fail.', '所有校验都通过了。翻转一位，观察哪些校验失败。')
    : errors===1
    ? t(`The failed check numbers add up to ${syndrome}. Flipping bit ${syndrome} back restores the message.`,
        `未通过的校验编号之和为 ${syndrome}。翻回第 ${syndrome} 位即可恢复消息。`)
    : syndrome===0
    ? t('Several flips cancel in the checks. The receiver accepts a wrong message.', '多个错误在校验中相互抵消，接收方误以为消息正确。')
    : t(`The receiver flips bit ${syndrome} and gets a wrong message. This code can correct only one changed bit.`,
        `接收方翻转第 ${syndrome} 位后仍得到错误消息。这种编码只能纠正一位错误。`);
  return <Layout model={model} question={t('Can three checks rescue the message 1011?', '三次校验能找回消息 1011 吗？')}
    diagram={<>
      <Key items={[[t('Check passed','通过'),blue],[t('Check failed','未通过'),gold]]}/>
      <Drawing label={t('Received bits','接收位')+' '+received.join(' ')+'. '+reason}>
        {received.map((bit,i) => <g key={i} transform={`translate(${85+i*49} 0)`} textAnchor="middle">
          <text y="26" fontSize="19" fill="#abc6c5">{i+1}</text>
          <rect x="-20" y="36" width="40" height="40" fill={bit!==sentBits[i]?gold:'#3d5152'}/>
          <text y="64" fontSize="25" fontWeight="700" fill={bit!==sentBits[i]?'#131817':'white'}>{bit}</text>
        </g>)}
        {checkBits.map((check,i)=>{
          const failed = Boolean(syndrome & check), color = failed ? gold : blue;
          return <g key={check} transform={`translate(0 ${109+i*49})`}>
            <text x="24" y="8" fill={color} fontSize="24">{check}</text>
            <path d="M56 0H407" stroke={color} opacity=".45"/>
            {received.map((bit,j)=>((j+1)&check) ? <g key={j} transform={`translate(${85+j*49} 0)`}>
              <circle r="17" stroke={color} strokeWidth="2" fill="#203233"/>
              <text textAnchor="middle" y="7" fill="white" fontSize="20">{bit}</text>
            </g> : null)}
            <text x="429" y="10" fill={color} fontSize="30">{failed?'×':'✓'}</text>
          </g>;
        })}
      </Drawing>
    </>}
    metrics={[[t('Decoded data','解码结果'),decoded],[t('Result','结果'),status]]}
    explanation={t('Hamming(7,4) adds check bits at positions 1, 2 and 4. Each row should contain an even number of ones. ',
      '汉明码 (7,4) 在第 1、2、4 位插入校验位。每行应有偶数个 1。')+reason}>
    <div className="lab-group"><b>{t('Sent bits','发送位')}</b>
      <div className="lab-code">{sentBits.join(' ')}</div>
    </div>
    <div className="lab-group" role="group" aria-label={t('Flip received bits','翻转接收位')}>
      <b>{t('Flip received bits','翻转接收位')}</b>
      <div className="lab-bits">
        {received.map((bit,i) => <button type="button" key={i} aria-pressed={bit!==sentBits[i]}
          aria-label={t(`Bit ${i+1} is ${bit}`,`第 ${i+1} 位是 ${bit}`)}
          onClick={()=>model.set(0,mask^(1<<i))}><small>{i+1}</small>{bit}</button>)}
      </div>
    </div>
    <button type="button" className="lab-action" onClick={()=>model.set(0,0)}>{t('Remove errors','清除错误')}</button>
  </Layout>;
}

const models = {
  pinhole: Pinhole, plates: Plates, eclipse: Eclipse, inheritance: Inheritance,
  timbre: Timbre, solar: Solar, projection: Projection, errors: Errors
};

export default function ExperimentPanel({id, settings, onChange, zh, strata}: Props) {
  const values = normalizeSettings(id, settings);
  const t = (en:string, cn:string) => zh ? cn : en;
  const Model = models[id];
  return <div className={'science-lab'+(strata?' lab-strata':'')} lang={zh?'zh-CN':'en'}>
    <Model t={t} strata={strata} reset={()=>onChange(normalizeSettings(id))} values={values} replace={onChange}
      set={(index,value)=>onChange(values.map((old,i)=>index===i?value:old))}/>
    {!strata && <button type="button" className="lab-reset" onClick={()=>onChange(normalizeSettings(id))}>
      <RotateCcw size={16} aria-hidden="true"/>{t('Reset','重置')}
    </button>}
  </div>;
}
