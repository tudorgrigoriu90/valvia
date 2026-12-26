/**
 * Structured data (CH-97, decision PO-10): schema.org JSON-LD so search engines and AI assistants can tell what a
 * page is (a medical reference page for clinicians), where it sits and which society documents it cites. Emitted
 * as `<script type="application/ld+json">` data blocks, which browsers never execute (the CSP is unchanged).
 */
export interface CitedSource {
  title: string;
  type?: string | undefined;
  issuers: readonly string[];
  year: number;
  journal?: string | undefined;
  doi?: string | undefined;
  url?: string | undefined;
}

export interface Crumb {
  name: string;
  /** Site path including the base, e.g. `/valvia/valves/`. */
  path: string;
}

export interface MedicalWebPageInput {
  /** Scheme and host, e.g. `https://valvia-echo.se`. */
  origin: string;
  /** Site home path including the base, e.g. `/` or `/valvia/`. */
  home: string;
  path: string;
  title: string;
  description: string;
  /** Ancestors, root first, without the page itself. */
  breadcrumbs: readonly Crumb[];
  sources: readonly CitedSource[];
  /** Only for clinically reviewed pages. */
  lastReviewed: string | undefined;
}

const CONTEXT = 'https://schema.org';

export function website(url: string, description: string) {
  return { '@context': CONTEXT, '@type': 'WebSite', name: 'Valvia', url, description, inLanguage: 'en' } as const;
}

function citation(source: CitedSource) {
  const link = source.doi === undefined ? source.url : `https://doi.org/${source.doi}`;
  return {
    '@type': source.type === 'prosthetic-manufacturer-ifu' ? 'TechArticle' : 'ScholarlyArticle',
    name: source.title,
    author: source.issuers.map((name) => ({ '@type': 'Organization', name })),
    datePublished: String(source.year),
    ...(source.journal === undefined ? {} : { isPartOf: { '@type': 'Periodical', name: source.journal } }),
    ...(link === undefined ? {} : { url: link }),
    ...(source.doi === undefined
      ? {}
      : { identifier: { '@type': 'PropertyValue', propertyID: 'DOI', value: source.doi } }),
  };
}

export function medicalWebPage(input: MedicalWebPageInput) {
  const absolute = (path: string): string => new URL(path, input.origin).href;
  const url = absolute(input.path);
  const citations = [
    ...new Map(input.sources.map((s) => [`${s.title}|${String(s.year)}|${s.doi ?? s.url ?? ''}`, s])).values(),
  ];
  const trail = [...input.breadcrumbs, { name: input.title, path: input.path }];
  return {
    '@context': CONTEXT,
    '@graph': [
      {
        '@type': 'MedicalWebPage',
        '@id': url,
        url,
        name: input.title,
        description: input.description,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: 'Valvia', url: absolute(input.home) },
        audience: { '@type': 'MedicalAudience', audienceType: 'Clinician' },
        citation: citations.map(citation),
        ...(input.lastReviewed === undefined ? {} : { lastReviewed: input.lastReviewed }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          item: absolute(crumb.path),
        })),
      },
    ],
  } as const;
}

/** JSON for a script data block: `<`, `>` and `&` are escaped so the text can never close the element. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026');
}
