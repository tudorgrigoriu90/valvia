// Real Google protocol implementation. Never accepts an unsigned client identity.
import { OAuth2Client } from 'google-auth-library';

export const issuer = 'https://accounts.google.com';
export const origin = 'https://staging.valvia-echo.se';
export const callback = origin + '/auth/callback';

export class GoogleProvider {
  #client;
  #id;
  constructor({ clientId, clientSecret }) {
    if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId) || !clientSecret) {
      throw new Error('Invalid staging OAuth credentials');
    }
    this.#id = clientId;
    this.#client = new OAuth2Client(clientId, clientSecret, callback);
  }
  authorization({ state, nonce, challenge }) {
    return this.#client.generateAuthUrl({
      access_type: 'online',
      scope: ['openid', 'email'],
      prompt: 'select_account',
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      redirect_uri: callback,
    });
  }
  async exchange(code, verifier, nonce) {
    const { tokens } = await this.#client.getToken({ code, codeVerifier: verifier, redirect_uri: callback });
    if (!tokens.id_token) throw new Error('Missing Google ID token');
    // The maintained library verifies signature, expiry, issuer, and audience.
    const ticket = await this.#client.verifyIdToken({ idToken: tokens.id_token, audience: this.#id });
    const p = ticket.getPayload();
    if (
      !p ||
      !['accounts.google.com', issuer].includes(p.iss) ||
      p.aud !== this.#id ||
      p.nonce !== nonce ||
      p.email_verified !== true ||
      !/^[a-zA-Z0-9._-]{1,255}$/.test(p.sub ?? '') ||
      typeof p.email !== 'string'
    )
      throw new Error('Google identity validation failed');
    return { issuer, subject: p.sub, email: p.email.toLowerCase() };
  }
}
