import {useEffect, useId, useRef, useState} from 'react';
import {Square, Volume2} from 'lucide-react';
import {Layout, Drawing, Key, Slider, Choices, gold, blue, range, type ModelProps} from './LabUI';
import {audioModel, heatingModel, paperModel, sampleRate, samplesPerCycle, sirenModel, soundSpeed} from './soundEnergyModels';

const white = '#f1f6ed';
const dim = '#668082';
type Note = number | number[];

// Compare either two pure frequencies or two repeated sample buffers, only on request.
function Listen({model, notes, label}: {model:ModelProps; notes:[Note,Note]; label:string}) {
  const context = useRef<AudioContext | null>(null);
  const [playing,setPlaying] = useState(false);
  const [failed,setFailed] = useState(false);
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
  }, [model.values[0], model.values[1], model.explored]);
  async function compare() {
    if (context.current) return stop();
    setFailed(false);
    try {
      const audio = new AudioContext();
      context.current = audio;
      setPlaying(true);
      await audio.resume();
      if (context.current !== audio) return;
      const start = audio.currentTime + 0.02;
      notes.forEach((note, index) => {
        let source: AudioScheduledSourceNode;
        if (typeof note === 'number') {
          const oscillator = audio.createOscillator();
          oscillator.frequency.value = note;
          source = oscillator;
        } else {
          const buffer = audio.createBuffer(1, note.length, sampleRate);
          buffer.getChannelData(0).set(note);
          const player = audio.createBufferSource();
          player.buffer = buffer;
          player.loop = true;
          source = player;
        }
        const volume = audio.createGain();
        const when = start + index * 0.88;
        volume.gain.setValueAtTime(0,when);
        volume.gain.linearRampToValueAtTime(0.07,when+0.03);
        volume.gain.setValueAtTime(0.07,when+0.62);
        volume.gain.linearRampToValueAtTime(0,when+0.72);
        source.connect(volume).connect(audio.destination);
        if (index === 1) source.onended = () => { if (context.current === audio) stop(); };
        source.start(when);
        source.stop(when+0.73);
      });
    } catch {
      stop();
      setFailed(true);
    }
  }
  return <>
    <button type="button" className="lab-action" onClick={compare}>
      {playing ? <Square size={16}/> : <Volume2 size={18}/>}
      {playing ? model.t('Stop','停止') : label}
    </button>
    {failed && <span role="alert">{model.t('Audio is unavailable in this browser.','此浏览器无法播放声音。')}</span>}
  </>;
}

