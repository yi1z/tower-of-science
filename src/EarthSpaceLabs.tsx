import {useId} from 'react';
import {Layout, Drawing, Key, Slider, Choices, gold, blue, range, type ModelProps} from './LabUI';
import {buoyancyModel, groundwaterModel, stellarModel, transitModel} from './earthSpaceModels';

function Groundwater(model: ModelProps) {
  const {t, values:[soil, gradient]} = model;
  const {conductivity, litresPerDay} = groundwaterModel(soil, gradient);
  const uid = useId();
  const left = 94 - gradient * 7;
  const material = ['#bd8a70', '#e4ba76', '#c2b398'][soil];
  const arrows = 2 + soil * 2;
  const length = 12 + gradient * 3;
  return <Layout model={model}
    question={t('How much water can pass through the ground in a day?', '一天能有多少水穿过土层？')}
    prediction={{
      prompt:t('In sand, what happens to the flow when the slope rises from 3% to 6%?', '同样是沙层，水位坡度从 3% 升到 6%，流量会怎样？'),
      options:[t('It halves', '减半'), t('It doubles', '变为两倍'), t('No change', '不变')],
      answer:1,
      feedback:t('A drop of 6 m over 100 m drives twice the flow of a 3 m drop. Flow through this sand rises from 30 to 60 litres a day.', '在 100 米的距离内，水位落差从 3 米变为 6 米，流量加倍。这段沙层每天通过的水量从 30 升变为 60 升。')
    }}
    diagram={<>
      <Key items={[[t('Water level', '水位'), blue], [t('Grains', '颗粒'), material], [t('Flow', '水流'), gold]]}/>
      <Drawing label={t('Water flows from the higher tank through a saturated bed to the lower tank. Heights are exaggerated.', '水从水位较高的水槽穿过饱和土层流向水位较低的水槽。图中高度已放大。')}>
        <defs>
          <linearGradient id={uid+'-water'} x2="0" y2="1">
            <stop stopColor={blue} stopOpacity=".65"/><stop offset="1" stopColor="#19627a" stopOpacity=".6"/>
          </linearGradient>
          <pattern id={uid+'-soil'} patternUnits="userSpaceOnUse" width="60" height="36">
            {soil === 0 && range(8).map(j => <path key={j} transform={`translate(0 ${j*4.5})`}
              d={j%2 ? 'M2 2h9m3 0h20m2 0h7m3 0h12' : 'M2 2h18m2 0h7m3 0h20m2 0h4'}
              stroke={material} strokeWidth="3" opacity={j%2 ? '.7' : '1'}/>)}
            {soil === 1 && range(28).map(j => <circle key={j} cx={4 + j%7*8.5} cy={5 + Math.floor(j/7)*8.5}
              r={3 + .4*(j%3)} fill={material} opacity={j%3 ? '.9' : '.6'}/>)}
            {soil === 2 && <g fill={material}>
              <path d="M5 7L16 2L28 9L25 18L12 21L3 17Z"/>
              <path d="M33 6L51 3L58 17L55 30L40 32L30 22Z" opacity=".8"/>
              <path d="M1 27L9 25L14 34L3 34Z M18 26L25 21L34 33L19 35Z" opacity=".6"/>
            </g>}
          </pattern>
        </defs>
        <path d={`M20 ${left}H80V110H400V94H460V186H20Z`} fill={`url(#${uid}-water)`}/>
        <rect x="80" y="110" width="320" height="76" fill={`url(#${uid}-soil)`}/>
        <path d="M20 13V186H460V13M80 13V110H400V13" stroke="#d6f7f4" strokeWidth="2" fill="none"/>
        <path d={`M20 ${left}H80M400 94H460`} stroke={blue} strokeWidth="4"/>
        <path d={`M80 ${left}H178M178 94H400`} stroke={blue} strokeDasharray="4 4"/>
        <path d={`M168 ${left}h12m-6 0V94m-6 0h12`} stroke={blue} strokeWidth="2"/>
        <text x="194" y={(94+left)/2+6} fill={blue} fontSize="19">{t(`${gradient} m drop`, `落差 ${gradient} 米`)}</text>
        {range(arrows).map(i =>
          <g key={i} transform={`translate(${80+(i+.5)*320/arrows} 148)`}>
            {['#132a2d', gold].map((color,j) => <path key={color} transform={`translate(${-length/2} 0)`}
              d={`M0 0H${length}m-8 -8l8 8-8 8`} fill="none" stroke={color} strokeWidth={j?4:9} strokeLinejoin="round"/>)}
          </g>)}
        <path d="M80 198v22m0-11H198M400 198v22m0-11H282" stroke="#e6f2ef" strokeWidth="1.5"/>
        <text x="240" y="215" textAnchor="middle" fontSize="19" fill="#fff">100 m</text>
      </Drawing>
    </>}
    metrics={[[t('Conductivity', '水力传导系数'), conductivity + t(' m/day', ' 米/天')], [t('Daily flow', '每日水量'), +litresPerDay.toFixed(2) + ' L']]}
    explanation={t('A 3% slope means the water level drops 3 m over 100 m. Multiply that fraction by conductivity, a measure of how easily water passes through the material. We show steady flow through a saturated layer with a 1 m² cross section. Real soils vary. The drawing exaggerates height.',
      '坡度为 3% 表示每隔 100 米水位下降 3 米。把这个比例乘以表示透水能力的水力传导系数，就能算出单位面积的流量。这里模拟横截面积为 1 平方米的饱和土层中的稳定水流。真实土层的透水能力各异，图中高度已放大。')}>
    <Choices model={model} index={0} label={t('Material', '材料')} options={[t('Clay', '黏土'), t('Sand', '沙'), t('Gravel', '砾石')]}/>
    <Slider id="groundwater" model={model} index={1} label={t('Water level slope', '水位坡度')} format={v=>v+'%'}/>
  </Layout>;
}

