import { publicPayload } from '../../core/interactions/registry';
import { INTERACTION_RECORDS, INTERACTION_SOURCES } from '../../core/interactions/records';
import { getContent } from './content';
export function interactionPayload() {
  const { bundle } = getContent();
  return publicPayload(
    INTERACTION_RECORDS,
    INTERACTION_SOURCES,
    new Map([...bundle.parameters].map(([id, p]) => [id, p.abbreviation ?? p.name])),
  );
}
