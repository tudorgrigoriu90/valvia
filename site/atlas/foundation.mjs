/**
 * Return the complete HTML document for one of the seven existing template entries.
 * Use only sourceHtml from the verified release. It includes inline styles, images
 * and, for S13, a script. Render as a separate document with its own CSS scope.
 * The parent article supplies the title, entry.extra, sources and reference links.
 *
 * The literal pairs below are the complete list of editorial edits. They remove
 * superseded review labels and keep the disclosures, simulated values and figures.
 * A missing or ambiguous match means the original template has changed.
 */
const templates = {
  M01: ['linear', 'edd'],
  M08: ['linear', 'esd'],
  M09: ['linear', 'all'],
  M05: ['tapse'],
  M06: ['inflow'],
  M10: ['volume'],
  S13: ['gls'],
};

const sourceHeading = ['<b>Sources and review status</b>', '<b>Sources</b>'];
const tipHeading = ['<b>Valvia teaching tip · Proposed</b>', '<b>Valvia teaching tip</b>'];
const edits = {
  linear: [sourceHeading, tipHeading],
  tapse: [sourceHeading, tipHeading],
  volume: [sourceHeading, tipHeading],
  gls: [
    sourceHeading,
    [
      'New tracking overlays, timing demonstration and synthetic curves are submitted for clinical review.',
      'The tracking overlays, timing demonstration and synthetic curves are teaching examples.',
    ],
  ],
  inflow: [
    ['<b>Valvia suggestion · For review</b>', '<b>Valvia suggestion</b>'],
    [' &nbsp; · &nbsp; New overlay for review</aside>', '</aside>'],
    ['<summary>Review notes and provenance</summary>', '<summary>Source notes and provenance</summary>'],
    ['a proposed Valvia preference within the society range', 'a Valvia preference within the society range'],
    ['revised schematic beam and colour box for review.', 'schematic beam and colour box.'],
  ],
};

function replaceOnce(source, before, after, code) {
  const pos = source.indexOf(before);
  if (pos < 0 || source.indexOf(before, pos + before.length) !== -1)
    throw new Error('Unexpected foundation template content for ' + code + ' near ' + before);
  return source.slice(0, pos) + after + source.slice(pos + before.length);
}

export function getTemplate(entry, sourceHtml) {
  const code = entry?.code;
  if (!Object.hasOwn(templates, code) || typeof sourceHtml !== 'string')
    throw new Error('Expected a foundation template and a supported entry code');
  const [family, start] = templates[code];
  if (entry.start !== undefined && entry.start !== start) throw new Error('Unexpected initial selection for ' + code);
  let html = sourceHtml;
  for (const [before, after] of edits[family]) html = replaceOnce(html, before, after, code);
  // Reproduce the reviewed PLAX initial choice. M09 opens on the combined ED line.
  if (start && start !== 'all') {
    html = replaceOnce(html, 'id="all" checked>', 'id="all">', code);
    html = replaceOnce(html, 'id="' + start + '">', 'id="' + start + '" checked>', code);
  }
  return html;
}