function Buoyancy(model: ModelProps) {
  const {t, values:[density, fluid]} = model;
  const {fluidDensity, fraction, state} = buoyancyModel(density, fluid);
  const stateName = {floats:t('Floats','漂浮'), suspended:t('Suspended','悬浮'), sinks:t('Sinks','下沉')}[state];
  const uid = useId();
  const height = 84;
  const surface = 98;
  const top = state === 'sinks' ? 134 : state === 'suspended' ? 116 : surface - height * (1 - fraction);
  const bottom = top + height;
  const wetTop = Math.max(top, surface);
  return <Layout model={model}
    question={t('Can the same block sink in fresh water and float in the sea?', '同一块物体能在淡水里下沉，却在海水里漂浮吗？')}
    prediction={{
      prompt:t('Where will a block of ice stick out farther?', '冰块在哪种水里露出水面的部分更多？'),
      options:[t('Fresh water','淡水'),t('Seawater','海水'),t('Same in both','一样多')],
      answer:1,
      feedback:t('A litre of seawater weighs more. Ice needs to push aside less of it to balance its weight.', '一升海水更重。冰块只需排开较少的海水，就能让浮力与重力平衡。')
    }}
    diagram={<>
      <Key items={[[t('Waterline','水面'), blue], [t('Submerged part','浸没部分'), gold]]}/>
      <Drawing label={t(`The block displaces water of density ${fluidDensity} kg/m³. A bracket marks the submerged part.`, `物块排开密度为 ${fluidDensity} 千克每立方米的水。括线标出浸没的部分。`)}>
        <defs>
          <linearGradient id={uid+'-tank'} x2="0" y2="1">
            <stop stopColor={fluid ? '#298ccd' : '#3bbbba'}/><stop offset="1" stopColor="#0b435a"/>
          </linearGradient>
          <linearGradient id={uid+'-block'} x2="1" y2="1">
            <stop stopColor="#fff"/><stop offset="1" stopColor="#98d4dd"/>
          </linearGradient>
        </defs>
        <rect x="18" y={surface} width="444" height="120" fill={`url(#${uid}-tank)`} opacity=".76"/>
        {range(18).map(i => <circle key={i} cx={(i%2? 338:38) + (i*41)%102} cy={110 + (i*29)%102}
          r={1+i%4} fill="none" stroke="#c9f5ff" opacity=".55"/>)}
        <path d="M18 20V218H462V20M26 225H454" stroke="#b9e5ed" strokeWidth="2" fill="none"/>
        {range(19).map(i => <path key={i} d={`M18 ${28+i*10}h${i%5?9:16}`} stroke="#b9e5ed" strokeWidth="2"/>)}
        <g transform={`translate(154 ${top})`}>
          <rect width="140" height={height} fill={`url(#${uid}-block)`}/>
          <path d="M0 0L49 23L22 84H0ZM79 0L140 35V0Z" fill="#7fb4c7" opacity=".62"/>
          <path d="M0 0L49 23L79 0ZM22 84L72 66L140 84ZM49 23L140 35L117 12Z" fill="white" opacity=".58"/>
          <path d="M49 23L140 35L72 66Z" fill="#23618b" opacity=".18"/>
          <rect y={wetTop-top} width="140" height={bottom-wetTop} fill={gold} opacity=".67"/>
          <rect width="140" height={height} stroke="#fff" strokeWidth="2" fill="none"/>
        </g>
        <path d="M18 98H462" stroke={blue} strokeWidth="3"/>
        <path d={`M304 ${wetTop}h14m-7 0V${bottom}m-7 0h14`} stroke={gold} strokeWidth="3" fill="none"/>
        <text x="438" y="84" textAnchor="end" fontSize="17" fill={blue}>{fluidDensity} kg/m³</text>
      </Drawing>
    </>}
    metrics={[[t('In the water', '浸没比例'), (fraction*100).toFixed(1)+'%'], [t('Outcome', '结果'), stateName]]}
    explanation={t('A floating block displaces its own weight in water. Divide its density by the water density to find the fraction below the surface. Ice starts at 917 kg/m³ here. Try 1,010 kg/m³, then switch water types. At equal densities the block can stay at any depth.',
      '漂浮物排开的水和自身一样重。物块密度除以水的密度，就得到漂浮时浸入水中的比例。这里冰的初始密度为 917 千克每立方米。试着调到 1010，再切换水的种类。两者密度相等时，物块可以悬浮在任意深度。')}>
    <Slider id="buoyancy" model={model} index={0} label={t('Block density', '物块密度')} format={v=>v+' kg/m³'}/>
    <Choices model={model} index={1} label={t('Liquid','液体')} options={[t('Fresh water','淡水'), t('Seawater','海水')]}/>
  </Layout>;
}