function Doppler(model: ModelProps) {
  const {t,values:[speed,frequency]} = model;
  const {heard} = sirenModel(speed,frequency);
  const direction = speed > 0 ? t('Toward','靠近') : speed < 0 ? t('Away','远离') : t('Still','静止');
  // Each ring was emitted one cycle earlier, at the source's position at that instant.
  const spacing = 45 * soundSpeed / frequency;
  const arrow = 25 + Math.abs(speed) * 0.75;
  return <Layout model={model} question={t('What does the listener hear as the siren moves?', '警笛移动时，路旁的人听到的音调会怎样变化？')}
    prediction={{
      prompt:t('Which motion makes a steady 500 Hz siren sound higher than 500 Hz?', '让持续发出 500 赫兹声音的警笛怎样运动，听到的频率会高于 500 赫兹？'),
      options:[t('Moving away','远离听众'),t('Approaching','靠近听众'),t('Standing still','静止')],
      answer:1,
      feedback:t('Each wave starts closer to the listener, so the waves arrive more often.', '后一圈声波的起点离听众更近，声波到达的频率就更高。')
    }}
    diagram={<>
      <Key items={[[t('Siren','警笛'),blue],[t('Listener','听众'),gold]]}/>
      <Drawing label={t('Circles mark sound waves from a moving van. The traces below show eight milliseconds at the source and the listener on the right.',
          '圆圈代表车顶警笛发出的声波。下方波形分别是警笛和右侧听众在 8 毫秒内的声音。')}>
        <svg width="480" height="166" overflow="hidden">
          {range(Math.ceil(400/spacing)).map(i => {
            const radius = (i+1) * spacing;
            return <circle key={i} cx={188-radius*speed/soundSpeed} cy="80" r={radius} stroke={blue}
              opacity={Math.max(0.15,0.85-radius/525)} fill="none" strokeWidth="1.8"/>;
          })}
          <path d="M0 151H480" stroke={dim} strokeWidth="3"/>
          <path d="M0 160H480" stroke={white} strokeDasharray="24 16" opacity=".45" strokeWidth="3"/>
          {speed !== 0 && <g transform={`translate(188 38) scale(${Math.sign(speed)} 1)`} fill={blue}>
            <path d={`M0 -3H${arrow-10}v-7l16 10-16 10v-7H0Z`}/>
          </g>}
          <g transform={`translate(188 80) scale(${speed<0?-1:1} 1)`}>
            <path d="M-68 54V15L-62 7H14L24 23H42L59 44L64 47V61H-68Z" fill={white} stroke="#132628" strokeWidth="2"/>
            <path d="M-68 46H19V51H-68ZM-53 16H-19V36H-53Z" fill="#2d787d"/>
            <path d="M26 28H40L51 43H26ZM17 21V60" fill="#233f44" stroke="#132628" strokeWidth="2"/>
            <path d="M-13 28h5l5 -11 5 19 4 -8h6" fill="none" stroke="#cb573b" strokeWidth="3.5"/>
            <rect x="-8" y="-6" width="16" height="12" rx="3" fill={blue} stroke="#264646" strokeWidth="2"/>
            {[-42,39].map(x => <g key={x}><circle cx={x} cy="59" r="12" fill="#0c191d" stroke="#a1b4b0" strokeWidth="2"/><circle cx={x} cy="59" r="5" fill="#8da4a4"/></g>)}
          </g>
          <g transform="translate(404 80)">
            <circle cy="1" r="19" fill="#1b282b" stroke={gold} strokeWidth="2"/>
            <circle cy="1" r="10" fill={gold}/>
            <path d="M-8 68L0 43L10 68M0 43V26L-14 35L-21 15" stroke={gold} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            <path d="M-7 21H9L12 46H-8Z" fill={gold}/>
          </g>
        </svg>
        {[frequency,heard].map((f,i) => <g key={i} transform={`translate(${18+i*240} 202)`}>
          <path d="M0 0H204" stroke={dim}/>
          <polyline points={range(205).map(x=>x+','+(-19*Math.sin(2*Math.PI*f*0.008*x/204))).join(' ')}
            fill="none" stroke={i?gold:blue} strokeWidth="3"/>
        </g>)}
      </Drawing>
    </>}
    metrics={[[t('Sent','发出'),frequency+' Hz'],[t('Heard','听到'),heard.toFixed(1)+' Hz']]}
    explanation={t('Compare the two traces over the same 8 milliseconds. Count more peaks when the van approaches and fewer when it moves away. The listener stands still and sound travels at 343 m/s in still air.',
      '两段波形都显示 8 毫秒的声音。数数右边的波峰，车开近时波峰变多，远离时变少。听众站着不动，声波在静止的空气中以每秒 343 米的速度传播。')}>
    <Slider model={model} id="doppler" index={0} label={t('Siren motion','警笛运动')} format={v=>direction+' '+Math.abs(v)+' m/s'}/>
    <Slider model={model} id="doppler" index={1} label={t('Emitted frequency','发出的频率')} format={f=>f+' Hz'}/>
    <Listen model={model} notes={[frequency,heard]} label={t('Play both pitches','依次听原声和接收声')}/>
  </Layout>;
}

