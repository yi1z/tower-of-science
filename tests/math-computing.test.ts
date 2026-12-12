import test from 'node:test';
import assert from 'node:assert/strict';
import {diceTrials,pageRanks,splitFruit,surveys} from '../src/mathComputingModels';

test('coastline routes retain all corners and match the ruler at each scale',()=>{
  assert.deepEqual(surveys.map(s=>s.length),[27,36,48]);
  surveys.forEach(({vertices,km},i)=>{
    vertices.forEach(([x,y],j)=>{
      const [u,v]=vertices[(j+1)%vertices.length];
      assert(Math.abs(Math.hypot(u-x,v-y)-km*12*Math.sqrt(3))<1e-8);
      if(i<2)assert.deepEqual(surveys[i+1].vertices[4*j],[x,y]);
    });
  });
});

test('dice runs replay, extend the same stream, and track the exact chance of a seven',()=>{
  const first=diceTrials(100,17);
  assert.deepEqual(first,diceTrials(100,17));
  assert.notDeepEqual(first,diceTrials(100,18));
  assert.deepEqual(diceTrials(2000,17).estimates.slice(0,100),first.estimates);
  assert(first.hits+first.twelves<=100);
  assert.equal(first.estimates.at(-1),first.hits/100);
  assert(Math.abs(diceTrials(100000,99999).hits/100000-1/6)<0.005);
});

test('fruit on the boundary goes into the pear bin and a perfect split is impossible',()=>{
  assert.equal(splitFruit(113).appleBin,3);
  assert.equal(splitFruit(114).appleBin,4);
  assert.equal(splitFruit(130).errors,2);
  assert.equal(splitFruit(150).errors,3);
  assert.equal(splitFruit(150).appleBin-splitFruit(130).appleBin,3);
  assert.equal(Math.min(...Array.from({length:101},(_,i)=>splitFruit(i+80).errors)),2);
});

test('every link pattern conserves probability and the added shortcut changes the winner',()=>{
  for(let mask=0;mask<16;mask++){
    const ranks=pageRanks(mask);
    assert(Math.abs(ranks.reduce((a,b)=>a+b)-1)<1e-10);
    assert(ranks.every(p=>p>0&&p<1));
  }
  assert.deepEqual(pageRanks(0),[.25,.25,.25,.25]);
  const shortcut=pageRanks(1);
  assert.equal(shortcut.indexOf(Math.max(...shortcut)),2);
});
