import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {controls} from '../src/experiments';
import {experimentIds, experiments} from '../src/journeys';
import {defaultState, parseState, serializeState, type ViewState} from '../src/state';
import {destination, lab, returnToParent, section, stop, strata, tower} from '../src/strataNavigation';
import {arrival, nextState, readExperience, saveExperience} from '../src/viewNavigation';

const camera = atlas.tours.find(t => t.id === 'journey-camera')!;
const map: ViewState = {
  ...defaultState, view:'strata', locale:'zh-CN', concept:'telescope', network:'direct',
  filters:{level:'middle', category:'light', duration:'short', keyword:'光 & camera'},
  branches:['methods-instruments'], disciplines:['methods'], relations:['foundation']
};
const reload = (state: ViewState) => parseState(serializeState(state));

test('both experiences name their view explicitly while still reading classic Tower and Index links', () => {
  for (const screen of ['map','index','pillars','labs','about'] as const) {
    const state = {...map, ...section(screen)};
    assert.equal(destination(reload(state)), screen);
    assert.deepEqual(reload(state), state);
  }
  for (const view of ['tower','list'] as const) {
    const hash = '#lang=en&concept=telescope' + (view === 'list' ? '&view=list' : '');
    const classic = parseState(hash);
    assert.equal(classic.screen, '');
    assert.equal(classic.view, view);
    assert.equal(serializeState(classic), '#lang=en&concept=telescope&view='+view);
    assert.deepEqual(reload(classic),classic);
  }
  assert.equal(destination(parseState('#view=strata')), 'map');
  assert.equal(destination(parseState('#view=strata&screen=constructor')), 'map');
  assert.equal(destination(parseState('#view=strata&tour=journey-camera&step=1')), 'story');
});

test('opening a concept from a directory and closing it returns to that STRATA directory', () => {
  for (const screen of ['index','pillars'] as const) {
    const directory = {...map, ...section(screen)};
    const reading = reload({...directory, article:'pinhole'});
    assert.equal(destination(reading), 'article');
    assert.deepEqual({...reading, ...returnToParent(reading)}, directory);
  }
});

test('a stop clears overlays, clamps to the journey and leaves map and library filters intact', () => {
  const previous: ViewState = {...map, screen:'labs', experiment:'pinhole', article:'pinhole',
    concept:'pinhole', settings:[31,2], library:true, trace:'ancestors'};
  for (const path of atlas.tours) {
    for (const n of [-1, 1, path.steps.length]) {
      const step = n < 0 ? 0 : Math.min(n, path.steps.length - 1);
      const current = reload({...previous, ...stop(path,n)});
      assert.equal(destination(current), 'story');
      assert.deepEqual(current, {...map, tour:path.id, step, concept:path.steps[step].conceptId});
    }
  }
});

test('exploring the map during a journey preserves a resumable stop', () => {
  const story = {...map, ...stop(camera,1)};
  const exploring = reload({...story, ...section('map','telescope')});
  assert.equal(destination(exploring), 'map');
  assert.equal(exploring.concept, 'telescope');
  assert.equal(exploring.tour, camera.id);
  assert.equal(exploring.step, 1);
  assert.deepEqual({...exploring, ...stop(camera,exploring.step)}, story);
  const library = {...story, ...returnToParent(story,camera)};
  assert.equal(destination(library), 'library');
  assert.deepEqual({...library, ...returnToParent(library,camera)}, story);
});

test('a shared lab opened from related reading returns through the article to the original journey stop', () => {
  const story = {...map, ...stop(camera,0)};
  const article = {...story, article:'pinhole'};
  const shared = reload({...article, ...lab(article,'pinhole',atlas.tours), settings:[31,2]});
  assert.equal(destination(shared), 'experiment');
  assert.equal(shared.concept, 'pinhole');
  assert.deepEqual(shared.settings, [31,2]);
  const reading = {...shared, ...returnToParent(shared,camera)};
  assert.equal(destination(reading), 'article');
  assert.deepEqual(reading, article);
  assert.deepEqual({...reading, ...returnToParent(reading,camera)}, story);
});

test('each laboratory opens directly or at its associated journey stop according to its origin', () => {
  const library = {...map, library:true};
  const directory = {...map, ...section('labs')};
  for (const id of experimentIds) {
    const model = experiments[id];
    const standalone = reload({...directory, ...lab(directory,id,atlas.tours)});
    assert.equal(destination(standalone), 'experiment');
    assert.deepEqual(standalone.settings, controls[id].map(c => c[2]));
    assert.equal(standalone.tour, '');
    assert.equal(destination({...standalone, ...returnToParent(standalone)}), 'labs');
    const lesson = reload({...library, ...lab(library,id,atlas.tours)});
    const path = atlas.tours.find(t => t.id === model.tour)!;
    assert.equal(lesson.tour, model.tour);
    assert.equal(path.steps[lesson.step].conceptId, model.concept);
    assert.equal(lesson.concept, model.concept);
    assert.equal(destination({...lesson, ...returnToParent(lesson,path)}), 'story');
  }
});