function DigitalAudio(model: ModelProps) {
  const {t,values:[bits,waveform]} = model;
  const {levels, original, stored, rms} = audioModel(bits,waveform);
  const x = (i:number) => 24 + i*432/(samplesPerCycle-1);
  const y = (v:number) => 99 - v*78;
  const points = (data:number[]) => data.map((v,i) => x(i)+','+y(v)).join(' ');
  const focus = 7;
  return <Layout model={model} question={t('How much detail survives rounding a sound wave?', '把声音的样本取整后，还能保留多少细节？')}
    prediction={{
      prompt:t('When bit depth rises from 3 to 4, how many amplitude levels are available?', '位深从 3 位增至 4 位后，有多少个可用的振幅等级？'),
      options:['8','12','16'], answer:2,
      feedback:t('Each extra bit doubles the number of choices, so the gaps between levels get smaller.', '每多一位，可选的等级数就翻倍，相邻等级之间的间隔也随之缩小。')
    }}
    diagram={<>
      <Key items={[[t('Original','原始波形'),blue],[t('Rounded','量化波形'),gold]]}/>
      <Drawing label={t('One cycle with 48 samples. The highlighted eighth sample compares its original and rounded values.',
          '一个周期有 48 个样本。高亮的第 8 个样本对比了原始值和量化值。')}>
        {levels<=16 && range(levels).map(i=><path key={i} d={'M24 '+y(2*i/(levels-1)-1)+'H456'} stroke={dim} strokeDasharray="4 5" opacity=".65"/>)}
        <path d="M24 13V185M456 13V185M24 99H456" stroke={dim} strokeWidth="1.5"/>
        <polyline points={points(original)} stroke={blue} strokeWidth="5" fill="none" strokeLinejoin="round"/>
        <polyline points={points(stored)} stroke={gold} strokeWidth="2" fill="none" strokeLinejoin="round"/>
        {stored.map((v,i)=><circle key={i} cx={x(i)} cy={y(v)} r="2.9" fill={gold}/>)}
        <path d={`M${x(focus)} ${y(stored[focus])+8}V188H44V200`} fill="none" stroke={white} strokeDasharray="4 4" strokeWidth="1.5"/>
        <circle cx={x(focus)} cy={y(stored[focus])} r="7" fill="none" stroke={white} strokeWidth="2"/>
        <text y="224" fontSize="19" fill={white}>
          <tspan x="24">{t('Sample 08','样本 08')}</tspan>
          <tspan x="184" fill={blue}>{original[focus].toFixed(4)}</tspan>
          <tspan x="286">→</tspan>
          <tspan x="333" fill={gold}>{stored[focus].toFixed(4)}</tspan>
        </text>
      </Drawing>
    </>}
    metrics={[[t('Levels','振幅等级数'),String(levels)],[t('RMS error · full scale','均方根误差占满幅'),(100*rms).toFixed(3)+'%']]}
    explanation={t('Each dot marks the nearest available level between −1 and +1. Lines connect samples for comparison. Both clips use 10,560 samples per second. The root mean square (RMS) error measures the typical gap between the two traces. Watch it shrink as you add bits.',
      '每个点代表样本在 −1 至 +1 之间能取到的最近等级，连线便于比较。两段声音每秒都采样 10,560 次。均方根误差反映两条波形之间的典型差距。提高位深，看看这个差距怎样缩小。')}>
    <Slider model={model} id="audio" index={0} label={t('Bit depth','位深')} format={n=>n+t(n===1?' bit':' bits',' 位')}/>
    <Choices model={model} index={1} label={t('Waveform','波形')} options={[t('Sine','正弦波'),t('Triangle','三角波'),t('Mix','混合波')]}/>
    <Listen model={model} notes={[original,stored]} label={t('Play original, then rounded','依次听原声和量化后的声音')}/>
  </Layout>;
}

