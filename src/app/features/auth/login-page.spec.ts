import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  async function setup(login = vi.fn().mockResolvedValue(undefined)) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthStore, useValue: { login } }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const type = (selector: string, value: string) => {
      const input = element.querySelector<HTMLInputElement>(selector);
      if (!input) throw new Error(`No input ${selector}`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
      // Let the async submit action settle.
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const error = () => element.querySelector('.form-error')?.textContent;
    return { fixture, element, navigate, login, type, submit, error };
  }

  function serverError(status: number, message: string): HttpErrorResponse {
    return new HttpErrorResponse({ status, error: { error: [message] } });
  }

  it('can be sent again, unchanged, after a server error', async () => {
    const answers = vi
      .fn()
      .mockRejectedValueOnce(serverError(500, 'Down.'))
      .mockResolvedValue(undefined);
    const { login, navigate, type, submit, error } = await setup(answers);
    type('#login-email', 'ana@example.com');
    type('#login-password', 'Secret123!');

    await submit();
    expect(error()).toBe('Down.');
    expect(navigate).not.toHaveBeenCalled();

    await submit();
    expect(login).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenCalledWith('/weeks');
  });

  it.each([
    ['/catalog?q=oats', '/catalog?q=oats'],
    ['https://other.example', '/weeks'],
    ['//other.example', '/weeks'],
  ])('after logging in with ?returnUrl=%s, opens %s', async (returnUrl, expected) => {
    const { fixture, navigate, type, submit } = await setup();
    fixture.componentRef.setInput('returnUrl', returnUrl);
    type('#login-email', 'ana@example.com');
    type('#login-password', 'Secret123!');
    await submit();
    expect(navigate).toHaveBeenCalledWith(expected);
  });

  it('talks about the e-mail, not the username, when the login is wrong', async () => {
    const refused = vi.fn().mockRejectedValue(serverError(401, 'invalid username or password'));
    const { type, submit, error } = await setup(refused);
    type('#login-email', 'ana@example.com');
    type('#login-password', 'wrong');
    await submit();
    expect(error()).toBe('Wrong e-mail or password.');
  });

  it('moves the focus to the first field with an error', async () => {
    const { element, login, type, submit } = await setup();
    type('#login-email', 'ana@example.com');
    await submit();
    expect(login).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(element.querySelector('#login-password'));
  });

  it('says that the session expired', async () => {
    const { fixture, element } = await setup();
    expect(element.textContent).not.toContain('Your session expired');
    fixture.componentRef.setInput('expired', '1');
    await fixture.whenStable();
    expect(element.textContent).toContain('Your session expired');
  });
});
