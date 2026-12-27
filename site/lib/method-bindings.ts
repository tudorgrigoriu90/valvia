import bindings from './method-bindings.json' with { type: 'json' };

/**
 * The keys are live Reference topic/block IDs and rendered row anchors. Each block pins its
 * source edition. A code is a method from the sealed TTE release. A pair joined by + denotes
 * two valid methods for a single row in display order. Lowercase decisions describe known
 * gaps and never create links. Unlisted rows, including newly added ones, remain plain text.
 *
 * The same parameter can change meaning with the block and the occurrence within it.
 * Do not turn this into a parameter-name dictionary.
 */
export const gaps = {
  planes: 'The source uses 2D mass. The illustrated methods use linear dimensions or 3D.',
  'colour-tdi': 'Colour-coded tissue Doppler needs a separate example from pulsed tissue Doppler.',
  stress: 'No exact stress protocol and measurement combination.',
  'nonstandard-flow': 'This criterion calls for confirmation beyond standard Doppler.',
  serial: 'The absolute peak velocity example does not illustrate annual progression.',
  'tricuspid-pht': 'No native tricuspid pressure half-time illustration.',
  duct: 'The illustrated PDA example shows shunt direction without a numerical fraction.',
  age: 'No illustrated method matching this age group.',
  prosthesis: 'No illustrated method matching this prosthesis and measurement.',
  'post-repair': 'No matching illustrated post-repair method for this parameter and technique.',
  'repaired-tof': 'No matching post-repair Tetralogy of Fallot method.',
  protocol: 'An exercise protocol target outside the illustrated image measurements.',
  missing: 'No matching TTE acquisition in this release.',
};
export interface MethodBlock {
  source: string;
  routes: Record<string, string>;
}
// The reviewed occurrence decisions are data, not duplicated executable declarations.
// The production audit validates every source edition, anchor and method against the clinical catalogue.
export const methodBindings: Readonly<Record<string, MethodBlock>> = bindings;
