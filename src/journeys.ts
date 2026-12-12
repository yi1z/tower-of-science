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
const expansion:typeof topics={
  earth:['groundwater','rocks','gyres'],space:['orbit','stars','lensing'],
  life:['trees','immunity','populations'],light:['prism','crystals','atoms'],
  sound:['siren','cancellation','pulse'],energy:['paper','glass','superconductors'],
  math:['diagonal','chaos','coastline'],computing:['instructions','classifier','consensus']
};
for(const batch of [topics,expansion])for(const category of Object.keys(batch) as Category[]){
  batch[category].forEach((slug,i)=>catalog['journey-'+slug]={category,level:(['middle','high','advanced'] as const)[i]});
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
  errors:{tour:'journey-errors',concept:'error-correction',title:['Correcting bit errors','纠正比特错误']},
  groundwater:{tour:'journey-groundwater',concept:'groundwater-flow',title:['Flow through soil','地下水的流动']},
  buoyancy:{tour:'journey-ice',concept:'ice-density',title:['Floating and sinking','浮与沉']},
  stars:{tour:'journey-stars',concept:'hertzsprung-russell',title:['Plotting the stars','在赫罗图上定位恒星']},
  transit:{tour:'journey-exoplanets',concept:'transit-photometry',title:['A dip in starlight','恒星亮度的跌落']},
  populations:{tour:'journey-populations',concept:'predator-prey',title:['Predator and prey cycles','捕食者与猎物的数量周期']},
  detection:{tour:'journey-vision',concept:'signal-detection-theory',title:['Misses and false alarms','漏报与虚警']},
  tunneling:{tour:'journey-atoms',concept:'scanning-tunneling-microscopy',title:['Scanning an atomic surface','扫描原子表面']},
  compression:{tour:'journey-photos',concept:'lossy-compression',title:['Image detail and compression','图像细节与压缩']},
  doppler:{tour:'journey-siren',concept:'doppler-effect',title:['A passing siren','驶过的警笛']},
  audio:{tour:'journey-music',concept:'digital-audio',title:['Bit depth and sound','位深与声音']},
  bending:{tour:'journey-paper',concept:'beam-theory',title:['Folding a paper beam','折纸梁的承载力']},
  heating:{tour:'journey-bulb',concept:'resistive-heating',title:['Heating a resistor','电阻发热']},
  coastline:{tour:'journey-coastline',concept:'fractals',title:['Measuring a coastline','测量海岸线']},
  trials:{tour:'journey-games',concept:'monte-carlo',title:['Rolling a seven','掷出七点']},
  classifier:{tour:'journey-classifier',concept:'decision-trees',title:['Splitting a fruit sample','水果分类']},
  ranking:{tour:'journey-search',concept:'pagerank',title:['How links change rank','链接怎样改变排名']}
};
export const experimentIds=Object.keys(experiments) as ExperimentId[];
export const experimentAt=(concept:string)=>experimentIds.find(id=>experiments[id].concept===concept);
export function labsForTour(tour:Tour){
  return tour.steps.flatMap(({conceptId},step)=>{
    const id=experimentAt(conceptId);
    return id?[{id,step}]:[];
  });
}
export const labCount=(n:number,zh:boolean)=>zh?n+' 个实验':n+(n===1?' lab':' labs');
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
