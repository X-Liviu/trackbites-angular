import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../api/api-url';
import { isSession, LoginCredentials, Session, SignupData } from './auth.models';

const STORAGE_KEY = 'trackbites.session';

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function storeSession(session: Session | null): void {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); the session then lasts until reload.
  }
}

/**
 * Owns the logged-in session, kept in localStorage so it survives a reload.
 * Data stores derive their state from `token()`, so logging out (or switching user)
 * resets them without extra wiring.
 */
@Service()
export class AuthStore {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _session = signal<Session | null>(readStoredSession());

  readonly session = this._session.asReadonly();
  readonly token = computed(() => this._session()?.token ?? null);
  readonly isLoggedIn = computed(() => this._session() !== null);

  async login(credentials: LoginCredentials): Promise<void> {
    const session = await firstValueFrom(this.http.post<Session>(`${API_URL}/login`, credentials));
    this.setSession(session);
  }

  /** Creates the account only: the API returns no token, so the sign-up page calls login() next. */
  async signup(data: SignupData): Promise<void> {
    await firstValueFrom(this.http.post(`${API_URL}/users`, data));
  }

  logout(): void {
    this.setSession(null);
    void this.router.navigate(['/login']);
  }

  /** Called by the interceptor when the API rejects the token. */
  expireSession(): void {
    // Several requests can fail with the same expired token; only the first one ends the session.
    if (!this._session()) return;
    this.setSession(null);
    // `expired` lets the login page explain why the user was sent there, and `returnUrl` brings
    // the user back to this page after logging in again.
    void this.router.navigate(['/login'], {
      queryParams: { expired: 1, returnUrl: this.router.url },
    });
  }

  private setSession(session: Session | null): void {
    this._session.set(session);
    storeSession(session);
  }
}
