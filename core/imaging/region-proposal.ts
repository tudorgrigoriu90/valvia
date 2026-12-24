import type { ViewBox } from './artwork';
import type { Point } from './geometry';
/** A clinician's proposed region is authoring input, never a reviewed annotation. */
export interface RegionProposal {
  schemaVersion: 2;
  frame: string;
  renderSha256: string;
  structure: string;
  term: string;
  visibility: 'visible' | 'partial' | 'absent';
  polygon: Point[];
  anchor?: Point;
  leader?: Point;
  level: 'essential' | 'detail';
  priority: number;
  tolerance: number;
  confidence: 'high' | 'uncertain';
  quizEligible: false;
  status: 'unreviewed';
}
export function inViewBox(p: Point, bounds: ViewBox) {
  const [x, y, w, h] = bounds;
  return Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= x && p.y >= y && p.x <= x + w && p.y <= y + h;
}
export function polygonArea(points: readonly Point[]) {
  return Math.abs(
    points.reduce((sum, p, i) => {
      const next = points[(i + 1) % points.length];
      return next ? sum + p.x * next.y - p.y * next.x : sum;
    }, 0) / 2,
  );
}
export function createRegionProposal(
  props: Omit<RegionProposal, 'schemaVersion' | 'status' | 'quizEligible'>,
  bounds: ViewBox,
): RegionProposal {
  if (
    !/^\d{2}[A-H]$/.test(props.frame) ||
    !/^[a-f0-9]{64}$/.test(props.renderSha256) ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(props.structure) ||
    props.structure.length > 100 ||
    !props.term.trim() ||
    props.term.length > 120 ||
    !['visible', 'partial', 'absent'].includes(props.visibility) ||
    !['essential', 'detail'].includes(props.level) ||
    !['high', 'uncertain'].includes(props.confidence) ||
    !Number.isInteger(props.priority) ||
    props.priority < 0 ||
    props.priority > 100 ||
    !Number.isFinite(props.tolerance) ||
    props.tolerance < 0 ||
    props.tolerance > Math.min(bounds[2], bounds[3])
  )
    throw new Error('Invalid exact region proposal metadata');
  if (props.visibility === 'absent') {
    if (props.polygon.length || props.anchor || props.leader || props.tolerance !== 0)
      throw new Error('Absent structure cannot have proposed hit geometry');
  } else if (
    props.polygon.length < 3 ||
    polygonArea(props.polygon) <= 0 ||
    props.polygon.some((p) => !inViewBox(p, bounds)) ||
    !props.anchor ||
    !inViewBox(props.anchor, bounds) ||
    !props.leader ||
    !inViewBox(props.leader, bounds)
  )
    throw new Error(
      'A visible/partial region needs a nondegenerate polygon, anchor and leader within the original viewBox',
    );
  return {
    ...props,
    structure: props.structure,
    term: props.term.trim(),
    schemaVersion: 2,
    status: 'unreviewed',
    quizEligible: false,
  };
}
