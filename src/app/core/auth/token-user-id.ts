/**
 * The user id inside the token. The backend signs `{ id }` into the JWT, whose middle part is
 * base64url-encoded JSON. It is only read to name things saved in this browser (the token is
 * not checked here: only the API can do that), so a broken token just gives null.
 */
export function tokenUserId(token: string | null): string | null {
  const payload = token?.split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const id: unknown = (JSON.parse(json) as Record<string, unknown>)['id'];
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}
