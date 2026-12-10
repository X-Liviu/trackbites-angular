import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { SignupPage } from './signup-page';

describe('SignupPage', () => {
  async function setup(login: () => Promise<void>) {
    const auth = { signup: vi.fn().mockResolvedValue(undefined), login: vi.fn(login) };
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
    type('signup-repeat', 'Secret123!');
    await fixture.whenStable();

    element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    // Let the async submit action settle.
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();

    return { auth, navigate, notifications, element };
  }

  it('logs the new user in with the credentials just typed', async () => {
    const { auth, navigate, notifications } = await setup(async () => undefined);

    expect(auth.login).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'Secret123!' });
    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(notifications.toasts()[0]?.kind).toBe('success');
  });

  it('sends the user to log in when the automatic login fails', async () => {
    const { navigate, notifications, element } = await setup(() =>
      Promise.reject(new HttpErrorResponse({ status: 429 })),
    );

    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(notifications.toasts()[0]?.message).toBe('Account created. Log in to continue.');
    // The account was created, so the form must not show an error.
    expect(element.querySelector('.form-error')).toBeNull();
  });
});