test('switching to Tower keeps a matching stop or pauses it during an unrelated lab', () => {
  const story = {...map, ...stop(camera,1)};
  const matched = {...story, ...lab(story,'pinhole',atlas.tours), settings:[31,2]};
  const classic = reload({...matched, ...tower(matched,camera)});
  assert.deepEqual(classic, {...matched, view:'tower'});
  const away = {...story, ...section('labs')};
  const standalone = {...away, ...lab(away,'solar',atlas.tours), settings:[48,32]};
  const switched = reload({...standalone, ...tower(standalone,camera)});
  assert.deepEqual(switched, {...standalone, view:'tower'});
  assert.equal(destination(switched),'experiment');
  const directory=nextState(switched,returnToParent(switched,camera));
  assert.equal(destination(directory),'labs');
  assert.equal(directory.step,1);
  assert.equal(directory.tour,camera.id);
  const resumed=nextState(directory,stop(camera,directory.step));
  assert.deepEqual(resumed,{...story,view:'tower'});
  assert.deepEqual(nextState(resumed,strata(resumed)),story);
});

test('only home visits ask or use the browser preference, including with blocked storage',()=>{
  assert.equal(arrival('','en').choosing,true);
  assert.equal(arrival('#lang=zh-CN','en').choosing,true);
  assert.equal(arrival('','en','strata').state.view,'strata');
  assert.equal(arrival('','en','tower').choosing,false);
  assert.equal(arrival('#lang=en&concept=telescope','en','strata').state.view,'tower');
  assert.equal(arrival('#library=1','en','strata').state.view,'tower');
  assert.equal(arrival('#view=strata&screen=labs','en','tower').state.view,'strata');
  assert.equal(arrival('#view=tower','en').choosing,false);
  assert.equal(arrival('#view=list','en','strata').state.view,'list');
  // The Node test environment has no window or storage.
  assert.doesNotThrow(()=>saveExperience('strata'));
  assert.equal(readExperience(),undefined);
});

test('every directory, its search and the selected idea survive switches and reloads',()=>{
  for(const screen of ['map','index','pillars','labs','about'] as const){
    const reading={...map,...section(screen),indexSearch:'光 & lens',pillarSearch:'atom'};
    const classic=reload(nextState(reading,tower(reading)));
    assert.equal(classic.view,screen==='index'?'list':'tower');
    assert.equal(destination(classic),screen);
    assert.deepEqual(reload(nextState(classic,strata(classic))),reading);
  }
});

test('a preview is independent of the paused story and survives switching and sharing',()=>{
  const preview=atlas.tours.find(t=>t.id!==camera.id)!;
  const paused=nextState(nextState(map,stop(camera,1)),section('map','telescope'));
  const library=nextState(paused,{library:true,previewTour:preview.id});
  const classic=reload(nextState(library,tower(library,camera)));
  assert.equal(classic.previewTour,preview.id);
  assert.deepEqual(reload(nextState(classic,strata(classic))),library);
  assert.deepEqual(nextState(library,returnToParent(library,camera)),{...paused,previewTour:preview.id});
  assert.equal(nextState(library,stop(preview,0)).previewTour,'');
  assert.equal(parseState('#view=tower&library=1&preview=missing').previewTour,'');
});

test('leaving Labs in the Tower index keeps the same directory on the next switch',()=>{
  const labs=parseState('#view=list&screen=labs&indexSearch=star');
  const index=nextState(labs,returnToParent(labs));
  const switched=reload(nextState(index,strata(index)));
  assert.equal(destination(switched),'index');
  assert.equal(switched.indexSearch,'star');
});

test('an active lab keeps its exact settings, directory and paused stop for every model',()=>{
  const paused=nextState(nextState(map,stop(camera,1)),section('labs'));
  for(const id of experimentIds){
    const settings=controls[id].map(([min,max,initial])=>initial===min?max:min);
    const active={...nextState(paused,lab(paused,id,atlas.tours)),settings};
    const classic=reload(nextState(active,tower(active,camera)));
    assert.equal(classic.concept,experiments[id].concept);
    assert.deepEqual(classic.settings,settings);
    assert.deepEqual(reload(nextState(classic,strata(classic))),active);
    assert.equal(destination(nextState(classic,returnToParent(classic,camera))),'labs');
  }
});

test('filtered groups keep their exact members across views and clear on a new focus or filter',()=>{
  const ids=atlas.relationships.filter(e=>e.source==='probability'&&e.type==='foundation').map(e=>e.id);
  assert.ok(ids.length>2);
  for(const selectedLinks of [ids.slice(0,1),ids]){
    const selection:ViewState={...map,concept:'probability',disciplines:[],branches:[],selectedLinks};
    const switched=reload(nextState(selection,tower(selection)));
    assert.deepEqual(reload(nextState(switched,strata(switched))),selection);
    assert.deepEqual(nextState(switched,{concept:'telescope'}).selectedLinks,[]);
    assert.deepEqual(nextState(switched,{relations:[]}).selectedLinks,[]);
  }
  assert.deepEqual(parseState('#selected=invalid,'+ids[0]+','+ids[0]).selectedLinks,[ids[0]]);
  const located:ViewState={...map,concept:'',mapField:'methods',mapBranch:'methods-instruments'};
  assert.deepEqual(reload(located),located);
  assert.equal(nextState(located,{concept:'pinhole'}).mapBranch,'');
});
