import {useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType, type MouseEvent} from 'react';
import {BookOpen, ChevronDown} from 'lucide-react';
import './learning-guide.css';
import {useLocale} from './i18n/LocaleProvider';
import {learningGuides, methodGroups, studyOrder, type LearningLink} from './learning';
import {serializeState, type ViewState} from './state';

// Reading progress lasts for this open document, including trips through browser history.
let checked = new Set<string>();
const subscribers = new Set<() => void>();
const subscribe = (notify: () => void) => {
 subscribers.add(notify);
 return () => { subscribers.delete(notify); };
};
function toggleRead(id: string) {
 checked = new Set(checked);
 if (checked.has(id)) checked.delete(id);
 else checked.add(id);
 subscribers.forEach(notify => notify());
}
const visit = Math.random().toString(36).slice(2);
interface ReturnPosition {visit: string; target: string; open: string[]; top: number; linkKey: string}

export function LearningGuidePanel({state, onSelect, Citations}: {
 state: ViewState; onSelect: (id: string) => void; Citations: ComponentType<{ids: string[]}>;
}) {
 const {locale, msg, index} = useLocale();
 const target = state.concept, guide = learningGuides[target], isChinese = locale === 'zh-CN';
 const section = useRef<HTMLElement>(null);
 const [saved] = useState<ReturnPosition | undefined>(() => {
  const previous = window.history.state?.learning as ReturnPosition | undefined;
  return previous?.visit === visit && previous.target === target ? previous : undefined;
 });
 const [open, setOpen] = useState<string[]>(saved?.open ?? []);
 const completed = useSyncExternalStore(subscribe, () => checked);
 useLayoutEffect(() => {
  if (!saved || !section.current) return;
  const scroller = section.current.closest('.detail-scroll');
  section.current.querySelector<HTMLElement>(`[data-study-link="${CSS.escape(saved.linkKey)}"]`)?.focus({preventScroll:true});
  if (scroller) scroller.scrollTop = saved.top;
 }, [saved]);
 if (!guide) return null;
 const toggle = (key: string) => setOpen(previous => previous.includes(key) ? previous.filter(id => id !== key) : [...previous, key]);
 function follow(event: MouseEvent<HTMLAnchorElement>, id: string, linkKey: string) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  const top = section.current?.closest('.detail-scroll')?.scrollTop ?? 0;
  window.history.replaceState({...window.history.state, learning: {visit, target, open, top, linkKey}}, '');
  onSelect(id);
  requestAnimationFrame(() => document.querySelector<HTMLElement>('.detail-identity h2')?.focus({preventScroll:true}));
 }
 function conceptLink(id: string, key: string) {
  const title = index.byId.get(id)!.title;
  const href = serializeState(state.view==='strata' ? {...state,article:id} : {...state,article:'',concept:id,trace:'neighbors',tour:'',step:0});
  return <a href={href} data-study-link={key}
   onClick={event => follow(event, id, key)}>{title}</a>;
 }
 function checklist(links: LearningLink[], prefix: string) {
  return <ul className="study-checklist">{links.map(link => <li key={link.id}>
   <input type="checkbox" checked={completed.has(link.id)} onChange={() => toggleRead(link.id)}
    aria-label={msg('I understand {concept}', {concept:index.byId.get(link.id)!.title})}/>
   <div>{conceptLink(link.id, prefix + link.id)}<p>{isChinese ? link.zh : link.reason}<Citations ids={link.sourceIds}/></p></div>
  </li>)}</ul>;
 }
 function sequence(key: string, extra: string[] = []) {
  return <ol className="study-sequence">{studyOrder(target, extra).map(id => <li key={id}>{id === target
   ? <strong aria-current="step">{index.byId.get(id)!.title}</strong>
   : conceptLink(id, key + id)}</li>)}</ol>;
 }
 function disclosure(key: string, title: string) {
  return <button type="button" className="study-disclosure" aria-expanded={open.includes(key)}
   aria-controls={'study-' + key} onClick={() => toggle(key)}>{title}<ChevronDown size={15}/></button>;
 }
 return <section className="learning-guide" ref={section} aria-labelledby="learn-first-heading">
  <h3 id="learn-first-heading"><BookOpen size={18}/>{msg('Learn first')}</h3>
  {guide.startingPoint ? <p className="study-start">{msg('You can start here. This guide assumes no earlier topic in the tower.')}</p>
   : <>{checklist(guide.essential, 'essential-')}
    {disclosure('order', msg('Suggested study order'))}
    <div id="study-order" hidden={!open.includes('order')}>{open.includes('order') && sequence('order-')}</div></>}
  {Boolean(guide.optional?.length) && <div className="study-options"><h4>{msg('For a particular approach')}</h4>
   {methodGroups(guide).map((links, i) => {
    const key = 'method-' + i, orderKey = key + '-order';
    return <div key={links[0].goal}>
     {disclosure(key, isChinese ? links[0].goalZh : links[0].goal)}
     <div id={'study-' + key} hidden={!open.includes(key)}>{open.includes(key) && <>
      {checklist(links, key + '-')}
      {disclosure(orderKey, msg('Study order for this approach'))}
      <div id={'study-' + orderKey} hidden={!open.includes(orderKey)}>{open.includes(orderKey) && sequence(orderKey, links.map(link => link.id))}</div>
     </>}</div>
    </div>;
   })}</div>}
 </section>;
}
