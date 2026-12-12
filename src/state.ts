import {categories,levels,emptyLibrary,experiments,type LibraryFilter} from './journeys';
import {normalizeSettings,isExperimentId,type ExperimentId} from './experiments';
import type { Discipline, RelationType, Standing } from './types';
import type { Filters,Trace } from './graph';
import { disciplines,relations,standings,eras } from './config';
import { branchIndex } from './branches';
import {isLocale,type Locale} from './i18n/language';
export type StrataScreen = 'map'|'index'|'pillars'|'labs'|'about'|'';
export interface ViewState extends Filters { screen:StrataScreen;locale:Locale;concept:string;tour:string;step:number;trace:Trace;view:'tower'|'list'|'strata'; network:'network'|'direct';library:boolean; filters:LibraryFilter; article:string;experiment:ExperimentId|''; settings:number[];display:'language'|'formal';connections:'bundled'|'focus'|'all' }
export const defaultState:ViewState={screen:'',locale:'en',concept:'',tour:'',step:0,trace:'neighbors',view:'tower',network:'network',library:false,filters:emptyLibrary,article:'',experiment:'',settings:[],display:'language',connections:'bundled',branches:[],disciplines:[],era:'',standing:'',relations:Object.keys(relations) as RelationType[]};
export function parseState(hash:string,fallbackLocale:Locale='en'):ViewState {
 const p=new URLSearchParams(hash.replace(/^#/,''));
 const model=p.get('experiment');
 const raw=p.get('settings')?.split(',').map(n=>n.trim()?Number(n):NaN)??[];
 const experiment=isExperimentId(model)&&p.get('concept')===experiments[model].concept?model:'';
 const allowed=<T extends string>(key:string,options:readonly string[])=>{
  const v=p.get(key);
  return v&&options.includes(v)?v as T:'';
 };
 return {...defaultState,screen:p.get('view')==='strata'?allowed<StrataScreen>('screen',['map','index','pillars','labs','about']):'',network:p.get('network')==='direct'?'direct':'network',
  library:p.get('library')==='1',article:p.get('article')??'',experiment,settings:experiment?normalizeSettings(experiment,raw):[],
  filters:{category:allowed('category',Object.keys(categories)),level:allowed('level',Object.keys(levels)),duration:allowed('duration',['short','medium','long']),keyword:p.get('q')??''},
  locale:isLocale(p.get('lang'))?p.get('lang') as Locale:fallbackLocale,branches:[...new Set((p.get('branches')?.split(',')??[]).filter(id=>branchIndex.has(id)))],connections:p.get('connections')==='focus'?'focus':p.get('connections')==='all'?'all':'bundled',concept:p.get('concept')??'',tour:p.get('tour')??'',step:Math.max(0,Number.parseInt(p.get('step')??'0')||0),
  trace:['ancestors','descendants'].includes(p.get('trace')??'')?p.get('trace') as Trace:'neighbors',view:allowed<'list'|'strata'>('view',['list','strata'])||'tower',display:p.get('display')==='formal'?'formal':'language',
  disciplines:(p.get('fields')?.split(',')??[]).filter(d=>d in disciplines) as Discipline[],era:eras.some(e=>e.id===p.get('era'))?p.get('era')!:'',standing:p.get('standing')! in standings?p.get('standing') as Standing:'',
  relations:p.has('links')?(p.get('links')?.split(',')??[]).filter(r=>r in relations) as RelationType[]:[...defaultState.relations]};
}
export function serializeState(s:ViewState){
 const p=new URLSearchParams();p.set('lang',s.locale);
 if(s.view==='strata'&&s.screen)p.set('screen',s.screen);
 if(s.network==='direct')p.set('network','direct');
 if(s.library)p.set('library','1');
 if(s.article)p.set('article',s.article);
 if(s.experiment){
  p.set('experiment',s.experiment);
  p.set('settings',normalizeSettings(s.experiment,s.settings).join(','));
 }
 const {category,level,duration,keyword}=s.filters;
 if(category)p.set('category',category);
 if(level)p.set('level',level);
 if(duration)p.set('duration',duration);
 if(keyword)p.set('q',keyword);
 if(s.branches.length)p.set('branches',s.branches.join(','));if(s.connections!=='bundled')p.set('connections',s.connections);if(s.concept)p.set('concept',s.concept);if(s.tour){p.set('tour',s.tour);p.set('step',String(s.step));}if(s.trace!=='neighbors')p.set('trace',s.trace);if(s.view!=='tower')p.set('view',s.view);if(s.display==='formal')p.set('display','formal');if(s.disciplines.length)p.set('fields',s.disciplines.join(','));if(s.era)p.set('era',s.era);if(s.standing)p.set('standing',s.standing);if(s.relations.length!==4)p.set('links',s.relations.join(','));return p.toString()?`#${p}`:'';
}