function Bending(model: ModelProps) {
  const {t,values:[profile,grams]} = model;
  const flat = paperModel(0,grams);
  const {rise,sag} = paperModel(profile,grams);
  const drop = 27*sag;
  // Cubic elastic curve for a central point load, mirrored about the midpoint.
  const curve = (d:number) => `M38 95C84 ${95+d/2} 130 ${95+d} 176 ${95+d}S268 ${95+d/2} 314 95`;
  return <Layout model={model} question={t('Can a fold make the same strip of paper sag less?', '同一张纸折一下，承重时会弯得更少吗？')}
    prediction={{
      prompt:t('Which shape will sag least under an 8 g load if the folds stay in place?', '如果折痕能保持形状，放上 8 克的重物后哪种纸桥下沉最少？'),
      options:[t('Flat','平放'),t('Shallow V','浅 V 形'),t('Deep V','深 V 形')], answer:2,
      feedback:t('A deeper fold moves more paper away from the middle layer that keeps its length. Bending then takes more force.', '折得越深，就有越多的纸远离长度不变的中间层。要让纸桥弯曲同样的幅度，就得用更大的力。')
    }}
    diagram={<>
      <Key items={[[t('Flat reference','平纸对照'),blue],[t('Your strip','当前纸条'),gold]]}/>
      <Drawing label={t('Side view of a paper beam on two supports with a weight in the middle. The inset shows its end. Vertical changes are exaggerated.',
        '侧面图显示纸桥两端有支撑，中间放了重物。右侧小图为端面，竖直方向的变化已放大。')}>
        <path d="M38 95H314" stroke={dim} strokeDasharray="4 4" strokeWidth="2"/>
        {[38,314].map(cx=><g key={cx} transform={`translate(${cx} 95)`}>
          <path d="M0 0L-15 23H15ZM-15 26H15V94H-15Z" fill="#40595e"/>
          <path d="M-15 23L0 0L15 23ZM-17 95H17" fill="none" stroke={white} strokeWidth="2"/>
          {range(5).map(i=><path key={i} d={'M-14 '+(40+12*i)+'l28 -12'} stroke={dim} strokeWidth="2"/>)}
        </g>)}
        <path d={curve(drop)} fill="none" stroke={gold} strokeWidth="8" strokeLinecap="round"/>
        <path d={curve(flat.sag*27)} fill="none" stroke={blue} strokeDasharray="8 5" strokeWidth="3"/>
        <g transform={`translate(176 ${95+drop})`}>
          <path d="M-3 -80H3V-63H11L0 -51L-11 -63H-3Z" fill={white}/>
          <path d="M-37 -5V-35L-28 -44H28L37 -35V-5Z" fill={white} stroke="#192d32" strokeWidth="2"/>
          <text textAnchor="middle" y="-18" fontSize="19" fontWeight="bold" fill="#17272b">{grams} g</text>
        </g>
        <path d="M38 203V218M38 211H129M222 211H314M314 203V218" stroke={white} strokeWidth="1.6"/>
        <text x="176" y="217" fill={white} textAnchor="middle" fontSize="18">60 mm</text>
        <g transform="translate(406 116)">
          <rect x="-60" y="-83" width="120" height="166" fill="#12242a" stroke={dim}/>
          <text textAnchor="middle" y="-55" fill={white} fontSize="17">{t('End view','端面图')}</text>
          <path d="M-52 0H52" stroke={dim} strokeDasharray="4 4" strokeWidth="2"/>
          <path d={`M-47 ${-22*rise}L0 ${22*rise}L47 ${-22*rise}`} fill="none" stroke={gold} strokeWidth="7" strokeLinejoin="round"/>
          <text textAnchor="middle" y="61" fill={gold} fontSize="18">{rise.toFixed(1)} mm</text>
        </g>
      </Drawing>
    </>}
    metrics={[[t('Flat sag','平放时下沉'),flat.sag.toFixed(3)+' mm'],[t('Your sag','当前下沉'),sag.toFixed(3)+' mm']]}
    explanation={t('The end view shows how high the edges rise above the fold. Vertical changes are exaggerated. This model keeps the shape fixed and the bends small. Real paper can flatten or buckle, so use the numbers to estimate sag under a load. They cannot predict when the bridge will collapse.',
      '端面图显示两边比折痕高多少，竖直方向的变化已放大。这个模型假设纸条的端面形状固定，弯曲幅度很小。真纸还可能被压平或折倒，因此这里估算的是受力后下沉的距离，无法预测纸桥何时会塌。')}>
    <Choices model={model} index={0} label={t('Fold along the length','沿长边方向折叠')} options={[t('Flat','平放'),t('Shallow V','浅 V 形'),t('Deep V','深 V 形')]}/>
    <Slider model={model} id="bending" index={1} label={t('Mass at center','中央重物质量')} format={v=>v+' g'}/>
  </Layout>;
}

