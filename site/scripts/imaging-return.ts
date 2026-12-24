import { validOrigin } from '../../core/imaging/legacy-bindings';
import { withBase } from '../../core/site/base-path';
const container = document.querySelector<HTMLElement>('[data-private-view-return]');
if (container && document.documentElement.dataset.privateAtlasPreview === 'true') {
  const requested = new URLSearchParams(location.search).getAll('fromview');
  const method = container.dataset.privateMethod;
  const frame = requested[0];
  const link = container.querySelector<HTMLAnchorElement>('[data-private-view-return-link]');
  if (requested.length === 1 && frame && method && link && validOrigin(method, frame)) {
    link.href = withBase(
      document.documentElement.dataset.base ?? '/',
      `echo-by-view/tte/${frame.slice(0, 2)}/?frame=${frame}&mode=measure`,
    );
    container.hidden = false;
  }
}
