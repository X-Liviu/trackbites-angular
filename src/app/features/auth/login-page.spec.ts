import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  it('can be sent again, unchanged, after a server error', async () => {
    const login = vi
      .fn()
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 500, error: { error: ['Down.'] } }))
      .mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthStore, useValue: { login } }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const submit = async () => {
      element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
      // Let the async submit action settle.
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const credentials = { '#login-email': 'ana@example.com', '#login-password': 'Secret123!' };
    for (const [selector, value] of Object.entries(credentials)) {
      const input = element.querySelector<HTMLInputElement>(selector);
      if (!input) throw new Error(`No input ${selector}`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }

    await submit();
    expect(element.querySelector('.form-error')?.textContent).toBe('Down.');
    expect(navigate).not.toHaveBeenCalled();

    await submit();
    expect(login).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenCalledWith(['/']);
  });
});
