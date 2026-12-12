import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { SignupPage } from './signup-page';

describe('SignupPage', () => {
  const works = () => Promise.resolve();
  const fails = (status: number) => () => Promise.reject(new HttpErrorResponse({ status }));

  /** Fills in the form and sends it. */
  async function setup({ signup = works, login = works, repeat = 'Secret123!' }) {
    const auth = { signup: vi.fn(signup), login: vi.fn(login) };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthStore, useValue: auth }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const notifications = TestBed.inject(NotificationStore);

    const fixture = TestBed.createComponent(SignupPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const type = (id: string, value: string) => {
      const input = element.querySelector<HTMLInputElement>(`#${id}`);
      if (!input) throw new Error(`No input #${id}`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    type('signup-name', 'Ana');
    type('signup-username', 'ana_92');
    type('signup-email', 'ana@example.com');
    type('signup-password', 'Secret123!');
    type('signup-repeat', repeat);
    await fixture.whenStable();

    element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    // Let the async submit action settle.
    await new Promise((resolve) => setTimeout(resolve));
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
    const { navigate, notifications, element } = await setup({ login: fails(429) });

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

  it('does not try to log in if the account was not created', async () => {
    const { auth, navigate, element } = await setup({ signup: fails(500) });
    expect(auth.login).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(element.querySelector('.form-error')).not.toBeNull();
  });
});
