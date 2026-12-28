// An inline SVG can paint its calipers and labels before its <image> layers
// have pixels. Decode the actual layers in the mounted drawing, in parallel.
async function decodeLayer(image) {
  if (typeof image.decode === 'function') {
    await image.decode();
    return;
  }
  // Older engines lack SVGImageElement.decode(). Load the same, already
  // validated URL, including when the original load event has already fired.
  const source = image.href?.baseVal || image.getAttribute('href') || image.getAttribute('xlink:href');
  if (!source) throw new Error('Missing image source');
  const copy = image.ownerDocument.createElement('img');
  await new Promise((resolve, reject) => {
    copy.onload = resolve;
    copy.onerror = reject;
    copy.src = source;
  });
  if (typeof copy.decode === 'function') await copy.decode();
}

async function present(svg, layers) {
  svg.setAttribute('aria-busy', 'true');
  svg.style.visibility = 'hidden';
  try {
    await Promise.all(layers.map(decodeLayer));
  } catch {
    // Navigation replaces the whole drawing. A late failure must never
    // remove a newer drawing, its controls, or the other comparison pane.
    if (!svg.isConnected) return;
    const message = svg.ownerDocument.createElement('div');
    message.className = 'ig-image-error';
    message.setAttribute('role', 'status');
    message.textContent = 'Illustration unavailable. Reload to try again.';
    svg.replaceWith(message);
    return;
  }
  svg.removeAttribute('aria-busy');
  svg.style.removeProperty('visibility');
}

// Call synchronously after insertion, before the next paint. Each diagram
// has its own lifetime. Pure vector diagrams need no wait or repaint.
export function presentIllustrations(scope) {
  const drawings = new Map();
  for (const layer of scope.querySelectorAll('svg image')) {
    let svg = layer.ownerSVGElement;
    if (!svg) continue;
    while (svg.ownerSVGElement) svg = svg.ownerSVGElement;
    const layers = drawings.get(svg) ?? [];
    layers.push(layer);
    drawings.set(svg, layers);
  }
  for (const [svg, layers] of drawings) void present(svg, layers);
}

// The seven self-contained layouts can also open directly outside an iframe.
// Run inside their own document so every later radio selection is covered.
const template = globalThis.document?.body;
if (template?.hasAttribute('data-atlas-initial')) {
  presentIllustrations(template);
  template.removeAttribute('data-atlas-initial');
}
