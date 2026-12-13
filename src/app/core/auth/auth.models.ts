/** What the backend returns on login, kept in the browser between visits. */
export interface Session {
  token: string;
  username: string;
  name: string;
  /** Year the account was created. */
  since: number;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupData {
  name: string;
  username: string;
  email: string;
  password: string;
}

/** Profile changes. `password` is only there when the user sets a new one. */
export interface ProfileUpdate {
  name: string;
  username: string;
  password?: { current: string; next: string };
}

/** localStorage can be edited by hand or hold an older shape, so check it before trusting it. */
export function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate['token'] === 'string' &&
    typeof candidate['username'] === 'string' &&
    typeof candidate['name'] === 'string' &&
    typeof candidate['since'] === 'number'
  );
}
