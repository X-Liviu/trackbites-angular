import { Component, inject, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api-errors';
import { AuthStore } from '../../core/auth/auth.store';
import { HOME_AFTER_LOGIN } from '../../core/auth/return-url';
import { NotificationStore } from '../../core/notifications/notification.store';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { serverError } from '../../shared/forms/server-error';
import { SubmitButton } from '../../shared/forms/submit-button';
import { MESSAGES, NAME_PATTERN, PASSWORD_PATTERN, USERNAME_PATTERN } from './account-rules';
import { PasswordChecklist } from './password-checklist';

@Component({
  selector: 'app-signup-page',
  imports: [FormField, FormRoot, FormFieldBlock, SubmitButton, PasswordChecklist, RouterLink],
  template: `
    <section class="page auth">
      <h1>Create an account</h1>
      <form class="form card" [formRoot]="signupForm">
        <app-form-field label="Name">
          <input id="signup-name" autocomplete="name" [formField]="signupForm.name" />
        </app-form-field>
        <app-form-field label="Username">
          <input id="signup-username" autocomplete="username" [formField]="signupForm.username" />
        </app-form-field>
        <app-form-field label="E-mail">
          <input
            id="signup-email"
            type="email"
            autocomplete="email"
            [formField]="signupForm.email"
          />
        </app-form-field>
        <app-form-field label="Password" describedBy="signup-password-rules">
          <input
            id="signup-password"
            type="password"
            autocomplete="new-password"
            [formField]="signupForm.password"
          />
          <app-password-checklist
            id="signup-password-rules"
            [password]="signupForm.password().value()"
          />
        </app-form-field>
        <app-form-field label="Repeat password">
          <input
            id="signup-repeat"
            type="password"
            autocomplete="new-password"
            [formField]="signupForm.passwordRepeated"
          />
        </app-form-field>
        @if (serverError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
        <app-submit-button
          label="Sign up"
          busyLabel="Creating account…"
          [busy]="signupForm().submitting()"
        />
        <p class="muted">Already registered? <a routerLink="/login">Log in</a></p>
      </form>
    </section>
  `,
  styles: `
    .auth {
      max-width: 30rem;
    }
  `,
})
export class SignupPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationStore);

  private readonly model = signal({
    name: '',
    username: '',
    email: '',
    password: '',
    passwordRepeated: '',
  });

  protected readonly serverError = serverError(this.model);

  protected readonly signupForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Name is required.' });
      pattern(path.name, NAME_PATTERN, { message: MESSAGES.name });
      required(path.username, { message: 'Username is required.' });
      pattern(path.username, USERNAME_PATTERN, { message: MESSAGES.username });
      required(path.email, { message: 'E-mail is required.' });
      email(path.email, { message: 'Enter a valid e-mail address.' });
      required(path.password, { message: 'Password is required.' });
      pattern(path.password, PASSWORD_PATTERN, { message: MESSAGES.password });
      // Cross-field rule: valueOf() reads the password field from inside this validator.
      validate(path.passwordRepeated, ({ value, valueOf }) =>
        value() === valueOf(path.password)
          ? null
          : { kind: 'mismatch', message: MESSAGES.mismatch },
      );
    },
    {
      submission: {
        action: async (field) => {
          // passwordRepeated stays in the browser: the API's Joi schema rejects unknown keys.
          const { name, username, email: mail, password } = field().value();
          this.serverError.set(null);
          try {
            await this.auth.signup({ name, username, email: mail, password });
          } catch (error) {
            this.serverError.set(apiErrorMessage(error));
            return;
          }
          // The user just typed these credentials: asking for them again on /login adds nothing.
          try {
            await this.auth.login({ email: mail, password });
            this.notifications.success(`Welcome to TrackBites, ${name}!`);
            await this.router.navigate([HOME_AFTER_LOGIN]);
          } catch {
            // The account exists even if this login fails (e.g. the login rate limit),
            // so the form must not show an error that suggests retrying the sign-up.
            this.notifications.info('Account created. Log in to continue.');
            await this.router.navigate(['/login']);
          }
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );
}
