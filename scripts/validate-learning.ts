import {sourceDigest} from '../src/i18n/validate';
import {guideCollections, type LearningGuides} from '../src/learning';
import {atlas} from '../src/data/atlas';
import reviewed from '../src/data/learning-guides/review.json';

export function validateLearningGuides(parts: LearningGuides[] = guideCollections,
 concepts = atlas.concepts.map(c => c.id), sources = atlas.sources.map(s => s.id),
 digests: Record<string, string> = reviewed) {
 const errors: string[] = [];
 const ids = new Set(concepts), citations = new Set(sources);
 const guides: LearningGuides = {};
 for (const part of parts) for (const [target, guide] of Object.entries(part)) {
  if (guides[target]) errors.push('Duplicate learning guide: ' + target);
  guides[target] = guide;
  if (!ids.has(target)) errors.push('Unknown guide target: ' + target);
  if (sourceDigest(guide) !== digests[target]) errors.push('Unreviewed learning guide translation: ' + target);
  if (!Array.isArray(guide.essential) || Boolean(guide.essential.length) === Boolean(guide.startingPoint))
   errors.push('Choose essentials or a starting point: ' + target);
  const seen = new Set<string>();
  const goals = new Map<string, string>();
  for (const link of guide.optional ?? []) {
   if (!link.goal?.trim() || !/[\u3400-\u9fff]/u.test(link.goalZh ?? '')) errors.push('Missing localized learning goal: ' + target);
   if (goals.has(link.goal) && goals.get(link.goal) !== link.goalZh) errors.push('Inconsistent localized learning goal: ' + target);
   goals.set(link.goal, link.goalZh);
  }
  for (const link of [...(guide.essential ?? []), ...(guide.optional ?? [])]) {
   const label = target + ' → ' + link.id;
   if (!ids.has(link.id)) errors.push('Unknown prerequisite: ' + label);
   if (link.id === target || seen.has(link.id)) errors.push('Self or duplicate prerequisite: ' + label);
   seen.add(link.id);
   if (!link.reason?.trim() || !/[\u3400-\u9fff]/u.test(link.zh ?? '')) errors.push('Missing bilingual rationale: ' + label);
   if (!link.sourceIds?.length || link.sourceIds.some(id => !citations.has(id))) errors.push('Missing learning source: ' + label);
  }
 }
 for (const id of concepts) if (!guides[id]) errors.push('Missing learning guide: ' + id);
 for (const id of Object.keys(digests)) if (!guides[id]) errors.push('Unexpected guide review: ' + id);
 const done = new Set<string>(), active = new Set<string>();
 function visit(id: string) {
  if (active.has(id)) { errors.push('Learning cycle: ' + [...active, id].join(' → ')); return; }
  if (done.has(id) || !guides[id]) return;
  active.add(id);
  for (const link of [...(guides[id].essential ?? []), ...(guides[id].optional ?? [])]) visit(link.id);
  active.delete(id);
  done.add(id);
 }
 for (const id of concepts) visit(id);
 return errors;
}
