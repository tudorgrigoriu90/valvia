/** The prosthetic valve catalogue (CH-80) for the build: the topic that holds the catalogue block and every page below it. */
import type { LoadedTopic } from '../../core/content/types';
import {
  buildCatalogue,
  cataloguePages,
  type CataloguePage,
  type CataloguePosition,
} from '../../core/prosthetics/catalogue';
import { getContent } from './content';

export interface CatalogueSite {
  topic: LoadedTopic;
  /** Site-relative path of the catalogue topic, e.g. 'prosthetic-valves-and-valve-interventions/…/'. */
  basePath: string;
  positions: CataloguePosition[];
  pages: CataloguePage[];
}

let cache: CatalogueSite | null | undefined;

export function getCatalogue(): CatalogueSite | null {
  if (cache !== undefined) return cache;
  const { bundle, navigation } = getContent();
  const topic = [...bundle.topics.values()].find((t) =>
    (t.blocks ?? []).some((b) => b.type === 'prosthetic-catalogue'),
  );
  if (topic === undefined || !navigation.isVisible(topic.id)) {
    cache = null;
    return cache;
  }
  const positions = buildCatalogue([...bundle.prosthetics.values()]);
  cache = { topic, basePath: navigation.urlPath(topic.id), positions, pages: cataloguePages(positions) };
  return cache;
}

export const cataloguePath = (catalogue: CatalogueSite, segments: readonly string[]): string =>
  `${catalogue.basePath}${segments.map((s) => `${s}/`).join('')}`;
