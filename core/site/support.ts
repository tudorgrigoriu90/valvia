/** An external hosted payment link is off until all owner decisions and URL verification are recorded. */
export function supportConfig(env: Record<string, string | undefined>): { provider: string; href: string } | undefined {
  if (
    env.VALVIA_SUPPORT_OWNER_APPROVED !== '1' ||
    env.VALVIA_SUPPORT_RECIPIENT_APPROVED !== '1' ||
    env.VALVIA_SUPPORT_URL_VERIFIED !== '1'
  )
    return undefined;
  const provider = env.VALVIA_SUPPORT_PROVIDER;
  try {
    const url = new URL(env.VALVIA_SUPPORT_URL ?? '');
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return undefined;
    if (
      provider === 'Stripe' &&
      url.hostname === 'buy.stripe.com' &&
      /^\/[A-Za-z0-9]+$/.test(url.pathname) &&
      url.search === ''
    )
      return { provider, href: url.href };
    if (
      provider === 'PayPal' &&
      url.hostname === 'www.paypal.com' &&
      url.pathname === '/donate' &&
      url.searchParams.size === 1 &&
      /^[A-Za-z0-9]+$/.test(url.searchParams.get('hosted_button_id') ?? '')
    )
      return { provider, href: url.href };
  } catch {
    /* malformed URL remains disabled */
  }
  return undefined;
}
