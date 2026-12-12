import {useLayoutEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowUpRight, ChevronDown, Columns3, CornerDownRight, ExternalLink, FlaskConical, Info, LocateFixed, MapPin, Sigma} from 'lucide-react';
import {atlas as englishAtlas} from './data/atlas';
import {Expression} from './Expression';
import {LearningGuidePanel} from './LearningGuidePanel';
import {useArticlePosition} from './readingPosition';
import {learningGuides} from './learning';
import {useLocale} from './i18n/LocaleProvider';
import {englishConceptTitle} from './i18n/content';
import {experimentAt, experiments} from './journeys';
import {fields, frame, geography} from './strataMap';
import {FieldEmblem} from './FieldEmblem';
import {terrain} from './strataTerrain';
import type {ExperimentId} from './experiments';
import type {Concept, Relationship, Representation} from './types';
import type {ViewState} from './state';
import './strata-article.css';

interface Props {
  state: ViewState;
  change: (patch: Partial<ViewState>, replace?: boolean) => void;
  back: () => void;
  showMap: (id: string) => void;
  openLab: (id: ExperimentId) => void;
}

const sources = new Map(englishAtlas.sources.map(s => [s.id, s]));
const number = (n: number) => String(n).padStart(2, '0');

function References({ids}: {ids: string[]}) {
  const {msg} = useLocale();
  return <span className="sd-cites">{ids.map(id => {
    const s = sources.get(id)!;
    return <a key={id} href={s.url} target="_blank" rel="noreferrer" title={s.title + ' — ' + s.publisher}
      aria-label={msg('Source: {v0}', {v0: s.title})}><ExternalLink size={14}/></a>;
  })}</span>;
}

function Formula({value}: {value: Representation}) {
  const {msg, kindLabel} = useLocale();
  return <figure className="sd-formal">
    <div className="sd-tag">{msg('Representative {kind}', {kind: kindLabel(value.kind)})}</div>
    <div data-kind={value.kind}><Expression text={value.expression}/></div>
    <figcaption>{value.explanation}<References ids={value.sourceIds}/></figcaption>
    <small>{msg('Modern notation or a compact definition; not necessarily its original historical form.')}</small>
  </figure>;
}

// Project the whole atlas here, so a change of subject moves the pin without
// moving the fields beneath it. The full map handles individual connections.
const plotWidth=360,plotHeight=240;
function Locator({idea, locate}: {idea: Concept; locate: () => void}) {
  const {locale, disciplines} = useLocale();
  const canvas = useRef<HTMLCanvasElement>(null);
  const {regions, project} = frame(fields, plotWidth, plotHeight, idea.discipline);
  const {x, y} = project(geography.points.get(idea.id)!);
  const cross=`M${x} 0V${plotHeight}M0 ${y}H${plotWidth}`;
  useLayoutEffect(() => {
    terrain(canvas.current!, plotWidth, plotHeight, regions);
  }, [idea.discipline]);
  return <button className="sd-locator" onClick={locate}>
    <span className="sd-plot" style={{aspectRatio:plotWidth/plotHeight}} aria-hidden="true">
      <canvas ref={canvas}/>
      <i className="sj-sweep"/>
      <svg viewBox={`0 0 ${plotWidth} ${plotHeight}`}>
        <path d={cross} fill="none" stroke="#171b1e" strokeWidth="2.6"/>
        <path d={cross} fill="none" stroke="#ffb02e" strokeWidth="1.6" strokeDasharray="5 3"/>
        {regions.filter(r=>!r.here).map(r=>
          <g key={r.id} transform={`translate(${r.x*plotWidth/100-13} ${r.y*plotHeight/100-13})`} fontSize={26} color="#152329">
            <FieldEmblem field={r.id}/>
          </g>)}
        <g transform={`translate(${x},${y})`}>
          <g className="sd-locator-target">
            <circle r="11" stroke="#171b1e" fill="#f6f5f0" strokeWidth="1.6"/>
            <path d="M0 -8 8 0 0 8 -8 0Z" stroke="#171b1e" fill="#ffb02e" strokeWidth="2.5"/>
          </g>
        </g>
      </svg>
    </span>
    <span><LocateFixed size={18}/>{locale === 'zh-CN' ? '在地图上查看' : 'Locate on map'}<ArrowUpRight size={18}/></span>
    <small><FieldEmblem field={idea.discipline}/>{number(fields.indexOf(idea.discipline) + 1)} / {disciplines[idea.discipline].label}</small>
  </button>;
}

