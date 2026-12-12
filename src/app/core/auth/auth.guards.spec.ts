import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { authGuard, guestGuard } from './auth.guards';

describe('route guards', () => {
  /** Opens a URL and returns the one the user ends on. */
  async function open(url: string, loggedIn: boolean): Promise<string> {
    localStorage.clear();
    if (loggedIn) {
      const session = { token: 't', username: 'me', name: 'Me', since: 2025 };
      localStorage.setItem('trackbites.session', JSON.stringify(session));
    }
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: '', pathMatch: 'full', children: [] },
          { path: 'login', canActivate: [guestGuard], children: [] },
          { path: 'weeks', children: [] },
          { path: 'catalog', canActivate: [authGuard], children: [] },
        ]),
      ],
    });
    await RouterTestingHarness.create(url);
    return TestBed.inject(Router).url;
  }

  it('authGuard sends visitors to log in, and remembers where they were going', async () => {
    expect(await open('/catalog?q=oats', false)).toBe('/login?returnUrl=%2Fcatalog%3Fq%3Doats');
  });

  it('authGuard lets logged-in users in', async () => {
    expect(await open('/catalog', true)).toBe('/catalog');
  });

  it('guestGuard sends logged-in users to their weeks', async () => {
    expect(await open('/login', true)).toBe('/weeks');
  });

  it('guestGuard lets visitors in', async () => {
    expect(await open('/login', false)).toBe('/login');
  });
});