const starX = (kelvin: number) => 72 + 94 * Math.log2(40000 / kelvin);
const starY = (logLuminosity: number) => 20 + (6 - logLuminosity) * 17;
// Schematic locus only. Radius is calculated directly from temperature and luminosity.
const mainSequence = [[40000,5.5], [30000,4.6], [20000,3.5], [10000,1.6], [7000,.7],
  [5772,0], [4700,-.6], [3800,-1.4], [3200,-2.3], [2500,-3.5]]
  .map(([k,l])=>[starX(k),starY(l)].join(',')).join(' ');
const solarUnits = (n: number) => Number(n.toPrecision(3)).toLocaleString('en-US', {maximumSignificantDigits:3}) + '×';

function Stars(model: ModelProps) {
  const {t, values:[hundredsK, logTenths]} = model;
  const {temperature, luminosity, radius} = stellarModel(hundredsK, logTenths);
  const uid = useId();
  const x = starX(temperature);
  const y = starY(logTenths / 10);
  const presets = [[t('Red giant', '红巨星'), 40, 20], [t('White dwarf', '白矮星'), 200, -20]] as const;
  return <Layout model={model}
    question={t('How large must a star be to shine this brightly?', '恒星要有多大才能发出这么多光？')}
    prediction={{
      prompt:t('At the same luminosity, which star needs a larger radius?', '光度相同时，哪颗恒星的半径更大？'),
      options:['8,000 K', '4,000 K', t('Equal radii', '一样大')],
      answer:1,
      feedback:t('The cooler star radiates one sixteenth as much per square metre. It needs sixteen times the area, so its radius must be four times as large.', '较冷的恒星每平方米的辐射功率只有另一颗的十六分之一。它需要十六倍的表面积，因此半径要大四倍。')
    }}
    diagram={<>
      <Key items={[[t('Your star', '所选恒星'), gold], [t('Sun', '太阳'), '#fff'], [t('Main sequence', '主星序'), blue]]}/>
      <Drawing label={t('A Hertzsprung–Russell diagram with hotter stars on the left and greater luminosity toward the top.', '赫罗图中越靠左的恒星温度越高，越靠上的恒星光度越大。')}>
        <defs>
          <linearGradient id={uid+'-spectra'}>
            <stop stopColor="#82abff"/><stop offset=".44" stopColor="#c7ebff"/>
            <stop offset=".68" stopColor="#fff"/><stop offset=".81" stopColor="#ffe58e"/><stop offset="1" stopColor="#ff7c5f"/>
          </linearGradient>
          <radialGradient id={uid+'-halo'}>
            <stop stopColor="white"/><stop offset=".4" stopColor={gold}/><stop offset="1" stopColor={gold} stopOpacity="0"/>
          </radialGradient>
        </defs>
        <rect x="72" y="20" width="376" height="170" fill="#041117" opacity=".6"/>
        <g fill="#dce6ed" fontSize="16">
          {[40000,20000,10000,5000,2500].map(k => <g key={k}>
            <path d={`M${starX(k)} 20V190`} stroke="#ffffff38"/>
            <text x={starX(k)} y="223" textAnchor="middle">{k}</text>
          </g>)}
          {['10⁶','10⁴','10²','1','10⁻²','10⁻⁴'].map((label,i) => <g key={label}>
            <path d={`M72 ${starY(6-2*i)}h376`} stroke="#ffffff38"/>
            <text x="62" y={starY(6-2*i)+5} textAnchor="end">{label}</text>
          </g>)}
          <text transform="translate(17 105) rotate(-90)" textAnchor="middle">L/L☉</text>
          <text x="20" y="223">K</text>
        </g>
        <rect x="72" y="196" width="376" height="5" fill={`url(#${uid}-spectra)`}/>
        <polyline points={mainSequence} stroke={blue} opacity=".24" strokeWidth="14" strokeLinejoin="round" fill="none"/>
        <polyline points={mainSequence} stroke={blue} strokeWidth="2" strokeDasharray="4 4" fill="none"/>
        <path d={`M72 ${y}H448M${x} 20V190`} stroke={gold} strokeWidth="1.5" strokeDasharray="5 4"/>
        <circle cx={x} cy={y} r="19" fill={`url(#${uid}-halo)`}/>
        <circle cx={x} cy={y} r="5" fill={gold} stroke="#171921"/>
        <circle cx={starX(5772)} cy={starY(0)} r="9" stroke="white" strokeWidth="2" fill="none"/>
      </Drawing>
    </>}
    metrics={[[t('Luminosity vs Sun', '相对太阳光度'), solarUnits(luminosity)], [t('Radius vs Sun', '相对太阳半径'), solarUnits(radius)]]}
    explanation={t('The diagram uses logarithmic scales. Hotter stars lie to the left. The shaded band sketches the main sequence. A star’s power grows with its surface area and the fourth power of its effective temperature. We infer the radius relative to the Sun at 5,772 K. Some combinations never occur in real stars.',
      '图中两轴都用对数刻度，越往左温度越高。色带示意主星序的位置。光度与表面积和有效温度的四次方成正比。以有效温度为 5772 开尔文的太阳为基准，就能算出相对半径。某些组合在真实恒星中不会出现。')}>
    <Slider id="stars" model={model} index={0} label={t('Temperature', '温度')} format={n=>n*100+' K'}/>
    <Slider id="stars" model={model} index={1} label={t('Luminosity vs Sun', '光度与太阳之比')} format={n=>solarUnits(10 ** (n/10))}/>
    <div className="lab-options" role="group" aria-label={t('Example stars', '恒星示例')}>
      {presets.map(([label,k,l]) => <button key={label} type="button" aria-pressed={hundredsK===k && logTenths===l}
        onClick={()=>model.replace([k,l])}>{label}</button>)}
    </div>
  </Layout>;
}

