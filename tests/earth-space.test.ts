import test from 'node:test';
import assert from 'node:assert/strict';
import {buoyancyModel, groundwaterModel, stellarModel, transitModel} from '../src/earthSpaceModels';

test('Darcy flow scales with both gradient and conductivity through a square metre', () => {
  assert.deepEqual(groundwaterModel(1,3), {conductivity:1, litresPerDay:30});
  for (const soil of [0,1,2]) {
    assert.equal(groundwaterModel(soil,6).litresPerDay, 2*groundwaterModel(soil,3).litresPerDay);
  }
  assert.equal(groundwaterModel(0,1).litresPerDay, .01);
  assert.equal(groundwaterModel(2,10).litresPerDay, 10000);
});

test('floating blocks displace their weight, with neutral buoyancy only at equal densities', () => {
  assert.equal(buoyancyModel(917,0).fraction, .917);
  assert(buoyancyModel(917,1).fraction < .917);
  assert.equal(buoyancyModel(1010,0).state, 'sinks');
  assert.equal(buoyancyModel(1010,1).state, 'floats');
  for (const fluid of [0,1]) {
    const {fluidDensity} = buoyancyModel(917,fluid);
    assert.equal(buoyancyModel(fluidDensity,fluid).state, 'suspended');
    assert.equal(buoyancyModel(fluidDensity+1,fluid).fraction, 1);
  }
});

test('stellar radius follows the inverse square of temperature at fixed luminosity', () => {
  const giant = stellarModel(40,20);
  assert.equal(giant.temperature,4000);
  assert.equal(giant.luminosity,100);
  assert(giant.radius > 20 && giant.radius < 21);
  assert.equal(giant.radius, stellarModel(80,20).radius*4);
  assert.equal(giant.radius, stellarModel(40,0).radius*10);
  const dwarf = stellarModel(200,-20);
  assert(dwarf.radius > .008 && dwarf.radius < .009);
  assert(Math.abs(stellarModel(57.72,0).radius - 1) < 1e-12);
});

test('a central transit has a symmetric dip, with partial overlap at the edges', () => {
  assert(Math.abs(transitModel(10,50).blocked - .01) < 1e-12);
  assert.equal(transitModel(20,50).blocked, 4*transitModel(10,50).blocked);
  for (let radius=1; radius<=25; radius++) {
    assert.equal(transitModel(radius,0).blocked,0);
    const {depth,blocked} = transitModel(radius,50);
    assert.equal(blocked,depth);
    const ingress = transitModel(radius,100/6).blocked; // Planet centre exactly on the limb
    assert(ingress > .45*depth && ingress < .5*depth);
    let previous = 0;
    for (let phase=0; phase<=50; phase+=.25) {
      const current = transitModel(radius,phase).blocked;
      assert(current >= previous && current <= depth);
      assert.equal(current, transitModel(radius,100-phase).blocked);
      previous = current;
    }
  }
});