function Connections({edges, incoming, follow}: {edges: Relationship[]; incoming: boolean; follow: (id: string) => void}) {
  const {msg, index, relations, evidenceLabel} = useLocale();
  return <div className="sd-links">
    <h3>{incoming ? msg('What came before') : msg('What it made possible')} <small>{number(edges.length)}</small></h3>
    {edges.length === 0 && <p>{incoming
      ? msg('A root in this curated atlas. This does not mean it developed without earlier practical knowledge.')
      : msg('No subsequent connections are included in this edition.')}</p>}
    {edges.map(e => {
      const other = index.byId.get(incoming ? e.source : e.target)!;
      return <div className="sd-edge" key={e.id} data-evidence={e.evidence}>
        <button onClick={() => follow(other.id)}>
          <span>{other.title} <small>{other.date.label}</small></span><ArrowUpRight size={19}/>
        </button>
        <div>{relations[e.type].label} · {evidenceLabel(e.evidence)}</div>
        <details>
          <summary>{msg('Why they connect')} <ChevronDown size={15}/></summary>
          <p>{e.explanation}<References ids={e.sourceIds}/></p>
        </details>
      </div>;
    })}
  </div>;
}

export function StrataArticle(props: Props) {
  return <Dossier key={props.state.article} {...props}/>;
}

