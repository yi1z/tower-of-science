import foundations from './foundations.json';
import physical from './physical.json';
import lifeEarth from './life-earth.json';
import spaceComputing from './space-computing.json';
import expansionSystems from './expansion-systems.json';
import expansionPhysical from './expansion-physical.json';
import expansionLife from './expansion-life.json';
import learningStatistics from './learning-statistics.json';
import learningDisciplines from './learning-disciplines.json';
import discoveries from './discoveries.json';
import foundationSources from './learning-guides/foundations-sources.json';
import physicalSources from './learning-guides/physical-sources.json';
import earthSpaceTours from './earth-space-tours.json';
import lifeLightTours from './life-light-tours.json';
import soundEnergyTours from './sound-energy-tours.json';
import mathComputingTours from './math-computing-tours.json';
import newTours from './new-tours.json';
import tours from './tours.json';
import type { Atlas, Collection, Tour } from '../types';
const parts = [foundations,physical,lifeEarth,spaceComputing,expansionSystems,expansionPhysical,expansionLife,learningStatistics,learningDisciplines,discoveries] as Collection[];
export const atlas:Atlas = {
 version:'2.4.0', reviewedAt:'2026-12-12',
 concepts:parts.flatMap(p=>p.concepts), relationships:parts.flatMap(p=>p.relationships),
 sources:[...parts.flatMap(p=>p.sources),...foundationSources,...physicalSources], tours:[...tours,...newTours,...earthSpaceTours,...lifeLightTours,...soundEnergyTours,...mathComputingTours] as Tour[]
};
