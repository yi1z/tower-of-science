import {Layout,Drawing,Key,Slider,Choices,gold,blue,range,type ModelProps} from './LabUI';
import {diceTrials,pageRanks,splitFruit,surveys} from './mathComputingModels';

const white='#eef9f7';
const pct=(x:number)=>(100*x).toFixed(1)+'%';

function Coastline(model:ModelProps){
  const {t,values:[index]}=model;
  const {vertices,km,length}=surveys[index];
  const island=surveys[2].vertices;
  return <Layout model={model}
    question={t('How long is the shore of this one island?','同一座岛的海岸线有多长？')}
    prediction={{
      prompt:t('What happens to the measurement as you shorten the ruler?','缩短尺子，测出的长度会怎样变化？'),
      options:[t('Shorter','变短'),t('Unchanged','不变'),t('Longer','变长')],answer:2,
      feedback:t('A 9 km ruler spans inlets. A 1 km ruler traces every bend on this island, adding 21 km.','9 千米的尺子会跨过海湾。1 千米的尺子能沿这座岛的每段曲折测量，总长多出 21 千米。')
    }}
    diagram={<>
      <Key items={[[t('Fixed shoreline','固定海岸线'),blue],[t('Measured route','测量路线'),gold]]}/>
      <Drawing label={t('A snowflake island measured with '+vertices.length+' straight segments','雪花形小岛，测量路线有 '+vertices.length+' 段直线')}>
        {[1.22,1.11,1,.86,.71,.55].map(k=><polygon key={k}
          points={island.join(' ')} transform={'translate(157 120) scale('+k+') translate(-157 -120)'}
          stroke={blue} strokeOpacity={k===1?1:.25} strokeWidth={k===1?3:1}
          fill={k===1?'#27605c':'none'}/>)}
        <polygon points={vertices.join(' ')} fill="none" stroke={gold} strokeWidth="3"/>
        {vertices.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={index===2?3:4.5} fill={gold} stroke="#132729"/>)}
        <g transform="translate(309 63)" fontSize="18">
          <path d="M0 0H144" stroke={blue} strokeOpacity=".45"/>
          {range(10).map(i=><path key={i} d={'M'+(i*16)+' -6v12'} stroke={white}/>)}
          <path d={'M0 0H'+(km*16)} strokeWidth="6" stroke={gold}/>
          <text y="37" fill={white}>{vertices.length} × {km} km</text>
          <text y="73" fill={gold} fontSize="27" fontWeight="700">{length} km</text>
          {surveys.map((s,i)=><rect key={i} y={94+i*15} width={s.length*3} height="7" fill={index===i?gold:blue} opacity={index===i?1:.35}/>)}
        </g>
      </Drawing>
    </>}
    metrics={[[t('Ruler placements','放尺次数'),String(vertices.length)],[t('Measured length','测量长度'),length+' km']]}
    explanation={t('Each time the ruler shrinks to a third, four segments replace one. The length grows by a factor of 4/3. The model stops at 1 km. A real survey also needs a tide level and a map resolution.',
      '尺长每缩至三分之一，原来的一段就变成四段，总长变为原来的 4/3。这个模型最小的直线段长 1 千米。实际测绘还要说明潮位和地图分辨率。')}>
    <Choices model={model} index={0} label={t('Ruler length','尺子长度')} options={surveys.map(s=>s.km+' km')}/>
  </Layout>;
}

