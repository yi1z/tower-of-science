import foundations from './foundations.json';
import physical from './physical.json';
import lifeEarth from './life-earth.json';
import spaceComputing from './space-computing.json';
import expansionSystems from './expansion-systems.json';
import expansionPhysical from './expansion-physical.json';
import expansionLife from './expansion-life.json';
import learningStatistics from './learning-statistics.json';
import learningDisciplines from './learning-disciplines.json';
import foundationSources from './learning-guides/foundations-sources.json';
import physicalSources from './learning-guides/physical-sources.json';
import tours from './tours.json';
import type { Atlas, Collection, Tour } from '../types';
const parts = [foundations,physical,lifeEarth,spaceComputing,expansionSystems,expansionPhysical,expansionLife,learningStatistics,learningDisciplines] as Collection[];
export const atlas:Atlas = {
 version:'2.2.0', reviewedAt:'2026-11-26',
 concepts:parts.flatMap(p=>p.concepts), relationships:parts.flatMap(p=>p.relationships),
 sources:[...parts.flatMap(p=>p.sources),...foundationSources,...physicalSources], tours:tours as Tour[]
};
