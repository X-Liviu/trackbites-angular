import { Component, inject, input, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api-errors';
import { AuthStore } from '../../core/auth/auth.store';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FieldErrors } from '../../shared/ui/field-errors';

@Component({
  selector: 'app-login-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink],
  template: `
    <section class="page auth">
      <h1>Log in</h1>
      @if (expired()) {
        <p class="badge badge-warning" role="status">Your session expired. Please log in again.</p>
      }
      <form class="form card" [formRoot]="loginForm">
        <div class="field">
          <label for="login-email">E-mail</label>
          <input
            id="login-email"
            type="email"
            autocomplete="email"
            [formField]="loginForm.email"
            [attr.aria-invalid]="loginForm.email().touched() && loginForm.email().invalid()"
            aria-describedby="login-email-errors"
          />
          <app-field-errors
            id="login-email-errors"
            [errors]="loginForm.email().errors()"
            [show]="loginForm.email().touched()"
          />
        </div>
        <div class="field">
          <label for="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autocomplete="current-password"
            [formField]="loginForm.password"
            [attr.aria-invalid]="loginForm.password().touched() && loginForm.password().invalid()"
            aria-describedby="login-password-errors"
          />
          <app-field-errors
            id="login-password-errors"
            [errors]="loginForm.password().errors()"
            [show]="loginForm.password().touched()"
          />
        </div>
        @for (error of loginForm().errors(); track $index) {
          <p class="form-error" role="alert">{{ error.message }}</p>
        }
        <button type="submit" class="btn btn-primary" [disabled]="loginForm().submitting()">
          {{ loginForm().submitting() ? 'Logging in…' : 'Log in' }}
        </button>
        <p class="muted">No account yet? <a routerLink="/signup">Sign up</a></p>
      </form>
    </section>
  `,
  styles: `
    .auth {
      max-width: 28rem;
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  /** Bound from `?expired=1`, which `AuthStore.expireSession()` adds when the API rejects the token. */
  readonly expired = input<string>();

  private readonly model = signal({ email: '', password: '' });

  protected readonly loginForm = form(
    this.model,
    (path) => {
      required(path.email, { message: 'E-mail is required.' });
      email(path.email, { message: 'Enter a valid e-mail address.' });
      required(path.password, { message: 'Password is required.' });
    },
    {
      submission: {
        // Returning undefined means success; a returned error becomes a form-level error,
        // shown above the submit button.
        action: async (field) => {
          try {
            await this.auth.login(field().value());
            await this.router.navigate(['/']);
            return undefined;
          } catch (error) {
            return { kind: 'server', message: apiErrorMessage(error) };
          }
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );
}
