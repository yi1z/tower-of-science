import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import {chineseAtlas, searchLocalizedConcepts} from '../src/i18n/content';
import {defaultState, parseState, serializeState} from '../src/state';
import statistics from '../src/data/learning-statistics.json';
import disciplines from '../src/data/learning-disciplines.json';
import {learningGuides, methodGroups, studyOrder, type LearningGuides} from '../src/learning';
import {validateLearningGuides} from '../scripts/validate-learning';
import {sourceDigest} from '../src/i18n/validate';

test('the 2.3 edition retains 48 bilingual additions from 2.2 and has 643 reviewed guides', () => {
 const additions = [...statistics.concepts, ...disciplines.concepts];
 assert.equal(atlas.version, '2.3.0');
 assert.equal(atlas.concepts.length, 643);
 assert.equal(Object.keys(learningGuides).length, 643);
 assert.equal(additions.length, 48);
 const counts: Record<string, number> = {};
 for (const c of additions) counts[c.discipline] = (counts[c.discipline] ?? 0) + 1;
 assert.deepEqual(counts, {mathematics:7, methods:9, computing:8, engineering:3, physics:3, chemistry:3, materials:3,
  earth:3, biology:3, astronomy:2, medicine:2, society:2});
 assert.deepEqual(validateLearningGuides(), []);
 const historical = new Set(atlas.relationships.flatMap(e => [e.source, e.target]));
 for (const c of additions) {
  const translation = chineseAtlas.concepts.find(t => t.id === c.id)!;
  assert.match(translation.title, /\p{Script=Han}/u);
  assert(c.example && c.representation?.sourceIds.length && translation.example);
  assert(historical.has(c.id), c.id);
  for (const locale of ['en', 'zh-CN'] as const) {
   for (const title of [c.title, translation.title]) assert(searchLocalizedConcepts(title, locale).some(t => t.id === c.id), title);
   const state = {...defaultState, concept:c.id, locale, display:'formal' as const};
   assert.deepEqual(parseState(serializeState(state)), state);
  }
 }
});

test('classification distinguishes a first reading from Bayesian and gradient-based methods', () => {
 const classification = 'statistical-classification', essentials = studyOrder(classification);
 assert.deepEqual(essentials, ['algorithms','machine-learning','supervised-learning',classification]);
 const groups = methodGroups(learningGuides[classification]);
 const bayesian = groups.find(group => group.some(link => link.id === 'bayesian-inference'))!;
 const fitting = groups.find(group => group.some(link => link.id === 'gradient-descent'))!;
 assert(bayesian.length && fitting.length);
 for (const id of ['bayesian-inference','optimization','multivariable-calculus','gradient-descent'])
  assert(!essentials.includes(id), id);
 const route = studyOrder(classification, fitting.map(link => link.id));
 assert(!route.includes('bayesian-inference'));
 for (const id of ['optimization','multivariable-calculus']) assert(route.indexOf(id) >= 0 && route.indexOf(id) < route.indexOf('gradient-descent'));
 assert.equal(route.at(-1), classification);
 const nearest = studyOrder('nearest-neighbor-classification');
 assert(nearest.includes(classification) && nearest.includes('vector-norms'));
 assert(!nearest.some(id => ['gradient-descent','calculus','multivariable-calculus'].includes(id)));
 assert(studyOrder('cosmic-distance-ladder').includes('stellar-magnitudes'));
 assert(studyOrder('matched-filtering').includes('signal-convolution'));
});

test('readers can find the mathematical preparation using common search terms in either language', () => {
 for (const [id, names] of Object.entries({
  'optimization':['mathematical optimization','数学优化'],
  'multivariable-calculus':['multi variable calculus','多变量微积分'],
  'bayesian-inference':['Bayesian statistics','贝叶斯统计']
 })) for (const name of names) for (const locale of ['en','zh-CN'] as const)
  assert(searchLocalizedConcepts(name,locale).some(c => c.id === id), name);
});

test('every essential study order includes shared foundations once, before the topics that use them', () => {
 for (const target of Object.keys(learningGuides)) {
  const order = studyOrder(target);
  assert.equal(order.at(-1), target);
  assert.equal(order.length, new Set(order).size);
  for (const id of order) for (const link of learningGuides[id].essential)
   assert(order.includes(link.id) && order.indexOf(link.id) < order.indexOf(id), target + ': ' + link.id);
 }
});

test('guide validation catches malformed links, stale review data, missing guides and cycles involving options', () => {
 const link = (id: string) => ({id,reason:'Read this topic first.',zh:'请先学习这个主题。',sourceIds:['source']});
 const fixture: LearningGuides = {
  a:{essential:[link('b')]}, b:{startingPoint:true,essential:[],optional:[{...link('a'),goal:'A method',goalZh:'一种方法'}]},
  c:{essential:[{...link('missing'),zh:'',sourceIds:[]},link('missing')]}
 };
 const reviews = Object.fromEntries(Object.entries(fixture).map(([id, guide]) => [id,sourceDigest(guide)]));
 const errors = validateLearningGuides([fixture, {a:fixture.a}], ['a','b','c','d'], ['source'], {...reviews,c:'stale'});
 for (const message of ['Learning cycle','Duplicate learning guide','Missing learning guide','Missing bilingual rationale','Missing learning source',
  'Unknown prerequisite','duplicate prerequisite','Unreviewed learning guide translation']) assert(errors.some(line => line.includes(message)), message);
});
