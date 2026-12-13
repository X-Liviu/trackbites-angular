import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { ProfilePage } from './profile-page';

/** A token whose payload is `{ "id": "u1" }`, as the API signs it. */
const TOKEN = `h.${btoa(JSON.stringify({ id: 'u1' }))}.s`;
const SESSION = { token: TOKEN, username: 'ana_92', name: 'Ana', since: 2025 };
const GOALS_KEY = 'trackbites.goals.u1';

describe('ProfilePage', () => {
  async function setup({ confirmed = true } = {}) {
    localStorage.setItem('trackbites.session', JSON.stringify(SESSION));
    localStorage.setItem(GOALS_KEY, JSON.stringify({ kcal: 1800, protein: 1, carbs: 1, fat: 1 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        // With the real interceptor, so a 401 behaves as it does in the app.
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: ConfirmService, useValue: { confirm: () => Promise.resolve(confirmed) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthStore);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProfilePage);
    const element = fixture.nativeElement as HTMLElement;

    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const input = (id: string) => element.querySelector<HTMLInputElement>(`#${id}`)!;
    const type = async (id: string, value: string) => {
      input(id).value = value;
      input(id).dispatchEvent(new Event('input'));
      await settle();
    };
    const submit = async () => {
      element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
    };
    const save = () => http.expectOne((req) => req.method === 'PUT' && req.url === '/api/users');
    const errors = () =>
      Array.from(element.querySelectorAll('.errors li'), (li) => li.textContent?.trim());
    const toasts = () =>
      TestBed.inject(NotificationStore)
        .toasts()
        .map((toast) => toast.message);

    await settle();
    return {
      fixture,
      element,
      http,
      auth,
      navigate,
      settle,
      input,
      type,
      submit,
      save,
      errors,
      toasts,
    };
  }

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('starts from the data of the session', async () => {
    const { element, input } = await setup();
    expect(element.querySelector('h1')?.textContent).toBe('My profile');
    expect(element.textContent).toContain('Member since 2025');
    expect(input('profile-name').value).toBe('Ana');
    expect(input('profile-username').value).toBe('ana_92');
    expect(input('profile-new').value).toBe('');
    // The password rules only appear once a new password is typed.
    expect(element.querySelector('app-password-checklist')).toBeNull();
  });

  it('saves name and username, without the password fields', async () => {
    const { auth, type, submit, save, settle, toasts } = await setup();
    await type('profile-name', 'Ana Maria');
    await type('profile-username', 'ana_m');
    await submit();

    const request = save();
    expect(request.request.body).toEqual({ name: 'Ana Maria', username: 'ana_m' });
    request.flush({ id: 'u1', name: 'Ana Maria', username: 'ana_m', email: 'ana@example.com' });
    await settle();

    expect(auth.session()).toEqual({ ...SESSION, name: 'Ana Maria', username: 'ana_m' });
    expect(toasts()).toEqual(['Profile saved.']);
  });

  it('asks for the current password before setting a new one', async () => {
    const { element, http, input, type, submit, errors } = await setup();
    await type('profile-new', 'Newpass123!');
    await type('profile-repeat', 'Newpass123!');
    // The rules appear, and the field points to them for screen readers.
    expect(element.querySelector('app-password-checklist')?.id).toBe('profile-new-rules');
    expect(input('profile-new').getAttribute('aria-describedby')).toContain('profile-new-rules');

    await submit();
    http.expectNone('/api/users');
    expect(errors()).toEqual(['Enter your current password to set a new one.']);
    expect(document.activeElement?.id).toBe('profile-current');
  });

  it('checks the data with the same rules as the sign-up', async () => {
    const { http, type, submit, errors } = await setup();
    await type('profile-name', '');
    await type('profile-username', 'a b');
    await type('profile-current', 'Secret123!');
    await type('profile-new', 'weak');
    await type('profile-repeat', 'weak');
    await submit();
    http.expectNone('/api/users');
    expect(errors()).toEqual([
      'Name is required.',
      'Use 3–20 letters, numbers, dots, underscores or hyphens.',
      'The password does not meet all the rules below.',
    ]);

    await type('profile-username', '');
    expect(errors()).toContain('Username is required.');
  });

  it('sends nothing if the new passwords are different', async () => {
    const { http, type, submit, errors } = await setup();
    await type('profile-current', 'Secret123!');
    await type('profile-new', 'Newpass123!');
    await type('profile-repeat', 'Newpass124!');
    await submit();
    http.expectNone('/api/users');
    expect(errors()).toEqual(['Passwords do not match.']);
  });

  it('changes the password, and then empties the password fields', async () => {
    const { input, type, submit, save, settle } = await setup();
    await type('profile-current', 'Secret123!');
    await type('profile-new', 'Newpass123!');
    await type('profile-repeat', 'Newpass123!');
    await submit();

    const request = save();
    expect(request.request.body).toEqual({
      name: 'Ana',
      username: 'ana_92',
      currentPassword: 'Secret123!',
      newPassword: 'Newpass123!',
    });
    request.flush({ id: 'u1', name: 'Ana', username: 'ana_92', email: 'ana@example.com' });
    await settle();

    expect(
      ['profile-current', 'profile-new', 'profile-repeat'].map((id) => input(id).value),
    ).toEqual(['', '', '']);
  });

  it('shows a wrong current password, keeps the user logged in, and lets them retry', async () => {
    const { element, auth, navigate, type, submit, save, settle } = await setup();
    await type('profile-current', 'Wrong123!');
    await type('profile-new', 'Newpass123!');
    await type('profile-repeat', 'Newpass123!');
    await submit();
    save().flush(
      { error: ['Current password is incorrect'] },
      { status: 401, statusText: 'Unauthorized' },
    );
    await settle();

    expect(element.querySelector('.form-error')?.textContent).toBe('Current password is incorrect');
    expect(auth.isLoggedIn()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();

    // A server error must not block sending again.
    await submit();
    save().flush({ id: 'u1', name: 'Ana', username: 'ana_92', email: 'ana@example.com' });
    await settle();
    expect(element.querySelector('.form-error')).toBeNull();
  });

  it('deletes the account and its goals after asking, and logs out', async () => {
    const { element, http, auth, navigate, settle, toasts } = await setup();
    element.querySelector<HTMLButtonElement>('.danger button')?.click();
    await settle();

    http
      .expectOne((req) => req.method === 'DELETE' && req.url === '/api/users')
      .flush(null, {
        status: 204,
        statusText: 'No Content',
      });
    await settle();

    expect(localStorage.getItem(GOALS_KEY)).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(toasts()).toEqual(['Your account was deleted.']);
  });

  it('deletes nothing if the user cancels', async () => {
    const { element, http, settle } = await setup({ confirmed: false });
    element.querySelector<HTMLButtonElement>('.danger button')?.click();
    await settle();
    http.expectNone('/api/users');
  });

  it('keeps the user and the goals when the API cannot delete the account', async () => {
    const { element, http, auth, settle, toasts } = await setup();
    element.querySelector<HTMLButtonElement>('.danger button')?.click();
    await settle();
    http.expectOne('/api/users').flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(auth.isLoggedIn()).toBe(true);
    expect(localStorage.getItem(GOALS_KEY)).not.toBeNull();
    expect(toasts()).toEqual(['Could not delete the account.']);
  });
});
