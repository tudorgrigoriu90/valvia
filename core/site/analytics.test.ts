import { describe, it, expect } from 'vitest';
import { analyticsConfig, contentSecurityPolicy } from './analytics';
const config = {
  VALVIA_SITE: 'https://public.invalid',
  VALVIA_INSIGHTS_ORIGIN: 'https://collector.invalid',
  VALVIA_INSIGHTS_OPERATOR: 'Test operator',
  VALVIA_INSIGHTS_PROCESSOR: 'Example processor',
  VALVIA_PRIVACY_EMAIL: 'privacy@example.invalid',
  VALVIA_INSIGHTS_NOTICE: 'Synthetic release policy',
  VALVIA_INSIGHTS_REVISION: '1',
  VALVIA_INSIGHTS_MODE: 'active',
  VALVIA_INSIGHTS_APPROVAL: 'reviewed-v1',
};
describe('Insights release boundaries', () => {
  it('ignores both legacy switches and leaves all network sources local', () => {
    for (const env of [{}, { VALVIA_CF_BEACON_TOKEN: 'token', VALVIA_GOATCOUNTER: 'legacy' }]) {
      expect(analyticsConfig(env)).toBeUndefined();
      const policy = contentSecurityPolicy(analyticsConfig(env));
      expect(policy).toContain("connect-src 'self';");
      expect(policy).not.toContain('https://');
    }
  });
  it('fails incomplete or malformed enabled configurations', () => {
    for (const key of Object.keys(config)) {
      if (key !== 'VALVIA_INSIGHTS_MODE') expect(() => analyticsConfig({ ...config, [key]: '' })).toThrow();
    }
    for (const value of [
      'https://public.invalid',
      'https://collector.invalid/',
      'https://user@collector.invalid',
      'https://collector.invalid?bad',
      'http://collector.invalid',
      'https://collector.invalid/submit',
      'https://collector.invalid; img-src *',
    ]) {
      expect(() => analyticsConfig({ ...config, VALVIA_INSIGHTS_ORIGIN: value })).toThrow();
    }
    expect(() => analyticsConfig({ ...config, VALVIA_INSIGHTS_MODE: 'on' })).toThrow();
  });
  it('authorises only fetch and binds approval to the public purpose and recipient', () => {
    const base = analyticsConfig(config);
    expect(base?.revision).toMatch(/^v1-[0-9a-f]{20}$/);
    const policy = contentSecurityPolicy(base);
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval';");
    expect(policy).toContain("img-src 'self' data:;");
    expect(policy).toContain("connect-src 'self' https://collector.invalid;");
    for (const key of ['VALVIA_INSIGHTS_PROCESSOR', 'VALVIA_INSIGHTS_NOTICE', 'VALVIA_INSIGHTS_REVISION']) {
      expect(analyticsConfig({ ...config, [key]: '2' })?.revision).not.toBe(base?.revision);
    }
  });
  it('protects disabled, retired, rehearsal and private builds', () => {
    for (const flag of [
      'VALVIA_ATLAS_PRIVATE_PREVIEW',
      'VALVIA_DRAFT_RELEASE_CANDIDATE',
      'VALVIA_DRAFT_RELEASE_REHEARSAL',
    ])
      expect(analyticsConfig({ ...config, [flag]: '1' })).toBeUndefined();
    const retired = analyticsConfig({ ...config, VALVIA_INSIGHTS_MODE: 'retired' });
    expect(retired?.operator).toBe(config.VALVIA_INSIGHTS_OPERATOR);
    expect(contentSecurityPolicy(retired)).not.toContain('https://');
  });
});

describe('optional unsuccessful text', () => {
  const mode = {
    ...config,
    VALVIA_SITE: 'https://valvia-echo.se',
    VALVIA_INSIGHTS_ORIGIN: 'https://counts.valvia-echo.se',
    VALVIA_INSIGHTS_MISSES: 'reviewed-v1',
    VALVIA_INSIGHTS_REVISION: '2',
  };
  it('pins real and synthetic origins and changes the permission version', () => {
    const active = analyticsConfig(mode);
    expect(active?.misses).toBe(true);
    expect(() => analyticsConfig({ ...mode, VALVIA_INSIGHTS_REVISION: '1' })).toThrow();
    expect(analyticsConfig({ ...mode, VALVIA_INSIGHTS_MISSES: 'off' })?.revision).not.toBe(active?.revision);
    expect(analyticsConfig({ ...mode, VALVIA_INSIGHTS_MODE: 'off' })).toBeUndefined();
    expect(() => analyticsConfig({ ...mode, VALVIA_INSIGHTS_ORIGIN: 'https://insights.valvia-echo.se' })).toThrow();
    expect(() => analyticsConfig({ ...mode, VALVIA_INSIGHTS_MISSES: 'true' })).toThrow();
    const local = {
      ...mode,
      VALVIA_SITE: 'https://fixture.invalid',
      VALVIA_INSIGHTS_ORIGIN: 'https://insights.invalid',
    };
    expect(analyticsConfig(local)?.misses).toBe(true);
  });
});