function Trials(model:ModelProps){
  const {t,values:[count,seed]}=model;
  const {hits,estimates,twelves}=diceTrials(count,seed);
  const x=(i:number)=>58+i/(count-1)*392, y=(p:number)=>196-175*p;
  return <Layout model={model}
    question={t('How often will two fair dice add up to seven?','掷两枚公平的骰子，点数之和为七的概率是多少？')}
    prediction={{
      prompt:t('Which sum is more likely on a single throw?','掷一次，哪种点数之和更可能出现？'),
      options:[t('Seven','七点'),t('Twelve','十二点'),t('Equally likely','一样可能')],answer:0,
      feedback:t('Six ordered pairs make seven. Only a pair of sixes makes twelve. This run gave '+hits+' sevens and '+twelves+' twelves.',
        '有六种有序组合能凑成七点，只有两个六点才能凑成十二点。本次掷出七点 '+hits+' 次，十二点 '+twelves+' 次。')
    }}
    diagram={<>
      <Key items={[[t('Running estimate','累计频率'),gold],[t('Exact chance · 1/6','理论概率 · 1/6'),blue]]}/>
      <Drawing label={t('Fraction of throws totalling seven, plotted after each throw','每次投掷后，点数和为七的累计频率')}>
        {[0,.5,1].map(p=><g key={p}>
          <text x="49" y={y(p)+5} fill={white} fontSize="16" textAnchor="end">{p*100}%</text>
          <path d={'M58 '+y(p)+'H450'} opacity=".3" stroke={white}/>
        </g>)}
        <path d={'M58 '+y(1/6)+'H450'} strokeWidth="2" stroke={blue} strokeDasharray="5 4"/>
        <polyline points={estimates.map((p,i)=>x(i).toFixed(2)+','+y(p).toFixed(2)).join(' ')}
          stroke={gold} strokeWidth="2.5" fill="none" strokeLinejoin="round"/>
        <circle cx="450" cy={y(hits/count)} r="5" fill={gold}/>
        <g fontSize="17" fill={white}><text x="58" y="224">1</text>
          <text x="254" y="224" textAnchor="middle">{t('Throws','投掷次数')}</text>
          <text x="450" y="224" textAnchor="end">{count}</text>
        </g>
      </Drawing>
    </>}
    metrics={[[t('Sevens / throws','七点次数 / 总次数'),hits+' / '+count],[t('Estimate','估计概率'),pct(hits/count)]]}
    explanation={t('Six of the 36 equally likely pairs sum to seven, so the exact chance is 16.67% rounded. A longer run usually gives a closer estimate, though any one throw can move it away. The seed lets you replay the same throws.',
      '36 种等可能的组合中有 6 种凑成七点，理论概率约为 16.67%。次数越多通常越接近这个数，但单次投掷也可能让偏差变大。种子相同，就能重现相同的投掷序列。')}>
    <Slider model={model} id="trials" index={0} label={t('Throws','投掷次数')} format={String}/>
    <div className="lab-group"><b>{t('Seed','种子')} <span>{seed}</span></b>
      <button className="lab-action" onClick={()=>model.set(1,seed%99999+1)}>{t('Start fresh run','重新模拟')}</button>
    </div>
  </Layout>;
}

function Classifier(model:ModelProps){
  const {t,values:[threshold]}=model;
  const {samples,errors,appleBin}=splitFruit(threshold);
  const mistakes=(apple:boolean)=>samples.filter(f=>f.apple===apple&&f.miss)
    .map(f=>f.grams+' g').join(t(', ','、')) || t('None','无');
  const x=(grams:number)=>40+(grams-80)*4;
  return <Layout model={model}
    question={t('Can one weight limit sort all twelve fruits?','用一个质量分界点能把十二个水果都分对吗？')}
    prediction={{
      prompt:t('Raise the split from 130 to 150 g. Which bin gets more fruit than before?','把分界点从 130 克提高到 150 克，哪个筐会多收到水果？'),
      options:[t('Apple bin','苹果筐'),t('Pear bin','梨筐'),t('Neither','都不会')],answer:0,
      feedback:t('Three fruits change bins, including two pears. Total errors rise from two to three.','有三个水果换了筐，其中两个是梨。错误数从两个上升到三个。')
    }}
    diagram={<>
      <Key items={[[t('Apple','苹果'),blue],[t('Pear','梨'),gold],[t('Mistake · ×','分错 · ×'),'#ff9384']]}/>
      <Drawing label={t('Fruit by mass with a sliding decision boundary. Crosses mark mistakes.','水果按质量排列，分界线可以移动，叉号标出分类错误。')}>
        <g fontSize="17" fontWeight="700" textAnchor="middle">
          <text x="240" y="23" fill={white}>{t('Mass','质量')+' < '+threshold+' g ?'}</text>
          <path d="M240 31V42H110V56M240 42H370V56" fill="none" stroke={white}/>
          <text x="110" y="76" fill={blue}>{t('Yes · Apple','是 · 苹果')}</text>
          <text x="370" y="76" fill={gold}>{t('No · Pear','否 · 梨')}</text>
        </g>
        <rect x="40" y="91" width={x(threshold)-40} height="96" fill={blue} opacity=".12"/>
        <rect x={x(threshold)} y="91" width={440-x(threshold)} height="96" fill={gold} opacity=".12"/>
        <path d={'M'+x(threshold)+' 85v109'} stroke={white} strokeDasharray="4 3" strokeWidth="2"/>
        {samples.map(({grams,apple,miss})=><g key={grams} transform={'translate('+x(grams)+' '+(apple?119:159)+')'}>
          <path d="M0 -6Q-1 -17 7 -16" fill="none" stroke={white} strokeWidth="2"/>
          <path fill={apple?blue:gold} d={apple?'M0 -8C-20 -17 -12 15 0 10C12 15 20 -17 0 -8Z':'M-5 -7Q0 -17 5 -7C6 0 13 1 10 9Q0 17 -10 9C-13 1 -6 0 -5 -7Z'}/>
          {miss&&<g><circle r="15" stroke="#ff9384" strokeWidth="2.5" fill="#281e1f85"/><path d="M-6 -6L6 6M6 -6L-6 6" stroke="#ff9384" strokeWidth="3"/></g>}
        </g>)}
        {range(6).map(i=><text key={i} x={40+i*80} y="216" fontSize="17" textAnchor="middle" fill={white}>{80+20*i}g</text>)}
      </Drawing>
    </>}
    metrics={[[t('Apple bin / pear bin','苹果筐 / 梨筐'),appleBin+' / '+(12-appleBin)],[t('Errors','错误数'),errors+' / 12']]}
    explanation={t('Every fruit below the split goes to the apple bin. The 113 g pear is lighter than the 143 g apple, so even the best single split makes mistakes. Try to find a split with just two errors.',
      '低于分界点的水果都进苹果筐。113 克的梨比 143 克的苹果轻，所以再好的单一分界点也会出错。试试能否只分错两个。')}>
    <Slider model={model} id="classifier" index={0} label={t('Split at','质量分界点')} format={n=>n+' g'}/>
    <div className="lab-group"><b>{t('Apples in the pear bin','误入梨筐的苹果')}</b>{mistakes(true)}</div>
    <div className="lab-group"><b>{t('Pears in the apple bin','误入苹果筐的梨')}</b>{mistakes(false)}</div>
  </Layout>;
}

