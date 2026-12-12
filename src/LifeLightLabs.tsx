import {Layout, Drawing, Key, Slider, Choices, gold, blue, range, type ModelProps} from './LabUI';
import {
  populationModel, duration, detectionModel, noise, signal, tipCurrent,
  compressionModel, imageWidth, imageHeight
} from './lifeLightModels';

const white = '#eefafa';

function Populations(model: ModelProps) {
  const {t, values: [prey, predators]} = model;
  const {samples, peaks} = populationModel(prey, predators);
  const preyMax = Math.max(...samples.map(s => s.n));
  const predatorMax = Math.max(...samples.map(s => s.p));
  const top = 20 * Math.ceil(Math.max(preyMax, predatorMax) / 20);
  const x = (time: number) => 48 + time * 408 / duration;
  const y = (count: number) => 187 - 163 * count/top;
  const curve = (key: 'n'|'p') => samples.map((s, i) =>
    (i ? 'L' : 'M') + x(s.time).toFixed(1) + ' ' + y(s[key]).toFixed(2)).join('');
  const steady = t('Steady','平衡');
  return <Layout model={model}
    question={t('How long after the prey do predators peak?', '猎物达到峰值后，捕食者还要多久才会达到峰值？')}
    prediction={{
      prompt:t('Start with 55 prey and 10 predators. Which population peaks first?', '从 55 只猎物和 10 只捕食者开始，哪一方先达到峰值？'),
      options:[t('Predators','捕食者'), t('Prey','猎物'), t('Both together','同时')],
      answer:1,
      feedback:t('At the prey peak, there is still enough food for predators to keep growing.',
        '在猎物数量达到峰值时，仍有足够的食物供捕食者继续增长。')
    }}
    diagram={<>
      <Key items={[[t('Prey','猎物'),blue],[t('Predators','捕食者'),gold],[t('Peak interval','峰值间隔'),white]]}/>
      <Drawing label={peaks ? t('Population against time. The shaded band connects the first prey peak to the next predator peak.',
        '种群数量随时间变化。阴影从猎物的第一个峰值延伸至随后捕食者的峰值。') :
        t('Both populations stay constant over time.', '两种种群的数量保持不变。')}>
        <g fill={white} fontSize="16">
          {[0, top/2, top].map(count => <g key={count}>
            <path d={`M48 ${y(count)}H456`} stroke={white} opacity={count ? .2 : .6}/>
            <text x="39" y={y(count)+5} textAnchor="end">{count}</text>
          </g>)}
          {range(5).map(i => <g key={i}>
            <path d={`M${x(i*10)} 26V192`} stroke={white} strokeDasharray="3 5" opacity=".22"/>
            <text x={x(i*10)} y="208" textAnchor="middle">{i*10}</text>
          </g>)}
          <text x="252" y="232" textAnchor="middle">{t('Model time','模型时间')}</text>
        </g>
        {peaks && <g fill={white}>
          <rect x={x(peaks.prey)} y="12" width={x(peaks.predators)-x(peaks.prey)} height="175" fillOpacity=".12"/>
          <path d={`M${x(peaks.prey)} 187V12H${x(peaks.predators)}V187`} fill="none" stroke={white} opacity=".75" strokeDasharray="4 3"/>
        </g>}
        <path d={curve('n')} fill="none" stroke={blue} strokeWidth="3.2"/>
        <path d={curve('p')} fill="none" stroke={gold} strokeWidth="3.2" strokeDasharray="9 3"/>
        {peaks && <g stroke={white} strokeWidth="2">
          <circle cx={x(peaks.prey)} cy={y(preyMax)} r="5" fill={blue}/>
          <circle cx={x(peaks.predators)} cy={y(predatorMax)} r="5" fill={gold}/>
        </g>}
      </Drawing>
    </>}
    metrics={[
      [t('First prey peak','猎物首次达峰'),peaks ? 't = ' + peaks.prey.toFixed(2) : steady],
      [t('Predator delay','捕食者滞后时间'),peaks ? peaks.lag.toFixed(2) + t(' units',' 单位') : t('No peaks','无峰值')]
    ]}
    explanation={t('In this Lotka–Volterra model, prey decline above 16 predators. Predators decline below 40 prey. Try starting at exactly 40 and 16. Both populations hold steady. The model assumes random encounters, unlimited food for prey and no migration.',
      '在这个洛特卡–沃尔泰拉模型中，捕食者超过 16 只时，猎物数量下降。猎物少于 40 只时，捕食者数量下降。试试恰好从 40 只和 16 只开始，两者数量都将保持不变。模型假定双方随机相遇，猎物的食物充足，也没有迁移。')}>
    <Slider id="populations" model={model} index={0} label={t('Starting prey','猎物初始数量')} format={String}/>
    <Slider id="populations" model={model} index={1} label={t('Starting predators','捕食者初始数量')} format={String}/>
  </Layout>;
}

