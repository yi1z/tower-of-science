import type {StrataScreen, ViewState} from './state';
import {experiments} from './journeys';
import {normalizeSettings,type ExperimentId} from './experiments';
import type {Tour} from './types';

export type Destination = Exclude<StrataScreen,''> | 'library' | 'story' | 'article' | 'experiment';
export type Change = (patch:Partial<ViewState>,replace?:boolean)=>void;

// Keep the originating directory or journey in the URL while reading or experimenting.
// A tour with no explicit screen also handles links created in the original atlas.
export function destination(state:ViewState):Destination {
 if(state.experiment)return 'experiment';
 if(state.article)return 'article';
 if(state.library)return 'library';
 return state.screen || (state.tour?'story':'map');
}
const dismiss={article:'',experiment:'' as const,settings:[],library:false};
export function section(screen:StrataScreen,concept?:string):Partial<ViewState>{
 return {...dismiss,screen,...(concept!==undefined?{concept,trace:'neighbors'}:{})};
}
export function stop(tour:Tour,n:number):Partial<ViewState>{
 const step=Math.max(0,Math.min(tour.steps.length-1,n));
 return {...section('',tour.steps[step].conceptId),tour:tour.id,step};
}
export function lab(state:ViewState,id:ExperimentId,tours:Tour[],fromTour?:string):Partial<ViewState>{
 const model=experiments[id];
 const path=state.library
  ? tours.find(t=>t.id===fromTour&&t.steps.some(s=>s.conceptId===model.concept))??tours.find(t=>t.id===model.tour)
  : undefined;
 return {...(path?stop(path,path.steps.findIndex(s=>s.conceptId===model.concept)):{}),
  concept:model.concept,experiment:id,settings:normalizeSettings(id,[])};
}
export function returnToParent(state:ViewState,tour?:Tour):Partial<ViewState>{
 const origin=tour&&!state.screen?{concept:tour.steps[Math.min(state.step,tour.steps.length-1)].conceptId}:{};
 switch(destination(state)){
  case 'experiment':return {experiment:'',settings:[],...origin};
  case 'article':return {article:'',...origin};
  case 'story':return {library:true};
  case 'library':return {library:false,...origin};
  default:return section(state.view==='list'?'index':'map');
 }
}
// Tower's index uses the list renderer. Other screens share their destination
// with STRATA. The active experiment and paused journey have distinct origins.
export function tower(state:ViewState,tour?:Tour):Partial<ViewState>{
 const view=state.screen==='index'?'list':'tower';
 if(tour&&!state.screen&&!state.experiment){
  const concept=tour.steps[Math.min(state.step,tour.steps.length-1)].conceptId;
  if(concept!==state.concept)return {view,concept};
 }
 return {view};
}

export function strata(state:ViewState):Partial<ViewState>{
 const screen=state.view==='list'&&(!state.screen||state.screen==='map')?'index':state.screen;
 return {view:'strata',screen};
}
