import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from '../src/data/atlas';
import discoveries from '../src/data/discoveries.json';
import {chineseAtlas, searchLocalizedConcepts} from '../src/i18n/content';
import {learningGuides, studyOrder} from '../src/learning';
import {controls, experimentIds, type ExperimentId} from '../src/experiments';
import {
  categories, levels, journeyMeta, matchesJourney, readingMinutes, emptyLibrary,
  experimentAt, experiments, type Category, type Level, type LibraryFilter
} from '../src/journeys';
import {defaultState, parseState, serializeState, type ViewState} from '../src/state';

const articles: Record<string, string> = {
  'ice-density': 'Ice structure and density',
  'seismic-waves': 'Seismic P and S waves',
  'seismic-tomography': 'Seismic tomography',
  'eclipse-geometry': 'Eclipse geometry',
  'heart-rhythm': 'The rhythm of the heart',
  'retina': 'How the retina detects light',
  'visual-cortex': 'The visual cortex',
  'pinhole': 'Pinhole image formation',
  'digital-image-sensors': 'Digital image sensors',
  'color-reconstruction': 'Reconstructing color from sensor data',
  'lossy-compression': 'Lossy image compression',
  'timbre': 'Timbre and harmonics',
  'microphones': 'Microphones',
  'digital-audio': 'Digital audio encoding',
  'optical-fibers': 'Optical fibers for communication',
  'resistive-heating': 'Resistive heating',
  'incandescent-lamp': 'Incandescent lamps',
  'photovoltaic-cells': 'Photovoltaic cells',
  'map-projections': 'Map projections and distortion',
  'qr-codes': 'QR codes',
  'reed-solomon': 'Reed–Solomon error correction',
  'pagerank': 'PageRank and web search',
};

test('all 22 new articles can be found, studied and reached from a journey in both languages', () => {
  assert.deepEqual(new Set(discoveries.concepts.map(c => c.id)), new Set(Object.keys(articles)));
  const linked = new Set(atlas.relationships.flatMap(e => [e.source, e.target]));
  for (const [id, title] of Object.entries(articles)) {
    assert(linked.has(id), id);
    assert(learningGuides[id], id);
    assert.equal(studyOrder(id).at(-1), id);
    for (const edition of [atlas, chineseAtlas]) {
      const article = edition.concepts.find(c => c.id === id);
      assert(article, id);
      if (edition === atlas) assert.equal(article.title, title);
      for (const field of ['title', 'problem', 'development', 'historicalSetting', 'limitations', 'example'] as const) {
        assert(article[field], id + '.' + field);
        if (edition === chineseAtlas) assert.match(article[field]!, /\p{Script=Han}/u);
      }
      assert(article.representation?.sourceIds.length, id);
      assert(edition.tours.some(t => t.id.startsWith('journey-') && t.steps.some(s => s.conceptId === id)), id);
      for (const locale of ['en', 'zh-CN'] as const)
        assert(searchLocalizedConcepts(article.title, locale).some(c => c.id === id), article.title);
    }
  }
});

// Each row follows middle school, high school, then advanced.
const pathTopics: Record<Category, [string, string, string]> = {
  earth: ['ice', 'continents', 'interior'],
  space: ['eclipses', 'exoplanets', 'expansion'],
  life: ['heartbeat', 'inheritance', 'vision'],
  light: ['camera', 'photos', 'color'],
  sound: ['instruments', 'music', 'cables'],
  energy: ['bulb', 'batteries', 'solar'],
  math: ['zero', 'maps', 'games'],
  computing: ['qr', 'errors', 'search']
};