function Detection(model: ModelProps) {
  const {t, values:[threshold]} = model;
  const {miss, falseAlarm} = detectionModel(threshold);
  const x = (score: number) => 30 + score*4.2;
  const bars = (weights:number[], start=0, end=100) =>
    `M${x(start)} 184` + weights.slice(start,end).map((v,i) =>
      `V${(184 - 4450*v).toFixed(2)}H${x(start+i+1).toFixed(1)}`).join('') + 'V184';
  const percent = (rate:number) => (rate*100).toFixed(1) + '%';
  return <Layout model={model}
    question={t('How much evidence would convince you there was a flash?', '需要多少证据，你才会判断有闪光？')}
    prediction={{
      prompt:t('If the threshold rises from 50 to 70, what happens to false alarms?', '把阈值从 50 提高到 70，虚警率会怎样变化？'),
      options:[t('It rises','上升'),t('It falls','下降'),t('It stays the same','不变')],
      answer:1,
      feedback:t('Fewer noise scores reach the higher threshold. More real flashes also fall short.',
        '能达到较高阈值的噪声分数更少，同时也有更多真实闪光达不到阈值。')
    }}
    diagram={<>
      <Key items={[[t('Noise alone','只有噪声'),blue],[t('Flash + noise','闪光与噪声'),gold],[t('Threshold','阈值'),white]]}/>
      <Drawing label={t('Shading shows noise above the threshold and flash scores below it. Taller bars are more common scores.',
        '阴影显示达到阈值的噪声和低于阈值的闪光。柱子越高，该分数出现得越频繁。')}>
        <path d={bars(noise,threshold)} fill={blue} fillOpacity=".72"/>
        <path d={bars(signal,0,threshold)} fill={gold} fillOpacity=".72"/>
        <path d={bars(noise)} fill={blue} fillOpacity=".08" stroke={blue} strokeWidth="2.5"/>
        <path d={bars(signal)} fill={gold} fillOpacity=".08" stroke={gold} strokeWidth="2.5"/>
        <path d="M30 184H450" stroke={white} strokeOpacity=".65"/>
        <path d={`M${x(threshold)} 28V187`} stroke={white} strokeWidth="2.5" strokeDasharray="5 4"/>
        <path d={`M${x(threshold)-7} 21h14l-7 9Z`} fill={white}/>
        <g fontSize="16" fill={white} textAnchor="middle">
          {range(5).map(i => <text key={i} x={x(25*i)} y="205">{25*i}</text>)}
          <text x="240" y="231">{t('Evidence score','证据分数')}</text>
        </g>
      </Drawing>
    </>}
    metrics={[
      [t('False alarms · no flash','虚警率 · 无闪光'),percent(falseAlarm)],
      [t('Misses · flash present','漏报率 · 有闪光'),percent(miss)]
    ]}
    explanation={t('Each trial earns a score from 0 to 99. Report a flash at or above the threshold. Shaded blue shows noise mistaken for a flash. Shaded gold shows real flashes missed. Moving the threshold changes your decisions while the two score distributions stay fixed.',
      '每次观察得到 0 到 99 分。分数达到或超过阈值就报告有闪光。蓝色阴影是误判为闪光的噪声，金色阴影是漏掉的真实闪光。移动阈值会改变你的判断，两组分数的分布始终不变。')}>
    <Slider id="detection" model={model} index={0} label={t('Decision threshold','判断阈值')} format={String}/>
  </Layout>;
}

