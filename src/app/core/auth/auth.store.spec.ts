import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthStore } from './auth.store';

const KEY = 'trackbites.session';
const SESSION = { token: 'jwt-123', username: 'me', name: 'Me', since: 2025 };

describe('AuthStore', () => {
  /** Starts the store with something already saved in the browser. */
  function setup(saved: string | null) {
    localStorage.clear();
    if (saved !== null) localStorage.setItem(KEY, saved);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return { store: TestBed.inject(AuthStore), navigate };
  }

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('saves the session when the user logs in', async () => {
    const { store } = setup(null);
    expect(store.isLoggedIn()).toBe(false);

    const login = store.login({ email: 'me@example.com', password: 'secret' });
    const request = TestBed.inject(HttpTestingController).expectOne('/api/login');
    expect(request.request.body).toEqual({ email: 'me@example.com', password: 'secret' });
    request.flush(SESSION);
    await login;

    expect(store.token()).toBe('jwt-123');
    expect(JSON.parse(localStorage.getItem(KEY) ?? '')).toEqual(SESSION);
  });

  it('creates the account without logging in, as the API sends no token', async () => {
    const { store } = setup(null);
    const data = { name: 'Ana', username: 'ana', email: 'ana@example.com', password: 'Secret1!' };
    const signup = store.signup(data);
    const request = TestBed.inject(HttpTestingController).expectOne('/api/users');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(data);
    request.flush({ id: 'u1' });
    await signup;
    expect(store.isLoggedIn()).toBe(false);
  });

  it('recovers the saved session', () => {
    const { store } = setup(JSON.stringify(SESSION));
    expect(store.session()).toEqual(SESSION);
  });

  it.each(['not json', '{"token":"jwt-123"}', 'null'])('ignores a broken session: %s', (saved) => {
    const { store } = setup(saved);
    expect(store.isLoggedIn()).toBe(false);
  });

  it('logout removes the session and goes to the login page', () => {
    const { store, navigate } = setup(JSON.stringify(SESSION));
    store.logout();
    expect(store.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('expireSession explains why on the login page, only once', () => {
    const { store, navigate } = setup(JSON.stringify(SESSION));
    store.expireSession();
    store.expireSession();
    expect(store.isLoggedIn()).toBe(false);
    // The test router is on "/": after logging in again, the user comes back there.
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/login'], {
      queryParams: { expired: 1, returnUrl: '/' },
    });
  });
});
