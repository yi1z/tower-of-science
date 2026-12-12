import assert from 'node:assert/strict';
import test from 'node:test';
import {
  populationModel, detectionModel, tipCurrent, compressionModel, imageWidth, imageHeight
} from '../src/lifeLightModels';

test('equilibrium has no peaks and complete cycles preserve the Lotka–Volterra invariant', () => {
  const equilibrium = populationModel(40, 16);
  assert.equal(equilibrium.peaks, null);
  assert(equilibrium.samples.every(({n,p}) => n === 40 && p === 16));

  const invariant = (n:number, p:number) => .008*n - .32*Math.log(n) + .025*p - .4*Math.log(p);
  for (const [prey,predators] of [[10,2],[100,40],[55,10],[70,16],[40,17],[10,40],[100,2]]) {
    const {samples,peaks} = populationModel(prey,predators);
    assert(peaks && peaks.lag > 0);
    assert.equal(peaks.lag,peaks.predators-peaks.prey);
    assert.equal(samples[0].n,prey);
    assert.equal(samples[0].p,predators);
    for (const {n,p} of samples) {
      assert(n > 0 && p > 0);
      assert(Math.abs(invariant(n,p) - invariant(prey,predators)) < 1e-6);
    }
    const closest = (time:number) => samples.reduce((a,b) =>
      Math.abs(a.time-time) < Math.abs(b.time-time) ? a : b);
    assert(Math.abs(closest(peaks.prey).n - Math.max(...samples.map(s=>s.n))) < 0.05);
    assert(Math.abs(closest(peaks.predators).p - Math.max(...samples.map(s=>s.p))) < 0.05);
  }
  assert.equal(populationModel(70,16).peaks?.prey, 0);
  assert.equal(populationModel(55,10).peaks?.lag.toFixed(2), '3.49');
});

test('threshold trades false alarms for misses while the underlying scores stay fixed', () => {
  const start = detectionModel(0), end = detectionModel(100), middle = detectionModel(50);
  assert.equal(start.miss, 0);
  assert.equal(end.falseAlarm, 0);
  assert(Math.abs(start.falseAlarm-1) < 1e-12);
  assert(Math.abs(end.miss-1) < 1e-12);
  assert(Math.abs(middle.falseAlarm-middle.miss) < 1e-12);
  for (let i = 1; i <= 100; i++) {
    assert(detectionModel(i).falseAlarm < detectionModel(i-1).falseAlarm);
    assert(detectionModel(i).miss > detectionModel(i-1).miss);
  }
});

test('constant-height scanning resolves five sites and attenuation is exponential everywhere', () => {
  const currents = Array.from({length:101}, (_, position) => tipCurrent(.5,position));
  assert.deepEqual(currents.flatMap((n,i) => n > currents[i-1] && n > currents[i+1] ? [i] : []),[10,30,50,70,90]);
  assert.equal(currents[50],100);
  for (let pos = 0; pos <= 100; pos++) {
    assert(Math.abs(tipCurrent(.6,pos) / currents[pos] - Math.exp(-2)) < 1e-12);
    assert(tipCurrent(.3,pos) > currents[pos] && currents[pos] > tipCurrent(.8,pos));
  }
});

test('coarser quantization removes detail terms and changes reconstructed brightness', () => {
  const images = new Set<string>();
  for (const scene of [0,1,2]) {
    const fine = compressionModel(1,scene), normal = compressionModel(8,scene), coarse = compressionModel(64,scene);
    images.add(fine.source.join(','));
    assert.deepEqual(fine.source, coarse.source);
    assert.equal(fine.source.length, imageWidth*imageHeight);
    assert(fine.error < 1 && normal.error > fine.error && coarse.error > normal.error);
    assert(fine.details > normal.details && normal.details > coarse.details);
    assert(coarse.output.every(v => Number.isInteger(v) && v >= 0 && v <= 255));
    const error = coarse.source.reduce((sum,v,i)=>sum+Math.abs(v-coarse.output[i]),0)/coarse.source.length;
    assert.equal(coarse.error,error);
    assert.deepEqual(coarse,compressionModel(64,scene));
  }
  assert.equal(images.size,3);
});
