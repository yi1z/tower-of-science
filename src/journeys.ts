import type {Tour} from './types';
import type {ExperimentId} from './experiments';

export const categories = {
  earth:['Earth & Oceans','地球与海洋'], space:['Space','太空'],
  life:['Life & Health','生命与健康'], light:['Light & Imaging','光与成像'],
  sound:['Sound & Communication','声音与通信'], energy:['Energy & Materials','能源与材料'],
  math:['Mathematics','数学'], computing:['Computing','计算机科学']
} as const;
export const levels = {middle:['Middle school','初中'], high:['High school','高中'], advanced:['Advanced','进阶']} as const;
export type Category=keyof typeof categories;
export type Level=keyof typeof levels;
export type Length='short'|'medium'|'long';
export interface LibraryFilter {level:Level|'';category:Category|'';keyword:string;duration:Length|''}
export const emptyLibrary:LibraryFilter={level:'',category:'',keyword:'',duration:''};
type Entry={category:Category; level:Level};
const catalog:Record<string,Entry>={
  'numbers-to-computation':{category:'computing',level:'high'},
  'geometry-to-spacetime':{category:'math',level:'advanced'},
  'motion-to-quantum-fields':{category:'energy',level:'advanced'},
  'atoms-to-living-systems':{category:'life',level:'high'},
  'observation-to-modern-cosmology':{category:'space',level:'high'},
  'probability-to-learning-and-decisions':{category:'math',level:'advanced'},
  'neural-networks-to-transformers':{category:'computing',level:'advanced'},
  'materials-bend-break-strengthen':{category:'energy',level:'high'},
  'learning-from-noisy-evidence':{category:'math',level:'high'},
  'predicting-earths-climate':{category:'earth',level:'high'}
};
const topics:Record<Category,[string,string,string]>={
  earth:['ice','continents','interior'],space:['eclipses','exoplanets','expansion'],
  life:['heartbeat','inheritance','vision'],light:['camera','photos','color'],
  sound:['instruments','music','cables'],energy:['bulb','batteries','solar'],
  math:['zero','maps','games'],computing:['qr','errors','search']
};
for(const category of Object.keys(topics) as Category[]){
  topics[category].forEach((slug,i)=>catalog['journey-'+slug]={category,level:(['middle','high','advanced'] as const)[i]});
}
export const journeyMeta=(id:string)=>Object.hasOwn(catalog,id)?catalog[id]:undefined;
export const experiments:Record<ExperimentId,{tour:string;concept:string;title:[string,string]}>={
  plates:{tour:'journey-continents',concept:'plate-tectonics',title:['Moving plates','板块的运动']},
  eclipse:{tour:'journey-eclipses',concept:'eclipse-geometry',title:['Eclipse shadows','日食的影子']},
  inheritance:{tour:'journey-inheritance',concept:'mendelian-genetics',title:['Patterns of inheritance','遗传规律']},
  pinhole:{tour:'journey-camera',concept:'pinhole',title:['Pinhole camera','小孔相机']},
  timbre:{tour:'journey-instruments',concept:'timbre',title:['Mixing harmonics','混合谐波']},
  solar:{tour:'journey-solar',concept:'photovoltaic-cells',title:['Tilting a solar panel','太阳能板的倾角']},
  projection:{tour:'journey-maps',concept:'map-projections',title:['Projecting the globe','地球的平面投影']},
  errors:{tour:'journey-errors',concept:'error-correction',title:['Correcting bit errors','纠正比特错误']}
};
export const experimentIds=Object.keys(experiments) as ExperimentId[];
export const experimentAt=(concept:string)=>experimentIds.find(id=>experiments[id].concept===concept);
export function readingMinutes(t:Tour,zh:boolean){
  const prose=t.steps.map(s=>s.narration).join(' ');
  // Estimate guided reading plus a short pause to locate each discovery.
  const minutes=zh?prose.replace(/\s/g,'').length/240:prose.trim().split(/\s+/).length/140;
  return Math.max(1,Math.ceil(minutes+t.steps.length*0.12));
}
export function matchesJourney(id:string,minutes:number,searchText:string,f:LibraryFilter){
  const info=journeyMeta(id);
  const band=minutes<=3?'short':minutes<=4?'medium':'long';
  return !!info&&(!f.level||info.level===f.level)&&(!f.category||info.category===f.category)
    &&(!f.duration||f.duration===band)&&f.keyword.trim().toLowerCase().split(/\s+/).every(word=>searchText.toLowerCase().includes(word));
}
