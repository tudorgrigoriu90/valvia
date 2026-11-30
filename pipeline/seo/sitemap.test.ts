import { describe, expect, it } from 'vitest';
import { indexablePaths, robotsTxt, siteRoot, sitemapXml } from './sitemap';

const page = (robots?: string): string =>
  `<!doctype html><html><head>${robots === undefined ? '' : `<meta name="robots" content="${robots}">`}</head></html>`;

describe('indexablePaths (CH-95, PO-10)', () => {
  it('maps built pages to their directory URL paths, sorted', () => {
    expect(
      indexablePaths([
        ['b/index.html', page()],
        ['index.html', page()],
        ['a/c/index.html', page()],
      ]),
    ).toEqual(['', 'a/c/', 'b/']);
  });

  it('leaves out pages that ask not to be indexed (404, redirect pages) and files that are not HTML', () => {
    expect(
      indexablePaths([
        ['index.html', page()],
        ['404.html', page('noindex')],
        ['old/index.html', `<html><head><meta name="robots" content="noindex, nofollow" /></head></html>`],
        ['sw.js', 'self.addEventListener()'],
        ['pagefind/x.html', page()],
      ]),
    ).toEqual(['']);
  });

  it('keeps a flat HTML file under its own name', () => {
    expect(indexablePaths([['about.html', page()]])).toEqual(['about.html']);
  });
});

describe('siteRoot', () => {
  it('joins the origin and the normalised base path', () => {
    expect(siteRoot({ VALVIA_SITE: 'https://valvia-echo.se', VALVIA_BASE: '/' })).toBe('https://valvia-echo.se/');
    expect(siteRoot({ VALVIA_SITE: 'https://example.org/', VALVIA_BASE: 'valvia' })).toBe(
      'https://example.org/valvia/',
    );
  });

  it('defaults to the GitHub Pages project URL like the Astro config', () => {
    expect(siteRoot({})).toBe('https://tudorgrigoriu90.github.io/valvia/');
  });
});

describe('sitemapXml', () => {
  it('lists absolute URLs in the sitemaps.org format, XML-escaped', () => {
    expect(sitemapXml('https://valvia-echo.se/', ['', 'a/', 'q&a/'])).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://valvia-echo.se/</loc></url>',
        '  <url><loc>https://valvia-echo.se/a/</loc></url>',
        '  <url><loc>https://valvia-echo.se/q&amp;a/</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });
});

describe('robotsTxt', () => {
  it('allows every crawler, AI crawlers included, and points to the sitemap', () => {
    const text = robotsTxt('https://valvia-echo.se/sitemap.xml');
    expect(text).toContain('User-agent: *\nAllow: /\n');
    expect(text).toContain('Sitemap: https://valvia-echo.se/sitemap.xml\n');
    expect(text).not.toContain('Disallow');
  });
});