test('the first 24 levelled paths cover each level once in each category, and all 58 have searchable metadata', () => {
  const audiences: Level[] = ['middle', 'high', 'advanced'];
  assert.equal(Object.keys(categories).length, 8);
  assert.deepEqual(new Set(Object.keys(levels)), new Set(audiences));
  for (const [category, topics] of Object.entries(pathTopics)) {
    topics.forEach((slug, i) => {
      const id = 'journey-' + slug;
      assert.deepEqual(journeyMeta(id), {category, level: audiences[i]}, id);
      const en = atlas.tours.find(t => t.id === id);
      const zh = chineseAtlas.tours.find(t => t.id === id);
      assert(en && zh, id);
      assert.match(en.title, /[A-Za-z]/);
      assert.match(zh.title, /\p{Script=Han}/u);
      assert.deepEqual(zh.steps.map(s => s.conceptId), en.steps.map(s => s.conceptId), id);
    });
  }
  for (const edition of [atlas, chineseAtlas]) {
    assert.equal(edition.tours.length, 58);
    assert.equal(new Set(edition.tours.map(t => t.title)).size, edition.tours.length);
    for (const path of edition.tours) {
      const minutes = readingMinutes(path, edition === chineseAtlas);
      assert(Number.isInteger(minutes) && minutes > 0, path.id);
      assert(matchesJourney(path.id, minutes, path.title, emptyLibrary), path.id);
    }
  }
});

test('the four filters combine and survive library and article links without losing multilingual text', () => {
  const id = 'journey-camera';
  const text = 'How does a camera work? 小孔成像 + light & imaging';
  const filters: LibraryFilter = {category:'light', level:'middle', keyword:'  CAMera   小孔 + & ', duration:'short'};
  const matches = (patch: Partial<LibraryFilter>, minutes = 3) =>
    matchesJourney(id, minutes, text, {...filters, ...patch});
  assert(matches({}));
  assert(!matches({category:'earth'}));
  assert(!matches({level:'high'}));
  assert(!matches({keyword:'camera missing'}));
  assert(!matches({}, 4));
  assert(matches({duration:'medium'}, 4));
  assert(!matches({duration:'medium'}, 5));
  assert(matches({duration:'long'}, 5));
  assert(!matchesJourney('constructor', 3, text, emptyLibrary));
  for (const overlay of [{library:true}, {article:'pinhole', concept:'pinhole'}]) {
    const state: ViewState = {...defaultState, ...overlay, view:'strata', network:'direct', filters};
    assert.deepEqual(parseState(serializeState(state)), state);
  }
  const malformed = parseState('#category=constructor&level=college&duration=fast&q=usable&network=bad');
  assert.deepEqual(malformed.filters, {...emptyLibrary, keyword:'usable'});
  assert.equal(malformed.network, 'network');
});

// Before the rewrite, URLs identified a stop by journey ID and its zero-based index.
const originalStops: Record<string, string> = {
  'numbers-to-computation': 'counting arithmetic positional-notation zero-placeholder zero-number algorithms binary-numbers boolean-algebra mathematical-logic turing-machine halting-problem quantum-computing',
  'geometry-to-spacetime': 'geometry deductive-proof euclidean-geometry analytic-geometry calculus differential-geometry non-euclidean-geometry tensor-calculus special-relativity general-relativity black-holes',
  'motion-to-quantum-fields': 'measurement inertia classical-mechanics thermodynamics electromagnetism blackbody-quanta quantum-mechanics quantum-field-theory quantum-electrodynamics gauge-theory renormalization-group standard-model',
  'atoms-to-living-systems': 'atomism atomic-theory chemical-structure chemical-bonding microscope cell-observation cell-theory mendelian-genetics chromosome-theory dna-as-genetic-material dna-structure molecular-biology',
  'observation-to-modern-cosmology': 'sky-cycles geocentrism heliocentrism kepler-laws telescope stellar-parallax period-luminosity cosmic-expansion big-bang cosmic-microwave-background dark-energy lcdm',
  'probability-to-learning-and-decisions': 'probability bayes-theorem bayesian-networks causal-inference information-theory machine-learning deep-learning expected-utility game-theory nash-equilibrium prospect-theory behavioral-economics',
  'neural-networks-to-transformers': 'neural-networks machine-learning backpropagation sequence-recurrent-networks long-short-term-memory sequence-to-sequence attention-mechanisms transformers',
  'materials-bend-break-strengthen': 'elasticity crystal-lattices phase-diagrams point-defects dislocations grain-boundaries precipitation-hardening hall-petch fracture-mechanics composite-materials',
  'learning-from-noisy-evidence': 'probability statistical-sampling design-of-experiments randomized-trials confidence-intervals principal-component-analysis missing-data-mechanisms bootstrap-resampling meta-analysis reproducible-research',
  'predicting-earths-climate': 'measurement greenhouse-effect radiative-transfer numerical-weather-prediction climate-modeling ice-albedo-feedback carbon-silicate-cycle earth-system-science climate-tipping-elements uncertainty-quantification',
};