function Tunneling(model: ModelProps) {
  const {t, values:[distance, position]} = model;
  const gap = distance/100;
  const current = tipCurrent(gap,position);
  const x = (n:number) => 52 + n*4;
  const y = (pA:number) => 193 - Math.log10(pA)*18;
  const tipY = 104 - distance;
  const trace = range(201).map(i =>
    (i ? 'L' : 'M') + x(i/2) + ' ' + y(tipCurrent(gap,i/2)).toFixed(2)).join('');
  return <Layout model={model}
    question={t('Can you detect an atomic pattern without touching the surface?', '不碰到表面，也能探测出原子的排列吗？')}
    prediction={{
      prompt:t('At one site, widen the gap from 0.50 to 0.60 nm. How much current remains?', '在同一位置把间距从 0.50 纳米增至 0.60 纳米，电流还剩多少？'),
      options:[t('About 80%','约 80%'),t('About 50%','约 50%'),t('About 14%','约 14%')],
      answer:2,
      feedback:t('Current falls exponentially. Each extra 0.10 nm multiplies it by exp(−2), about 0.14.',
        '电流随距离指数衰减。间距每增加 0.10 纳米，电流就乘以 exp(−2)，约为 0.14。')
    }}
    diagram={<>
      <Key items={[[t('Surface sites','表面位点'),blue],[t('Tip and current','针尖与电流'),gold]]}/>
      <Drawing label={t('A tip scans five sites at fixed height. The dot tracks current in picoamperes on a logarithmic scale.',
        '针尖在固定高度扫描五个位点。圆点显示对数坐标上的电流，单位为皮安。')}>
        <path d="M52 104H452" stroke={blue} strokeWidth="1.5" opacity=".6"/>
        {range(5).map(i => <g key={i} transform={`translate(${x(10+20*i)} 117)`}>
          <ellipse rx="37" ry="14" fill={blue} fillOpacity=".09"/>
          <ellipse rx="25" ry="14" fill={blue} fillOpacity=".17"/>
          <circle r="12" fill={blue} opacity=".78"/>
          <circle r="4" cx="-3" cy="-3" fill={white}/>
        </g>)}
        <g transform={`translate(${x(position)} ${tipY})`}>
          <path d={`M-17 ${-tipY}V-20L0 0L17 -20V${-tipY}`} fill={gold}/>
          <path d={`M7 ${-tipY}V-20L0 0L17 -20V${-tipY}`} fill="#966124"/>
          <path d={`M0 0V${distance}`} stroke={gold} strokeWidth="6" opacity={Math.min(0.84,current/150)}/>
          <path d={`M0 0V${distance}`} stroke={gold} strokeDasharray="3 4" strokeWidth="2"/>
        </g>
        {[.1, 10, 1000].map(tick => <g key={tick}>
          <path d={`M52 ${y(tick)}H452`} stroke={white} strokeOpacity=".25"/>
          <text x="44" y={y(tick)+5} textAnchor="end" fontSize="15" fill={white}>{tick}</text>
        </g>)}
        <path d={trace} stroke={gold} strokeWidth="2.6" fill="none"/>
        <path d={`M${x(position)} 104V${y(current)}`} stroke={white} strokeDasharray="3 4" strokeWidth="1.5"/>
        <circle cx={x(position)} cy={y(current)} r="5" fill={gold} stroke={white} strokeWidth="2"/>
        <text x="12" y="106" fill={white} fontSize="16">pA</text>
      </Drawing>
    </>}
    metrics={[
      [t('Gap','针尖间距'),gap.toFixed(2) + ' nm'],
      [t('Current at tip','针尖处电流'),Number(current.toPrecision(3)) + ' pA']
    ]}
    explanation={t('Slide the tip sideways to sample five repeating sites. The current reflects the available electronic states at each site. Widen the gap and the whole curve drops. Each grid interval spans a factor of 100 in current. This constant-height model uses a fixed voltage and a flat surface.',
      '横向移动针尖，依次探测五个重复的位点。电流反映各处可参与隧穿的电子态。增大间距，整条曲线就会下降。纵轴相邻两条网格线的电流相差 100 倍。这个恒高模型假设电压固定，表面平坦。')}>
    <Slider id="tunneling" model={model} index={0} label={t('Tip gap','针尖间距')} format={n => (n/100).toFixed(2) + ' nm'}/>
    <Slider id="tunneling" model={model} index={1} label={t('Scan position','扫描位置')} format={n => n + '%'}/>
  </Layout>;
}

