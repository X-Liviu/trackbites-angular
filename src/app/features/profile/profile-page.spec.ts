import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { axeViolations } from '../../../testing/axe';
import { buttonOf, fieldOf, nextTask, typeIn } from '../../../testing/dom';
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
      await nextTask();
      await fixture.whenStable();
    };
    const field = (label: string) => fieldOf(element, label);
    const type = async (label: string, value: string) => {
      typeIn(field(label), value);
      await settle();
    };
    const submit = async () => {
      buttonOf(element, 'Save changes').click();
      await settle();
    };
    const pressDelete = async () => {
      buttonOf(element, 'Delete my account').click();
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
      field,
      type,
      submit,
      pressDelete,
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
    const { element, field } = await setup();
    expect(element.querySelector('h1')?.textContent).toBe('My profile');
    expect(element.textContent).toContain('Member since 2025');
    expect(field('Name').value).toBe('Ana');
    expect(field('Username').value).toBe('ana_92');
    expect(field('New password').value).toBe('');
    // The password rules only appear once a new password is typed.
    expect(element.querySelector('app-password-checklist')).toBeNull();
  });

  it('saves name and username, without the password fields', async () => {
    const { auth, type, submit, save, settle, toasts } = await setup();
    await type('Name', 'Ana Maria');
    await type('Username', 'ana_m');
    await submit();

    const request = save();
    expect(request.request.body).toEqual({ name: 'Ana Maria', username: 'ana_m' });
    request.flush({ id: 'u1', name: 'Ana Maria', username: 'ana_m', email: 'ana@example.com' });
    await settle();

    expect(auth.session()).toEqual({ ...SESSION, name: 'Ana Maria', username: 'ana_m' });
    expect(toasts()).toEqual(['Profile saved.']);
  });

  it('asks for the current password before setting a new one', async () => {
    const { element, http, field, type, submit, errors } = await setup();
    await type('New password', 'Newpass123!');
    await type('Repeat new password', 'Newpass123!');
    // The rules appear, and the field points to them for screen readers.
    expect(element.querySelector('app-password-checklist')?.id).toBe('profile-new-rules');
    expect(field('New password').getAttribute('aria-describedby')).toContain('profile-new-rules');

    await submit();
    http.expectNone('/api/users');
    expect(errors()).toEqual(['Enter your current password to set a new one.']);
    expect(document.activeElement).toBe(field('Current password'));
  });

  it('checks the data with the same rules as the sign-up', async () => {
    const { http, type, submit, errors } = await setup();
    await type('Name', '');
    await type('Username', 'a b');
    await type('Current password', 'Secret123!');
    await type('New password', 'weak');
    await type('Repeat new password', 'weak');
    await submit();
    http.expectNone('/api/users');
    expect(errors()).toEqual([
      'Name is required.',
      'Use 3–20 letters, numbers, dots, underscores or hyphens.',
      'The password does not meet all the rules below.',
    ]);

    await type('Username', '');
    expect(errors()).toContain('Username is required.');
    await type('Name', 'A');
    expect(errors()).toContain('Use 2–50 letters (spaces, apostrophes and hyphens allowed).');
  });

  it('sends nothing if the new passwords are different', async () => {
    const { http, type, submit, errors } = await setup();
    await type('Current password', 'Secret123!');
    await type('New password', 'Newpass123!');
    await type('Repeat new password', 'Newpass124!');
    await submit();
    http.expectNone('/api/users');
    expect(errors()).toEqual(['Passwords do not match.']);
  });

  it('changes the password, and then empties the password fields', async () => {
    const { field, type, submit, save, settle } = await setup();
    await type('Current password', 'Secret123!');
    await type('New password', 'Newpass123!');
    await type('Repeat new password', 'Newpass123!');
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
      ['Current password', 'New password', 'Repeat new password'].map((l) => field(l).value),
    ).toEqual(['', '', '']);
  });

  it('shows a wrong current password, keeps the user logged in, and lets them retry', async () => {
    const { element, auth, navigate, type, submit, save, settle } = await setup();
    await type('Current password', 'Wrong123!');
    await type('New password', 'Newpass123!');
    await type('Repeat new password', 'Newpass123!');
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
    const { http, auth, navigate, pressDelete, settle, toasts } = await setup();
    await pressDelete();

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
    const { http, pressDelete } = await setup({ confirmed: false });
    await pressDelete();
    http.expectNone('/api/users');
  });

  it('keeps the user and the goals when the API cannot delete the account', async () => {
    const { http, auth, pressDelete, settle, toasts } = await setup();
    const savedGoals = localStorage.getItem(GOALS_KEY);
    await pressDelete();
    http.expectOne('/api/users').flush(null, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(auth.isLoggedIn()).toBe(true);
    expect(localStorage.getItem(GOALS_KEY)).toBe(savedGoals);
    expect(toasts()).toEqual(['Could not delete the account.']);
  });

  it('breaks no accessibility rule, even with the password rules and the errors', async () => {
    const { element, type, submit } = await setup();
    await type('New password', 'weak');
    await submit();
    expect(await axeViolations(element)).toEqual([]);
  });
});
