import { withBase } from '../../core/site/base-path';
const link = document.querySelector<HTMLAnchorElement>('[data-authoring-return]');
if (link && document.documentElement.dataset.privateAtlasPreview === 'true') {
  const args = new URLSearchParams(location.search).getAll('fromview');
  const frame = args[0];
  if (
    args.length === 1 &&
    frame &&
    /^(0[1-9]|[1-3][0-9]|4[0-6])[A-H]$/.test(frame) &&
    link.dataset.allowedFrames?.split(',').includes(frame)
  ) {
    link.href = withBase(
      document.documentElement.dataset.base ?? '/',
      `echo-by-view/tte/${frame.slice(0, 2)}/?frame=${frame}&mode=measure`,
    );
    link.hidden = false;
  }
}