test('all 109 original stop links still land on the same concept in the original tower', () => {
  let count = 0;
  for (const [tour, ordered] of Object.entries(originalStops)) {
    for (const [step, concept] of ordered.split(' ').entries()) {
      count++;
      for (const locale of ['en', 'zh-CN'] as const) {
        const hash = `#lang=${locale}&concept=${concept}&tour=${tour}&step=${step}`;
        const state = parseState(hash);
        assert.deepEqual(state, {...defaultState, locale, concept, tour, step, view:'tower'});
        const edition = locale === 'en' ? atlas : chineseAtlas;
        const path = edition.tours.find(t => t.id === state.tour);
        assert.equal(path?.steps[state.step]?.conceptId, state.concept, hash);
        const switched = {...state, view:'strata' as const};
        assert.deepEqual(parseState(serializeState(switched)), switched);
      }
    }
  }
  assert.equal(count, 109);
});

const customSettings: Record<ExperimentId, number[]> = {
  pinhole:[43, 2], plates:[1, 31], eclipse:[-27], inheritance:[2, 0],
  timbre:[67, 39, 0], solar:[13, 47], projection:[2, 54], errors:[83],
  groundwater:[2,9], buoyancy:[1030,1], stars:[74,-21], transit:[5,40],
  populations:[75,30], detection:[66], tunneling:[63,23], compression:[26,2],
  doppler:[-27,700], audio:[5,2], bending:[2,18], heating:[14],
  coastline:[2], trials:[1000,47982], classifier:[139], ranking:[14]
};

test('each category has a shareable experiment at a real stop with its own settings in either display', () => {
  const covered = new Set<Category>();
  for (const experiment of experimentIds) {
    const {tour, concept} = experiments[experiment];
    const path = atlas.tours.find(t => t.id === tour);
    const meta = journeyMeta(tour);
    assert(path && meta, tour);
    covered.add(meta.category);
    const step = path.steps.findIndex(s => s.conceptId === concept);
    assert(step >= 0, experiment);
    assert.equal(experimentAt(concept), experiment);
    const settings = customSettings[experiment];
    for (const view of ['tower','strata'] as const) for (const locale of ['en','zh-CN'] as const) {
      const state = {...defaultState, locale, view, tour, concept, step, experiment, settings};
      const hash = serializeState(state);
      const params = new URLSearchParams(hash.slice(1));
      assert.equal(params.get('experiment'), experiment);
      assert.equal(params.get('settings'), settings.join(','));
      assert.deepEqual(parseState(hash), state);
    }
  }
  assert.deepEqual(covered, new Set(Object.keys(categories)));
});

test('malformed experiment links keep the valid lesson and recover individual controls independently', () => {
  for (const id of experimentIds) {
    const {tour, concept} = experiments[id];
    const step = atlas.tours.find(t => t.id === tour)!.steps.findIndex(s => s.conceptId === concept);
    const lesson = {...defaultState, view:'strata' as const, tour, concept, step};
    const hash = serializeState(lesson);
    const lab = hash + '&experiment=' + id;
    const defaults = controls[id].map(([, , initial]) => initial);
    assert.deepEqual(parseState(lab), {...lesson, experiment:id, settings:defaults});
    for (let i = 0; i < defaults.length; i++) {
      const expected = [...customSettings[id]];
      expected[i] = defaults[i];
      for (const invalid of ['', 'NaN', 'Infinity', '2.5', '-999', '999999']) {
        const bad = customSettings[id].map((v, k) => k === i ? invalid : String(v));
        assert.deepEqual(parseState(lab + '&settings=' + bad.join(',')), {...lesson, experiment:id, settings:expected});
      }
    }
    assert.deepEqual(parseState(hash + '&experiment=constructor&settings=1'), lesson);
    assert.deepEqual(parseState('#concept=geometry&experiment=' + id + '&settings=1'), {...defaultState, concept:'geometry'});
  }
});
