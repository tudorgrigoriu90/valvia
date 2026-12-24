import { describe, it, expect } from 'vitest';
import { defaultFrame, selectFrame, viewId, type ImagingView } from './views';
const view: ImagingView = {
  id: '01',
  title: 'PLAX',
  window: 'Parasternal',
  frames: [
    {
      id: '01A',
      view: '01',
      title: 'PLAX',
      state: 'End-diastole',
      variant: 'Centred',
      collection: 'Adult',
      baseFrame: '01A',
      sourceSha256: 'x',
      renderSha256: 'y',
      asset: 'y.svg',
      viewBox: [-51, -4, 1260, 888],
      anatomyReview: { status: 'approved', date: '2026-12-24', revision: 'v4' },
      annotationReview: 'unreviewed',
    },
    {
      id: '01B',
      view: '01',
      title: 'PLAX',
      state: 'End-diastole',
      variant: 'Teaching',
      collection: 'Adult',
      baseFrame: '01B',
      sourceSha256: 'x',
      renderSha256: 'y',
      asset: 'y.svg',
      viewBox: [-51, -4, 1260, 888],
      anatomyReview: { status: 'approved', date: '2026-12-24', revision: 'v4' },
      annotationReview: 'unreviewed',
    },
  ],
};
describe('frame navigation', () => {
  it('defaults to Teaching but respects explicit centred view and rejects wrong frame', () => {
    expect(defaultFrame(view)?.id).toBe('01B');
    expect(selectFrame(view, '01A').frame?.id).toBe('01A');
    expect(selectFrame(view, '02A').error).toBeTruthy();
    expect(selectFrame(view, '02A').frame).toBeUndefined();
    expect(selectFrame(view, undefined).frame?.id).toBe('01B');
    expect(defaultFrame({ ...view, frames: [] })).toBeUndefined();
  });
  it('supports four legacy aliases without guessing unknown or wrong population', () => {
    expect(viewId('plax')).toBe('01');
    expect(viewId('la-focused-a4c')).toBe('15');
    expect(viewId('la-focused-a2c')).toBe('16');
    expect(viewId('rv-focused-a4c')).toBe('13');
    expect(viewId('46')).toBe('46');
    expect(viewId('47')).toBeUndefined();
    expect(viewId('pediatric')).toBeUndefined();
  });
});
