/** One order and lifecycle registry for Home's independent native disclosures. */
export const HOME_SECTIONS = [
  {
    key: 'references',
    title: 'References',
    question: 'What are the established reference values and criteria?',
    lifecycle: 'available',
    renderer: 'references',
  },
  {
    key: 'atlas',
    title: 'Measurement Atlas',
    question: 'How should I perform the measurement?',
    lifecycle: 'available',
    renderer: 'atlas',
  },
  {
    key: 'echo-by-view',
    title: 'Echo by View',
    question: 'What can I assess from this view?',
    lifecycle: 'development',
    renderer: 'preview',
  },
  {
    key: 'minimum-dataset',
    title: 'Minimum Dataset',
    question: 'What should I measure and document?',
    lifecycle: 'development',
    renderer: 'preview',
  },
  {
    key: 'echo-pitfalls',
    title: 'Echo Pitfalls',
    question: 'What could compromise measurement accuracy?',
    lifecycle: 'development',
    renderer: 'preview',
  },
  {
    key: 'discordance-navigator',
    title: 'Discordance Navigator',
    question: 'How should I approach conflicting findings?',
    lifecycle: 'development',
    renderer: 'preview',
  },
  {
    key: 'valve-interaction-explorer',
    title: 'Valve Interaction Explorer',
    question: 'How does one valve lesion affect the assessment of another?',
    lifecycle: 'development',
    renderer: 'explorer',
  },
  {
    key: 'multimodality-imaging',
    title: 'Multimodality Imaging',
    question: 'What can other imaging modalities contribute?',
    lifecycle: 'development',
    renderer: 'preview',
  },
  {
    key: 'guideline-time-machine',
    title: 'Guideline Time Machine',
    question: 'What has changed since previous recommendations?',
    lifecycle: 'development',
    renderer: 'preview',
  },
  {
    key: 'about',
    title: 'About Us',
    question: 'Who is behind Valvia, and why did we build it?',
    lifecycle: 'available',
    renderer: 'about',
  },
] as const;
export type HomeKey = (typeof HOME_SECTIONS)[number]['key'];
export type PreviewKey = Extract<(typeof HOME_SECTIONS)[number], { renderer: 'preview' }>['key'];
