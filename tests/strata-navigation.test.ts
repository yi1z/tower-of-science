import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {controls} from '../src/experiments';
import {experimentIds, experiments} from '../src/journeys';
import {defaultState, parseState, serializeState, type ViewState} from '../src/state';
import {destination, lab, returnToParent, section, stop, tower} from '../src/strataNavigation';

const camera = atlas.tours.find(t => t.id === 'journey-camera')!;
const map: ViewState = {
  ...defaultState, view:'strata', locale:'zh-CN', concept:'telescope', network:'direct',
  filters:{level:'middle', category:'light', duration:'short', keyword:'光 & camera'},
  branches:['methods-instruments'], disciplines:['methods'], relations:['foundation']
};
const reload = (state: ViewState) => parseState(serializeState(state));

test('STRATA screens survive a refresh without changing the classic Tower or Index URL format', () => {
  for (const screen of ['map','index','pillars','labs','about'] as const) {
    const state = {...map, ...section(screen)};
    assert.equal(destination(reload(state)), screen);
    assert.deepEqual(reload(state), state);
  }
  for (const view of ['tower','list'] as const) {
    const hash = '#lang=en&concept=telescope' + (view === 'list' ? '&view=list' : '');
    const classic = parseState(hash + '&screen=labs');
    assert.equal(classic.screen, '');
    assert.equal(classic.view, view);
    assert.equal(serializeState({...classic, screen:'index'}), hash);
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

test('switching to Tower keeps a matching stop or opens an unrelated experiment independently', () => {
  const story = {...map, ...stop(camera,1)};
  const matched = {...story, ...lab(story,'pinhole',atlas.tours), settings:[31,2]};
  const classic = reload({...matched, ...tower(matched,camera)});
  assert.deepEqual(classic, {...matched, view:'tower'});
  const away = {...story, ...section('labs')};
  const standalone = {...away, ...lab(away,'solar',atlas.tours), settings:[48,32]};
  const switched = reload({...standalone, ...tower(standalone,camera)});
  assert.deepEqual(switched, {...standalone, view:'tower', screen:'', tour:'', step:0});
});
