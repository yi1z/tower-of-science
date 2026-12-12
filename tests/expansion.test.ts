import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {chineseAtlas} from '../src/i18n/content';
import {emptyLibrary,categories,experiments,journeyMeta,labsForTour} from '../src/journeys';
import {journeyCatalog,matchingRoutes} from '../src/journeySearch';
import {controls,experimentIds} from '../src/experiments';
import {defaultState,parseState,serializeState} from '../src/state';
import {lab,returnToParent,stop} from '../src/strataNavigation';
import original from '../src/data/tours.json';
import firstExpansion from '../src/data/new-tours.json';

test('the 34 published routes keep all 317 addresses and the 24 new routes add 192 bilingual stops',()=>{
  const published=[...original,...firstExpansion];
  assert.equal(published.length,34);
  assert.equal(published.flatMap(t=>t.steps).length,317);
  for(const edition of [atlas,chineseAtlas]){
    assert.equal(edition.tours.flatMap(t=>t.steps).length,509);
    edition.tours.forEach((tour,i)=>{
      const en=published[i]??atlas.tours[i];
      assert.equal(tour.id,en.id);
      assert.deepEqual(tour.steps.map(s=>s.conceptId),en.steps.map(s=>s.conceptId));
      if(i>=published.length)assert.equal(new Set(tour.steps.map(s=>s.conceptId)).size,8);
    });
    for(const category of Object.keys(categories)){
      const added=edition.tours.slice(34).filter(t=>journeyMeta(t.id)?.category===category);
      assert.deepEqual(added.map(t=>journeyMeta(t.id)?.level),['middle','high','advanced']);
      const homes=experimentIds.slice(8).map(id=>experiments[id].tour).filter(id=>journeyMeta(id)?.category===category);
      assert.equal(homes.length,2);
      assert.equal(homes.filter(id=>added.some(t=>t.id===id)).length,1);
      assert.equal(homes.filter(id=>published.some(t=>t.id===id)).length,1);
      assert(!experimentIds.slice(0,8).some(id=>homes.includes(experiments[id].tour)));
    }
  }
});

test('every lab preview, including shared concepts, reopens at its own stop after a reload',()=>{
  const planets=atlas.tours.find(t=>t.id==='journey-exoplanets')!;
  assert.deepEqual(labsForTour(planets),[{id:'doppler',step:3},{id:'transit',step:5}]);
  for(const path of atlas.tours){
    const labs=labsForTour(path);
    assert.deepEqual(labs.map(l=>l.step),labs.map(l=>l.step).sort((a,b)=>a-b));
    for(const {id,step} of labs)for(const locale of ['en','zh-CN'] as const)for(const view of ['tower','strata'] as const){
      const library={...defaultState,view,locale,library:true};
      const story={...library,...stop(path,step)};
      const settings=controls[id].map(([,max])=>max);
      const shared=parseState(serializeState({...library,...lab(library,id,atlas.tours,path.id),settings}));
      assert.deepEqual(shared,{...story,experiment:id,settings});
      assert.deepEqual({...shared,...returnToParent(shared,path)},story);
    }
  }
});

test('a title match comes before mentions, and a lab name finds all its journeys across languages',()=>{
  for(const edition of [atlas,chineseAtlas]){
    const catalog=journeyCatalog(edition.tours,edition===chineseAtlas);
    const find=(keyword:string)=>matchingRoutes(catalog,{...emptyLibrary,keyword}).map(r=>r.tour.id);
    assert.equal(find('How long is a coastline')[0],'journey-coastline');
    assert.equal(find('海岸线到底有多长')[0],'journey-coastline');
    for(const title of experiments.doppler.title){
      assert(find(title).includes('journey-exoplanets'));
      assert(find(title).includes('journey-siren'));
    }
  }
});
