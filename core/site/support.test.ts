import { expect, it } from 'vitest';
import { supportConfig } from './support';
it('defaults to absent solicitation; requires all owner decisions and exact allowed HTTPS endpoint', () => {
  expect(supportConfig({})).toBeUndefined();
  const approved = {
    VALVIA_SUPPORT_OWNER_APPROVED: '1',
    VALVIA_SUPPORT_RECIPIENT_APPROVED: '1',
    VALVIA_SUPPORT_URL_VERIFIED: '1',
    VALVIA_SUPPORT_PROVIDER: 'Stripe',
    VALVIA_SUPPORT_URL: 'https://buy.stripe.com/TestOnly',
  };
  expect(supportConfig(approved)).toEqual({ provider: 'Stripe', href: 'https://buy.stripe.com/TestOnly' });
  expect(supportConfig({ ...approved, VALVIA_SUPPORT_RECIPIENT_APPROVED: '0' })).toBeUndefined();
  for (const url of [
    'http://buy.stripe.com/TestOnly',
    'https://buy.stripe.com.evil.example/TestOnly',
    'https://buy.stripe.com/TestOnly?state=xyz',
    'https://a@buy.stripe.com/TestOnly',
    'https://buy.stripe.com/TestOnly#fragment',
    'invalid',
  ])
    expect(supportConfig({ ...approved, VALVIA_SUPPORT_URL: url })).toBeUndefined();
  expect(
    supportConfig({
      ...approved,
      VALVIA_SUPPORT_PROVIDER: 'PayPal',
      VALVIA_SUPPORT_URL: 'https://www.paypal.com/donate?hosted_button_id=TestOnly',
    }),
  ).toEqual({ provider: 'PayPal', href: 'https://www.paypal.com/donate?hosted_button_id=TestOnly' });
});
