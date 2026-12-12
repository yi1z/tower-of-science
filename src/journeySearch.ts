import {presentations} from './i18n/content';
import {categories,levels,experiments,journeyMeta,labsForTour,matchesJourney,readingMinutes,type LibraryFilter} from './journeys';
import type {Tour} from './types';

// Both views search the same bilingual index, including the names of shared labs.
export function journeyCatalog(tours:Tour[],zh:boolean){
  const order=Object.keys(levels);
  return tours.map(tour=>{
    const {level,category}=journeyMeta(tour.id)!;
    const labs=labsForTour(tour);
    const titles:string[]=[];
    const search:string[]=[...levels[level],...categories[category]];
    for(const {id} of labs)search.push(...experiments[id].title);
    for(const {atlas,index} of Object.values(presentations)){
      const path=atlas.tours.find(t=>t.id===tour.id)!;
      titles.push(path.title.toLowerCase());
      search.push(path.title,path.subtitle);
      for(const stop of path.steps){
        const c=index.byId.get(stop.conceptId)!;
        search.push(stop.narration,c.title,...c.aliases,...c.contributors.map(p=>p.name));
      }
    }
    return {tour,level,category,labs,minutes:readingMinutes(tour,zh),titles,text:search.join(' ').toLowerCase()};
  }).sort((a,b)=>order.indexOf(a.level)-order.indexOf(b.level));
}

export function matchingRoutes(routes:ReturnType<typeof journeyCatalog>,filters:LibraryFilter){
  const results=routes.filter(r=>matchesJourney(r.tour.id,r.minutes,r.text,filters));
  const keyword=filters.keyword.trim().toLowerCase();
  if(!keyword)return results;
  const priority=(titles:string[])=>titles.includes(keyword)?2:titles.some(title=>title.includes(keyword))?1:0;
  return results.sort((a,b)=>priority(b.titles)-priority(a.titles));
}