function Heating(model: ModelProps) {
  const {t,values:[tenths]} = model;
  const {current,watts,joules} = heatingModel(tenths);
  const glow = useId();
  const x = 263 + 94*current, y = 190 - 8*watts;
  const resistor = 'M53 131l9 -19'+'l16 38 16 -38'.repeat(3)+'l9 19';
  return <Layout model={model} question={t('How quickly does a 5 Ω resistor turn electricity into heat?', '一个 5 欧姆的电阻能多快地把电能转化成热能？')}
    prediction={{
      prompt:t('At fixed resistance, what happens to heating power when current doubles from 0.5 A to 1 A?', '电阻不变时，电流从 0.5 安倍增至 1 安，发热功率变为原来的多少倍？'),
      options:[t('Twice','2 倍'),t('Four times','4 倍'),t('Unchanged','不变')], answer:1,
      feedback:t('Power rises from 1.25 W to 5 W because both the current and the voltage across the resistor double.', '电流和电阻两端的电压都增加到原来的 2 倍，所以功率从 1.25 瓦增至 5 瓦。')
    }}
    diagram={<>
      <Key items={[[t('Current','电流'),blue],[t('Heating power','发热功率'),gold]]}/>
      <Drawing label={t('The warmer color represents more heating power. A marker on the curve connects the selected current to the power.',
        '颜色越暖代表发热功率越大。曲线上的标记显示所选电流与发热功率的对应关系。')}>
        <defs><radialGradient id={glow}>
          <stop stopColor="#ffe29d"/><stop offset=".55" stopColor="#ff7828" stopOpacity=".55"/><stop offset="1" stopColor="#ff5421" stopOpacity="0"/>
        </radialGradient></defs>
        <ellipse cx="110" cy="131" rx="110" ry="90" fill={`url(#${glow})`} opacity={current/2}/>
        <path d="M15 131H53M167 131H205" stroke={white} strokeWidth="5"/>
        <rect x="37" y="96" height="70" width="146" fill="#152932" fillOpacity=".42" stroke={dim} strokeWidth="2" rx="8"/>
        <path d={resistor} fill="none" stroke={white} strokeWidth="5" strokeLinejoin="round"/>
        <path d={resistor} fill="none" stroke={gold} strokeOpacity={Math.min(1,current)} strokeWidth="6" strokeLinejoin="round"/>
        {[73,110,147].map(cx=><path key={cx} d={`M${cx} 83q8 -7 0 -15t0 -15V40m-8 9 8 -10 8 10`} fill="none" stroke={gold}
          strokeWidth="3.5" strokeOpacity={current/2}/>)}
        <text x="110" y="202" fill={white} fontSize="20" textAnchor="middle">5 Ω</text>
        <path d="M263 30H451V190M263 110H451M357 30V190" fill="none" stroke={dim} strokeDasharray="4 4"/>
        <path d="M263 30V190" stroke={gold} strokeWidth="2"/>
        <path d="M263 190H451" stroke={blue} strokeWidth="2"/>
        <path d="M263 190Q357 190 451 30" fill="none" stroke={gold} strokeWidth="3.5"/>
        <path d={`M263 ${y}H${x}V190`} fill="none" stroke={white} strokeWidth="2" strokeDasharray="4 4"/>
        <circle cx={x} cy={y} r="7" fill={gold} stroke="#14262c" strokeWidth="2.5"/>
        <g fontSize="17">
          <text x="255" y="36" fill={gold} textAnchor="end">20 W</text>
          <text x="255" y="116" fill={gold} textAnchor="end">10</text>
          {range(3).map(i=><text key={i} x={263+i*94} y="217" fill={blue} textAnchor="middle">{i}{i===2?' A':''}</text>)}
        </g>
      </Drawing>
    </>}
    metrics={[[t('Energy in 10 s','10 秒内释放的热量'),joules.toFixed(1)+' J'],[t('Power','功率'),watts.toFixed(2)+' W']]}
    explanation={t('Power in watts gives the joules released each second. Multiply current by itself and by resistance to find power. The glow shows the rate of heating. Temperature also depends on the material and how quickly heat escapes.',
      '功率的瓦数就是每秒释放的热量有多少焦耳。把电流的平方乘以电阻，就得到功率。图中的亮度代表发热的快慢。温度还取决于电阻的材料和散热的速度。')}>
    <Slider model={model} id="heating" index={0} label={t('Current','电流')} format={n=>(n/10).toFixed(1)+' A'}/>
    <div className="lab-options">
      {[5,10,20].map(v=><button key={v} type="button" aria-pressed={tenths===v} onClick={()=>model.set(0,v)}>{v/10} A</button>)}
    </div>
  </Layout>;
}

export const soundEnergyLabs = {doppler:Doppler, audio:DigitalAudio, bending:Bending, heating:Heating};
