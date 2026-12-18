import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { axeViolations } from '../../../testing/axe';
import { buttonOf, fieldOf, nextTask, typeIn } from '../../../testing/dom';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { SignupPage } from './signup-page';

describe('SignupPage', () => {
  const works = () => Promise.resolve();
  const fails = (status: number, message: string) => () =>
    Promise.reject(new HttpErrorResponse({ status, error: { error: [message] } }));

  /** Fills in the form and sends it. */
  async function setup({
    signup = works,
    login = works,
    name = 'Ana',
    username = 'ana_92',
    email = 'ana@example.com',
    password = 'Secret123!',
    repeat = 'Secret123!',
  }) {
    const auth = { signup: vi.fn(signup), login: vi.fn(login) };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthStore, useValue: auth }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const notifications = TestBed.inject(NotificationStore);

    const fixture = TestBed.createComponent(SignupPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const type = (label: string, value: string) => typeIn(fieldOf(element, label), value);
    type('Name', name);
    type('Username', username);
    type('E-mail', email);
    type('Password', password);
    type('Repeat password', repeat);
    buttonOf(element, 'Sign up').click();
    await nextTask();
    await fixture.whenStable();

    return { auth, navigate, notifications, element };
  }

  it('logs the new user in with the credentials just typed', async () => {
    const { auth, navigate, notifications } = await setup({});

    expect(auth.login).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'Secret123!' });
    expect(navigate).toHaveBeenCalledWith(['/weeks']);
    expect(notifications.toasts()[0]?.kind).toBe('success');
  });

  it('sends the user to log in when the automatic login fails', async () => {
    const { navigate, notifications, element } = await setup({
      login: fails(429, 'Too many logins.'),
    });

    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(notifications.toasts()[0]?.message).toBe('Account created. Log in to continue.');
    // The account was created, so the form must not show an error.
    expect(element.querySelector('.form-error')).toBeNull();
  });

  it('does not send the repeated password, which the API refuses', async () => {
    const { auth } = await setup({});
    expect(auth.signup).toHaveBeenCalledWith({
      name: 'Ana',
      username: 'ana_92',
      email: 'ana@example.com',
      password: 'Secret123!',
    });
  });

  it('sends nothing if the passwords are different', async () => {
    const { auth, element } = await setup({ repeat: 'Secret124!' });
    expect(auth.signup).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Passwords do not match.');
  });

  it.each([
    [{ name: '' }, 'Name is required.'],
    [{ name: 'A' }, 'Use 2–50 letters (spaces, apostrophes and hyphens allowed).'],
    [{ username: '' }, 'Username is required.'],
    [{ username: 'a b' }, 'Use 3–20 letters, numbers, dots, underscores or hyphens.'],
    [{ email: '' }, 'E-mail is required.'],
    [{ email: 'ana@' }, 'Enter a valid e-mail address.'],
    [{ password: '', repeat: '' }, 'Password is required.'],
    [{ password: 'Weak1!', repeat: 'Weak1!' }, 'The password does not meet all the rules below.'],
  ])('sends nothing with %o, and says: %s', async (values, message) => {
    const { auth, element } = await setup(values);
    expect(auth.signup).not.toHaveBeenCalled();
    expect(Array.from(element.querySelectorAll('.errors li'), (li) => li.textContent)).toEqual([
      message,
    ]);
  });

  it('does not try to log in if the account was not created', async () => {
    const { auth, navigate, element } = await setup({
      signup: fails(400, 'The username is already taken'),
    });
    expect(auth.login).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(element.querySelector('.form-error')?.textContent).toBe('The username is already taken');
  });

  it('breaks no accessibility rule, even with errors', async () => {
    const { element } = await setup({ repeat: 'Secret124!' });
    expect(await axeViolations(element)).toEqual([]);
  });
});
