import foundations from './data/learning-guides/foundations.json';
import statistics from './data/learning-guides/statistics.json';
import natural from './data/learning-guides/natural.json';
import physical from './data/learning-guides/physical.json';
import discoveries from './data/learning-guides/discoveries.json';

export interface LearningLink {
 id: string;
 reason: string;
 zh: string;
 sourceIds: string[];
}
export interface MethodLink extends LearningLink {
 goal: string;
 goalZh: string;
}
export interface LearningGuide {
 essential: LearningLink[];
 optional?: MethodLink[];
 startingPoint?: boolean;
}
export type LearningGuides = Record<string, LearningGuide>;
export const guideCollections: LearningGuides[] = [foundations, statistics, natural, physical, discoveries];
export const learningGuides: LearningGuides = Object.assign({}, ...guideCollections);

// An optional route adds only the chosen method's requirements. Nested options remain choices.
export function studyOrder(target: string, additional: string[] = [], guides = learningGuides): string[] {
 const seen = new Set<string>();
 const ordered: string[] = [];
 function visit(id: string) {
  if (seen.has(id) || !guides[id]) return;
  seen.add(id);
  for (const link of guides[id].essential) visit(link.id);
  ordered.push(id);
 }
 for (const link of guides[target]?.essential ?? []) visit(link.id);
 for (const id of additional) visit(id);
 visit(target);
 return ordered;
}
export function methodGroups(guide: LearningGuide) {
 const groups = new Map<string, MethodLink[]>();
 for (const link of guide.optional ?? []) {
  const group = groups.get(link.goal);
  if (group) group.push(link);
  else groups.set(link.goal, [link]);
 }
 return [...groups.values()];
}
