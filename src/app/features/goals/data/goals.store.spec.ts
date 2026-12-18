import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../../../core/auth/auth.store';
import { DEFAULT_GOALS, GoalsStore } from './goals.store';

/** A token whose payload is `{ "id": userId }`, as the API signs it. */
const tokenFor = (userId: string) => `h.${btoa(JSON.stringify({ id: userId }))}.s`;
const sessionFor = (userId: string, username = 'me') =>
  JSON.stringify({ token: tokenFor(userId), username, name: 'Me', since: 2025 });

describe('GoalsStore', () => {
  function setup(session: string | null) {
    if (session) localStorage.setItem('trackbites.session', session);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    return TestBed.inject(GoalsStore);
  }

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('uses the suggested goals until the user saves some', () => {
    expect(setup(sessionFor('u1')).goals()).toEqual(DEFAULT_GOALS);
  });

  it('saves the goals of each user apart, by user id', () => {
    const goals = { kcal: 1800, protein: 100, carbs: 200, fat: 60 };
    const store = setup(sessionFor('u1'));
    // Read first, as the page does: the new goals must replace what was already read.
    expect(store.goals()).toEqual(DEFAULT_GOALS);
    store.save(goals);
    expect(store.goals()).toEqual(goals);
    expect(JSON.parse(localStorage.getItem('trackbites.goals.u1') ?? '')).toEqual(goals);

    TestBed.resetTestingModule();
    localStorage.setItem('trackbites.session', sessionFor('u2'));
    expect(setup(null).goals()).toEqual(DEFAULT_GOALS);
  });

  it('keeps the goals when the username changes, because the id does not', () => {
    // A goal of 0 is allowed.
    const saved = { kcal: 1500, protein: 90, carbs: 150, fat: 0 };
    localStorage.setItem('trackbites.goals.u1', JSON.stringify(saved));
    expect(setup(sessionFor('u1', 'new.name')).goals()).toEqual(saved);
  });

  it('follows the user who logs in', async () => {
    localStorage.setItem(
      'trackbites.goals.u1',
      JSON.stringify({ kcal: 1500, protein: 90, carbs: 150, fat: 50 }),
    );
    const store = setup(null);
    expect(store.goals()).toEqual(DEFAULT_GOALS);
    const login = TestBed.inject(AuthStore).login({ email: 'me@example.com', password: 'x' });
    TestBed.inject(HttpTestingController)
      .expectOne('/api/login')
      .flush(JSON.parse(sessionFor('u1')));
    await login;
    expect(store.goals().kcal).toBe(1500);
  });

  it.each(['not json', '{"kcal":-5,"protein":1,"carbs":1,"fat":1}', '{"kcal":1}'])(
    'ignores broken saved goals: %s',
    (saved) => {
      localStorage.setItem('trackbites.goals.u1', saved);
      expect(setup(sessionFor('u1')).goals()).toEqual(DEFAULT_GOALS);
    },
  );

  it('saves nothing without a session', () => {
    setup(null).save({ kcal: 1, protein: 1, carbs: 1, fat: 1 });
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it('forgets the goals of the user, for a deleted account', () => {
    const store = setup(sessionFor('u1'));
    store.save({ kcal: 1800, protein: 100, carbs: 200, fat: 60 });
    store.forget();
    expect(localStorage.getItem('trackbites.goals.u1')).toBeNull();
    expect(store.goals()).toEqual(DEFAULT_GOALS);
  });
});
