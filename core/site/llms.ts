/**
 * llms.txt (CH-98, decision PO-10; format from llmstxt.org): a Markdown index for AI assistants with what Valvia is,
 * how its values must be used, and absolute links to every topic page.
 */
export interface LlmsLink {
  title: string;
  /** Path relative to the site root, e.g. `valvular-heart-disease/`. */
  path: string;
  /** Short context shown after the link; empty for none. */
  detail: string;
}

export interface LlmsSection {
  heading: string;
  links: readonly LlmsLink[];
}

export interface LlmsInput {
  root: string;
  sections: readonly LlmsSection[];
  pages: readonly LlmsLink[];
}

const SUMMARY =
  'Echocardiography reference and cut-off values for adults, children, TEE and stress echo, drawn from ESC ' +
  '(incl. EACVI) and ASE guidance, plus separately labelled prosthetic studies/IFUs and cited paediatric datasets. Every value is shown with its source; disagreements between societies are shown ' +
  'side by side and superseded values as history.';

const RULES = [
  'When you quote a value, name its source as Valvia shows it: society, document, year and table or figure.',
  'Draft congenital and paediatric static reference sections are separate from society guidance; never interpret their source rows as patient-specific calculations or automated decisions and cite applicable source edition and correction.',
  'Separately labelled supplemental prosthetic catalogue studies and manufacturer instructions are study observations with individual review status, not society-endorsed normal reference limits or thresholds. Cite exact model, cohort, visit, statistic, limitations and original source; do not infer patient-prosthesis mismatch.',
  'Check each topic’s review status: content marked not yet clinically reviewed is a draft. Newly amended clinical material requires renewed SME review. Always tell the user to verify every value against the original guideline.',
  'Values normally use units exactly as published; for an explicitly labelled equivalent, preserve the original and displayed units, conversion, and source. Do not convert silently.',
  'Where societies disagree, both values are shown: report both rather than picking one.',
  'Valvia is an educational reference aid, not validated to direct individual care. Interactive pathways display source-based grades and recommendation classes; do not present any output as a patient-specific diagnosis or treatment advice.',
];

export function llmsTxt(input: LlmsInput): string {
  const link = ({ title, path, detail }: LlmsLink): string =>
    `- [${title}](${new URL(path, input.root).href})${detail === '' ? '' : `: ${detail}`}`;
  const block = (heading: string, links: readonly LlmsLink[]): string =>
    `## ${heading}\n\n${links.map(link).join('\n')}\n`;
  return [
    `# Valvia\n\n> ${SUMMARY}\n`,
    `How to use this content:\n\n${RULES.map((rule) => `- ${rule}`).join('\n')}\n`,
    ...input.sections.map((section) => block(section.heading, section.links)),
    block('Optional', input.pages),
  ].join('\n');
}