const names=['A','B','C','D'];
const nodes=[[113,56],[367,56],[367,184],[113,184]];
function Ranking(model:ModelProps){
  const {t,values:[mask]}=model;
  const ranks=pageRanks(mask), top=Math.max(...ranks);
  const winners=names.filter((_,i)=>top-ranks[i]<1e-9);
  return <Layout model={model}
    question={t('How does a new link change the traffic on four pages?','增加一条链接，四个网页的访问量会怎样变化？')}
    prediction={{
      prompt:t('Start with the ring and add only A → C. Which page leads?','在环形网络中只增加 A → C，哪个网页会排第一？'),
      options:names,answer:2,
      feedback:t('C now receives visits from both A and B. A sends only half its link traffic to B.','C 现在同时从 A 和 B 获得访问量。A 只把一半的链接流量传给 B。')
    }}
    diagram={<>
      <Key items={[[t('Original ring','原有环路'),white],[t('Added links','新增链接'),gold]]}/>
      <Drawing label={names.map((name,i)=>name+' '+pct(ranks[i])).join(' · ')}>
        {nodes.flatMap(([x,y],i)=>[1,2].map(step=>{
          if(step===2&&!(mask&(1<<i)))return null;
          const [u,v]=nodes[(i+step)%4];
          const length=Math.hypot(u-x,v-y)-88;
          const color=step===2?gold:white;
          return <g key={i+'-'+step} transform={'translate('+x+' '+y+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+') translate(44 '+(step===2?8:0)+')'}>
            <path d={'M0 0H'+length} stroke={color} strokeWidth="2"/>
            <path d="M0 0L-12 -6V6Z" transform={'translate('+length+' 0)'} fill={color}/>
          </g>;
        }))}
        {nodes.map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'} textAnchor="middle">
          <circle r="41" fill="#18272c" stroke={blue} strokeOpacity=".32" strokeWidth="3"/>
          <circle r="41" fill="none" stroke={blue} strokeWidth="5" pathLength="100" transform="rotate(-90)" strokeDasharray={100*ranks[i]+' 100'}/>
          <text y="-4" fontWeight="700" fontSize="22" fill={white}>{names[i]}</text>
          <text y="19" fontSize="17" fill={blue}>{pct(ranks[i])}</text>
        </g>)}
      </Drawing>
    </>}
    metrics={[[t('Highest rank','排名第一'),winners.join(' · ')],[t('Visit share per leader','每个首位网页的访问占比'),pct(top)]]}
    explanation={t('At each step a reader follows a random outgoing link 85% of the time. Otherwise they jump to a random page. PageRank is the long-run share of visits. A page with two outgoing links splits its influence equally.',
      '读者每一步有 85% 的概率随机沿着一条链接前进，否则随机跳到任一网页。PageRank 表示长期访问占比。有两条出站链接时，影响力会被平分。')}>
    <div className="lab-group" role="group" aria-label={t('Extra links','额外链接')}>
      <b>{t('Add or remove links','添加或移除链接')}</b>
      <div className="lab-options">{names.map((name,i)=><button key={name} type="button"
        aria-pressed={!!(mask&(1<<i))} onClick={()=>model.set(0,mask^(1<<i))}>{name} → {names[(i+2)%4]}</button>)}</div>
    </div>
  </Layout>;
}

export const mathComputingLabs={coastline:Coastline,trials:Trials,classifier:Classifier,ranking:Ranking};
