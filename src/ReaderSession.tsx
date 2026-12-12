import {createContext, useContext, useState, type ReactNode} from 'react';

// Retain private work across a layout change without putting it in a shared URL.
type Attempt={predictionIndex:number|null;explored:boolean};
const initial:Attempt={predictionIndex:null,explored:false};
const LabContext=createContext<{
 attempt:Attempt;
 update:(patch:Partial<Attempt>)=>void;
}|null>(null);
const SearchContext=createContext<{query:string;setQuery:(query:string)=>void}|null>(null);

export function ReaderSession({lab,children}:{lab:string;children:ReactNode}){
 const [query,setQuery]=useState('');
 const [attempt,setAttempt]=useState({...initial,lab});
 // A different experiment or closing the lab starts a fresh prediction.
 if(attempt.lab!==lab)setAttempt({...initial,lab});
 const update=(patch:Partial<Attempt>)=>setAttempt(current=>({...current,...patch}));
 return <SearchContext.Provider value={{query,setQuery}}>
  <LabContext.Provider value={{attempt,update}}>{children}</LabContext.Provider>
 </SearchContext.Provider>;
}

export const useReaderSearch=()=>useContext(SearchContext)!;
export const useLabAttempt=()=>useContext(LabContext)!;