// Group equal gray levels into paths so dragging a slider updates at most
// 256 SVG elements per picture, with no external images or canvas state.
function Pixels({pixels, x}: {pixels:number[], x:number}) {
  const tones = new Map<number, string>();
  pixels.forEach((value,i) => tones.set(value,
    (tones.get(value) || '') + `M${i%imageWidth} ${Math.floor(i/imageWidth)}h1v1h-1Z`));
  return <g transform={`translate(${x},22) scale(5)`} shapeRendering="crispEdges">
    {Array.from(tones, ([v,d]) => <path key={v} d={d} fill={`rgb(${v},${v},${v})`}/>)}
  </g>;
}

function Compression(model: ModelProps) {
  const {t, values:[strength, scene]} = model;
  const {source, output, details, error} = compressionModel(strength,scene);
  const scenes = [t('City','城市'), t('Rings','圆环'), t('Peaks','山峦')];
  return <Layout model={model}
    question={t('Which details disappear as you round more aggressively?', '量化时取整的步子越来越大，哪些细节会消失？')}
    prediction={{
      prompt:t('Raise the city image’s quantization strength from 8 to 64. Will there be more or fewer nonzero detail coefficients?', '把城市图像的量化强度从 8 调到 64，非零细节系数的数量怎么变？'),
      options:[t('Fewer','变少'),t('The same','不变'),t('More','变多')],
      answer:0,
      feedback:t('Small coefficients round to zero. Look for changes in the windows and the reflection on the water.',
        '小系数会被舍入为零。留意窗户和水面倒影的变化。')
    }}
    diagram={<>
      <Key items={[[t('Original','原图'),blue],[t('Reconstructed','重建图像'),gold]]}/>
      <Drawing label={t('Original on the left, reconstruction on the right. The grid below each shows the 8 by 8 block width.',
        '左侧是原图，右侧是重建图像。下方刻度标明每个 8 × 8 像素块的宽度。')}>
        <Pixels pixels={source} x={26}/>
        <Pixels pixels={output} x={254}/>
        {[26,254].map((left,i) => <g key={left} transform={`translate(${left} 22)`} fill="none" stroke={i ? gold : blue}>
          <rect width={imageWidth*5} height={imageHeight*5} strokeWidth="2"/>
          {range(6).map(tick => <path key={tick} d={`M${40*tick} 160v9`} strokeWidth="2"/>)}
        </g>)}
        <text x="240" y="222" fill={white} fontSize="17" textAnchor="middle">{t('8 × 8 pixel blocks','8 × 8 像素块')}</text>
      </Drawing>
    </>}
    metrics={[
      [t('Nonzero detail terms','非零细节系数'),String(details)],
      [t('Mean absolute error','平均绝对误差'),error.toFixed(2) + ' / 255']
    ]}
    explanation={t('Each block becomes a sum of cosine patterns. Coarser rounding removes more small contributions, especially in fine textures. The error is the average brightness change per pixel on a 0–255 scale. This grayscale model isolates JPEG’s quantization stage. File size also depends on how the coefficients are encoded.',
      '每个像素块都可以分解为一组余弦图案。量化越粗，越多小的分量会被舍去，细密纹理尤其容易受影响。误差表示在 0 到 255 的亮度范围内，每个像素亮度变化的平均幅度。这个灰度模型单独演示 JPEG 的量化步骤，文件大小还取决于系数的编码方式。')}>
    <Slider id="compression" model={model} index={0} label={t('Quantization strength','量化强度')} format={String}/>
    <Choices model={model} index={1} label={t('Sample image','示例图像')} options={scenes}/>
  </Layout>;
}

export const lifeLightLabs = {
  populations: Populations, detection: Detection, tunneling: Tunneling, compression: Compression
};