function Transit(model: ModelProps) {
  const {t, values:[radius, phase]} = model;
  const {x, depth, blocked} = transitModel(radius, phase);
  const uid = useId();
  // Magnify shallow dips for small planets and label the changing vertical scale.
  const scale = radius <= 5 ? .0025 : .0625;
  const plotX = (p:number) => 66 + 3.48*p;
  const plotY = (dip:number) => 146 + 62*dip/scale;
  const curve = range(401).map(i=>[plotX(i/4),plotY(transitModel(radius, i/4).blocked)].join(',')).join(' ');
  const planetX = 240 + x*58;
  return <Layout model={model}
    question={t('How does a planet’s size change the dip in starlight?', '行星的大小会怎样影响星光变暗的幅度？')}
    prediction={{
      prompt:t('At mid-transit, what fraction of light does a planet with 10% of the star’s radius block?', '行星半径为恒星半径的 10%，在凌星正中时能挡住多少星光？'),
      options:['10%', '1%', '0.1%'],
      answer:1,
      feedback:t('A disk one tenth as wide covers one hundredth of the area. Doubling the radius to 20% takes the dip to 4%.', '直径为十分之一的圆盘面积是原来的百分之一。把半径比加倍到 20%，亮度下降幅度就变为 4%。')
    }}
    diagram={<>
      <Key items={[[t('Star','恒星'), gold], [t('Light received','接收的星光'), blue], [t('Current position','当前位置'), '#fff']]}/>
      <Drawing label={t('A planet crosses the star. The dot below follows the light curve, with partial dimming at each edge.', '行星从恒星前方穿过。下方的点沿光变曲线移动，在两侧边缘亮度逐渐变化。')}>
        <defs>
          <radialGradient id={uid+'-corona'}>
            <stop offset=".66" stopColor={gold} stopOpacity=".76"/>
            <stop offset="1" stopColor="#ff9c57" stopOpacity="0"/>
          </radialGradient>
        </defs>
        {range(52).map(i=><circle key={i} cx={17+(i*73)%446} cy={12+(i*31)%111} r={.6+i%3*.37} opacity={.24+.12*(i%5)} fill="white"/>)}
        <circle cx="240" cy="66" r="86" fill={`url(#${uid}-corona)`}/>
        <circle cx="240" cy="66" r="58" fill="#ffdc86" stroke={gold} strokeWidth="2"/>
        <path d="M130 66H182M298 66H350l-7-6m7 6-7 6" fill="none" stroke="#e3eee7" strokeDasharray="4 3"/>
        <circle cx={planetX} cy="66" r={58*radius/100} fill="#07111b" stroke="#07111b" strokeWidth=".5"/>
        <path d={`M${planetX-5} ${71+58*radius/100}h10l-5 7Z`} fill="white" stroke="#113a42"/>
        <path d={`M${planetX} ${78+58*radius/100}V128L${plotX(phase)} 146V208`} stroke="white" strokeDasharray="3 4" fill="none" opacity=".78"/>
        <g stroke="#ffffff46" fill="none">
          <path d="M66 146H414V208H66ZM240 146V208"/>
        </g>
        <polygon points={`66,208 ${curve} 414,208`} fill={blue} opacity=".1"/>
        <polyline points={curve} stroke={blue} strokeWidth="3" fill="none"/>
        <circle cx={plotX(phase)} cy={plotY(blocked)} r="6" fill="white" stroke="#123946" strokeWidth="2"/>
        <g fill="#e2f2eb" fontSize="15" textAnchor="middle">
          <text x="60" y="151" textAnchor="end">100%</text>
          <text x="60" y="213" textAnchor="end">{(100-100*scale).toFixed(2)}%</text>
          {radius <= 5 && <g fill={gold}>
            <path d="M442 146l-5 7m5-7 5 7m-5-7v12m0 50-5-7m5 7 5-7m-5 7v-12" stroke={gold} fill="none"/>
            <text x="442" y="182">×25</text>
          </g>}
          {[0,50,100].map(p=><text key={p} x={plotX(p)} y="232">{p}%</text>)}
        </g>
      </Drawing>
    </>}
    metrics={[[t('Light now','当前亮度'), (100-100*blocked).toFixed(2)+'%'], [t('Deepest dip','最大降幅'), (100*depth).toFixed(2)+'%']]}
    explanation={t('The planet moves at constant speed across the centre of an evenly bright star. Drag the crossing time to see the gradual dip as the disks begin to overlap. The graph zooms in for radii of 5% or less. Real stars often look dimmer at their edges.',
      '行星匀速经过亮度均匀的恒星圆面中心。拖动时间滑块，观察两个圆面刚开始重叠时亮度怎样逐渐下降。半径比不超过 5% 时，图中会放大亮度的变化。真实恒星的边缘往往较暗。')}>
    <Slider id="transit" model={model} index={0} label={t('Radius vs star','行星与恒星半径比')} format={v=>v+'%'}/>
    <Slider id="transit" model={model} index={1} label={t('Crossing time','凌星进度')} format={v=>v+'%'}/>
  </Layout>;
}

export const earthSpaceLabs = {groundwater:Groundwater, buoyancy:Buoyancy, stars:Stars, transit:Transit};
