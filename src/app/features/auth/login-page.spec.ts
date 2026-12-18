import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { axeViolations } from '../../../testing/axe';
import { buttonOf, fieldOf, nextTask, typeIn } from '../../../testing/dom';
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

    const type = (label: string, value: string) => typeIn(fieldOf(element, label), value);
    const submit = async () => {
      buttonOf(element, 'Log in').click();
      await nextTask();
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
    type('E-mail', 'ana@example.com');
    type('Password', 'Secret123!');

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
    type('E-mail', 'ana@example.com');
    type('Password', 'Secret123!');
    await submit();
    expect(navigate).toHaveBeenCalledWith(expected);
  });

  it('talks about the e-mail, not the username, when the login is wrong', async () => {
    const refused = vi.fn().mockRejectedValue(serverError(401, 'invalid username or password'));
    const { type, submit, error } = await setup(refused);
    type('E-mail', 'ana@example.com');
    type('Password', 'wrong');
    await submit();
    expect(error()).toBe('Wrong e-mail or password.');
  });

  it('moves the focus to the first field with an error', async () => {
    const { element, login, type, submit } = await setup();
    type('E-mail', 'ana@example.com');
    await submit();
    expect(login).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(fieldOf(element, 'Password'));
  });

  it.each([
    ['', 'Secret123!', 'E-mail is required.'],
    ['ana@', 'Secret123!', 'Enter a valid e-mail address.'],
    ['ana@example.com', '', 'Password is required.'],
  ])('does not log in with "%s" and "%s": %s', async (email, password, message) => {
    const { element, login, type, submit } = await setup();
    type('E-mail', email);
    type('Password', password);
    await submit();
    expect(login).not.toHaveBeenCalled();
    expect(Array.from(element.querySelectorAll('.errors li'), (li) => li.textContent)).toEqual([
      message,
    ]);
  });

  it('says that the session expired', async () => {
    const { fixture, element } = await setup();
    expect(element.textContent).not.toContain('Your session expired');
    fixture.componentRef.setInput('expired', '1');
    await fixture.whenStable();
    expect(element.textContent).toContain('Your session expired');
  });

  it('breaks no accessibility rule, with and without errors', async () => {
    const { element, submit } = await setup();
    expect(await axeViolations(element)).toEqual([]);
    await submit();
    expect(await axeViolations(element)).toEqual([]);
  });
});
