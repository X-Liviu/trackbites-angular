import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, linkedSignal, signal } from '@angular/core';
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
        @if (serverError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
        <!-- Not disabled, which would drop keyboard focus; a second submit is ignored anyway. -->
        <button
          type="submit"
          class="btn btn-primary"
          [attr.aria-disabled]="loginForm().submitting() || null"
        >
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

  // Not returned from the submit action: Signal Forms would count it as a validation error and
  // block a second try until a field changes. Editing a field clears it.
  protected readonly serverError = linkedSignal<unknown, string | null>({
    source: this.model,
    computation: () => null,
  });

  protected readonly loginForm = form(
    this.model,
    (path) => {
      required(path.email, { message: 'E-mail is required.' });
      email(path.email, { message: 'Enter a valid e-mail address.' });
      required(path.password, { message: 'Password is required.' });
    },
    {
      submission: {
        action: async (field) => {
          this.serverError.set(null);
          try {
            await this.auth.login(field().value());
            await this.router.navigate(['/']);
          } catch (error) {
            // The API says "invalid username or password", but here people log in with their e-mail.
            const wrongCredentials = error instanceof HttpErrorResponse && error.status === 401;
            this.serverError.set(
              wrongCredentials ? 'Wrong e-mail or password.' : apiErrorMessage(error),
            );
          }
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );
}
