// Read-only semantic diagnostics for the currently pinned staged projection.
// Local identifier spelling and checked asset addresses are not clinical facts.
// No broad replacement of content, member names, global names, or string data.
// The only allowed non-equivalent instructions are explicit reviewed baseline
// staging substitutions. Unknown modules or generated shapes stay unclassified.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parse } from 'espree';
import { analyze } from 'eslint-scope';
import { fileManifest } from './manifest.mjs';
import { regularFile } from './local-paths.mjs';

const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const sha = (text) => createHash('sha256').update(text).digest('hex');
const logical = (p) => p.replace(/\.[A-Za-z0-9_-]{8}\.js$/, '.js');
const modulePaths = (manifest) => manifest.files.filter((f) => /^_astro\/[^/]+\.[A-Za-z0-9_-]{8}\.js$/.test(f.path));
function moduleMap(manifest) {
  const out = new Map();
  for (const f of modulePaths(manifest)) {
    const name = logical(f.path);
    need(!out.has(name), 'ambiguous module identity');
    out.set(name, f);
  }
  return out;
}
function addresses(map) {
  const out = new Map();
  for (const [logicalName, file] of map) {
    out.set('./' + basename(file.path), './' + basename(logicalName));
    out.set(file.path, logicalName);
    out.set('/' + file.path, '/' + logicalName);
  }
  return out;
}
function read(root, file) {
  const bytes = readFileSync(regularFile(root, file.path));
  need(sha(bytes) === file.sha256, 'module changed after manifest verification');
  return bytes.toString('utf8');
}
function parseModule(text) {
  return parse(text, { ecmaVersion: 'latest', sourceType: 'module', range: true });
}
function renameMap(ast) {
  const analysis = analyze(ast, { ecmaVersion: 2024, sourceType: 'module', ignoreEval: false, optimistic: false });
  const vars = analysis.scopes
    .flatMap((sc) => sc.variables)
    .filter((v) => v.identifiers.length)
    .sort((a, b) => a.identifiers[0].range[0] - b.identifiers[0].range[0]);
  const names = new Map();
  for (const [i, v] of vars.entries()) {
    const name = '<lexical-binding:' + i + '>';
    for (const id of v.identifiers) names.set(id, name);
    for (const ref of v.references) names.set(ref.identifier, name);
  }
  return names;
}
function importName(node, moduleAddress, production) {
  const imported = node.imported.name;
  if (moduleAddress === './base-path.js') {
    if ((production && imported === 'n') || (!production && imported === 't')) return 'withBase';
    if (production && imported === 't') return 'normalizeBase';
    throw new Error('unrecognized base-path export binding');
  }
  return imported;
}
function normalizeAddress(node, out, paths) {
  if (node.type === 'Literal' && typeof node.value === 'string' && paths.has(node.value)) {
    out.value = paths.get(node.value);
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0 && paths.has(node.quasis[0].value.cooked)) {
    const address = paths.get(node.quasis[0].value.cooked);
    out.quasis[0].value = { raw: address, cooked: address };
  }
}
function preserveNames(node, out, names, paths, production, parent) {
  switch (node.type) {
    case 'Identifier':
      if (names.has(node)) out.name = names.get(node);
      break;
    case 'Property':
      if (node.shorthand) {
        out.shorthand = false;
        out.key.name = node.key.name;
      }
      break;
    case 'ImportSpecifier':
      out.imported.name = importName(node, paths.get(parent.source.value) ?? parent.source.value, production);
      break;
    case 'ExportSpecifier':
      out.exported.name = node.exported.name;
      break;
    default:
      break;
  }
}
function cleanNode(node, names, paths, production, parent) {
  if (Array.isArray(node)) return node.map((item) => cleanNode(item, names, paths, production, parent));
  if (node === null || typeof node !== 'object') return node;
  // Dynamic code can observe lexical spelling, so do not equate it.
  need(
    node.type !== 'Identifier' || !['eval', 'Function'].includes(node.name),
    'dynamic code requires independent review',
  );
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (['start', 'end', 'range', 'loc'].includes(k) || (k === 'raw' && node.type === 'Literal')) continue;
    out[k] = cleanNode(v, names, paths, production, node);
  }
  preserveNames(node, out, names, paths, production, parent);
  normalizeAddress(node, out, paths);
  return out;
}
export function canonicalModule(text, paths = new Map(), production = true, discard = []) {
  const ast = parseModule(text);
  ast.body = ast.body.filter((_, idx) => !discard.includes(idx));
  return JSON.stringify(cleanNode(ast, renameMap(ast), paths, production, null));
}
const allowedOfflineStatements = [
  [0, 'd3faf05aa5b3e8d5873526706cbaaf843a69803ff1411f93394458d87f9738a2'],
  [3, '4b0f55ff1b57f769499ec2d90a979e7159604bda81a80e1d2417531c35564df1'],
  [4, 'e55c040a5d5665b33eb0dc5e03415a89b9b8c3bc781dfadea55c16eb8010bded'],
  [5, '478983360e1831bb77d2d5564374078ddc4655bacfca3b312f4967476cc75176'],
];
function exactRemove(text, old, replacement = '') {
  need(text.split(old).length === 2, 'reviewed module substitution no longer exact');
  return text.replace(old, replacement);
}
function preparedPair(name, a, b) {
  let discard = [];
  let kind = 'module addresses and local bindings only';
  if (name === '_astro/Base.astro_astro_type_script_index_0_lang.js') {
    const ast = parseModule(a);
    for (const [index, hash] of allowedOfflineStatements)
      need(
        ast.body[index] && sha(a.slice(...ast.body[index].range)) === hash,
        'offline statements differ from independently reviewed baseline',
      );
    discard = allowedOfflineStatements.map((x) => x[0]);
    kind = 'exact offline registration/indicator removal';
  } else if (name === '_astro/base-path.js') {
    a = exactRemove(a, 'export{t as n,e as t};', 'export{t as withBase};');
    b = exactRemove(b, 'export{t};', 'export{t as withBase};');
    kind = 'withBase equivalent; offline-only export removed';
  } else if (name === '_astro/ApprovedAtlasPage.astro_astro_type_script_index_0_lang.js') {
    b = exactRemove(b, ',t?r.dataset.stageMethodId=t.id:delete r.dataset.stageMethodId');
    kind = 'explicit current method ID annotation';
  } else if (name === '_astro/illustration.js') {
    b = exactRemove(b, ' data-stage-frame-id="${u(r.art[t].id)}"');
    b = exactRemove(b, ' data-stage-panel-id="${u(i.id)}"');
    b = exactRemove(b, ',`data-stage-frame-id`,`data-stage-panel-id`');
    kind = 'explicit frame/panel IDs and sanitizer allowlist';
  }
  return { a, b, discard, kind };
}
export function compareModules({ productionRoot, stagingRoot, expectedProduction, expectedStaging }) {
  const aFile = fileManifest(productionRoot),
    bFile = fileManifest(stagingRoot);
  need(aFile.digest === expectedProduction && bFile.digest === expectedStaging, 'projection tree binding differs');
  const a = moduleMap(aFile),
    b = moduleMap(bFile),
    aAddresses = addresses(a),
    bAddresses = addresses(b);
  const report = {
    production: aFile.digest,
    staging: bFile.digest,
    identical: 0,
    classified: [],
    productionOnly: [],
    stageOnly: [],
    unclassified: [],
    publicationEligible: false,
    independentParityVerified: false,
  };
  for (const [name, file] of a) {
    const other = b.get(name);
    if (!other) {
      report.productionOnly.push(file.path);
      continue;
    }
    if (file.sha256 === other.sha256) {
      report.identical++;
      continue;
    }
    try {
      const pair = preparedPair(name, read(productionRoot, file), read(stagingRoot, other));
      const canonicalA = canonicalModule(pair.a, aAddresses, true, pair.discard),
        canonicalB = canonicalModule(pair.b, bAddresses, false);
      if (canonicalA !== canonicalB) {
        report.unclassified.push(name);
        continue;
      }
      report.classified.push({
        productionPath: file.path,
        stagingPath: other.path,
        kind: pair.kind,
        semanticSha256: sha(canonicalA),
      });
    } catch {
      report.unclassified.push(name);
    }
  }
  for (const [name, file] of b) if (!a.has(name)) report.stageOnly.push(file.path);
  return report;
}
