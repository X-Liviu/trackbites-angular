import { tokenUserId } from './token-user-id';

/** A token like the API's: the payload is base64url JSON (no "=", "-" and "_" instead of "+" "/"). */
function tokenWith(payload: object): string {
  const base64url = btoa(JSON.stringify(payload))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `header.${base64url}.signature`;
}

describe('tokenUserId', () => {
  it('reads the user id that the API signs into the token', () => {
    expect(tokenUserId(tokenWith({ id: '6b1d', iat: 1 }))).toBe('6b1d');
  });

  it('decodes base64url, not only plain base64', () => {
    // In base64 "~~~" has a "+", which base64url writes as "-" and plain atob() rejects.
    expect(tokenUserId(tokenWith({ id: '~~~' }))).toBe('~~~');
  });

  it.each([null, '', 't', 'a.b.c', tokenWith({ name: 'me' }), tokenWith({ id: 7 })])(
    'gives null for a token without a readable id: %s',
    (token) => {
      expect(tokenUserId(token)).toBeNull();
    },
  );
});
