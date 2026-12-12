import {useCallback,useEffect,useRef,useState} from 'react';
import {readPreferredLocale,savePreferredLocale} from './i18n/language';
import {serializeState,type Experience,type ViewState} from './state';
import {arrival,nextState,readExperience,saveExperience} from './viewNavigation';

export function useAtlasNavigation(){
 const [page,setPage]=useState(()=>arrival(location.hash,readPreferredLocale(),readExperience()));
 const current=useRef(page);
 const sessionChoice=useRef<Experience|undefined>(undefined);
 useEffect(()=>{
  function makeShareable(page:ReturnType<typeof arrival>){
   if(page.choosing)return;
   const hash=serializeState(page.state);
   if(location.hash!==hash)history.replaceState(null,'',hash);
  }
  makeShareable(current.current);
  function visit(){
   const next=arrival(location.hash,readPreferredLocale(),sessionChoice.current??readExperience());
   makeShareable(next);
   current.current=next;
   setPage(next);
  }
  window.addEventListener('hashchange',visit);
  window.addEventListener('popstate',visit);
  return ()=>{
   window.removeEventListener('hashchange',visit);
   window.removeEventListener('popstate',visit);
  };
 },[]);
 const change=useCallback((patch:Partial<ViewState>,replace=false)=>{
  const prev=current.current;
  const state=nextState(prev.state,patch);
  const choosing=prev.choosing&&!patch.view;
  const hash=choosing?'#lang='+state.locale:serializeState(state);
  if(hash!==location.hash){
   if(replace||prev.choosing)history.replaceState(null,'',hash);
   else history.pushState(null,'',hash);
  }
  current.current={state,choosing};
  setPage(current.current);
 },[]);
 const switchView=useCallback((view:Experience,patch:Partial<ViewState>={})=>{
  sessionChoice.current=view;
  saveExperience(view);
  change({view,...patch});
 },[change]);
 const language=()=>{
  const locale=page.state.locale==='en'?'zh-CN':'en';
  savePreferredLocale(locale);
  change({locale},true);
 };
 return {...page,change,switchView,language};
}
