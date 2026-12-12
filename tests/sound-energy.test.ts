import test from 'node:test';
import assert from 'node:assert/strict';
import {audioModel, heatingModel, paperModel, sampleRate, samplesPerCycle, sirenModel} from '../src/soundEnergyModels';

function near(actual:number, expected:number) {
  assert(Math.abs(actual-expected) < 1e-10, `${actual} should equal ${expected}`);
}

test('approach shortens the wavelength toward a stationary observer, recession lengthens it', () => {
  near(sirenModel(0,500).heard,500);
  near(sirenModel(30,500).wavelength,0.626);
  near(sirenModel(-30,500).wavelength,0.746);
  for (const frequency of [200,500,900]) {
    let previous = 0;
    for (let speed=-80; speed<=80; speed++) {
      const {wavelength,heard} = sirenModel(speed,frequency);
      near(wavelength*heard,343);
      assert(heard>previous);
      previous = heard;
    }
  }
});

test('bit depth changes amplitude resolution while preserving the original samples and their timing', () => {
  for (const wave of [0,1,2]) {
    const oneBit = audioModel(1,wave);
    assert.deepEqual(new Set(oneBit.stored),new Set([-1,1]));
    near(sampleRate/oneBit.original.length,220);
    for (let bits=1; bits<=12; bits++) {
      const {levels,original,stored,rms} = audioModel(bits,wave);
      assert.equal(levels,2**bits);
      assert.equal(stored.length,samplesPerCycle);
      assert.deepEqual(original,oneBit.original);
      const errors = stored.map((s,i) => {
        const level = (s+1)*(levels-1)/2;
        near(level,Math.round(level));
        assert(Math.abs(s-original[i])<=1/(levels-1)+1e-12);
        return s-original[i];
      });
      near(rms,Math.hypot(...errors)/Math.sqrt(errors.length));
    }
    assert(audioModel(12,wave).rms<oneBit.rms/1000);
  }
});

test('folding increases bending stiffness at equal paper area, while doubling the load doubles sag', () => {
  const flat = paperModel(0,8), shallow = paperModel(1,8), deep = paperModel(2,8);
  near(flat.inertia,24*0.4**3/12);
  near(flat.sag,1.103625);
  near(deep.inertia,24*0.4*(1.2**2+0.4**2*0.99)/12);
  assert(flat.sag>shallow.sag && shallow.sag>deep.sag);
  for (const profile of [0,1,2]) {
    near(paperModel(profile,20).sag,2*paperModel(profile,10).sag);
    const {sag,inertia} = paperModel(profile,8);
    near(sag*inertia,flat.sag*flat.inertia);
  }
});

test('at five ohms, doubling current quadruples heating power and energy over ten seconds', () => {
  assert.deepEqual(heatingModel(0),{current:0,watts:0,joules:0});
  assert.deepEqual(heatingModel(5),{current:0.5,watts:1.25,joules:12.5});
  assert.deepEqual(heatingModel(20),{current:2,watts:20,joules:200});
  for (let tenths=1; tenths<=10; tenths++) {
    const {watts,joules} = heatingModel(tenths);
    near(joules,watts*10);
    near(heatingModel(tenths*2).watts,watts*4);
  }
});
