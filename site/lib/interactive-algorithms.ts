/**
 * Algorithms shown as an interactive decision tree (CH-112), as `<topic id>#<block id>`. Figure 11 is the
 * proof of concept; migrating another algorithm means adding its key here (no rendering change), and once
 * all are migrated this list can go.
 */
const INTERACTIVE = new Set(['primary-mr-intervention-thresholds#algorithm']);

export function isInteractiveAlgorithm(topicId: string, blockId: string): boolean {
  return INTERACTIVE.has(`${topicId}#${blockId}`);
}
