import { atlas } from '../src/data/atlas';
import { validateAtlas,validateReleaseCoverage } from '../src/validate';
import { indexGraph, layoutGraph, NODE_WIDTH, NODE_HEIGHT } from '../src/graph';
import {validateTranslations} from '../src/i18n/validate';
import {validateLearningGuides} from './validate-learning';
const errors=[...validateAtlas(atlas),...validateReleaseCoverage(atlas),...validateTranslations(),...validateLearningGuides()];
const layout=layoutGraph(atlas.concepts);
for(let i=0;i<atlas.concepts.length;i++)for(let j=i+1;j<atlas.concepts.length;j++){
 const a=layout.positions.get(atlas.concepts[i].id)!,b=layout.positions.get(atlas.concepts[j].id)!;
 if(a&&b&&Math.abs(a.x-b.x)<NODE_WIDTH&&Math.abs(a.y-b.y)<NODE_HEIGHT)errors.push(`Overlapping nodes: ${atlas.concepts[i].id}, ${atlas.concepts[j].id}`);
}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
else{const index=indexGraph(atlas);console.log(`Validated ${atlas.concepts.length} concepts and bilingual learning guides, ${atlas.relationships.length} historical relationships, ${atlas.sources.length} sources, ${atlas.tours.length} tours, ${index.pillars.length} pillars. Historical routes are chronological and the layout has no overlapping cards. All learning routes are acyclic. Chinese translations have complete coverage and current review digests.`);}
