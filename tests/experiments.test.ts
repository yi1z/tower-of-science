import test from 'node:test';
import assert from 'node:assert/strict';
import {
  controls, decodeTransmission, eclipseAtObserver, experimentIds, isExperimentId,
  normalizeSettings, panelModel, peaCross, pinholeModel, projectedCircle, sentBits, waveAt
} from '../src/experiments';
import {experiments} from '../src/journeys';
import {defaultState, parseState, serializeState} from '../src/state';

test('all eight experiments preserve their integer controls in share links', () => {
  assert.equal(new Set(experimentIds).size, 8);
  assert.deepEqual([...experimentIds].sort(), Object.keys(experiments).sort());
  for (const id of experimentIds) {
    assert(isExperimentId(id));
    const defaults = normalizeSettings(id);
    assert.deepEqual(normalizeSettings(id,[NaN,Infinity,-Infinity]),defaults);
    assert.deepEqual(normalizeSettings(id,[1.1,2.3,2.9]),defaults);
    assert.deepEqual(normalizeSettings(id,controls[id].map(([min])=>min-1)),defaults);
    assert.deepEqual(normalizeSettings(id,controls[id].map(([,max])=>max+1)),defaults);
    for (const slot of [0,1,2] as const) {
      const settings = controls[id].map(control=>control[slot]);
      const state = {...defaultState, experiment:id, settings, concept:experiments[id].concept};
      const hash = serializeState(state);
      const shared = parseState(hash);
      assert.equal(shared.experiment,id);
      assert.deepEqual(shared.settings,settings);
      shared.settings[0]++;
      assert.deepEqual(parseState(hash).settings,settings);
    }
  }
  assert(!isExperimentId('toString'));
  assert(!isExperimentId(undefined));
  assert.deepEqual(normalizeSettings('pinhole',[7,42,17]), [7,1]);
});

test('aperture area sets light, with diffraction and geometric blur at opposite ends', () => {
  const medium = pinholeModel(30);
  assert.equal(medium.light, 1);
  assert.equal(pinholeModel(60).light, 4);
  assert(pinholeModel(5).blur > medium.blur);
  assert(pinholeModel(100).blur > medium.blur);
});

test('observer crosses both shadow edges in either direction', () => {
  for (const sign of [-1,1]) {
    assert.equal(eclipseAtObserver(sign*4), 'total');
    assert.equal(eclipseAtObserver(sign*5), 'partial');
    assert.equal(eclipseAtObserver(sign*31), 'partial');
    assert.equal(eclipseAtObserver(sign*32), 'none');
  }
});

test('one-locus inheritance gives equally probable gamete pairings', () => {
  assert.deepEqual(peaCross(1,1), ['YY','Yy','Yy','yy']);
  assert.deepEqual(peaCross(0,2), ['Yy','Yy','Yy','Yy']);
  assert.equal(peaCross(2,1).filter(pair=>pair==='yy').length,2);
});

test('mixing integral harmonics preserves the fundamental period', () => {
  assert.equal(waveAt(0.25,[0,0,0]),1);
  assert(Math.abs(waveAt(0.25,[0,100,0]))<1e-12);
  assert(Math.abs(waveAt(0.08,[43,71,100])-waveAt(1.08,[43,71,100]))<1e-12);
});

test('direct beam peaks when the panel normal points toward the Sun', () => {
  assert.equal(panelModel(60,30).watts,200);
  assert.equal(panelModel(90,90).watts,0);
  assert.equal(Math.round(panelModel(0,30).watts),100);
});

test('cylindrical projections have distinct area and shape distortion at 60°', () => {
  const [mercator,plate,lambert] = [0,1,2].map(method=>projectedCircle(method,60));
  assert.equal(mercator.horizontal,mercator.vertical);
  assert(Math.abs(mercator.area-4)<1e-12);
  assert(Math.abs(plate.area-2)<1e-12);
  assert(Math.abs(lambert.area-1)<1e-12);
  assert(Math.abs(lambert.horizontal/lambert.vertical-4)<1e-12);
});

test('the Hamming decoder corrects all single flips and illustrates its limit', () => {
  assert.equal(decodeTransmission(0).syndrome,0);
  for (let index=0; index<7; index++) {
    const result = decodeTransmission(1 << index);
    assert.equal(result.syndrome,index+1);
    assert.deepEqual(result.corrected,sentBits);
    assert.equal(result.decoded,'1011');
  }
  assert.equal(decodeTransmission(3).syndrome,3);
  assert.notEqual(decodeTransmission(3).decoded,'1011');
  assert.equal(decodeTransmission(7).syndrome,0);
  assert.notEqual(decodeTransmission(7).decoded,'1011');
});
