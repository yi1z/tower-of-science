import {parseState, type Experience, type ViewState} from './state';
import type {Locale} from './i18n/language';

export const experienceKey='tower-of-science.view';
export function readExperience():Experience|undefined{
 try{
  const view=window.localStorage.getItem(experienceKey);
  if(view==='tower'||view==='strata')return view;
 }catch{/* Private browsing may block storage. */}
}
export function saveExperience(view:Experience){
 try{window.localStorage.setItem(experienceKey,view)}catch{/* The active page still holds the choice. */}
}

// Old Tower links name their content but omit "view". A language alone is a home visit.
export function arrival(hash:string,locale:Locale,remembered?:Experience){
 const state=parseState(hash,locale);
 const params=new URLSearchParams(hash.replace(/^#/,''));
 const shared=['view','concept','tour','article','experiment','library','fields','branches','era','standing',
  'links','connections','trace','display','selected','field','region','indexSearch','pillarSearch',
  'preview','level','category','duration','q'].some(key=>params.has(key));
 if(!shared&&remembered)state.view=remembered;
 return {state,choosing:!shared&&!remembered};
}

// Selection belongs to the reader, independent of either renderer's clusters and zoom.
export function nextState(state:ViewState,patch:Partial<ViewState>):ViewState{
 const navigate=patch.concept!==undefined;
 const filter=patch.era!==undefined||patch.disciplines!==undefined||patch.branches!==undefined||
  patch.relations!==undefined||patch.standing!==undefined;
 const next={...state,...patch};
 if(navigate){
  next.mapField=patch.mapField??'';
  next.mapBranch=patch.mapBranch??'';
 }
 if(navigate||filter)next.selectedLinks=patch.selectedLinks??[];
 if(patch.tour&&patch.tour!==state.tour&&patch.previewTour===undefined)next.previewTour='';
 return next;
}
