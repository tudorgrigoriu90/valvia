import { createHash } from 'node:crypto';
import { contactEmail } from './report';

type Env = Readonly<Record<string, string | undefined>>;
export interface InsightsConfig {
  mode: 'active' | 'retired';
  operator: string;
  processor: string;
  contact: string;
  notice: string;
  site: string;
  origin: string;
  revision: string;
  misses: boolean;
}

export function privacyContact(env: Env) {
  return contactEmail({ VALVIA_CONTACT_EMAIL: env.VALVIA_PRIVACY_EMAIL });
}
function required(env: Env, key: string) {
  const value = env[key]?.trim();
  if (!value || value.length > 1800 || /[<>]/.test(value)) throw new Error('Review the public setting ' + key);
  return value;
}
function origin(env: Env, key: string) {
  const raw = required(env, key);
  const url = new URL(raw);
  if (
    url.origin !== raw ||
    url.protocol !== 'https:' ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(url.hostname) ||
    url.port ||
    url.hostname.endsWith('.')
  )
    throw new Error('Expected an HTTPS origin for ' + key);
  return raw;
}

// Private builds cannot inherit a production collection configuration. The former
// beacon variables are never read. No flag by itself is sufficient to activate.
export function analyticsConfig(env: Env): InsightsConfig | undefined {
  if (
    env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1' ||
    env.VALVIA_DRAFT_RELEASE_REHEARSAL === '1' ||
    env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1'
  )
    return;
  const mode = env.VALVIA_INSIGHTS_MODE;
  if (!mode || mode === 'off') return;
  if (mode !== 'active' && mode !== 'retired') throw new Error('Unrecognised Insights release mode');
  const contact = privacyContact(env);
  if (!contact) throw new Error('Supply a confirmed private mailbox in VALVIA_PRIVACY_EMAIL');
  const operator = required(env, 'VALVIA_INSIGHTS_OPERATOR');
  const processor = required(env, 'VALVIA_INSIGHTS_PROCESSOR');
  const notice = required(env, 'VALVIA_INSIGHTS_NOTICE');
  const site = origin(env, 'VALVIA_SITE');
  const receiver = origin(env, 'VALVIA_INSIGHTS_ORIGIN');
  if (receiver === site) throw new Error('Use a dedicated collector origin');
  const wording = env.VALVIA_INSIGHTS_MISSES ?? 'off';
  if (!['off', 'reviewed-v1'].includes(wording)) throw new Error('Review VALVIA_INSIGHTS_MISSES');
  const misses = wording === 'reviewed-v1';
  const production = site === 'https://valvia-echo.se' && receiver === 'https://counts.valvia-echo.se';
  const synthetic = site === 'https://fixture.invalid' && receiver === 'https://insights.invalid';
  if (misses && !production && !synthetic) throw new Error('Unapproved search wording origin pair');
  const version = required(env, 'VALVIA_INSIGHTS_REVISION');
  if (!/^[1-9]\d{0,7}$/.test(version) || (mode === 'active' && env.VALVIA_INSIGHTS_APPROVAL !== 'reviewed-v1'))
    throw new Error('Check the Insights revision and release approval');
  // Settled zero-result searches expand the previous explicitly submitted scope.
  // Require a new consent revision so an earlier grant is never reused.
  if (mode === 'active' && misses && Number(version) < 2) throw new Error('Review the new Insights consent revision');
  // One public version for the whole release. No browser or user input.
  const revision =
    'v1-' +
    createHash('sha256')
      .update(JSON.stringify([operator, processor, notice, site, receiver, contact, version, wording]))
      .digest('hex')
      .slice(0, 20);
  return { mode, operator, processor, contact, notice, site, origin: receiver, revision, misses };
}

export function contentSecurityPolicy(config: InsightsConfig | undefined): string {
  const collector = config?.mode === 'active' ? ' ' + config.origin : '';
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self'${collector}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}