function Dossier({state, change, back, showMap, openLab}: Props) {
  const {msg, locale, atlas, index, disciplines, standings, groupLabel, kindLabel} = useLocale();
  const zh = locale === 'zh-CN';
  const c = index.byId.get(state.article)!;
  const field = disciplines[c.discipline];
  const model = experimentAt(c.id);
  const formal = state.display === 'formal';
  const parents = index.incoming.get(c.id) ?? [];
  const children = index.outgoing.get(c.id) ?? [];
  const sourceIds = [...new Set([...c.sourceIds, ...c.claimSources.summary, ...c.claimSources.history, ...(c.representation?.sourceIds ?? [])])];
  const follow = (article: string) => change({article});
  const locate = () => showMap(c.id);
  const entries = [
    {id: 'idea', name: zh ? '概览' : 'Overview'},
    {id: 'history', name: zh ? '发现过程' : 'Discovery'},
    ...(learningGuides[c.id] ? [{id: 'study', name: msg('Learn first')}] : []),
    {id: 'links', name: msg('Connections')},
    {id: 'sources', name: zh ? '参考资料' : 'Sources'}
  ];
  const [section, setSection] = useState('idea');
  const scroll = useRef<HTMLDivElement>(null);
  useArticlePosition(scroll, 'strata', c.id);
  function jump(id: string) {
    const entry = scroll.current?.querySelector<HTMLElement>('[data-entry="' + id + '"]');
    if (!entry) return;
    entry.focus({preventScroll: true});
    entry.scrollIntoView({block: 'start'});
  }
  function trackSection() {
    const el = scroll.current!;
    const line = el.getBoundingClientRect().top + el.clientHeight * .22;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) return setSection('sources');
    const active = Array.from(el.querySelectorAll<HTMLElement>('[data-entry]')).reverse().find(node => node.getBoundingClientRect().top <= line);
    setSection(active?.dataset.entry ?? 'idea');
  }
  return <div className="sd-reader">
    <div className="sd-tools">
      <button onClick={back}><ArrowLeft size={18}/>{zh ? '返回' : 'Back'}</button>
      <span className="sd-tool-name">{c.title}</span>
      <label className="sd-jump">
        <select value={section} onChange={event => jump(event.target.value)} aria-label={zh ? '转到章节' : 'Jump to section'}>
          {entries.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select><ChevronDown size={15}/>
      </label>
      <button className="sd-mobile-map" onClick={locate}><MapPin size={17}/>{zh ? '地图' : 'Map'}</button>
      {model && <button className="sd-run" onClick={() => openLab(model)} title={experiments[model].title[zh ? 1 : 0]}>
        <FlaskConical size={17}/><span>{zh ? '实验' : 'Experiment'}</span><b>{zh ? '实验' : 'Lab'}</b>
      </button>}
    </div>
    <div ref={scroll} className="sd-scroll" data-sx-scroll onScroll={trackSection}>
      <div className="sd-page">
        <article aria-labelledby="sd-title">
          <header data-entry="idea" tabIndex={-1} className="sd-intro">
            <div className="sd-address sd-tag"><span>{number(fields.indexOf(c.discipline) + 1)} / {field.label}</span>{groupLabel(c.branchId)}</div>
            <h1 id="sd-title">{c.title}</h1>
            {zh && <div lang="en">{englishConceptTitle(c.id)}</div>}
            <div className="sd-meta"><time>{c.date.label}</time><span>{kindLabel(c.kind)}</span><span>{standings[c.standing]}</span></div>
            <div className="sd-mode" role="group" aria-label={msg('Selected idea content display')}>
              <button aria-pressed={!formal} onClick={() => change({display: 'language'}, true)}>Aa <span>{msg('Words')}</span></button>
              <button aria-pressed={formal} onClick={() => change({display: 'formal'}, true)}><Sigma size={16}/>{msg('Formulas & definitions')}</button>
            </div>
            {formal && c.representation ? <Formula value={c.representation}/> : <>
              <p className="sd-lead">{c.summary}<References ids={c.claimSources.summary}/></p>
              {formal && <small>{msg('This idea is explained in words; no concise formal representation is included.')}</small>}
            </>}
            {index.pillars.some(p => p.id === c.id) && <div className="sd-pillar"><Columns3 size={18}/>
              <strong>{msg('A pillar of the tower')}</strong>
              {msg('{direct} direct · {total} total descendants', {direct: index.direct(c.id), total: index.walk(c.id, 'outgoing').size})}
            </div>}
          </header>
          <section data-entry="history" tabIndex={-1} className="sd-history">
            <div className="sd-question">
              <h2 className="sd-tag">{msg('The question it answered')}</h2>
              <p>{c.problem}</p>
            </div>
            {c.historicalSetting && <><h3>{msg('Historical setting')}</h3><p>{c.historicalSetting}</p></>}
            <h3>{msg('How the idea took shape')}</h3>
            <p>{c.development}<References ids={c.claimSources.history}/></p>
            {c.date.note && <div className="sd-note"><Info size={15}/>{c.date.note}</div>}
            {c.example && <div className="sd-example"><h3 className="sd-tag">{msg('MAKE IT CONCRETE')}</h3><p>{c.example}</p></div>}
            <h3>{msg('The minds behind it')}</h3>
            {c.contributors.map((person, i) => <div className="sd-person" key={person.name}>
              <span>{number(i + 1)}</span><strong>{person.name}</strong><div>{person.role}</div>
            </div>)}
            <h3>{msg('Where it stands today')}</h3>
            <p>{c.limitations}<References ids={c.sourceIds}/></p>
            {!formal && c.representation && <details className="sd-notation">
              <summary><Sigma size={16}/>{msg('View representative {kind}', {kind: kindLabel(c.representation.kind)})}<ChevronDown size={16}/></summary>
              <Formula value={c.representation}/>
            </details>}
          </section>
          {learningGuides[c.id] && <div data-entry="study" tabIndex={-1} className="sd-study">
            <LearningGuidePanel state={{...state, concept: c.id}} onSelect={follow} Citations={References}/>
          </div>}
          <section data-entry="links" tabIndex={-1} className="sd-network">
            <h2>{msg('Connections')}<small>{number(parents.length + children.length)}</small></h2>
            {!!c.relatedBranchIds?.length && <p>{msg('Also connects with {branches}', {branches: c.relatedBranchIds.map(id => groupLabel(id)).join(' · ')})}</p>}
            <Connections edges={parents} incoming follow={follow}/>
            <button className="sd-center" onClick={locate}><LocateFixed size={18}/>{c.title}<ArrowUpRight size={19}/></button>
            <Connections edges={children} incoming={false} follow={follow}/>
          </section>
          <section data-entry="sources" tabIndex={-1} className="sd-sources">
            <h2>{msg('Explore the evidence')}<small>{number(sourceIds.length)}</small></h2>
            {sourceIds.map(id => {
              const s = sources.get(id)!;
              return <a key={id} href={s.url} target="_blank" rel="noreferrer">
                <CornerDownRight size={16}/><span>{s.title}<small>{s.publisher}</small></span><ArrowUpRight size={18}/>
              </a>;
            })}
            <footer>
              {msg('Content reviewed {date} · Edition {version}', {date: atlas.reviewedAt, version: atlas.version})}<br/>
              {msg('Dates mark selected milestones, not a single moment of invention.')}
              <button onClick={back}><ArrowLeft size={17}/>{zh ? '返回' : 'Back'}</button>
            </footer>
          </section>
        </article>
        <aside className="sd-rail">
          <Locator idea={c} locate={locate}/>
          <nav aria-label={zh ? '文章目录' : 'Article sections'}>
            {entries.map((e, i) => <button key={e.id} aria-current={section === e.id ? 'location' : undefined} onClick={() => jump(e.id)}>
              <small>{number(i + 1)}</small>{e.name}<CornerDownRight size={16}/>
            </button>)}
          </nav>
        </aside>
      </div>
    </div>
  </div>;
}
