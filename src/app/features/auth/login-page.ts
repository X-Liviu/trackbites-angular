import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api-errors';
import { AuthStore } from '../../core/auth/auth.store';
import { safeReturnUrl } from '../../core/auth/return-url';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { serverError } from '../../shared/forms/server-error';
import { SubmitButton } from '../../shared/forms/submit-button';

@Component({
  selector: 'app-login-page',
  imports: [FormField, FormRoot, FormFieldBlock, SubmitButton, RouterLink],
  template: `
    <section class="page auth">
      <h1>Log in</h1>
      @if (expired()) {
        <p class="badge badge-warning" role="status">Your session expired. Please log in again.</p>
      }
      <form class="form card" [formRoot]="loginForm">
        <app-form-field label="E-mail">
          <input id="login-email" type="email" autocomplete="email" [formField]="loginForm.email" />
        </app-form-field>
        <app-form-field label="Password">
          <input
            id="login-password"
            type="password"
            autocomplete="current-password"
            [formField]="loginForm.password"
          />
        </app-form-field>
        @if (serverError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
        <app-submit-button
          label="Log in"
          busyLabel="Logging in…"
          [busy]="loginForm().submitting()"
        />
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
  /** Bound from `?returnUrl=`: the page the user wanted before being sent here. */
  readonly returnUrl = input<string>();

  private readonly model = signal({ email: '', password: '' });

  protected readonly serverError = serverError(this.model);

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
            await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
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
