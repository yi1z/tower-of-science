import {ArrowRight, Languages} from 'lucide-react';
import {Credits} from './Credits';
import {useLocale} from './i18n/LocaleProvider';
import type {Experience} from './state';
import './view-choice.css';

type Props = {
  choose: (view: Experience) => void;
  language: () => void;
};

function TowerDrawing() {
  return <svg className="choice-picture" aria-hidden="true" viewBox="0 0 430 242">
    <g transform="translate(215 125)" stroke="#848d74" fill="none" opacity=".68">
      <circle r="104"/><circle r="99" strokeDasharray="1 5"/><circle r="78"/>
      <ellipse rx="104" ry="46" transform="rotate(-28)"/>
      <ellipse rx="104" ry="46" transform="rotate(28)"/>
      <path d="M-178 0H178M0-119V113M-84 7H-159M84 7H159M-93-93L93 93M93-93L-93 93" strokeWidth=".7"/>
    </g>
    {[40,59,78,97,116].map((w,i) =>
      <g key={w} transform={`translate(215 ${54+i*34})`}>
        <g stroke="#325648">
          <path d={`M-${w} 0L0-17 ${w} 0V15L0 32 -${w} 15Z`} fill="#c1c8b4"/>
          <path d={`M0 17V32L${w} 15V0Z`} fill="#527062"/>
          <path d={`M-${w} 0L0-17 ${w} 0 0 17Z`} fill="#fffbec"/>
          {[.2,.4,.6,.8].map(f =>
            <line key={f} x1={w*(f-1)} y1={-17*f} x2={w*f} y2={17*(1-f)} stroke="#91a18c" strokeWidth=".65"/>)}
          {[0,1,2,3,4,5].map(k =>
            <circle key={k} cx={w*((k+.5)/6-1)} cy={8+17*(k+.5)/6} r="1.6" stroke="none" fill="#315c4e"/>)}
          <circle r="3.5" fill="#b17134" stroke="none"/>
        </g>
      </g>
    )}
    <path d="M50 213H380M72 218H358M191 56L215 19L239 56" fill="none" stroke="#25473d"/>
    <circle cx="215" cy="19" r="4.3" fill="#b47236"/>
  </svg>;
}

// An overview illustration only. Keep the interactive map out of the first-visit bundle.
function StrataDrawing() {
  const islands = [[90,125,76,48,1],[195,72,53,34,8],[331,83,74,44,2],[227,152,65,51,4],[310,188,43,22,7]];
  const pins = [[51,150],[111,117],[221,143],[322,62],[378,90],[271,197],[327,182],[178,53]];
  const routes = 'M51 150L111 117L221 143L322 62L378 90M221 143L271 197L327 182M111 117L178 53L322 62';
  return <svg className="choice-picture" aria-hidden="true" viewBox="0 0 430 242">
    <g fill="none" stroke="#91a5a7" opacity=".66">
      <circle cx="220" cy="122" r="91" strokeDasharray="5 4"/>
      <path d="M23 27H40M31 19V35M390 27H407M399 19V35M23 214H40M31 206V222M390 214H407M399 206V222"/>
    </g>
    {islands.map(([cx,cy,rx,ry,seed]) =>
      <g key={cx} stroke="#687979" strokeWidth=".6">
        {['#354047','#879693','#b9c7c4','#c8d4d0','#d8e0d9','#e0e7e2','#ecf0ea','#f3f4ef'].map((fill,i)=>{
          const points = Array.from({length:72},(_,j)=>{
            const a = j*Math.PI/36;
            const k = 1 + .13*Math.sin(5*a+seed) + .066*Math.sin(9*a+i*.08) + .024*Math.cos(22*a+seed) - Math.max(0,i-1)*.111;
            return Math.round(cx+rx*Math.cos(a)*k)+','+Math.round(cy+ry*Math.sin(a)*k-(i-1)*2);
          });
          return <polygon key={fill} points={points.join(' ')} fill={fill}/>;
        })}
      </g>
    )}
    <g fill="none" strokeLinejoin="round">
      <path d={routes} stroke="#11171b" strokeWidth="4"/>
      <path d={routes} stroke="#ebeee9" strokeDasharray="4 3" strokeWidth="1.4"/>
      <path className="choice-path" d="M111 117L221 143L322 62" stroke="#ffb330" strokeWidth="3.2" pathLength="1"/>
      <circle cx="221" cy="143" r="19" stroke="#f5f4ec" strokeWidth="1.6"/>
    </g>
    {pins.map(([x,y])=>{
      const r=x===221?10:5;
      return <rect key={x} x={x-r} y={y-r} width={2*r} height={2*r} transform={`rotate(45 ${x} ${y})`}
        stroke="#121a1d" strokeWidth="2" fill={x===221?'#ffb330':'#fbfff8'}/>;
    })}
  </svg>;
}

export function ViewChoice({choose,language}:Props) {
  const {locale,msg}=useLocale(), zh=locale==='zh-CN';
  return <main id="main-content" className="view-choice" aria-labelledby="choice-title">
    <header className="choice-heading">
      <h1 id="choice-title">{msg('Tower of Science')}</h1>
      <span id="choice-prompt">{zh?'选择探索视图':'Choose a view'}</span>
      <button className="choice-language" onClick={language} lang={zh?'en':'zh-CN'}>
        <Languages size={17} aria-hidden="true"/>{zh?'English':'简体中文'}
      </button>
    </header>
    <div role="group" aria-labelledby="choice-prompt" aria-describedby="choice-note" className="choice-panes">
      <button className="choice-door choice-tower" onClick={()=>choose('tower')} aria-labelledby="choice-open-tower" aria-describedby="choice-tower-text">
        <span className="choice-art"><TowerDrawing/></span>
        <span className="choice-text">
          <span className="choice-name">{msg('Tower')}</span>
          <span id="choice-tower-text">{zh?'沿着时间线，从早期思想到当代科学，一路追溯新发现。':'Follow discoveries through time, from early ideas to today.'}</span>
        </span>
        <span className="choice-enter" id="choice-open-tower">{zh?'进入科学之塔':'Open Tower'}<ArrowRight size={21} aria-hidden="true"/></span>
      </button>
      <button className="choice-door choice-strata" onClick={()=>choose('strata')} aria-labelledby="choice-open-strata" aria-describedby="choice-strata-text">
        <span className="choice-art"><StrataDrawing/></span>
        <span className="choice-text">
          <span className="choice-name">STRATA</span>
          <span id="choice-strata-text">{zh?'在科学地图上探索各个学科，追踪跨领域的联系。':'Explore a map of science and trace connections across fields.'}</span>
        </span>
        <span className="choice-enter" id="choice-open-strata">{zh?'进入 STRATA':'Open STRATA'}<ArrowRight size={21} aria-hidden="true"/></span>
      </button>
    </div>
    <footer className="choice-footer">
      <p id="choice-note">{zh?'此浏览器会记住你的选择。你可以随时切换视图。':'We’ll remember your choice in this browser. You can switch views anytime.'}</p>
      <Credits/>
    </footer>
  </main>;
}
